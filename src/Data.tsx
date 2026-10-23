import { useState } from "react";
import { exportFoodItemsJson, getFoodItems, importFoodItemsJson } from "./store";

export default function Data() {
  const [importStatus, setImportStatus] = useState("");
  const [foodCount, setFoodCount] = useState(() => getFoodItems().length);

  function handleExport() {
    const blob = new Blob([exportFoodItemsJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "meal-tracker-food-items.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const added = importFoodItemsJson(String(reader.result ?? ""));
        setFoodCount(getFoodItems().length);
        setImportStatus(`${added} food item${added === 1 ? "" : "s"} restored. Existing foods and logs were kept.`);
      } catch {
        setImportStatus("Import failed. Choose a valid meal-tracker food JSON file.");
      }
      input.value = "";
    };
    reader.readAsText(file);
  }

  return (
    <section className="data-grid">
      <div className="panel-copy compact">
        <p className="section-label">Data management</p>
        <h2>Food Library Backup</h2>
        <p>Export all {foodCount} saved food items to JSON. Import restores missing items and keeps current foods and logs.</p>
      </div>

      <div className="data-actions">
        <button className="save-btn" onClick={handleExport}>
          Export Food Items JSON
        </button>

        <label className="import-btn">
          Import Food Items JSON
          <input type="file" accept="application/json,.json" onChange={handleImport} hidden />
        </label>

        {importStatus && <p className="status" role="status">{importStatus}</p>}
      </div>
    </section>
  );
}
