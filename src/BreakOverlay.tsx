import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Eye, SkipForward, Clock } from "lucide-react";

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

function playSoftChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.95);
  } catch {
    // Ignore audio errors when Web Audio is unavailable.
  }
}

/**
 * Built-in guided eye-care exercises rotated on each break.
 * User-defined reminders from `localStorage` ("eyeguard-custom-messages") are appended to this pool.
 */
const EXERCISES = [
  {
    title: "20-20-20 Distant Focus",
    tip: "Look at something 20 feet away and relax your eye muscles until the timer ends.",
  },
  {
    title: "Slow Blinking Reset",
    tip: "Close your eyes gently for 2 seconds, then open and blink slowly 5 times to re-hydrate.",
  },
  {
    title: "Palming Relaxation",
    tip: "Rub your palms together until warm, then cup them lightly over your closed eyes.",
  },
  {
    title: "Figure-8 Eye Track",
    tip: "Trace a slow, wide figure-8 in the air with your eyes to release strain.",
  },
];

export function BreakOverlay() {
  const [remaining, setRemaining] = useState(20);
  const [total, setTotal] = useState(20);
  const [completedCount, setCompletedCount] = useState(0);
  const [strictMode, setStrictMode] = useState(false);

  useEffect(() => {
    invoke<TimerSnapshot>("get_timer_state")
      .then((s) => {
        setRemaining(s.remaining_seconds);
        setTotal(Math.max(1, s.total_seconds));
        setCompletedCount(s.breaks_completed_today ?? 0);
        setStrictMode(Boolean(s.settings?.strict_mode));
        if (s.settings?.break_sound !== false) {
          playSoftChime();
        }
      })
      .catch(() => {});

    const unlisten = listen<TimerSnapshot>("timer-tick", (event) => {
      setRemaining(event.payload.remaining_seconds);
      setTotal(Math.max(1, event.payload.total_seconds));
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

  const exercise = useMemo(() => {
    let custom: string[] = [];
    try {
      const raw = localStorage.getItem("eyeguard-custom-messages");
      if (raw) custom = JSON.parse(raw);
    } catch {
      custom = [];
    }
    const pool = [
      ...EXERCISES,
      ...custom.map((tip) => ({ title: "Personal Reminder", tip })),
    ];
    return pool[completedCount % pool.length];
  }, [completedCount]);

  const progressDeg = Math.round(((total - remaining) / Math.max(1, total)) * 360);

  return (
    <div className="overlay-root">
      <div className="overlay-card">
        <div
          className="overlay-ring"
          style={{
            background: `conic-gradient(#34d399 0deg ${progressDeg}deg, rgba(255,255,255,0.12) ${progressDeg}deg 360deg)`,
          }}
        >
          <div className="overlay-ring-inner">
            <Eye size={28} color="#34d399" />
            <span>{remaining}s</span>
          </div>
        </div>
        <h1>{exercise.title}</h1>
        <p>{exercise.tip}</p>
        <div className="overlay-actions">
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
