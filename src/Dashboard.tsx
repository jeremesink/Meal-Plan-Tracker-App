import { useEffect, useMemo, useState } from "react";
import {
  addNormalPlanToToday,
  addPlannedMeal,
  getFoodItems,
  getFoodLists,
  getNormalPlanIds,
  getPlannedMeals,
  getTargetCalories,
  removePlannedMeal,
  scalePlannedMeal,
  saveFoodLog,
  saveDailyLog,
  setTargetCalories,
  type FoodItem,
  type FoodList,
  type PlannedMeal,
  addWaterIncrement,
  undoWaterIncrement,
  resetWater,
  getWaterOunces,
  getWaterGoal,
  setWaterGoal,
  getWaterStep,
  setWaterStep,
  WATER_INCREMENT,
} from "./store";

function sumMeals(meals: PlannedMeal[]) {
  return meals.reduce(
    (totals, meal) => ({
      calories: totals.calories + meal.calories,
      protein: totals.protein + meal.protein,
      carbs: totals.carbs + meal.carbs,
      fat: totals.fat + meal.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function polarSlice(percent: number) {
  const safePercent = Number.isFinite(percent) ? percent : 0;
  return `${Math.max(0, Math.min(100, safePercent))}%`;
}

export default function Dashboard() {
  const [foods, setFoods] = useState<FoodItem[]>(getFoodItems);
  const [foodLists, setFoodLists] = useState<FoodList[]>(getFoodLists);
  const [selectedListId, setSelectedListId] = useState("");
  const [meals, setMeals] = useState<PlannedMeal[]>(getPlannedMeals);
  const [normalPlanIds, setNormalPlanIds] = useState<string[]>(getNormalPlanIds);
  const [target, setTarget] = useState(getTargetCalories);
  const [water, setWater] = useState(getWaterOunces);
  const [waterGoal, setWaterGoalState] = useState(getWaterGoal);
  const [waterStep, setWaterStepState] = useState(getWaterStep);
  const [scaleOpenIndex, setScaleOpenIndex] = useState<number | null>(null);
  const [scalePercent, setScalePercent] = useState("100");

  useEffect(() => {
    if (scaleOpenIndex === null) return;
    function closeScaleOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest(".scale-controls")) {
        setScaleOpenIndex(null);
      }
    }
    document.addEventListener("pointerdown", closeScaleOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeScaleOnOutsideClick);
  }, [scaleOpenIndex]);

  const [cheatItem, setCheatItem] = useState({
    name: "",
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });

  // Collapsed by default
  const [cheatOpen, setCheatOpen] = useState(false);

  useEffect(() => {
    function handleUpdate() {
      setFoods(getFoodItems());
      setFoodLists(getFoodLists());
      setMeals(getPlannedMeals());
      setNormalPlanIds(getNormalPlanIds());
      setTarget(getTargetCalories());
      setWater(getWaterOunces());
      setWaterGoalState(getWaterGoal());
      setWaterStepState(getWaterStep());
    }

    window.addEventListener("meal-plan-updated", handleUpdate);
    window.addEventListener("water-updated", handleUpdate);

    return () => {
      window.removeEventListener("meal-plan-updated", handleUpdate);
      window.removeEventListener("water-updated", handleUpdate);
    };
  }, []);

  const totals = useMemo(() => sumMeals(meals), [meals]);
  const selectedList = foodLists.find((list) => list.id === selectedListId);
  const visibleFoods = selectedList
    ? selectedList.foodIds
      .map((foodId) => foods.find((food) => food.id === foodId))
      .filter((food): food is FoodItem => Boolean(food))
    : [...foods].sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));

  const projectedTotals = {
    calories: totals.calories + (Number(cheatItem.calories) || 0),
    protein: totals.protein + (Number(cheatItem.protein) || 0),
    carbs: totals.carbs + (Number(cheatItem.carbs) || 0),
    fat: totals.fat + (Number(cheatItem.fat) || 0),
  };

  const caloriesLeft = target - projectedTotals.calories;

  const caloriePercent = target
    ? (totals.calories / target) * 100
    : 0;

  const macroTotal =
    totals.protein + totals.carbs + totals.fat;

  const proteinPercent = macroTotal
    ? (totals.protein / macroTotal) * 100
    : 33.33;

  const carbsPercent = macroTotal
    ? (totals.carbs / macroTotal) * 100
    : 33.33;

  const waterPercent = (water / waterGoal) * 100;

  function handleAddWater() {
    setWater(addWaterIncrement());
  }

  function handleUndoWater() {
    setWater(undoWaterIncrement());
  }

  function handleResetWater() {
    resetWater();
    setWater(0);
  }

  function handleAdjustGoal(delta: number) {
    const next = Math.max(WATER_INCREMENT, waterGoal + delta);
    setWaterGoal(next);
    setWaterGoalState(next);
  }

  function handleAdjustWaterStep(delta: number) {
    const next = Math.max(1, Math.min(64, waterStep + delta));
    setWaterStep(next);
    setWaterStepState(next);
  }

  function updateTarget(delta: number) {
    const nextTarget = target + delta;
    setTarget(nextTarget);
    setTargetCalories(nextTarget);
  }

  function handleSaveFoodLog() {
    saveDailyLog({ meals, totals, water, waterGoal });
    saveFoodLog(); // your existing behavior, if you want to keep it doing whatever it does now
    alert("Today's food log saved!");
  }

  function resetFoodLog() {
    setMeals([]);
    localStorage.setItem(
      "meal_tracker_daily_plan",
      JSON.stringify([])
    );

    window.dispatchEvent(
      new Event("meal-plan-updated")
    );
  }

  return (
    <section className="dashboard-grid">

      {/* Gauges */}
      <div className="gauge-row">

        {/* Calories gauge */}
        <article className="gauge-card glider">
          <div
            className="donut-gauge"
            style={{
              background: `conic-gradient(
                var(--accent)
                ${polarSlice(caloriePercent)},
                rgba(255,255,255,.3) 0
              )`,
            }}
            aria-label={`${Math.round(
              caloriePercent
            )} percent of calorie target`}
          >
            <div className="target-dial">

              <button
                onClick={() => updateTarget(50)}
                aria-label="Increase target calories"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
              </button>

              <strong>{target}</strong>

              <button
                onClick={() => updateTarget(-50)}
                aria-label="Decrease target calories"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                </svg>
              </button>

            </div>
          </div>

          <div className="gauge-caption">
            <span>Calories Left</span>
            <strong>{Math.max(0, Math.round(target - totals.calories)).toLocaleString()}</strong>
          </div>
        </article>

        {/* Macros gauge */}
        <article className="gauge-card glider delay">
          <div
            className="macro-pie"
            style={{
              background: `conic-gradient(
                var(--protein) 0 ${polarSlice(proteinPercent)},
                var(--carbs)
                ${polarSlice(proteinPercent)}
                ${polarSlice(proteinPercent + carbsPercent)},
                var(--fat)
                ${polarSlice(proteinPercent + carbsPercent)}
                100%
              )`,
            }}
            aria-label="Daily macros pie chart"
          />

          <div className="macro-legend">
            <span>
              <i className="protein" />
              P {totals.protein}g
            </span>

            <span>
              <i className="carbs" />
              C {totals.carbs}g
            </span>

            <span>
              <i className="fat" />
              F {totals.fat}g
            </span>
          </div>
        </article>
        {/* Water gauge */}
        <article className="gauge-card glider delay water-card">
          <div className="water-donut">
            <div
              className="water-donut-ring"
              style={{
                background: `conic-gradient(
          var(--water, #3b82f6)
          ${polarSlice(waterPercent)},
          rgba(255,255,255,.3) 0
        )`,
              }}
              aria-label={`${Math.round(waterPercent)} percent of water goal`}
            />
            <div className="water-donut-center">
              <button
                className="water-bottle-btn"
                type="button"
                onClick={handleAddWater}
                aria-label={`Add ${waterStep} ounces of water`}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" width="40" height="40">
                  <path d="M9 2h6v3.5l2 2.5v12a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20V8l2-2.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="7.5" y1="10" x2="16.5" y2="10" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            </div>
            <div className="water-dose-controls" role="group" aria-label="Bottle pour amount">
              <button className="dose-adjust" type="button" onClick={() => handleAdjustWaterStep(-1)} disabled={waterStep <= 1} aria-label="Decrease bottle amount by one ounce">−</button>
              <strong>{waterStep} oz</strong>
              <button className="dose-adjust" type="button" onClick={() => handleAdjustWaterStep(1)} disabled={waterStep >= 64} aria-label="Increase bottle amount by one ounce">+</button>
            </div>
          </div>

          <div className="water-metrics">
            <div className="water-metric-row">
              <span className="water-metric-label">Water Intake</span>
              <div className="water-intake-controls">
                <button className="water-step-btn" onClick={handleUndoWater} disabled={water === 0} aria-label={`Decrease water intake by ${waterStep} ounces`}>−</button>
                <strong>{water} oz</strong>
                <button className="water-step-btn" onClick={handleAddWater} aria-label={`Increase water intake by ${waterStep} ounces`}>+</button>
              </div>
            </div>
            <div className="water-metric-row">
              <span className="water-metric-label">Goal</span>
              <div className="water-goal-controls">
                <button className="goal-adjust" onClick={() => handleAdjustGoal(-WATER_INCREMENT)} aria-label="Decrease water goal">−</button>
                <strong>{waterGoal} oz</strong>
                <button className="goal-adjust" onClick={() => handleAdjustGoal(WATER_INCREMENT)} aria-label="Increase water goal">+</button>
              </div>
            </div>
          </div>
          <button className="water-reset-btn" type="button" onClick={handleResetWater} disabled={water === 0}>Reset water intake</button>
        </article>
      </div>

      {/* Planner tools */}
      <div className="planner-tools glider slow">

        <label>
          <span>Pick list</span>
          <select value={selectedListId} onChange={(event) => setSelectedListId(event.target.value)}>
            <option value="">All saved foods</option>
            {foodLists.map((list) => (
              <option key={list.id} value={list.id}>{list.name}</option>
            ))}
          </select>
        </label>

        <label>
          <span>Add to today</span>

          <select
            defaultValue=""
            onChange={(event) => {
              if (!event.currentTarget.value) return;

              addPlannedMeal(
                event.currentTarget.value
              );

              event.currentTarget.value = "";
            }}
          >
            <option value="" disabled>
              Choose a saved food
            </option>

            {visibleFoods.map((food) => (
              <option
                key={food.id}
                value={food.id}
              >
                {food.name} - {food.calories} cal{food.servingSize ? ` (${food.servingSize})` : ""}
              </option>
            ))}
          </select>
        </label>

        <button
          className="secondary-btn"
          onClick={addNormalPlanToToday}
          disabled={normalPlanIds.length === 0}
        >
          Normal meal plan
        </button>

      </div>

      {/* Cheat calculator */}
      <div className="cheat-calculator glider">

        {/* Clickable collapsed header */}
        <button
          type="button"
          className="panel-copy compact cheat-toggle"
          onClick={() => setCheatOpen((open) => !open)}
          aria-expanded={cheatOpen}
        >
          <p className="section-label">
            Cheat calculator
          </p>

          <h2>
            {cheatOpen
              ? "Make room for it"
              : "Tap to expand"}
          </h2>

          <span
            className="cheat-toggle-icon"
            aria-hidden="true"
          >
            {cheatOpen ? "−" : "+"}
          </span>
        </button>

        {/* Expanded calculator */}
        {cheatOpen && (
          <>
            <div className="cheat-grid">

              <label className="wide-field">
                <span>Item</span>

                <input
                  value={cheatItem.name}
                  onChange={(event) => {
                    setCheatItem({
                      ...cheatItem,
                      name: event.target.value,
                    });
                  }}
                  placeholder="Candy bar"
                />
              </label>

              <label>
                <span>Calories</span>

                <input
                  value={cheatItem.calories || ""}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  onChange={(event) => {
                    setCheatItem({
                      ...cheatItem,
                      calories: Math.max(
                        0,
                        Number(event.target.value) || 0
                      ),
                    });
                  }}
                  placeholder="250"
                />
              </label>

              <label>
                <span>Protein</span>

                <input
                  value={cheatItem.protein || ""}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  onChange={(event) => {
                    setCheatItem({
                      ...cheatItem,
                      protein: Math.max(
                        0,
                        Number(event.target.value) || 0
                      ),
                    });
                  }}
                  placeholder="4g"
                />
              </label>

              <label>
                <span>Carbs</span>

                <input
                  value={cheatItem.carbs || ""}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  onChange={(event) => {
                    setCheatItem({
                      ...cheatItem,
                      carbs: Math.max(
                        0,
                        Number(event.target.value) || 0
                      ),
                    });
                  }}
                  placeholder="31g"
                />
              </label>

              <label>
                <span>Fat</span>

                <input
                  value={cheatItem.fat || ""}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  onChange={(event) => {
                    setCheatItem({
                      ...cheatItem,
                      fat: Math.max(
                        0,
                        Number(event.target.value) || 0
                      ),
                    });
                  }}
                  placeholder="12g"
                />
              </label>

            </div>

            <div className="cheat-readout">

              <strong
                className={
                  caloriesLeft < 0
                    ? "over"
                    : ""
                }
              >
                {Math.abs(caloriesLeft)} calories{" "}
                {caloriesLeft < 0
                  ? "over"
                  : "left"}
              </strong>

              <span>
                With{" "}
                {cheatItem.name.trim() ||
                  "that item"}
                : {projectedTotals.calories} cal,
                {" "}P {projectedTotals.protein}g,
                {" "}C {projectedTotals.carbs}g,
                {" "}F {projectedTotals.fat}g.
              </span>

              <span>
                {caloriesLeft < 0
                  ? `Trim ${Math.abs(
                    caloriesLeft
                  )} calories from another tile to stay under ${target}.`
                  : `You can fit it and still keep ${caloriesLeft} calories available today.`}
              </span>

            </div>
          </>
        )}
      </div>

      {/* Save / Reset buttons */}
      <div
        className="food-log-actions glider slow"
        style={{ display: "flex", gap: "12px" }}
      >

        <button
          className="save-btn"
          onClick={handleSaveFoodLog}
        >
          Save Food Log
        </button>

        <button
          className="save-btn"
          onClick={resetFoodLog}
        >
          Reset Food Log
        </button>

      </div>

      {/* Meal tiles */}
      <div className="meal-tiles">

        <article className="water-log-tile glider" aria-label="Water intake for today's food log">
          <strong>Water intake</strong>
          <span>{water} / {waterGoal} oz</span>
        </article>

        {meals.length === 0 && (
          <p className="empty-state glider">
            Foods selected from the dropdown will glide here.
          </p>
        )}

        {meals.map((meal, index) => (
          <article
            className="meal-tile glider"
            key={`${meal.id}-${meal.plannedAt}-${index}`}
            style={{
              animationDelay: `${index * 90}ms`,
            }}
          >

            <div className="scale-controls">
              <button
                className="scale-toggle"
                type="button"
                onClick={() => {
                  setScalePercent("100");
                  setScaleOpenIndex((current) => current === index ? null : index);
                }}
                aria-expanded={scaleOpenIndex === index}
              >Scale It</button>
              {scaleOpenIndex === index && (
                <form className="scale-form" onSubmit={(event) => {
                  event.preventDefault();
                  scalePlannedMeal(index, Math.max(0, Math.min(500, Number(scalePercent))));
                  setMeals(getPlannedMeals());
                  setScaleOpenIndex(null);
                }}>
                  <label>
                    <span className="sr-only">Serving percentage</span>
                    <input type="number" min="0" max="500" step="any" required value={scalePercent} onChange={(event) => setScalePercent(event.target.value)} />
                    <span>%</span>
                  </label>
                  <button type="submit" className="secondary-btn">Set</button>
                </form>
              )}
            </div>
            <div>
              <h3>{meal.name}</h3>
              <p>{meal.servingSize}</p>
              <p>{meal.calories} calories</p>
            </div>

            <div className="macro-strip">
              <span>
                {meal.fat}g fat
              </span>

              <span>
                {meal.carbs}g carbs
              </span>

              <span>
                {meal.protein}g protein
              </span>

              <span>
                {meal.fiber}g fiber
              </span>

              <span>
                {meal.sugar}g sugar
              </span>
            </div>

            <button
              onClick={() =>
                removePlannedMeal(index)
              }
              aria-label={`Remove ${meal.name}`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </article>
        ))}

      </div>
    </section>
  );
}
