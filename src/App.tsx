import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Activity,
  BarChart3,
  BookOpen,
  Camera,
  Clock,
  Coffee,
  Eye,
  LayoutDashboard,
  Pause,
  Play,
  Settings,
  SunMedium,
} from "lucide-react";
import "./App.css";
import { VisionMonitor } from "./VisionMonitor";
import { DashboardPage } from "./pages/DashboardPage";
import { TimerPage } from "./pages/TimerPage";
import { DisplayPage } from "./pages/DisplayPage";
import { StatsPage } from "./pages/StatsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { GuidePage } from "./pages/GuidePage";
import {
  DEFAULT_DISPLAY,
  DEFAULT_STATS,
  DEFAULT_TIMER,
  type AppStatus,
  type DisplaySettings,
  type DisplaySnapshot,
  type PageId,
  type RunningAppInfo,
  type StatsSnapshot,
  type TimerSettings,
  type TimerSnapshot,
} from "./types";
import { phaseLabel } from "./utils/format";

const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "stats", label: "Stats & Insights", icon: BarChart3 },
  { id: "timer", label: "Breaks & Timer", icon: Clock },
  { id: "display", label: "Display & Night Shift", icon: SunMedium },
  { id: "vision", label: "Eye & Posture", icon: Camera },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "guide", label: "User Guide", icon: BookOpen },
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
    subtitle: "Startup behavior, tray preferences, hotkeys, and appearance.",
  },
  guide: {
    title: "User Guide",
    subtitle: "Everything you need to get the most out of EyeGuard.",
  },
};

function App() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [timer, setTimer] = useState<TimerSnapshot>(DEFAULT_TIMER);
  const [display, setDisplay] = useState<DisplaySnapshot>(DEFAULT_DISPLAY);
  const [stats, setStats] = useState<StatsSnapshot>(DEFAULT_STATS);
  const [autostart, setAutostart] = useState(false);
  const [runningApps, setRunningApps] = useState<RunningAppInfo[]>([]);
  const [preBreakSecs, setPreBreakSecs] = useState<number | null>(null);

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
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("eyeguard-theme");
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("eyeguard-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("eyeguard-daily-goal", String(dailyGoal));
  }, [dailyGoal]);

  useEffect(() => {
    localStorage.setItem("eyeguard-custom-messages", JSON.stringify(customMessages));
  }, [customMessages]);

  useEffect(() => {
    invoke<AppStatus>("get_app_status")
      .then(setStatus)
      .catch(() =>
        setStatus({
          app_name: "EyeGuard",
          version: "0.1.0",
          platform: "web-preview",
          minimize_to_tray: true,
        }),
      );
    invoke<TimerSnapshot>("get_timer_state").then(setTimer).catch(() => {});
    invoke<DisplaySnapshot>("get_display_state").then(setDisplay).catch(() => {});
    invoke<StatsSnapshot>("get_stats_snapshot").then(setStats).catch(() => {});
    invoke<boolean>("get_autostart_enabled").then(setAutostart).catch(() => {});
    invoke<RunningAppInfo[]>("list_running_apps_with_icons")
      .then(setRunningApps)
      .catch(() => {});

    const unlistenTick = listen<TimerSnapshot>("timer-tick", (event) => {
      setTimer(event.payload);
      if (event.payload.phase === "break") setPreBreakSecs(null);
    });
    const unlistenWarn = listen<number>("pre-break-warning", (event) => {
      setPreBreakSecs(event.payload);
    });

    return () => {
      unlistenTick.then((fn) => fn());
      unlistenWarn.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    if (activePage === "stats" || activePage === "dashboard") {
      invoke<StatsSnapshot>("get_stats_snapshot").then(setStats).catch(() => {});
    }
  }, [activePage, timer.breaks_completed_today, timer.breaks_skipped_today]);

  const isPaused = timer.phase === "paused";
  const progressDeg = Math.round(
    ((timer.total_seconds - timer.remaining_seconds) / Math.max(1, timer.total_seconds)) * 360,
  );
  const meta = PAGE_META[activePage];

  const handleTogglePause = () => {
    invoke<TimerSnapshot>(isPaused ? "resume_timer" : "pause_timer", isPaused ? undefined : { minutes: 60 })
      .then(setTimer)
      .catch(() => {});
  };

  const handleBreakNow = () => {
    invoke<TimerSnapshot>("trigger_break_now").then(setTimer).catch(() => {});
  };

  const updateSetting = <K extends keyof TimerSettings>(key: K, value: TimerSettings[K]) => {
    const next = { ...timer.settings, [key]: value };
    setTimer((prev) => ({ ...prev, settings: next }));
    invoke<TimerSnapshot>("update_timer_settings", { settings: next })
      .then(setTimer)
      .catch(() => {});
  };

  const updateDisplay = <K extends keyof DisplaySettings>(key: K, value: DisplaySettings[K]) => {
    setDisplay((prev) => {
      const next = { ...prev.settings, [key]: value };
      invoke<DisplaySnapshot>("update_display_settings", { settings: next }).catch(() => {});
      return {
        ...prev,
        settings: next,
        active_kelvin: next.night_shift_enabled ? next.color_temp_kelvin : 6500,
      };
    });
  };

  const renderNavSection = (label: string, ids: PageId[]) => (
    <>
      <div className="nav-section-label">{label}</div>
      {NAV_ITEMS.filter((i) => ids.includes(i.id)).map(({ id, label: text, icon: Icon }) => (
        <button
          key={id}
          className={`nav-item ${activePage === id ? "active" : ""}`}
          onClick={() => setActivePage(id)}
        >
          <Icon size={17} />
          <span>{text}</span>
        </button>
      ))}
    </>
  );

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
          {renderNavSection("Overview", ["dashboard", "stats"])}
          {renderNavSection("Protection", ["timer", "display", "vision"])}
          {renderNavSection("App", ["settings", "guide"])}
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
              <DashboardPage
                timer={timer}
                display={display}
                dailyGoal={dailyGoal}
                progressDeg={progressDeg}
              />
            )}

            {activePage === "timer" && (
              <TimerPage
                timer={timer}
                setTimer={setTimer}
                updateSetting={updateSetting}
                dailyGoal={dailyGoal}
                setDailyGoal={setDailyGoal}
                runningApps={runningApps}
                setRunningApps={setRunningApps}
                customMessages={customMessages}
                setCustomMessages={setCustomMessages}
              />
            )}

            {activePage === "display" && (
              <DisplayPage
                display={display}
                setDisplay={setDisplay}
                updateDisplay={updateDisplay}
                onResetDisplay={() =>
                  invoke<DisplaySnapshot>("reset_display").then(setDisplay).catch(() => {})
                }
              />
            )}

            {activePage === "vision" && <VisionMonitor />}

            {activePage === "stats" && <StatsPage stats={stats} />}

            {activePage === "guide" && <GuidePage />}

            {activePage === "settings" && (
              <SettingsPage
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
                autostart={autostart}
                setAutostart={setAutostart}
                onResetAll={() => {
                  invoke<DisplaySnapshot>("reset_display").then(setDisplay).catch(() => {});
                  invoke<TimerSnapshot>("update_timer_settings", {
                    settings: DEFAULT_TIMER.settings,
                  })
                    .then(setTimer)
                    .catch(() => {});
                  setDailyGoal(12);
                  setCustomMessages([]);
                  setTheme("dark");
                }}
              />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
