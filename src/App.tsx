import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Activity,
  AppWindow,
  BarChart3,
  Camera,
  Clock,
  Coffee,
  Eye,
  LayoutDashboard,
  Pause,
  Play,
  Search,
  Settings,
  SunMedium,
} from "lucide-react";
import "./App.css";
import { VisionMonitor } from "./VisionMonitor";

type PageId =
  | "dashboard"
  | "timer"
  | "display"
  | "vision"
  | "stats"
  | "settings";

type TimerPhase =
  | "working"
  | "break"
  | "paused"
  | "auto_paused_idle"
  | "auto_paused_fullscreen";

interface TimerSettings {
  work_minutes: number;
  break_seconds: number;
  idle_timeout_seconds: number;
  auto_pause_idle: boolean;
  auto_pause_fullscreen: boolean;
  strict_mode: boolean;
  break_sound: boolean;
  excluded_apps: string[];
}

interface TimerSnapshot {
  phase: TimerPhase;
  remaining_seconds: number;
  total_seconds: number;
  pause_remaining_seconds: number | null;
  breaks_completed_today: number;
  breaks_skipped_today: number;
  settings: TimerSettings;
}

interface DisplaySettings {
  night_shift_enabled: boolean;
  color_temp_kelvin: number;
  brightness_percent: number;
  schedule_enabled: boolean;
  schedule_start_hour: number;
  schedule_end_hour: number;
}

interface DisplaySnapshot {
  settings: DisplaySettings;
  active_kelvin: number;
  gamma_supported: boolean;
  brightness_mode: string;
}

interface DailyStats {
  date: string;
  screen_seconds: number;
  breaks_completed: number;
  breaks_skipped: number;
}

interface StatsSnapshot {
  today: DailyStats;
  last_7_days: DailyStats[];
  current_streak: number;
  best_streak: number;
  total_breaks_completed: number;
}

interface RunningAppInfo {
  name: string;
  icon_data_url: string | null;
}

interface AppStatus {
  app_name: string;
  version: string;
  platform: string;
  minimize_to_tray: boolean;
}

const DEFAULT_STATS: StatsSnapshot = {
  today: { date: "", screen_seconds: 0, breaks_completed: 0, breaks_skipped: 0 },
  last_7_days: [],
  current_streak: 0,
  best_streak: 0,
  total_breaks_completed: 0,
};

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

const DEFAULT_DISPLAY: DisplaySnapshot = {
  settings: {
    night_shift_enabled: false,
    color_temp_kelvin: 4200,
    brightness_percent: 100,
    schedule_enabled: false,
    schedule_start_hour: 20,
    schedule_end_hour: 6,
  },
  active_kelvin: 6500,
  gamma_supported: true,
  brightness_mode: "Software Dimming (Gamma)",
};

const DEFAULT_SNAPSHOT: TimerSnapshot = {
  phase: "working",
  remaining_seconds: 1200,
  total_seconds: 1200,
  pause_remaining_seconds: null,
  breaks_completed_today: 0,
  breaks_skipped_today: 0,
  settings: {
    work_minutes: 20,
    break_seconds: 20,
    idle_timeout_seconds: 300,
    auto_pause_idle: true,
    auto_pause_fullscreen: true,
    strict_mode: false,
    break_sound: true,
    excluded_apps: [],
  },
};

const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "timer", label: "Breaks & Timer", icon: Clock },
  { id: "display", label: "Display & Night Shift", icon: SunMedium },
  { id: "vision", label: "Eye & Posture", icon: Camera },
  { id: "stats", label: "Stats & Insights", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

const PAGE_META: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Your daily screen eye-health overview and quick controls.",
  },
  timer: {
    title: "Breaks & Timer",
    subtitle: "Configure your 20-20-20 break cadence, overlays, and auto-pause rules.",
  },
  display: {
    title: "Display & Night Shift",
    subtitle: "Color temperature (gamma ramp) and brightness controls per monitor.",
  },
  vision: {
    title: "Eye & Posture Monitor",
    subtitle: "Optional local-only webcam analysis for blink rate, distance, and posture.",
  },
  stats: {
    title: "Stats & Insights",
    subtitle: "Track screen time, completed breaks, blink trends, and streaks.",
  },
  settings: {
    title: "Settings",
    subtitle: "Startup behavior, tray preferences, idle & fullscreen auto-pause.",
  },
};

