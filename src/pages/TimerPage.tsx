import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AppWindow, Search } from "lucide-react";
import { Toggle } from "../components/Toggle";
import type { RunningAppInfo, TimerSettings, TimerSnapshot } from "../types";

interface TimerPageProps {
  timer: TimerSnapshot;
  setTimer: React.Dispatch<React.SetStateAction<TimerSnapshot>>;
  updateSetting: <K extends keyof TimerSettings>(
    key: K,
    value: TimerSettings[K],
  ) => void;
  dailyGoal: number;
  setDailyGoal: React.Dispatch<React.SetStateAction<number>>;
  runningApps: RunningAppInfo[];
  setRunningApps: React.Dispatch<React.SetStateAction<RunningAppInfo[]>>;
  customMessages: string[];
  setCustomMessages: React.Dispatch<React.SetStateAction<string[]>>;
}

/**
 * Breaks & Timer configuration page organized into three cards:
 * 1) Schedule & Presets (20-20-20, Pomodoro, Deep Work)
 * 2) Break Behavior & Audio (auto-pause, Strict Mode, chime)
 * 3) Exclusions & Custom Reminders (searchable app picker with real Windows icons)
 */
export function TimerPage({
  timer,
  setTimer,
  updateSetting,
  dailyGoal,
  setDailyGoal,
  runningApps,
  setRunningApps,
  customMessages,
  setCustomMessages,
}: TimerPageProps) {
  const [appSearch, setAppSearch] = useState("");
  const [appPickerOpen, setAppPickerOpen] = useState(false);
  const [newExcludedApp, setNewExcludedApp] = useState("");
  const [newMessage, setNewMessage] = useState("");

  const applyPreset = (workMinutes: number, breakSeconds: number) => {
    const next = { ...timer.settings, work_minutes: workMinutes, break_seconds: breakSeconds };
    invoke<TimerSnapshot>("update_timer_settings", { settings: next })
      .then(setTimer)
      .catch(() => {});
  };

  const addExcludedApp = (raw: string) => {
    const val = raw.trim().toLowerCase();
    if (!val) return;
    if (!timer.settings.excluded_apps.includes(val)) {
      updateSetting("excluded_apps", [...timer.settings.excluded_apps, val]);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title">Schedule & Presets</h3>
            <p className="card-subtitle">
              Changes apply immediately to the running Rust timer engine.
            </p>
          </div>
          <div className="segmented">
            <button
              className={`btn ${timer.settings.work_minutes === 20 && timer.settings.break_seconds === 20 ? "active" : ""}`}
              onClick={() => applyPreset(20, 20)}
            >
              20-20-20
            </button>
            <button
              className={`btn ${timer.settings.work_minutes === 25 && timer.settings.break_seconds === 300 ? "active" : ""}`}
              onClick={() => applyPreset(25, 300)}
            >
              Pomodoro 25/5
            </button>
            <button
              className={`btn ${timer.settings.work_minutes === 50 && timer.settings.break_seconds === 600 ? "active" : ""}`}
              onClick={() => applyPreset(50, 600)}
            >
              Deep Work 50/10
            </button>
          </div>
        </div>
        <div className="grid-3" style={{ marginTop: 14 }}>
          <div>
            <p className="card-subtitle" style={{ marginBottom: 6 }}>
              Work interval (min)
            </p>
            <input
              className="input-num"
              style={{ width: "100%" }}
              type="number"
              min={1}
              max={120}
              value={timer.settings.work_minutes}
              onChange={(e) =>
                updateSetting("work_minutes", Math.max(1, Number(e.target.value) || 20))
              }
            />
          </div>
          <div>
            <p className="card-subtitle" style={{ marginBottom: 6 }}>
              Break duration (sec)
            </p>
            <input
              className="input-num"
              style={{ width: "100%" }}
              type="number"
              min={5}
              max={600}
              value={timer.settings.break_seconds}
              onChange={(e) =>
                updateSetting("break_seconds", Math.max(5, Number(e.target.value) || 20))
              }
            />
          </div>
          <div>
            <p className="card-subtitle" style={{ marginBottom: 6 }}>
              Daily break goal
            </p>
            <input
              className="input-num"
              style={{ width: "100%" }}
              type="number"
              min={1}
              max={60}
              value={dailyGoal}
              onChange={(e) =>
                setDailyGoal(Math.max(1, Math.min(60, Number(e.target.value) || 12)))
              }
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 4 }}>
          Break Behavior & Audio
        </h3>
        <div className="row">
          <div>
            <div>Auto-pause when idle</div>
            <p className="card-subtitle">Pause countdown after no keyboard/mouse activity.</p>
          </div>
          <Toggle
            checked={timer.settings.auto_pause_idle}
            onChange={(next) => updateSetting("auto_pause_idle", next)}
          />
        </div>
        <div className="row">
          <span>Idle auto-pause timeout (seconds)</span>
          <input
            className="input-num"
            type="number"
            min={30}
            max={3600}
            value={timer.settings.idle_timeout_seconds}
            onChange={(e) =>
              updateSetting(
                "idle_timeout_seconds",
                Math.max(30, Number(e.target.value) || 300),
              )
            }
          />
        </div>
        <div className="row">
          <div>
            <div>Auto-pause during fullscreen apps</div>
            <p className="card-subtitle">Games, movies, and presentations stay uninterrupted.</p>
          </div>
          <Toggle
            checked={timer.settings.auto_pause_fullscreen}
            onChange={(next) => updateSetting("auto_pause_fullscreen", next)}
          />
        </div>
        <div className="row">
          <div>
            <div>Strict Mode</div>
            <p className="card-subtitle">Hide Skip & Snooze buttons until the break completes.</p>
          </div>
          <Toggle
            checked={timer.settings.strict_mode}
            onChange={(next) => updateSetting("strict_mode", next)}
          />
        </div>
        <div className="row">
          <div>
            <div>Gentle break chime</div>
            <p className="card-subtitle">Play a soft 528 Hz tone when a break starts.</p>
          </div>
          <Toggle
            checked={timer.settings.break_sound}
            onChange={(next) => updateSetting("break_sound", next)}
          />
        </div>
      </div>

      <div className="card stack">
        <h3 className="card-title">Exclusions & Custom Reminders</h3>
        <div className="row" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
          <span>Excluded apps (select a running app or type .exe)</span>
          <div style={{ display: "flex", gap: 8, position: "relative" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                  pointerEvents: "none",
                }}
              />
              <input
                className="input-num"
                style={{ width: "100%", paddingLeft: 32 }}
                type="text"
                placeholder="Search running apps…"
                value={appSearch}
                onFocus={() => setAppPickerOpen(true)}
                onChange={(e) => {
                  setAppSearch(e.target.value);
                  setAppPickerOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setAppPickerOpen(false);
                }}
              />
              {appPickerOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    left: 0,
                    right: 0,
                    maxHeight: 210,
                    overflowY: "auto",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 12,
                    padding: 6,
                    zIndex: 40,
                    boxShadow: "0 16px 36px rgba(0,0,0,0.35)",
                  }}
                >
                  {runningApps
                    .filter((a) =>
                      a.name.toLowerCase().includes(appSearch.trim().toLowerCase()),
                    )
                    .map((app) => (
                      <button
                        key={app.name}
                        type="button"
                        className="nav-item"
                        style={{ padding: "7px 10px", fontSize: 12.5 }}
                        onClick={() => {
                          addExcludedApp(app.name);
                          setAppSearch("");
                          setAppPickerOpen(false);
                        }}
                      >
                        {app.icon_data_url ? (
                          <img
                            src={app.icon_data_url}
                            alt=""
                            width={16}
                            height={16}
                            style={{ borderRadius: 3, flexShrink: 0 }}
                          />
                        ) : (
                          <AppWindow
                            size={14}
                            style={{ color: "var(--accent)", flexShrink: 0 }}
                          />
                        )}
                        <span>{app.name}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
            <button
              className="btn"
              onClick={() => {
                invoke<RunningAppInfo[]>("list_running_apps_with_icons")
                  .then(setRunningApps)
                  .catch(() => {});
                setAppPickerOpen((open) => !open);
              }}
            >
              {appPickerOpen ? "Close" : "Refresh"}
            </button>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="input-num"
              style={{ flex: 1, width: "auto" }}
              type="text"
              placeholder="Or type .exe manually (e.g. photoshop.exe)"
              value={newExcludedApp}
              onChange={(e) => setNewExcludedApp(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newExcludedApp.trim()) {
                  addExcludedApp(newExcludedApp);
                  setNewExcludedApp("");
                }
              }}
            />
            <button
              className="btn btn-primary"
              onClick={() => {
                addExcludedApp(newExcludedApp);
                setNewExcludedApp("");
              }}
            >
              Add
            </button>
          </div>
          {timer.settings.excluded_apps.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {timer.settings.excluded_apps.map((appName) => {
                const found = runningApps.find((r) => r.name === appName);
                return (
                  <span
                    key={appName}
                    className="badge"
                    style={{ cursor: "pointer" }}
                    title="Click to remove"
                    onClick={() =>
                      updateSetting(
                        "excluded_apps",
                        timer.settings.excluded_apps.filter((a) => a !== appName),
                      )
                    }
                  >
                    {found?.icon_data_url ? (
                      <img
                        src={found.icon_data_url}
                        alt=""
                        width={13}
                        height={13}
                        style={{ borderRadius: 2 }}
                      />
                    ) : (
                      <AppWindow size={12} />
                    )}
                    {appName} ×
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="row" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
          <span>Custom break reminders (rotated on overlay)</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="input-num"
              style={{ flex: 1, width: "auto" }}
              type="text"
              placeholder="e.g. Drink water, drop shoulders, unclench jaw…"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newMessage.trim()) {
                  setCustomMessages((prev) => [...prev, newMessage.trim()]);
                  setNewMessage("");
                }
              }}
            />
            <button
              className="btn btn-primary"
              onClick={() => {
                if (!newMessage.trim()) return;
                setCustomMessages((prev) => [...prev, newMessage.trim()]);
                setNewMessage("");
              }}
            >
              Add
            </button>
          </div>
          {customMessages.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {customMessages.map((msg, idx) => (
                <span
                  key={`${msg}-${idx}`}
                  className="badge"
                  style={{ cursor: "pointer" }}
                  title="Click to remove"
                  onClick={() =>
                    setCustomMessages((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  {msg} ×
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
