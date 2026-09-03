import { useMemo, useState, useEffect } from "react";
import { getDailyLogs, type DailyLog } from "./store";

function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const startPad = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array(startPad).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

export default function Calendar() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [logs, setLogs] = useState<Record<string, DailyLog>>(getDailyLogs);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    function refresh() {
      setLogs(getDailyLogs());
    }
    window.addEventListener("daily-logs-updated", refresh);
    return () => window.removeEventListener("daily-logs-updated", refresh);
  }, []);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  function dateKey(day: number) {
    return `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function changeMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const selectedLog = selectedDate ? logs[selectedDate] : null;

  return (
    <section className="calendar-page glider">
      <div className="calendar-header">
        <button onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
        <h2>{new Date(viewYear, viewMonth).toLocaleString("default", { month: "long", year: "numeric" })}</h2>
        <button onClick={() => changeMonth(1)} aria-label="Next month">›</button>
      </div>

      <div className="calendar-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="calendar-dow">{d}</div>
        ))}

        {cells.map((day, i) => {
          if (day === null) return <div key={i} className="calendar-cell empty" />;
          const key = dateKey(day);
          const hasLog = Boolean(logs[key]);
          return (
            <button
              key={i}
              className={`calendar-cell ${hasLog ? "has-log" : ""} ${selectedDate === key ? "selected" : ""}`}
              onClick={() => setSelectedDate(key)}
            >
              {day}
              {hasLog && <span className="log-dot" />}
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="day-detail">
          <h3>{selectedDate}</h3>
          {!selectedLog && <p className="empty-copy">No log saved for this day.</p>}
          {selectedLog && (
            <>
              <p>{selectedLog.totals.calories} cal · P {selectedLog.totals.protein}g · C {selectedLog.totals.carbs}g · F {selectedLog.totals.fat}g</p>
              <p>Water: {selectedLog.water} / {selectedLog.waterGoal} oz</p>
              <ul>
                {selectedLog.meals.map((meal, idx) => (
                  <li key={idx}>{meal.name} — {meal.calories} cal</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}