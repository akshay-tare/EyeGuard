import type { DisplaySnapshot, TimerSnapshot } from "../types";
import { formatMMSS, phaseLabel } from "../utils/format";

interface DashboardPageProps {
  timer: TimerSnapshot;
  display: DisplaySnapshot;
  dailyGoal: number;
  progressDeg: number;
}

/**
 * Main overview page displaying the live 20-20-20 countdown ring,
 * daily break goal progress bar, cadence summary, and active display filter.
 */
export function DashboardPage({
  timer,
  display,
  dailyGoal,
  progressDeg,
}: DashboardPageProps) {
  const goalPct = Math.min(
    100,
    Math.round((timer.breaks_completed_today / Math.max(1, dailyGoal)) * 100),
  );

  return (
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
            {goalPct}% daily goal · Skipped: {timer.breaks_skipped_today}
          </p>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${goalPct}%` }} />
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
  );
}
