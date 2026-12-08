import { useState } from "react";
import { exportTrackerDataJson, getFoodItems, importFoodItemsJson } from "./store";

export default function Data() {
  const [importStatus, setImportStatus] = useState("");
  const [foodCount, setFoodCount] = useState(() => getFoodItems().length);
  const [requestText, setRequestText] = useState("");
  const [requests, setRequests] = useState<Array<{ id: string; text: string }>>(() => {
    try { return JSON.parse(localStorage.getItem("meal_tracker_feature_requests") || "[]"); } catch { return []; }
  });
  const [selectedRequests, setSelectedRequests] = useState<string[]>([]);
  const [expandedRequests, setExpandedRequests] = useState<string[]>([]);

  function saveRequests(next: Array<{ id: string; text: string }>) {
    setRequests(next);
    localStorage.setItem("meal_tracker_feature_requests", JSON.stringify(next));
  }

  function addRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = requestText.trim();
    if (!text) return;
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    saveRequests([{ id, text }, ...requests]);
    setRequestText("");
  }

  function handleExport() {
    const blob = new Blob([exportTrackerDataJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "meal-tracker-full-backup.json";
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
    <section className="data-page">
    <div className="data-grid">
      <div className="panel-copy compact">
        <p className="section-label">Data management</p>
        <h2>Full Data Backup</h2>
        <p>Export all {foodCount} saved foods, lists, dated calendar logs, planned meals, timeline entries, water settings, and other Macro Mate data. The JSON backup can be imported into TraqIt.</p>
      </div>

      <div className="data-actions">
        <button className="save-btn" onClick={handleExport}>
          Export Full Data JSON
        </button>

        <label className="import-btn">
          Import Food Items JSON
          <input type="file" accept="application/json,.json" onChange={handleImport} hidden />
        </label>

        {importStatus && <p className="status" role="status">{importStatus}</p>}
      </div>
    </div>
    <section className="feature-requests-panel">
      <div className="panel-copy compact">
        <p className="section-label">Product feedback</p>
        <h2>Feature Request</h2>
        <p>Add ideas here to keep a shared backlog for the development team.</p>
      </div>
      <form className="feature-request-form" onSubmit={addRequest}>
        <label className="wide-field">
          <span>Feature request</span>
          <textarea value={requestText} onChange={(event) => setRequestText(event.target.value)} rows={4} placeholder="Describe the feature you would like to see…" required />
        </label>
        <button className="save-btn" type="submit">Add Request</button>
      </form>
      <div className="feature-request-list">
        {requests.length === 0 && <p className="empty-copy">No feature requests yet.</p>}
        {requests.map((request) => {
          const expanded = expandedRequests.includes(request.id);
          return <article className="feature-request-item" key={request.id}>
            <label className="feature-request-check" aria-label="Select request for clearing">
              <input type="checkbox" checked={selectedRequests.includes(request.id)} onChange={(event) => setSelectedRequests((current) => event.target.checked ? [...current, request.id] : current.filter((id) => id !== request.id))} />
            </label>
            <div className={`feature-request-copy ${expanded ? "expanded" : ""}`}><p>{request.text}</p></div>
            <button className="feature-expand-link" type="button" onClick={() => setExpandedRequests((current) => expanded ? current.filter((id) => id !== request.id) : [...current, request.id])}>{expanded ? "Collapse" : "Expand"}</button>
          </article>;
        })}
      </div>
      <button className="secondary-btn clear-requests-btn" type="button" disabled={selectedRequests.length === 0} onClick={() => { saveRequests(requests.filter((request) => !selectedRequests.includes(request.id))); setSelectedRequests([]); setExpandedRequests([]); }}>Clear Selected</button>
    </section>
    </section>
  );
}
