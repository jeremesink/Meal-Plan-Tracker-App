import { useEffect, useMemo, useState } from "react";
import {
  getTimelineEntries,
  saveWeightEntry,
  saveCalorieEntry,
  type TimelineEntry,
} from "./store";

const width = 720;
const height = 320;
const padding = 44;

type ChartPoint = {
  x: number;
  y: number;
  value: number;
};

function pointDataFor(
  entries: TimelineEntry[],
  valueFor: (entry: TimelineEntry) => number | undefined
): ChartPoint[] {
  const values = entries
    .map(valueFor)
    .filter((value): value is number => typeof value === "number");
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const xStep = entries.length > 1 ? (width - padding * 2) / (entries.length - 1) : 0;

  return entries
    .map((entry, index) => {
      const value = valueFor(entry);
      if (typeof value !== "number") return null;

      return {
        x: padding + index * xStep,
        y: height - padding - ((value - min) / span) * (height - padding * 2),
        value,
      };
    })
    .filter((point): point is ChartPoint => Boolean(point));
}

function pointsFor(
  entries: TimelineEntry[],
  valueFor: (entry: TimelineEntry) => number | undefined
) {
  return pointDataFor(entries, valueFor)
    .map((point) => `${point.x},${point.y}`)
    .join(" ");
}

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${month}/${day}`;
}

export default function Timeline() {
  const [entries, setEntries] = useState<TimelineEntry[]>(getTimelineEntries);
  const [weight, setWeight] = useState("");
  const [weightDate, setWeightDate] = useState("");
  const [calories, setCalories] = useState("");
  const [calorieDate, setCalorieDate] = useState("");

  useEffect(() => {
    function handleUpdate() {
      setEntries(getTimelineEntries());
    }
    window.addEventListener("meal-plan-updated", handleUpdate);
    return () => window.removeEventListener("meal-plan-updated", handleUpdate);
  }, []);

  const chartEntries = useMemo(
    () =>
      entries.length
        ? entries
        : [{ date: new Date().toISOString().slice(0, 10), calories: 0 }],
    [entries]
  );

  const caloriePoints = pointsFor(chartEntries, (entry) => entry.calories);
  const weightPoints = pointsFor(chartEntries, (entry) => entry.weight);
  const calorieDots = pointDataFor(chartEntries, (entry) => entry.calories);
  const weightDots = pointDataFor(chartEntries, (entry) => entry.weight);

  function handleSubmitWeight(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextWeight = Number(weight);
    if (!nextWeight || !weightDate) return;
    saveWeightEntry(weightDate, nextWeight);
    setWeight("");
    setWeightDate("");
  }

  function handleSubmitCalories(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextCalories = Number(calories);
    if (!nextCalories || !calorieDate) return;
    saveCalorieEntry(calorieDate, nextCalories);
    setCalories("");
    setCalorieDate("");
  }

  return (
    <section className="timeline-grid">
      <div className="timeline-panel glider">
        <div className="panel-copy compact">
          <p className="section-label">Daily trend</p>
          <h2>Calories and weight</h2>
        </div>

        <div className="chart-shell">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Calorie and weight timeline">
            <path className="chart-grid-line" d={`M${padding} ${padding}H${width - padding}`} />
            <path className="chart-grid-line" d={`M${padding} ${height / 2}H${width - padding}`} />
            <path className="chart-grid-line" d={`M${padding} ${height - padding}H${width - padding}`} />
            <polyline className="calorie-line" points={caloriePoints} />
            <polyline className="weight-line" points={weightPoints} />
            {calorieDots.map((point) => (
              <circle
                className="calorie-point"
                cx={point.x}
                cy={point.y}
                key={`calorie-${point.x}-${point.value}`}
                r="6"
              />
            ))}
            {weightDots.map((point) => (
              <circle
                className="weight-point"
                cx={point.x}
                cy={point.y}
                key={`weight-${point.x}-${point.value}`}
                r="6"
              />
            ))}
            {chartEntries.map((entry, index) => {
              const xStep =
                chartEntries.length > 1 ? (width - padding * 2) / (chartEntries.length - 1) : 0;
              const x = padding + index * xStep;
              return (
                <text key={entry.date} x={x} y={height - 12} textAnchor="middle">
                  {shortDate(entry.date)}
                </text>
              );
            })}
          </svg>
        </div>

        <div className="chart-legend">
          <span><i className="calorie-dot" />Calories</span>
          <span><i className="weight-dot" />Weight</span>
        </div>
      </div>

      {/* Weight form */}
      <form className="weight-panel glider slow" onSubmit={handleSubmitWeight}>
        <div className="panel-copy compact">
          <p className="section-label">Add weight</p>
          <h2>Log weight</h2>
        </div>
        <label>
          <span>Date</span>
          <input
            type="date"
            value={weightDate}
            onChange={(e) => setWeightDate(e.currentTarget.value)}
          />
        </label>
        <label>
          <span>Weight</span>
          <input
            value={weight}
            type="number"
            min="0"
            step="0.1"
            inputMode="decimal"
            onChange={(e) => setWeight(e.currentTarget.value)}
            placeholder="184.5"
          />
        </label>
        <button className="save-btn" type="submit">Submit</button>
      </form>

      {/* Calories form */}
      <form className="calorie-panel glider slow" onSubmit={handleSubmitCalories}>
        <div className="panel-copy compact">
          <p className="section-label">Add calories</p>
          <h2>Log calories</h2>
        </div>
        <label>
          <span>Date</span>
          <input
            type="date"
            value={calorieDate}
            onChange={(e) => setCalorieDate(e.currentTarget.value)}
          />
        </label>
        <label>
          <span>Calories</span>
          <input
            value={calories}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            onChange={(e) => setCalories(e.currentTarget.value)}
            placeholder="2200"
          />
        </label>
        <button className="save-btn" type="submit">Submit</button>
      </form>
    </section>
  );
}
