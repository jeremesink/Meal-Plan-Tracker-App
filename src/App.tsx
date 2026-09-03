import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSwipeable } from "react-swipeable";
import Dashboard from "./Dashboard";
import Timeline from "./Timeline";
import Data from "./Data";
import {
  addFoodItem,
  getFoodItems,
  getNormalPlanIds,
  toggleNormalPlanItem,
  type FoodItem,
} from "./store";
import "./style.css";

type Page = "intake" | "dashboard" | "timeline" | "data";

const pages: Page[] = ["intake", "dashboard", "timeline", "data"];

function pageFromPath(path: string): Page {
  if (path.startsWith("/dashboard")) return "dashboard";
  if (path.startsWith("/timeline")) return "timeline";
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
  const [normalPlanIds, setNormalPlanIds] = useState<string[]>(getNormalPlanIds);
  const page = pageFromPath(location.pathname);

  useEffect(() => {
    function handleUpdate() {
      setFoods(getFoodItems());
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
    });

    event.currentTarget.reset();
    setSavedPulse((value) => value + 1);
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

              <button className="save-btn" type="submit">
                Add food
              </button>
            </form>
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
        {page === "data" && <Data />}
      </main>
    </div>
  );
}
