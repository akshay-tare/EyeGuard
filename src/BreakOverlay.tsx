import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Activity,
  Armchair,
  Clock,
  Droplets,
  Eye,
  MonitorOff,
  SkipForward,
  Sparkles,
  Wind,
} from "lucide-react";
import { HEALTH_TIPS, type HealthTip, type TipCategory } from "./data/healthTips";
import { formatMMSS } from "./utils/format";

interface TimerSnapshot {
  phase: string;
  remaining_seconds: number;
  total_seconds: number;
  breaks_completed_today?: number;
  settings?: {
    strict_mode?: boolean;
    break_sound?: boolean;
  };
}

function getCategoryIcon(category: TipCategory | "Personal") {
  switch (category) {
    case "Eye Care":
      return Eye;
    case "Posture":
      return Armchair;
    case "Hydration":
      return Droplets;
    case "Breathing":
      return Wind;
    case "Stretch":
      return Activity;
    case "Personal":
      return Sparkles;
  }
}

function playSoftChime() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const playTone = (freq: number, delay: number, peak: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(peak, now + delay + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.05);
    };
    // Minimal calming two-note harmonic bell (C5-ish fifth).
    playTone(528, 0, 0.06, 0.9);
    playTone(792, 0.14, 0.035, 1.1);
  } catch {
    // Ignore audio errors when Web Audio is unavailable.
  }
}

/**
 * Full-screen break overlay spawned across all connected monitors during a break.
 * Rotates through the predefined `HEALTH_TIPS` library and any custom user reminders.
 */
export function BreakOverlay() {
  const [remaining, setRemaining] = useState(20);
  const [total, setTotal] = useState(20);
  const [completedCount, setCompletedCount] = useState(0);
  const [tipOffset, setTipOffset] = useState(0);
  const [strictMode, setStrictMode] = useState(false);

  useEffect(() => {
    invoke<TimerSnapshot>("get_timer_state")
      .then((s) => {
        if (s.phase === "break") {
          setRemaining(s.remaining_seconds);
          setTotal(Math.max(1, s.total_seconds));
        }
        setCompletedCount(s.breaks_completed_today ?? 0);
        setStrictMode(Boolean(s.settings?.strict_mode));
        if (s.settings?.break_sound !== false && s.phase === "break") {
          playSoftChime();
        }
      })
      .catch(() => {});

    const unlisten = listen<TimerSnapshot>("timer-tick", (event) => {
      if (event.payload.phase === "break") {
        setRemaining(event.payload.remaining_seconds);
        setTotal(Math.max(1, event.payload.total_seconds));
      }
      if (typeof event.payload.breaks_completed_today === "number") {
        setCompletedCount(event.payload.breaks_completed_today);
      }
      if (event.payload.settings) {
        setStrictMode(Boolean(event.payload.settings.strict_mode));
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  const currentTip = useMemo(() => {
    let custom: string[] = [];
    try {
      const raw = localStorage.getItem("eyeguard-custom-messages");
      if (raw) custom = JSON.parse(raw);
    } catch {
      custom = [];
    }

    const pool: (HealthTip | { category: "Personal"; title: string; tip: string; accent: string })[] = [
      ...HEALTH_TIPS,
      ...custom.map((tip) => ({
        category: "Personal" as const,
        title: "Personal Reminder",
        tip,
        accent: "#fbbf24",
      })),
    ];

    return pool[(completedCount + tipOffset) % pool.length];
  }, [completedCount, tipOffset]);

  const Icon = getCategoryIcon(currentTip.category);
  const progressDeg = Math.round(((total - remaining) / Math.max(1, total)) * 360);

  return (
    <div className="overlay-root" style={{ position: "relative" }}>
      <span
        className="badge"
        style={{
          position: "fixed",
          top: 28,
          left: 28,
          background: "rgba(21, 30, 40, 0.65)",
          backdropFilter: "blur(10px)",
          color: "var(--text-muted)",
          borderColor: "var(--border)",
        }}
      >
        Tip {((completedCount + tipOffset) % HEALTH_TIPS.length) + 1} / {HEALTH_TIPS.length}
      </span>
      <button
        className="btn"
        style={{
          position: "fixed",
          top: 24,
          right: 28,
          background: "rgba(21, 30, 40, 0.7)",
          backdropFilter: "blur(10px)",
          zIndex: 10,
        }}
        onClick={() => invoke("turn_off_monitors").catch(() => {})}
        title="Turn off monitors (move mouse or press any key to wake)"
      >
        <MonitorOff size={15} />
        Screen Off
      </button>
      <div className="overlay-card">
        <div
          className="badge"
          style={{
            marginBottom: 20,
            color: currentTip.accent,
            borderColor: `${currentTip.accent}55`,
            background: `${currentTip.accent}1f`,
          }}
        >
          <Icon size={13} />
          {currentTip.category}
        </div>
        <div
          className="overlay-ring"
          style={{
            background: `conic-gradient(${currentTip.accent} 0deg ${progressDeg}deg, rgba(255,255,255,0.12) ${progressDeg}deg 360deg)`,
          }}
        >
          <div className="overlay-ring-inner">
            <Icon size={28} color={currentTip.accent} />
            <span>{remaining >= 60 ? formatMMSS(remaining) : `${remaining}s`}</span>
          </div>
        </div>
        <div key={currentTip.title} className="tip-fade">
          <h1>{currentTip.title}</h1>
          <p style={{ marginBottom: 10 }}>{currentTip.tip}</p>
        </div>
        <p style={{ fontSize: 13, marginBottom: 18, opacity: 0.75 }}>
          Break ends in{" "}
          <strong>
            {remaining >= 60 ? formatMMSS(remaining) : `${remaining}s`}
          </strong>
        </p>
        <div className="segmented" style={{ marginBottom: 22, flexWrap: "wrap", justifyContent: "center" }}>
          {[
            { label: "-5m", secs: -300 },
            { label: "-1m", secs: -60 },
            { label: "+1m", secs: 60 },
            { label: "+2m", secs: 120 },
            { label: "+5m", secs: 300 },
            { label: "+10m", secs: 600 },
          ].map((opt) => (
            <button
              key={opt.secs}
              className="btn"
              disabled={opt.secs < 0 && remaining <= 20}
              style={{
                padding: "5px 10px",
                fontSize: 12,
                opacity: opt.secs < 0 && remaining <= 20 ? 0.4 : 1,
              }}
              onClick={() => invoke("extend_break", { seconds: opt.secs })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="overlay-actions">
          <button
            className="btn"
            onClick={() => setTipOffset((n) => n + 1)}
          >
            Next Tip
          </button>
          {!strictMode && (
            <button
              className="btn"
              onClick={() => invoke("snooze_break", { seconds: 120 })}
            >
              <Clock size={15} />
              Snooze +2m
            </button>
          )}
          {!strictMode ? (
            <button
              className="btn btn-primary"
              onClick={() => invoke("skip_break")}
            >
              <SkipForward size={15} />
              Skip Break
            </button>
          ) : (
            <span className="badge">Strict Mode — Relax until timer completes</span>
          )}
        </div>
      </div>
    </div>
  );
}
