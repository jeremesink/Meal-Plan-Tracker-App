export type FoodItem = {
  id: string;
  name: string;
  servingSize: string;
  calories: number;
  fat: number;
  carbs: number;
  protein: number;
  fiber: number;
  sugar: number;
  createdAt: string;
  listIds: string[];
};

export type FoodList = {
  id: string;
  name: string;
  foodIds: string[];
  sortMode: "manual" | "alphabetical";
  createdAt: string;
};

export type PlannedMeal = FoodItem & {
  plannedAt: string;
};

export type TimelineEntry = {
  date: string;
  calories: number;
  weight?: number;
};

export type FoodLogEntry = {
  date: string;
  water?: number;
  waterGoal?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meals: PlannedMeal[];
};

export type DailyLog = {
  date: string;
  meals: PlannedMeal[];
  totals: { calories: number; protein: number; carbs: number; fat: number };
  water: number;
  waterGoal: number;
};

const FOOD_KEY = "meal_tracker_food_items";
const FOOD_LISTS_KEY = "meal_tracker_food_lists";
const PLAN_KEY = "meal_tracker_daily_plan";
const TARGET_KEY = "meal_tracker_target_calories";
const NORMAL_PLAN_KEY = "meal_tracker_normal_plan";
const TIMELINE_KEY = "meal_tracker_timeline";
const FOOD_LOG_KEY = "meal_tracker_food_logs";
const WATER_KEY = "water_intake_ounces";
const WATER_GOAL_KEY = "water_goal_ounces";
const WATER_STEP_KEY = "water_intake_step_ounces";
const DEFAULT_WATER_GOAL = 80;
const WATER_INCREMENT = 8;
const DAILY_LOGS_KEY = "daily_logs";
const TRACKER_DATA_KEYS = [
  FOOD_KEY,
  FOOD_LISTS_KEY,
  PLAN_KEY,
  TARGET_KEY,
  NORMAL_PLAN_KEY,
  TIMELINE_KEY,
  FOOD_LOG_KEY,
  WATER_KEY,
  WATER_GOAL_KEY,
  WATER_STEP_KEY,
  DAILY_LOGS_KEY,
  "meal_tracker_feature_requests",
] as const;

function readJson<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function broadcast() {
  window.dispatchEvent(new Event("meal-plan-updated"));
}

