import type { TimerPhase } from "../types";

/**
 * Formats seconds as `MM:SS` (for example, `125` -> `"02:05"`).
 * Used by the main countdown ring and pause status text.
 */
export function formatMMSS(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Formats seconds as `Xh MMm` (for example, `5400` -> `"1h 30m"`).
 * Used on the Stats & Insights page for daily screen time.
 */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/**
 * Converts an internal Rust `TimerPhase` value into a friendly label for the UI.
 */
export function phaseLabel(phase: TimerPhase): string {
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
