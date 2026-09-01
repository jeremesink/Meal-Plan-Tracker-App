import { useState } from "react";

export default function Data() {
  const [importStatus, setImportStatus] = useState("");

  function handleExport() {
    const data = {
      foods: localStorage.getItem("meal_tracker_food_items"),
      dailyPlan: localStorage.getItem("meal_tracker_daily_plan"),
      timeline: localStorage.getItem("meal_tracker_timeline"),
      target: localStorage.getItem("meal_tracker_target_calories"),
      normalPlan: localStorage.getItem("meal_tracker_normal_plan_ids"),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "meal-tracker-backup.json";
    a.click();

    URL.revokeObjectURL(url);
  }

  function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        if (data.foods) localStorage.setItem("meal_tracker_food_items", data.foods);
        if (data.dailyPlan) localStorage.setItem("meal_tracker_daily_plan", data.dailyPlan);
        if (data.timeline) localStorage.setItem("meal_tracker_timeline", data.timeline);
        if (data.target) localStorage.setItem("meal_tracker_target_calories", data.target);
        if (data.normalPlan) localStorage.setItem("meal_tracker_normal_plan_ids", data.normalPlan);

        window.dispatchEvent(new Event("meal-plan-updated"));
        setImportStatus("Import successful!");
      } catch (err) {
        setImportStatus("Import failed: invalid file.");
      }
    };
    reader.readAsText(file);
  }

  return (
    <section className="data-grid">
      <div className="panel-copy compact">
        <p className="section-label">Data management</p>
        <h2>Export / Import</h2>
      </div>

      <div className="data-actions">
        <button className="save-btn" onClick={handleExport}>
          Export Data
        </button>

        <label className="import-btn">
          Import Data
          <input type="file" accept="application/json" onChange={handleImport} hidden />
        </label>

        {importStatus && <p className="status">{importStatus}</p>}
      </div>
    </section>
  );
}