function numeric(value: unknown) {
  return Math.max(0, Number(value) || 0);
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `food-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeFoodItem(item: Partial<FoodItem>): FoodItem {
  return {
    id: item.id || createId(),
    name: String(item.name || "Untitled food"),
    servingSize: String(item.servingSize || ""),
    calories: numeric(item.calories),
    protein: numeric(item.protein),
    carbs: numeric(item.carbs),
    fat: numeric(item.fat),
    fiber: numeric(item.fiber),
    sugar: numeric(item.sugar),
    createdAt: item.createdAt || new Date().toISOString(),
    listIds: Array.isArray(item.listIds) ? item.listIds.filter((id): id is string => typeof id === "string") : [],
  };
}

export function getFoodItems(): FoodItem[] {
  return readJson<Partial<FoodItem>[]>(FOOD_KEY, []).map(normalizeFoodItem);
}

export function getFoodLists(): FoodList[] {
  return readJson<Partial<FoodList>[]>(FOOD_LISTS_KEY, []).map((list) => ({
    id: list.id || createId(),
    name: String(list.name || "Untitled list"),
    foodIds: Array.isArray(list.foodIds) ? list.foodIds.filter((id): id is string => typeof id === "string") : [],
    sortMode: list.sortMode === "alphabetical" ? "alphabetical" : "manual",
    createdAt: list.createdAt || new Date().toISOString(),
  }));
}

export function addFoodList(name: string, foodIds: string[], sortMode: FoodList["sortMode"] = "manual") {
  const foods = getFoodItems();
  const validFoodIds = [...new Set(foodIds)].filter((id) => foods.some((food) => food.id === id));
  const orderedFoodIds = sortMode === "alphabetical"
    ? validFoodIds.sort((leftId, rightId) => (foods.find((food) => food.id === leftId)?.name ?? "").localeCompare(foods.find((food) => food.id === rightId)?.name ?? "", undefined, { sensitivity: "base" }))
    : validFoodIds;
  const list: FoodList = { id: createId(), name: name.trim(), foodIds: orderedFoodIds, sortMode, createdAt: new Date().toISOString() };
  if (!list.name) return;

  localStorage.setItem(FOOD_LISTS_KEY, JSON.stringify([...getFoodLists(), list]));
  const nextFoods = foods.map((food) => orderedFoodIds.includes(food.id)
    ? { ...food, listIds: [...new Set([...food.listIds, list.id])] }
    : food);
  localStorage.setItem(FOOD_KEY, JSON.stringify(nextFoods));
  broadcast();
}

export function updateFoodListItems(listId: string, foodIds: string[], name: string, sortMode: FoodList["sortMode"]) {
  const foods = getFoodItems();
  const lists = getFoodLists();
  const list = lists.find((item) => item.id === listId);
  if (!list || !name.trim()) return;

  const validFoodIds = [...new Set(foodIds)].filter((id) => foods.some((food) => food.id === id));
  const orderedFoodIds = sortMode === "alphabetical"
    ? validFoodIds.sort((leftId, rightId) => (foods.find((food) => food.id === leftId)?.name ?? "").localeCompare(foods.find((food) => food.id === rightId)?.name ?? "", undefined, { sensitivity: "base" }))
    : validFoodIds;
  localStorage.setItem(FOOD_LISTS_KEY, JSON.stringify(lists.map((item) =>
    item.id === listId ? { ...item, name: name.trim(), foodIds: orderedFoodIds, sortMode } : item
  )));
  localStorage.setItem(FOOD_KEY, JSON.stringify(foods.map((food) => ({
    ...food,
    listIds: orderedFoodIds.includes(food.id)
      ? [...new Set([...food.listIds, listId])]
      : food.listIds.filter((id) => id !== listId),
  }))));
  broadcast();
}

export function exportFoodItemsJson(): string {
  return JSON.stringify(getFoodItems(), null, 2);
}

export function exportTrackerDataJson(): string {
  const meals = Object.fromEntries(TRACKER_DATA_KEYS.map((key) => {
    const stored = localStorage.getItem(key);
    if (stored === null) return [key, null];
    try {
      return [key, JSON.parse(stored) as unknown];
    } catch {
      return [key, stored];
    }
  }));

  return JSON.stringify({
    format: "track-it-data",
    version: 1,
    exportedAt: new Date().toISOString(),
    apps: { meals },
  }, null, 2);
}

export function importFoodItemsJson(json: string): number {
  const parsed: unknown = JSON.parse(json);
  const imported = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && "foods" in parsed && Array.isArray(parsed.foods)
      ? parsed.foods
      : null;

  if (!imported || imported.some((item) => !item || typeof item !== "object" || typeof item.name !== "string" || !item.name.trim())) {
    throw new Error("Choose a JSON food export containing a foods array.");
  }

  const existing = getFoodItems();
  const existingIds = new Set(existing.map((food) => food.id));
  const additions = (imported as Partial<FoodItem>[])
    .map(normalizeFoodItem)
    .filter((food) => !existingIds.has(food.id));

  if (additions.length) {
    localStorage.setItem(FOOD_KEY, JSON.stringify([...existing, ...additions]));
    broadcast();
  }

  return additions.length;
}

export function addFoodItem(item: Omit<FoodItem, "id" | "createdAt">) {
  const validListIds = [...new Set(item.listIds)].filter((id) => getFoodLists().some((list) => list.id === id));
  const nextItem: FoodItem = {
    ...item,
    listIds: validListIds,
    id: createId(),
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(FOOD_KEY, JSON.stringify([...getFoodItems(), nextItem]));
  if (validListIds.length) {
    const allFoods = [...getFoodItems(), nextItem];
    localStorage.setItem(FOOD_LISTS_KEY, JSON.stringify(getFoodLists().map((list) => {
      if (!validListIds.includes(list.id)) return list;
      const foodIds = [...new Set([...list.foodIds, nextItem.id])];
      return {
        ...list,
        foodIds: list.sortMode === "alphabetical"
          ? foodIds.sort((leftId, rightId) => (allFoods.find((food) => food.id === leftId)?.name ?? "").localeCompare(allFoods.find((food) => food.id === rightId)?.name ?? "", undefined, { sensitivity: "base" }))
          : foodIds,
      };
    })));
  }
  broadcast();
}

export function updateFoodItem(
  foodId: string,
  updates: Partial<Omit<FoodItem, "id" | "createdAt">>
) {
  const foods = getFoodItems();

  const next = foods.map((food) =>
    food.id === foodId
      ? {
          ...food,
          ...updates,
          listIds: updates.listIds
            ? [...new Set(updates.listIds)].filter((id) => getFoodLists().some((list) => list.id === id))
            : food.listIds,
        }
      : food
  );

  localStorage.setItem(FOOD_KEY, JSON.stringify(next));
  if (updates.listIds || updates.name) {
    const updatedFood = next.find((food) => food.id === foodId);
    if (updatedFood) {
      localStorage.setItem(FOOD_LISTS_KEY, JSON.stringify(getFoodLists().map((list) => {
        let foodIds = updates.listIds
          ? updatedFood.listIds.includes(list.id)
            ? [...new Set([...list.foodIds, foodId])]
            : list.foodIds.filter((id) => id !== foodId)
          : list.foodIds;
        if (list.sortMode === "alphabetical") {
          foodIds = foodIds.sort((leftId, rightId) =>
            (next.find((food) => food.id === leftId)?.name ?? "").localeCompare(next.find((food) => food.id === rightId)?.name ?? "", undefined, { sensitivity: "base" })
          );
        }
        return { ...list, foodIds };
      })));
    }
  }
  broadcast();
}

export function deleteFoodItem(foodId: string) {
  const next = getFoodItems().filter((food) => food.id !== foodId);

  localStorage.setItem(FOOD_KEY, JSON.stringify(next));
  localStorage.setItem(FOOD_LISTS_KEY, JSON.stringify(getFoodLists().map((list) => ({
    ...list,
    foodIds: list.foodIds.filter((id) => id !== foodId),
  }))));

  // Also remove it from the normal meal plan if it was selected there
  const normalPlanIds = getNormalPlanIds();
  const nextPlanIds = normalPlanIds.filter((id) => id !== foodId);

  localStorage.setItem(
    NORMAL_PLAN_KEY,
    JSON.stringify(nextPlanIds)
  );

  broadcast();
}

export function getPlannedMeals(): PlannedMeal[] {
  return readJson<Partial<PlannedMeal>[]>(PLAN_KEY, []).map((meal) => ({
    ...normalizeFoodItem(meal),
    plannedAt: meal.plannedAt || new Date().toISOString(),
  }));
}

export function setPlannedMeals(meals: PlannedMeal[]) {
  localStorage.setItem(PLAN_KEY, JSON.stringify(meals));
  saveCaloriesForToday(meals.reduce((total, meal) => total + meal.calories, 0));
  broadcast();
}

export function addPlannedMeal(foodId: string) {
  const item = getFoodItems().find((food) => food.id === foodId);
  if (!item) return;
  const plannedMeal: PlannedMeal = {
    ...item,
    plannedAt: new Date().toISOString(),
  };
  setPlannedMeals([...getPlannedMeals(), plannedMeal]);
}

export function addNormalPlanToToday() {
  const normalPlanIds = getNormalPlanIds();
  const foods = getFoodItems();
  const plannedMeals = normalPlanIds
    .map((foodId) => foods.find((food) => food.id === foodId))
    .filter((food): food is FoodItem => Boolean(food))
    .map((food) => ({ ...food, plannedAt: new Date().toISOString() }));
  setPlannedMeals(plannedMeals);
}

export function removePlannedMeal(indexToRemove: number) {
  setPlannedMeals(getPlannedMeals().filter((_, index) => index !== indexToRemove));
}

export function scalePlannedMeal(indexToScale: number, percent: number) {
  const factor = Math.max(0, Math.min(500, Number.isFinite(percent) ? percent : 100)) / 100;
  const meals = getPlannedMeals();
  const meal = meals[indexToScale];
  if (!meal) return;
  const scaled = { ...meal };
  for (const field of ["calories", "fat", "carbs", "protein", "fiber", "sugar"] as const) {
    scaled[field] = Math.round(meal[field] * factor * 10) / 10;
  }
  if (meal.servingSize.trim()) {
    const servingMatch = meal.servingSize.match(/^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+(?:\.\d+)?)(.*)$/);
    const amount = servingMatch?.[1] ?? "";
    const remainder = servingMatch?.[2] ?? "";
    const numericAmount = amount.includes("/")
      ? amount.trim().split(/\s+/).reduce((sum, part) => {
          if (!part.includes("/")) return sum + Number(part);
          const [numerator, denominator] = part.split("/").map(Number);
          return sum + (denominator ? numerator / denominator : 0);
        }, 0)
      : Number(amount);
    if (servingMatch) {
      const scaledAmount = Math.round(numericAmount * factor * 100) / 100;
      scaled.servingSize = `${Number(scaledAmount.toFixed(2))}${remainder}`;
    } else {
      scaled.servingSize = `${Number(factor.toFixed(2))} × ${meal.servingSize}`;
    }
  }
  setPlannedMeals(meals.map((current, index) => index === indexToScale ? scaled : current));
}

export function getTargetCalories(): number {
  return Math.max(800, Number(readJson<number>(TARGET_KEY, 2200)) || 2200);
}

export function setTargetCalories(target: number) {
  localStorage.setItem(TARGET_KEY, JSON.stringify(Math.max(800, Math.min(6000, target))));
  broadcast();
}

export function getNormalPlanIds(): string[] {
  return readJson<string[]>(NORMAL_PLAN_KEY, []);
}

export function toggleNormalPlanItem(foodId: string) {
  const existing = getNormalPlanIds();
  const next = existing.includes(foodId)
    ? existing.filter((id) => id !== foodId)
    : [...existing, foodId];
  localStorage.setItem(NORMAL_PLAN_KEY, JSON.stringify(next));
  broadcast();
}

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getTimelineEntries(): TimelineEntry[] {
  const today = todayKey();

  const entries = readJson<Partial<TimelineEntry>[]>(TIMELINE_KEY, [])
    .map((entry) => ({
      date: entry.date || today,
      calories: numeric(entry.calories),
      weight:
        typeof entry.weight === "undefined" || entry.weight === null
          ? undefined
          : numeric(entry.weight),
    }))
    .filter((entry) => entry.date <= today);

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

// NEW: Save calories for arbitrary date
export function saveCalorieEntry(date: string, calories: number) {
  const existing = getTimelineEntries();
  const found = existing.find((entry) => entry.date === date);
  const next = found
    ? existing.map((entry) => (entry.date === date ? { ...entry, calories } : entry))
    : [...existing, { date, calories }];
  localStorage.setItem(TIMELINE_KEY, JSON.stringify(next));
  broadcast();
}

// NEW: Save weight for arbitrary date
export function saveWeightEntry(date: string, weight: number) {
  const existing = getTimelineEntries();
  const found = existing.find((entry) => entry.date === date);
  const calories = getPlannedMeals().reduce((total, meal) => total + meal.calories, 0);
  const next = found
    ? existing.map((entry) => (entry.date === date ? { ...entry, weight } : entry))
    : [...existing, { date, calories, weight }];
  localStorage.setItem(TIMELINE_KEY, JSON.stringify(next));
  broadcast();
}

// Keep existing “today” helpers for compatibility
export function saveCaloriesForToday(calories: number) {
  saveCalorieEntry(todayKey(), calories);
}

export function saveWeightForToday(weight: number) {
  saveWeightEntry(todayKey(), weight);
}

export function getFoodLogs(): FoodLogEntry[] {
  return readJson<FoodLogEntry[]>(FOOD_LOG_KEY, []).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
}

export function saveFoodLog() {
  const meals = getPlannedMeals();

  const entry: FoodLogEntry = {
    date: todayKey(),
    water: getWaterOunces(),
    waterGoal: getWaterGoal(),
    calories: meals.reduce((total, meal) => total + meal.calories, 0),
    protein: meals.reduce((total, meal) => total + meal.protein, 0),
    carbs: meals.reduce((total, meal) => total + meal.carbs, 0),
    fat: meals.reduce((total, meal) => total + meal.fat, 0),
    meals,
  };

  const existing = getFoodLogs();
  const next = [
    ...existing.filter((log) => log.date !== entry.date),
    entry,
  ].sort((a, b) => b.date.localeCompare(a.date));

  localStorage.setItem(FOOD_LOG_KEY, JSON.stringify(next));
  broadcast();
}

export function deleteFoodLog(date: string) {
  const next = getFoodLogs().filter((log) => log.date !== date);
  localStorage.setItem(FOOD_LOG_KEY, JSON.stringify(next));
  broadcast();
}

export function getWaterOunces(): number {
  const stored = localStorage.getItem(WATER_KEY);
  return stored ? Number(stored) : 0;
}

export function getWaterGoal(): number {
  const stored = localStorage.getItem(WATER_GOAL_KEY);
  return stored ? Number(stored) : DEFAULT_WATER_GOAL;
}

export function getWaterStep(): number {
  const stored = Number(localStorage.getItem(WATER_STEP_KEY));
  return Number.isFinite(stored) && stored >= 1 ? Math.min(64, stored) : WATER_INCREMENT;
}

export function setWaterStep(step: number): void {
  const safeStep = Math.max(1, Math.min(64, Math.round(Number(step) || 1)));
  localStorage.setItem(WATER_STEP_KEY, String(safeStep));
  window.dispatchEvent(new Event("water-updated"));
}

export function setWaterGoal(goal: number): void {
  const safeGoal = Math.max(WATER_INCREMENT, goal);
  localStorage.setItem(WATER_GOAL_KEY, String(safeGoal));
  window.dispatchEvent(new Event("water-updated"));
}

export function addWaterIncrement(increment = getWaterStep()): number {
  const current = getWaterOunces();
  const next = current + Math.max(1, Number(increment) || 1);
  localStorage.setItem(WATER_KEY, String(next));
  window.dispatchEvent(new Event("water-updated"));
  return next;
}

export function undoWaterIncrement(increment = getWaterStep()): number {
  const current = getWaterOunces();
  const next = Math.max(current - Math.max(1, Number(increment) || 1), 0);
  localStorage.setItem(WATER_KEY, String(next));
  window.dispatchEvent(new Event("water-updated"));
  return next;
}

export function resetWater(): void {
  localStorage.setItem(WATER_KEY, "0");
  window.dispatchEvent(new Event("water-updated"));
}

export { WATER_INCREMENT };

export function getDailyLogs(): Record<string, DailyLog> {
  const stored = localStorage.getItem(DAILY_LOGS_KEY);
  return stored ? JSON.parse(stored) : {};
}

export function getDailyLog(date: string): DailyLog | null {
  return getDailyLogs()[date] ?? null;
}

export function saveDailyLog(entry: Omit<DailyLog, "date">, date = todayKey()) {
  const logs = getDailyLogs();
  logs[date] = { date, ...entry };
  localStorage.setItem(DAILY_LOGS_KEY, JSON.stringify(logs));
  window.dispatchEvent(new Event("daily-logs-updated"));
}
