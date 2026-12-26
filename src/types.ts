/**
 * Shared TypeScript types and default state values for the EyeGuard frontend.
 * These shapes mirror the Rust structs serialized by Tauri commands in `src-tauri/src/`.
 */

/** Sidebar page identifiers used for client-side navigation in `App.tsx`. */
export type PageId =
  | "dashboard"
  | "timer"
  | "display"
  | "vision"
  | "stats"
  | "settings"
  | "guide";

export type TimerPhase =
  | "working"
  | "break"
  | "paused"
  | "auto_paused_idle"
  | "auto_paused_fullscreen";

export interface TimerSettings {
  work_minutes: number;
  break_seconds: number;
  idle_timeout_seconds: number;
  auto_pause_idle: boolean;
  auto_pause_fullscreen: boolean;
  strict_mode: boolean;
  break_sound: boolean;
  excluded_apps: string[];
}

export interface TimerSnapshot {
  phase: TimerPhase;
  remaining_seconds: number;
  total_seconds: number;
  pause_remaining_seconds: number | null;
  breaks_completed_today: number;
  breaks_skipped_today: number;
  settings: TimerSettings;
}

export interface DisplaySettings {
  night_shift_enabled: boolean;
  color_temp_kelvin: number;
  brightness_percent: number;
  schedule_enabled: boolean;
  schedule_start_hour: number;
  schedule_end_hour: number;
  red_balance: number;
  green_balance: number;
  blue_balance: number;
  gamma_curve: number;
}

export interface DisplaySnapshot {
  settings: DisplaySettings;
  active_kelvin: number;
  gamma_supported: boolean;
  brightness_mode: string;
}

export interface DailyStats {
  date: string;
  screen_seconds: number;
  breaks_completed: number;
  breaks_skipped: number;
}

export interface StatsSnapshot {
  today: DailyStats;
  last_7_days: DailyStats[];
  current_streak: number;
  best_streak: number;
  total_breaks_completed: number;
}

export interface RunningAppInfo {
  name: string;
  icon_data_url: string | null;
}

export interface AppStatus {
  app_name: string;
  version: string;
  platform: string;
  minimize_to_tray: boolean;
}

export const DEFAULT_TIMER: TimerSnapshot = {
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

export const DEFAULT_DISPLAY: DisplaySnapshot = {
  settings: {
    night_shift_enabled: false,
    color_temp_kelvin: 4200,
    brightness_percent: 100,
    schedule_enabled: false,
    schedule_start_hour: 20,
    schedule_end_hour: 6,
    red_balance: 100,
    green_balance: 100,
    blue_balance: 100,
    gamma_curve: 1.0,
  },
  active_kelvin: 6500,
  gamma_supported: true,
  brightness_mode: "Software Dimming (Gamma)",
};

export const DEFAULT_STATS: StatsSnapshot = {
  today: { date: "", screen_seconds: 0, breaks_completed: 0, breaks_skipped: 0 },
  last_7_days: [],
  current_streak: 0,
  best_streak: 0,
  total_breaks_completed: 0,
};
