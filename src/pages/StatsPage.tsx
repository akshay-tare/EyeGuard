import { invoke } from "@tauri-apps/api/core";
import { Download, Flame, Timer, Trophy } from "lucide-react";
import type { StatsSnapshot } from "../types";
import { formatDuration } from "../utils/format";

interface StatsPageProps {
  stats: StatsSnapshot;
}

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Stats & Insights page showing today's active screen time, break streaks,
 * a 7-day bar chart of completed breaks, and CSV/JSON export actions.
 */
export function StatsPage({ stats }: StatsPageProps) {
  const maxBreaks = Math.max(
    1,
    ...stats.last_7_days.map((d) => d.breaks_completed),
  );

  return (
    <div className="stack">
      <div className="grid-3">
        <div className="card">
          <p className="card-subtitle" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Timer size={14} color="var(--accent)" />
            Today's Screen Time
          </p>
          <div className="stat-value">
            {formatDuration(stats.today.screen_seconds)}
          </div>
          <p className="card-subtitle">Active non-idle time</p>
        </div>
        <div className="card">
          <p className="card-subtitle" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Flame size={14} color="var(--warning)" />
            Current Streak
          </p>
          <div className="stat-value">{stats.current_streak} days</div>
          <p className="card-subtitle">Best: {stats.best_streak} days</p>
        </div>
        <div className="card">
          <p className="card-subtitle" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Trophy size={14} color="var(--success)" />
            Total Breaks Completed
          </p>
          <div className="stat-value">{stats.total_breaks_completed}</div>
          <p className="card-subtitle">Saved locally in app data</p>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title">Last 7 Days — Breaks Completed</h3>
            <p className="card-subtitle">
              Daily count of completed 20-20-20 breaks.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn"
              onClick={() => {
                invoke<string>("export_stats_csv")
                  .then((csv) => downloadText(csv, "eyeguard-stats.csv", "text/csv"))
                  .catch(() => {});
              }}
            >
              <Download size={14} />
              Export CSV
            </button>
            <button
              className="btn"
              onClick={() => {
                invoke<string>("export_stats_json")
                  .then((json) =>
                    downloadText(json, "eyeguard-stats.json", "application/json"),
                  )
                  .catch(() => {});
              }}
            >
              <Download size={14} />
              Export JSON
            </button>
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gap: 12,
            alignItems: "end",
            height: 150,
            marginTop: 14,
          }}
        >
          {stats.last_7_days.map((day) => {
            const pct = Math.max(
              6,
              Math.round((day.breaks_completed / maxBreaks) * 100),
            );
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.breaks_completed} breaks`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  height: "100%",
                  justifyContent: "flex-end",
                }}
              >
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {day.breaks_completed}
                </span>
                <div
                  style={{
                    width: "100%",
                    maxWidth: 42,
                    height: `${pct}%`,
                    borderRadius: "8px 8px 4px 4px",
                    background:
                      day.breaks_completed > 0
                        ? "linear-gradient(180deg, #0284c7, #059669)"
                        : "var(--border)",
                  }}
                />
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {day.date.slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
