import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSwipeable } from "react-swipeable";
import Dashboard from "./Dashboard";
import Timeline from "./Timeline";
import Data from "./Data";
import Calendar from "./Calendar";
import {
  addFoodItem,
  addFoodList,
  deleteFoodItem,
  getFoodItems,
  getFoodLists,
  getNormalPlanIds,
  toggleNormalPlanItem,
  updateFoodListItems,
  updateFoodItem,
  type FoodItem,
  type FoodList,
} from "./store";
import "./style.css";

type Page = "intake" | "dashboard" | "timeline" | "calendar" | "data";

const pages: Page[] = ["intake", "dashboard", "timeline", "calendar", "data"];

function pageFromPath(path: string): Page {
  if (path.startsWith("/dashboard")) return "dashboard";
  if (path.startsWith("/timeline")) return "timeline";
  if (path.startsWith("/calendar")) return "calendar";
  if (path.startsWith("/data")) return "data";
  return "intake";
}

function cleanNumber(value: FormDataEntryValue | null) {
  return Math.max(0, Number(value) || 0);
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [savedPulse, setSavedPulse] = useState(0);
  const [foods, setFoods] = useState<FoodItem[]>(getFoodItems);
  const [foodLists, setFoodLists] = useState<FoodList[]>(getFoodLists);
  const [normalPlanIds, setNormalPlanIds] = useState<string[]>(getNormalPlanIds);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [editFood, setEditFood] = useState<FoodItem | null>(null);
  const [listFormId, setListFormId] = useState("");
  const [listFormName, setListFormName] = useState("");
  const [listFormFoodIds, setListFormFoodIds] = useState<string[]>([]);
  const [listFormSortMode, setListFormSortMode] = useState<FoodList["sortMode"]>("manual");
  const [draggedFoodId, setDraggedFoodId] = useState<string | null>(null);
  const page = pageFromPath(location.pathname);

  useEffect(() => {
    function handleUpdate() {
      setFoods(getFoodItems());
      setFoodLists(getFoodLists());
      setNormalPlanIds(getNormalPlanIds());
    }

    window.addEventListener("meal-plan-updated", handleUpdate);

    return () => window.removeEventListener("meal-plan-updated", handleUpdate);
  }, []);

  function showPage(nextPage: Page) {
    navigate(nextPage === "intake" ? "/" : `/${nextPage}`);
  }

  function movePage(direction: 1 | -1) {
    const currentIndex = pages.indexOf(page);
    const nextIndex = currentIndex + direction;

    if (nextIndex >= 0 && nextIndex < pages.length) {
      showPage(pages[nextIndex]);
    }
  }

  function startEditing(food: FoodItem) {
    setEditingFoodId(food.id);
    setEditFood({ ...food });
  }

  function cancelEditing() {
    setEditingFoodId(null);
    setEditFood(null);
  }

  function saveEdit() {
    if (!editFood) return;

    if (!editFood.name.trim()) return;

    updateFoodItem(editFood.id, {
      name: editFood.name.trim(),
      servingSize: editFood.servingSize.trim(),
      calories: Math.max(0, Number(editFood.calories) || 0),
      fat: Math.max(0, Number(editFood.fat) || 0),
      carbs: Math.max(0, Number(editFood.carbs) || 0),
      protein: Math.max(0, Number(editFood.protein) || 0),
      fiber: Math.max(0, Number(editFood.fiber) || 0),
      sugar: Math.max(0, Number(editFood.sugar) || 0),
      listIds: editFood.listIds,
    });

    setEditingFoodId(null);
    setEditFood(null);
  }

  function handleDeleteFood(foodId: string) {
    const food = foods.find((item) => item.id === foodId);

    if (!food) return;

    const confirmed = window.confirm(
      `Delete "${food.name}" from your saved foods?`
    );

    if (!confirmed) return;

    deleteFoodItem(foodId);

    if (editingFoodId === foodId) {
      cancelEditing();
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();

    if (!name) return;
    addFoodItem({
      name,
      servingSize: String(data.get("servingSize") || "").trim(),
      calories: cleanNumber(data.get("calories")),
      fat: cleanNumber(data.get("fat")),
      carbs: cleanNumber(data.get("carbs")),
      protein: cleanNumber(data.get("protein")),
      fiber: cleanNumber(data.get("fiber")),
      sugar: cleanNumber(data.get("sugar")),
      listIds: data.get("listId") ? [String(data.get("listId"))] : [],
    });

    event.currentTarget.reset();
    setSavedPulse((value) => value + 1);
  }

  function handleAddList(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (listFormId) {
      updateFoodListItems(listFormId, listFormFoodIds, listFormName, listFormSortMode);
      return;
    }

    if (!listFormName.trim()) return;
    addFoodList(listFormName, listFormFoodIds, listFormSortMode);
    setListFormName("");
    setListFormFoodIds([]);
    setListFormSortMode("manual");
  }

  function selectListForEditing(listId: string) {
    setListFormId(listId);
    const list = foodLists.find((item) => item.id === listId);
    setListFormName(list?.name ?? "");
    setListFormFoodIds(list ? [...list.foodIds] : []);
    setListFormSortMode(list?.sortMode ?? "manual");
  }

  function toggleListFood(foodId: string) {
    setListFormFoodIds((current) => {
      const next = current.includes(foodId)
        ? current.filter((id) => id !== foodId)
        : [...current, foodId];
      return listFormSortMode === "alphabetical" ? sortFoodIdsAlphabetically(next) : next;
    });
  }

  function sortFoodIdsAlphabetically(foodIds: string[]) {
    const names = new Map(foods.map((food) => [food.id, food.name]));
    return [...foodIds].sort((leftId, rightId) =>
      (names.get(leftId) ?? "").localeCompare(names.get(rightId) ?? "", undefined, { sensitivity: "base" })
    );
  }

  function changeListSortMode(sortMode: FoodList["sortMode"]) {
    setListFormSortMode(sortMode);
    if (sortMode === "alphabetical") {
      setListFormFoodIds((current) => sortFoodIdsAlphabetically(current));
    }
  }

  function reorderListFood(targetFoodId: string) {
    if (!draggedFoodId || draggedFoodId === targetFoodId) return;
    setListFormFoodIds((current) => {
      const reordered = [...current];
      const from = reordered.indexOf(draggedFoodId);
      const to = reordered.indexOf(targetFoodId);
      if (from < 0 || to < 0) return current;
      reordered.splice(to, 0, ...reordered.splice(from, 1));
      return reordered;
    });
    setListFormSortMode("manual");
    setDraggedFoodId(null);
  }

  function moveListFood(foodId: string, direction: -1 | 1) {
    setListFormFoodIds((current) => {
      const from = current.indexOf(foodId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const reordered = [...current];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      return reordered;
    });
    setListFormSortMode("manual");
  }

  const handlers = useSwipeable({
    onSwipedLeft: () => movePage(1),
    onSwipedRight: () => movePage(-1),
    trackTouch: true,
    trackMouse: false,
    preventScrollOnSwipe: false,
  });

  const savedText = useMemo(
    () => (savedPulse ? "Saved to dashboard dropdown" : "Build your reusable foods"),
    [savedPulse]
  );
  const alphabetizedFoods = [...foods].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" })
  );
  const orderedSelectedFoodIds = listFormSortMode === "alphabetical"
    ? sortFoodIdsAlphabetically(listFormFoodIds)
    : listFormFoodIds;
  const selectedListFoods = orderedSelectedFoodIds
    .map((id) => foods.find((food) => food.id === id))
    .filter((food): food is FoodItem => Boolean(food));

  return (
    <div {...handlers} className="app-shell">
      <div className="cloudscape" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <header className="app-header">
        <div>
          <p className="eyebrow">Meal Plan Tracker</p>
          <h1>
            {page === "intake" && "Intake"}
            {page === "dashboard" && "Dashboard"}
            {page === "timeline" && "Timeline"}
            {page === "calendar" && "Calendar"}
          </h1>
        </div>

        <nav className="tab-bar" aria-label="Meal planner views">
          <button
            className={`tab-btn ${page === "intake" ? "active" : ""}`}
            onClick={() => showPage("intake")}
            aria-label="Intake"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </button>
          <button
            className={`tab-btn ${page === "dashboard" ? "active" : ""}`}
            onClick={() => showPage("dashboard")}
            aria-label="Dashboard"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 19V5" />
              <path d="M4 19h16" />
              <path d="M8 16v-5" />
              <path d="M13 16V8" />
              <path d="M18 16v-3" />
            </svg>
          </button>
          <button
            className={`tab-btn ${page === "timeline" ? "active" : ""}`}
            onClick={() => showPage("timeline")}
            aria-label="Timeline"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 19h16" />
              <path d="M4 15l4-4 4 2 4-6 4 5" />
              <path d="M4 9l4 2 4-5 4 6 4-3" />
            </svg>
          </button>
          <button
            className={`tab-btn ${page === "calendar" ? "active" : ""}`}
            onClick={() => showPage("calendar")}
            aria-label="Calendar"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="5" width="16" height="16" rx="2" />
              <path d="M4 10h16" />
              <path d="M8 3v4" />
              <path d="M16 3v4" />
            </svg>
          </button>
          <button
            className={`tab-btn ${page === "data" ? "active" : ""}`}
            onClick={() => showPage("data")}
            aria-label="Data"
          >
            <span>Data</span>
          </button>
        </nav>
      </header>

      <main className="page-stage">
        {page === "intake" && (
          <section className="intake-panel glider">
            <div className="panel-copy">
              <p className="section-label">{savedText}</p>
              <h2>Add a food item</h2>
            </div>

            <form className="food-form" onSubmit={handleSubmit}>
              <label className="wide-field">
                <span>Food</span>
                <input name="name" placeholder="Greek yogurt bowl" autoComplete="off" />
              </label>

              <label>
                <span>Serving Size</span>
                <input name="servingSize" type="text" placeholder="4 ounces" />
              </label>

              <label>
                <span>Calories</span>
                <input name="calories" type="text" min="0" step="0.1" inputMode="decimal" placeholder="420" />
              </label>

              <label>
                <span>Fat</span>
                <input name="fat" type="text" min="0" step="0.1" inputMode="decimal" placeholder="11g" />
              </label>

              <label>
                <span>Carbs</span>
                <input name="carbs" type="text" min="0" step="0.1" inputMode="decimal" placeholder="52g" />
              </label>

              <label>
                <span>Protein</span>
                <input name="protein" type="text" min="0" step="0.1" inputMode="decimal" placeholder="28g" />
              </label>

              <label>
                <span>Fiber</span>
                <input name="fiber" type="text" min="0" step="0.1" inputMode="decimal" placeholder="2g" />
              </label>

              <label>
                <span>Sugar</span>
                <input name="sugar" type="text" min="0" step="0.1" inputMode="decimal" placeholder="8g" />
              </label>

              <label className="wide-field">
                <span>Add to list (optional)</span>
                <select name="listId" defaultValue="">
                  <option value="">No list</option>
                  {foodLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
                </select>
              </label>

              <button className="save-btn" type="submit">
                Add food
              </button>
            </form>
          </section>
        )}

        {page === "intake" && (
          <section className="intake-panel list-panel glider delay">
            <div className="panel-copy">
              <p className="section-label">Organize your saved foods</p>
              <h2>Add List</h2>
            </div>

            <form className="food-form" onSubmit={handleAddList}>
              <label className="wide-field">
                <span>Select a saved list to edit</span>
                <select value={listFormId} onChange={(event) => selectListForEditing(event.target.value)}>
                  <option value="">Create a new list</option>
                  {foodLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
                </select>
              </label>

              <label className="wide-field">
                <span>List name</span>
                <input
                  value={listFormName}
                  onChange={(event) => setListFormName(event.target.value)}
                  placeholder="Weekday lunches"
                  autoComplete="off"
                  required
                />
              </label>

              <label className="wide-field">
                <span>Food order</span>
                <select value={listFormSortMode} onChange={(event) => changeListSortMode(event.target.value as FoodList["sortMode"])}>
                  <option value="manual">Order entered / custom</option>
                  <option value="alphabetical">Alphabetical</option>
                </select>
              </label>

              <details className="food-picklist wide-field">
                <summary>
                  <span>{listFormId ? "Add or remove food items" : "Choose food items"}</span>
                  <span className="food-picklist-count">{listFormFoodIds.length} selected</span>
                </summary>
                <div className="food-picklist-menu">
                  {foods.length === 0 && <p className="empty-copy">Add food items first, then select them here.</p>}
                  {alphabetizedFoods.map((food) => (
                    <label className="plan-food-row" key={food.id}>
                      <input
                        type="checkbox"
                        checked={listFormFoodIds.includes(food.id)}
                        onChange={() => toggleListFood(food.id)}
                      />
                      <span>{food.name}</span>
                      <strong>{food.calories} cal</strong>
                    </label>
                  ))}
                </div>
              </details>

              <div className="selected-food-order wide-field">
                <div className="selected-food-order-heading">
                  <strong>List order</strong>
                  <span>{listFormSortMode === "alphabetical" ? "Alphabetical" : "Drag items to reorder"}</span>
                </div>
                {selectedListFoods.length === 0 ? (
                  <p className="empty-copy">No foods selected. You can save this list empty and add items later.</p>
                ) : selectedListFoods.map((food, index) => (
                  <div
                    className={`list-order-row ${draggedFoodId === food.id ? "dragging" : ""}`}
                    key={food.id}
                    draggable
                    onDragStart={() => setDraggedFoodId(food.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => reorderListFood(food.id)}
                    onDragEnd={() => setDraggedFoodId(null)}
                  >
                    <span className="drag-handle" aria-hidden="true">⠿</span>
                    <span className="list-order-name">{food.name}</span>
                    <div className="list-order-controls">
                      <button type="button" onClick={() => moveListFood(food.id, -1)} disabled={index === 0} aria-label={`Move ${food.name} up`}>↑</button>
                      <button type="button" onClick={() => moveListFood(food.id, 1)} disabled={index === selectedListFoods.length - 1} aria-label={`Move ${food.name} down`}>↓</button>
                    </div>
                  </div>
                ))}
              </div>

              <button className="save-btn" type="submit" disabled={!listFormName.trim()}>
                {listFormId ? "Save list items" : "Create list"}
              </button>
            </form>

            {foodLists.length > 0 && (
              <div className="existing-food-lists" aria-label="Saved lists">
                <h3>Saved Lists</h3>
                {foodLists.map((list) => (
                  <p key={list.id}><strong>{list.name}</strong> · {list.foodIds.length} food{list.foodIds.length === 1 ? "" : "s"}</p>
                ))}
              </div>
            )}
          </section>
        )}

        {page === "intake" && (
          <section className="saved-foods-panel glider slow">
            <div className="panel-copy">
              <p className="section-label">Your food library</p>
              <h2>Saved Foods</h2>
            </div>

            <div className="saved-food-list">
              {foods.length === 0 && (
                <p className="empty-copy">
                  Foods you add above will appear here.
                </p>
              )}

              {foods.map((food) => {
                const isEditing = editingFoodId === food.id;

                if (isEditing && editFood) {
                  return (
                    <article
                      className="saved-food-card editing"
                      key={food.id}
                    >
                      <div className="edit-food-grid">
                        <label className="wide-field">
                          <span>Food</span>
                          <input
                            value={editFood.name}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                name: event.target.value,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Serving Size</span>
                          <input
                            value={editFood.servingSize}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                servingSize: event.target.value,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Calories</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.calories}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                calories: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Fat</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.fat}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                fat: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Carbs</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.carbs}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                carbs: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Protein</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.protein}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                protein: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Fiber</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.fiber}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                fiber: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <label>
                          <span>Sugar</span>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            value={editFood.sugar}
                            onChange={(event) =>
                              setEditFood({
                                ...editFood,
                                sugar: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </label>

                        <fieldset className="list-food-picker edit-list-picker">
                          <legend>Food lists</legend>
                          {foodLists.length === 0 && <p className="empty-copy">Create a list above to organize this food.</p>}
                          {foodLists.map((list) => (
                            <label className="plan-food-row" key={list.id}>
                              <input
                                type="checkbox"
                                checked={editFood.listIds.includes(list.id)}
                                onChange={(event) => setEditFood({
                                  ...editFood,
                                  listIds: event.target.checked
                                    ? [...new Set([...editFood.listIds, list.id])]
                                    : editFood.listIds.filter((id) => id !== list.id),
                                })}
                              />
                              <span>{list.name}</span>
                              <span>{editFood.listIds.includes(list.id) ? "In list" : ""}</span>
                            </label>
                          ))}
                        </fieldset>
                      </div>

                      <div className="saved-food-actions">
                        <button
                          type="button"
                          className="save-btn"
                          onClick={saveEdit}
                        >
                          Save Changes
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={cancelEditing}
                        >
                          Cancel
                        </button>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    className="saved-food-card"
                    key={food.id}
                  >
                    <div className="saved-food-info">
                      <h3>{food.name}</h3>

                      <p>
                        {food.servingSize || "Serving size not set"}
                      </p>

                      <div className="saved-food-macros">
                        <span>{food.calories} cal</span>
                        <span>F {food.fat}g</span>
                        <span>C {food.carbs}g</span>
                        <span>P {food.protein}g</span>
                        <span>Fiber {food.fiber}g</span>
                        <span>Sugar {food.sugar}g</span>
                      </div>
                    </div>
                    <div className="saved-food-actions">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => startEditing(food)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="secondary-btn delete-btn"
                        onClick={() => handleDeleteFood(food.id)}
                        aria-label={`Delete ${food.name}`}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {page === "intake" && (
          <section className="normal-plan-editor glider slow">
            <div className="panel-copy">
              <p className="section-label">Editable object</p>
              <h2>Normal meal plan</h2>
            </div>

            <div className="plan-food-list">
              {foods.length === 0 && (
                <p className="empty-copy">Add foods above, then include them in this plan.</p>
              )}

              {foods.map((food) => (
                <label className="plan-food-row" key={food.id}>
                  <input
                    type="checkbox"
                    checked={normalPlanIds.includes(food.id)}
                    onChange={() => toggleNormalPlanItem(food.id)}
                  />
                  <span>{food.name}</span>
                  <strong>{food.calories} cal</strong>
                </label>
              ))}
            </div>
          </section>
        )}

        {page === "dashboard" && <Dashboard />}
        {page === "timeline" && <Timeline />}
        {page === "calendar" && <Calendar />}
        {page === "data" && <Data />}
      </main>
    </div>
  );
}
