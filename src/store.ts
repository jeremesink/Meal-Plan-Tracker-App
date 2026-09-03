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
const PLAN_KEY = "meal_tracker_daily_plan";
const TARGET_KEY = "meal_tracker_target_calories";
const NORMAL_PLAN_KEY = "meal_tracker_normal_plan";
const TIMELINE_KEY = "meal_tracker_timeline";
const FOOD_LOG_KEY = "meal_tracker_food_logs";
const WATER_KEY = "water_intake_ounces";
const WATER_GOAL_KEY = "water_goal_ounces";
const DEFAULT_WATER_GOAL = 80;
const WATER_INCREMENT = 8;
const DAILY_LOGS_KEY = "daily_logs";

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
  };
}

export function getFoodItems(): FoodItem[] {
  return readJson<Partial<FoodItem>[]>(FOOD_KEY, []).map(normalizeFoodItem);
}

export function addFoodItem(item: Omit<FoodItem, "id" | "createdAt">) {
  const nextItem: FoodItem = {
    ...item,
    id: createId(),
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(FOOD_KEY, JSON.stringify([...getFoodItems(), nextItem]));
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
        }
      : food
  );

  localStorage.setItem(FOOD_KEY, JSON.stringify(next));
  broadcast();
}

export function deleteFoodItem(foodId: string) {
  const next = getFoodItems().filter((food) => food.id !== foodId);

  localStorage.setItem(FOOD_KEY, JSON.stringify(next));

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

export function setWaterGoal(goal: number): void {
  const safeGoal = Math.max(WATER_INCREMENT, goal);
  localStorage.setItem(WATER_GOAL_KEY, String(safeGoal));
  window.dispatchEvent(new Event("water-updated"));
}

export function addWaterIncrement(): number {
  const current = getWaterOunces();
  const goal = getWaterGoal();
  const next = Math.min(current + WATER_INCREMENT, goal);
  localStorage.setItem(WATER_KEY, String(next));
  window.dispatchEvent(new Event("water-updated"));
  return next;
}

export function undoWaterIncrement(): number {
  const current = getWaterOunces();
  const next = Math.max(current - WATER_INCREMENT, 0);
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