function formatMMSS(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function phaseLabel(phase: TimerPhase): string {
  switch (phase) {
    case "working":
      return "Protection Active";
    case "break":
      return "On Eye Break";
    case "paused":
      return "Timer Paused";
    case "auto_paused_idle":
      return "Auto-Paused (Idle)";
    case "auto_paused_fullscreen":
      return "Auto-Paused (Fullscreen)";
  }
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="toggle-slider" />
    </label>
  );
}

function App() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [timer, setTimer] = useState<TimerSnapshot>(DEFAULT_SNAPSHOT);
  const [display, setDisplay] = useState<DisplaySnapshot>(DEFAULT_DISPLAY);
  const [stats, setStats] = useState<StatsSnapshot>(DEFAULT_STATS);
  const [autostart, setAutostart] = useState(false);
  const [dailyGoal, setDailyGoal] = useState<number>(() => {
    const saved = Number(localStorage.getItem("eyeguard-daily-goal"));
    return saved >= 1 ? saved : 12;
  });
  const [customMessages, setCustomMessages] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("eyeguard-custom-messages");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [newMessage, setNewMessage] = useState("");
  const [newExcludedApp, setNewExcludedApp] = useState("");
  const [runningApps, setRunningApps] = useState<RunningAppInfo[]>([]);
  const [appSearch, setAppSearch] = useState("");
  const [appPickerOpen, setAppPickerOpen] = useState(false);
  const [preBreakSecs, setPreBreakSecs] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem("eyeguard-daily-goal", String(dailyGoal));
  }, [dailyGoal]);

  useEffect(() => {
    localStorage.setItem(
      "eyeguard-custom-messages",
      JSON.stringify(customMessages),
    );
  }, [customMessages]);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("eyeguard-theme");
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("eyeguard-theme", theme);
  }, [theme]);

  useEffect(() => {
    invoke<AppStatus>("get_app_status")
      .then(setStatus)
      .catch(() => {
        setStatus({
          app_name: "EyeGuard",
          version: "0.1.0",
          platform: "web-preview",
          minimize_to_tray: true,
        });
      });

    invoke<TimerSnapshot>("get_timer_state")
      .then(setTimer)
      .catch(() => {});

    invoke<DisplaySnapshot>("get_display_state")
      .then(setDisplay)
      .catch(() => {});

    invoke<StatsSnapshot>("get_stats_snapshot")
      .then(setStats)
      .catch(() => {});

    invoke<boolean>("get_autostart_enabled")
      .then(setAutostart)
      .catch(() => {});

    invoke<RunningAppInfo[]>("list_running_apps_with_icons")
      .then(setRunningApps)
      .catch(() => {});

    const unlisten = listen<TimerSnapshot>("timer-tick", (event) => {
      setTimer(event.payload);
      if (event.payload.phase === "break") {
        setPreBreakSecs(null);
      }
    });

    const unlistenWarn = listen<number>("pre-break-warning", (event) => {
      setPreBreakSecs(event.payload);
    });

    return () => {
      unlisten.then((fn) => fn());
      unlistenWarn.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    if (activePage === "stats" || activePage === "dashboard") {
      invoke<StatsSnapshot>("get_stats_snapshot")
        .then(setStats)
        .catch(() => {});
    }
  }, [activePage, timer.breaks_completed_today, timer.breaks_skipped_today]);

  const isPaused = timer.phase === "paused";
  const progressDeg = Math.round(
    ((timer.total_seconds - timer.remaining_seconds) / Math.max(1, timer.total_seconds)) * 360,
  );
  const meta = PAGE_META[activePage];

  const handleTogglePause = () => {
    if (isPaused) {
      invoke<TimerSnapshot>("resume_timer").then(setTimer).catch(() => {});
    } else {
      invoke<TimerSnapshot>("pause_timer", { minutes: 60 }).then(setTimer).catch(() => {});
    }
  };

  const handleBreakNow = () => {
    invoke<TimerSnapshot>("trigger_break_now").then(setTimer).catch(() => {});
  };

  const updateSetting = <K extends keyof TimerSettings>(
    key: K,
    value: TimerSettings[K],
  ) => {
    const next = { ...timer.settings, [key]: value };
    setTimer((prev) => ({ ...prev, settings: next }));
    invoke<TimerSnapshot>("update_timer_settings", { settings: next })
      .then(setTimer)
      .catch(() => {});
  };

  const updateDisplay = <K extends keyof DisplaySettings>(
    key: K,
    value: DisplaySettings[K],
  ) => {
    const next = { ...display.settings, [key]: value };
    setDisplay((prev) => ({
      ...prev,
      settings: next,
      active_kelvin: next.night_shift_enabled ? next.color_temp_kelvin : 6500,
    }));
    invoke<DisplaySnapshot>("update_display_settings", { settings: next })
      .then(setDisplay)
      .catch(() => {});
  };

  const handleResetDisplay = () => {
    invoke<DisplaySnapshot>("reset_display").then(setDisplay).catch(() => {});
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Eye size={19} />
          </div>
          <div className="brand-text">
            <h1>{status?.app_name ?? "EyeGuard"}</h1>
            <span>Screen Eye Health</span>
          </div>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          <div className="nav-section-label">Overview</div>
          {NAV_ITEMS.filter((i) => i.id === "dashboard" || i.id === "stats").map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item ${activePage === id ? "active" : ""}`}
                onClick={() => setActivePage(id)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ),
          )}
          <div className="nav-section-label">Protection</div>
          {NAV_ITEMS.filter(
            (i) => i.id === "timer" || i.id === "display" || i.id === "vision",
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${activePage === id ? "active" : ""}`}
              onClick={() => setActivePage(id)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
          <div className="nav-section-label">App</div>
          {NAV_ITEMS.filter((i) => i.id === "settings").map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item ${activePage === id ? "active" : ""}`}
                onClick={() => setActivePage(id)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ),
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="status-pill">
            <span className="status-dot" />
            {phaseLabel(timer.phase)}
          </div>
          <a
            href="https://buymeacoffee.com/akshaytare"
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "6px 10px",
              borderRadius: 8,
              background: "rgba(251, 191, 36, 0.14)",
              color: "#fbbf24",
              fontSize: 12,
              fontWeight: 500,
              textDecoration: "none",
              marginTop: 2,
            }}
          >
            <Coffee size={13} />
            Buy me a coffee
          </a>
          <span>
            v{status?.version ?? "0.1.0"} · {status?.platform ?? "windows"}
          </span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h2>{meta.title}</h2>
            <p>{meta.subtitle}</p>
          </div>
          <div className="topbar-actions">
            <button className="btn" onClick={handleTogglePause}>
              {isPaused ? <Play size={15} /> : <Pause size={15} />}
              {isPaused ? "Resume" : "Pause 1h"}
            </button>
            <button className="btn btn-primary" onClick={handleBreakNow}>
              <Activity size={15} />
              Take Break Now
            </button>
          </div>
        </header>

        <section className="content">
          <div key={activePage} className="page-fade">
          {preBreakSecs !== null && (
            <div className="toast-banner">
              <span>Upcoming 20-20-20 eye break in {preBreakSecs} seconds…</span>
              <button className="btn" onClick={() => setPreBreakSecs(null)}>
                Dismiss
              </button>
            </div>
          )}
          {activePage === "dashboard" && (
            <div className="stack">
              <div className="card">
                <div className="timer-hero">
                  <div
                    className="timer-ring"
                    style={{
                      background: `conic-gradient(${
                        timer.phase === "break" ? "#34d399" : "var(--accent)"
                      } 0deg ${progressDeg}deg, var(--border) ${progressDeg}deg 360deg)`,
                    }}
                  >
                    <div className="timer-ring-inner">
                      {formatMMSS(timer.remaining_seconds)}
                    </div>
                  </div>
                  <div>
                    <span className="badge">{phaseLabel(timer.phase)}</span>
                    <h3 className="card-title" style={{ marginTop: 10, fontSize: 18 }}>
                      {timer.phase === "break"
                        ? "Look 20 feet away to relax your eyes"
                        : `Next 20-20-20 break in ${formatMMSS(timer.remaining_seconds)}`}
                    </h3>
                    <p className="card-subtitle">
                      {timer.phase === "auto_paused_idle"
                        ? "No keyboard/mouse activity detected. Timer will resume when you return."
                        : timer.phase === "auto_paused_fullscreen"
                          ? "Full-screen app or presentation detected. Timer is paused automatically."
                          : timer.phase === "paused" && timer.pause_remaining_seconds !== null
                            ? `Manually paused. Resumes automatically in ${formatMMSS(timer.pause_remaining_seconds)}.`
                            : "Live Rust timer with Windows idle & fullscreen auto-pause active."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid-3">
                <div className="card">
                  <p className="card-subtitle">Breaks Completed Today</p>
                  <div className="stat-value">
                    {timer.breaks_completed_today} / {dailyGoal}
                  </div>
                  <p className="card-subtitle">
                    {Math.min(
                      100,
                      Math.round((timer.breaks_completed_today / Math.max(1, dailyGoal)) * 100),
                    )}
                    % daily goal · Skipped: {timer.breaks_skipped_today}
                  </p>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (timer.breaks_completed_today / Math.max(1, dailyGoal)) * 100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="card">
                  <p className="card-subtitle">Cadence</p>
                  <div className="stat-value">
                    {timer.settings.work_minutes}m / {timer.settings.break_seconds}s
                  </div>
                  <p className="card-subtitle">Work interval / break duration</p>
                </div>
                <div className="card">
                  <p className="card-subtitle">Display Filter</p>
                  <div className="stat-value">{display.active_kelvin}K</div>
                  <p className="card-subtitle">
                    {display.settings.night_shift_enabled ? "Night Shift Active" : "Daylight"} ·{" "}
                    {display.settings.brightness_percent}% brightness
                  </p>
                </div>
              </div>
            </div>
          )}

          {activePage === "timer" && (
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
                      onClick={() => {
                        const next = { ...timer.settings, work_minutes: 20, break_seconds: 20 };
                        invoke<TimerSnapshot>("update_timer_settings", { settings: next })
                          .then(setTimer)
                          .catch(() => {});
                      }}
                    >
                      20-20-20
                    </button>
                    <button
                      className={`btn ${timer.settings.work_minutes === 25 && timer.settings.break_seconds === 300 ? "active" : ""}`}
                      onClick={() => {
                        const next = { ...timer.settings, work_minutes: 25, break_seconds: 300 };
                        invoke<TimerSnapshot>("update_timer_settings", { settings: next })
                          .then(setTimer)
                          .catch(() => {});
                      }}
                    >
                      Pomodoro 25/5
                    </button>
                    <button
                      className={`btn ${timer.settings.work_minutes === 50 && timer.settings.break_seconds === 600 ? "active" : ""}`}
                      onClick={() => {
                        const next = { ...timer.settings, work_minutes: 50, break_seconds: 600 };
                        invoke<TimerSnapshot>("update_timer_settings", { settings: next })
                          .then(setTimer)
                          .catch(() => {});
                      }}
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
                                if (!timer.settings.excluded_apps.includes(app.name)) {
                                  updateSetting("excluded_apps", [
                                    ...timer.settings.excluded_apps,
                                    app.name,
                                  ]);
                                }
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
                    placeholder="e.g. photoshop.exe"
                    value={newExcludedApp}
                    onChange={(e) => setNewExcludedApp(e.target.value)}
                    onKeyDown={(e) => {
                      const val = newExcludedApp.trim().toLowerCase();
                      if (e.key === "Enter" && val) {
                        if (!timer.settings.excluded_apps.includes(val)) {
                          updateSetting("excluded_apps", [...timer.settings.excluded_apps, val]);
                        }
                        setNewExcludedApp("");
                      }
                    }}
                  />
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      const val = newExcludedApp.trim().toLowerCase();
                      if (!val) return;
                      if (!timer.settings.excluded_apps.includes(val)) {
                        updateSetting("excluded_apps", [...timer.settings.excluded_apps, val]);
                      }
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
                    placeholder="e.g. Drink water, drop shoulders, unclench jaw..."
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
          )}

          {activePage === "display" && (
            <div className="stack">
              <div className="card stack">
                <div className="row" style={{ paddingTop: 0 }}>
                  <div>
                    <h3 className="card-title">Night Shift (Color Temperature)</h3>
                    <p className="card-subtitle">
                      Uses Windows SetDeviceGammaRamp with automatic backup & restore on Quit.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={display.settings.night_shift_enabled}
                    onChange={(e) => updateDisplay("night_shift_enabled", e.target.checked)}
                  />
                </div>
                <div className="row">
                  <span>Color Temperature ({display.settings.color_temp_kelvin}K)</span>
                  <input
                    className="kelvin-slider"
                    type="range"
                    min={2700}
                    max={6500}
                    step={100}
                    value={display.settings.color_temp_kelvin}
                    onChange={(e) =>
                      updateDisplay("color_temp_kelvin", Number(e.target.value))
                    }
                    style={{ width: 220 }}
                  />
                </div>
                <div className="row">
                  <span>Presets</span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      className="btn"
                      onClick={() => {
                        const next = {
                          ...display.settings,
                          night_shift_enabled: true,
                          color_temp_kelvin: 3200,
                        };
                        invoke<DisplaySnapshot>("update_display_settings", { settings: next })
                          .then(setDisplay)
                          .catch(() => {});
                      }}
                    >
                      Warm (3200K)
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        const next = {
                          ...display.settings,
                          night_shift_enabled: true,
                          color_temp_kelvin: 4200,
                        };
                        invoke<DisplaySnapshot>("update_display_settings", { settings: next })
                          .then(setDisplay)
                          .catch(() => {});
                      }}
                    >
                      Evening (4200K)
                    </button>
                    <button className="btn" onClick={handleResetDisplay}>
                      Reset (6500K)
                    </button>
                  </div>
                </div>
              </div>

              <div className="card stack">
                <div className="row" style={{ paddingTop: 0 }}>
                  <div>
                    <h3 className="card-title">Screen Brightness / Dimming</h3>
                    <p className="card-subtitle">{display.brightness_mode}</p>
                  </div>
                  <span className="badge">{display.settings.brightness_percent}%</span>
                </div>
                <div className="row">
                  <span>Brightness</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={display.settings.brightness_percent}
                    onChange={(e) =>
                      updateDisplay("brightness_percent", Number(e.target.value))
                    }
                    style={{ width: 220 }}
                  />
                </div>
              </div>
              <div className="card stack">
                <div className="row" style={{ paddingTop: 0 }}>
                  <div>
                    <h3 className="card-title">Night Shift Schedule</h3>
                    <p className="card-subtitle">
                      Automatically enable warm color temperature during evening hours.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={display.settings.schedule_enabled}
                    onChange={(e) => updateDisplay("schedule_enabled", e.target.checked)}
                  />
                </div>
                <div className="row">
                  <span>Start hour (0–23)</span>
                  <input
                    className="input-num"
                    type="number"
                    min={0}
                    max={23}
                    value={display.settings.schedule_start_hour}
                    onChange={(e) =>
                      updateDisplay("schedule_start_hour", Math.min(23, Math.max(0, Number(e.target.value) || 20)))
                    }
                  />
                </div>
                <div className="row">
                  <span>End hour (0–23)</span>
                  <input
                    className="input-num"
                    type="number"
                    min={0}
                    max={23}
                    value={display.settings.schedule_end_hour}
                    onChange={(e) =>
                      updateDisplay("schedule_end_hour", Math.min(23, Math.max(0, Number(e.target.value) || 6)))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {activePage === "vision" && <VisionMonitor />}

          {activePage === "stats" && (
            <div className="stack">
              <div className="grid-3">
                <div className="card">
                  <p className="card-subtitle">Today's Screen Time</p>
                  <div className="stat-value">
                    {formatDuration(stats.today.screen_seconds)}
                  </div>
                  <p className="card-subtitle">Active non-idle time</p>
                </div>
                <div className="card">
                  <p className="card-subtitle">Current Streak</p>
                  <div className="stat-value">{stats.current_streak} days</div>
                  <p className="card-subtitle">Best: {stats.best_streak} days</p>
                </div>
                <div className="card">
                  <p className="card-subtitle">Total Breaks Completed</p>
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
                          .then((csv) => {
                            const blob = new Blob([csv], { type: "text/csv" });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = "eyeguard-stats.csv";
                            a.click();
                            URL.revokeObjectURL(url);
                          })
                          .catch(() => {});
                      }}
                    >
                      Export CSV
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        invoke<string>("export_stats_json")
                          .then((json) => {
                            const blob = new Blob([json], {
                              type: "application/json",
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = "eyeguard-stats.json";
                            a.click();
                            URL.revokeObjectURL(url);
                          })
                          .catch(() => {});
                      }}
                    >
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
                  }}
                >
                  {stats.last_7_days.map((day) => {
                    const maxBreaks = Math.max(
                      1,
                      ...stats.last_7_days.map((d) => d.breaks_completed),
                    );
                    const pct = Math.max(
                      6,
                      Math.round((day.breaks_completed / maxBreaks) * 100),
                    );
                    return (
                      <div
                        key={day.date}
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
                                ? "linear-gradient(180deg, #38bdf8, #10b981)"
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
          )}

          {activePage === "settings" && (
            <div className="card stack">
              <div className="row">
                <div>
                  <div className="card-title">Appearance</div>
                  <p className="card-subtitle">Switch between calm dark mode and crisp light mode.</p>
                </div>
                <button
                  className="btn"
                  onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                >
                  {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
                </button>
              </div>
              <div className="row">
                <div>
                  <div className="card-title">Minimize to system tray</div>
                  <p className="card-subtitle">Closing the window keeps EyeGuard running in the tray.</p>
                </div>
                <span className="badge">Active</span>
              </div>
              <div className="row">
                <div>
                  <div className="card-title">Launch on Windows startup</div>
                  <p className="card-subtitle">
                    Automatically start EyeGuard in the system tray when you sign in.
                  </p>
                </div>
                <Toggle
                  checked={autostart}
                  onChange={(next) => {
                    setAutostart(next);
                    invoke<boolean>("set_autostart_enabled", { enabled: next })
                      .then(setAutostart)
                      .catch(() => {});
                  }}
                />
              </div>
              <div className="row">
                <div>
                  <div className="card-title">Global Hotkeys</div>
                  <p className="card-subtitle">
                    <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Alt</kbd>+<kbd className="kbd">B</kbd>{" "}
                    break now · <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Alt</kbd>+<kbd className="kbd">P</kbd>{" "}
                    pause 1 hour.
                  </p>
                </div>
                <span className="badge">Active</span>
              </div>
              <div className="row">
                <div>
                  <div className="card-title">Bundle identifier</div>
                  <p className="card-subtitle">Updated to com.eyeguard.desktop for cross-platform safety.</p>
                </div>
                <span className="badge">v0.1.0</span>
              </div>
              <div className="row">
                <div>
                  <div className="card-title">Support EyeGuard</div>
                  <p className="card-subtitle">
                    Enjoying EyeGuard? Support ongoing development on Buy Me a Coffee.
                  </p>
                </div>
                <a
                  href="https://buymeacoffee.com/akshaytare"
                  target="_blank"
                  rel="noreferrer"
                  className="btn"
                  style={{ textDecoration: "none" }}
                >
                  <Coffee size={15} />
                  Buy Me a Coffee
                </a>
              </div>
            </div>
          )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
