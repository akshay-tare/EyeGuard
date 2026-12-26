//! Core 20-20-20 break timer engine for EyeGuard.
//! Runs a 1-second background Tokio loop that handles:
//! - Active / Break / Paused / Idle / Fullscreen states
//! - Windows idle (`GetLastInputInfo`) and fullscreen (`SHQueryUserNotificationState`) detection
//! - Multi-monitor break overlay windows
//! - Local-time Night Shift schedule checks
//! - Running-app discovery with real Windows `.exe` icons

use crate::display::DisplayState;
use crate::stats::StatsState;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::Mutex;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TimerPhase {
    Working,
    Break,
    Paused,
    AutoPausedIdle,
    AutoPausedFullscreen,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimerSettings {
    pub work_minutes: u32,
    pub break_seconds: u32,
    pub idle_timeout_seconds: u32,
    pub auto_pause_idle: bool,
    pub auto_pause_fullscreen: bool,
    pub strict_mode: bool,
    pub break_sound: bool,
    #[serde(default)]
    pub excluded_apps: Vec<String>,
}

impl Default for TimerSettings {
    fn default() -> Self {
        Self {
            work_minutes: 20,
            break_seconds: 20,
            idle_timeout_seconds: 300,
            auto_pause_idle: true,
            auto_pause_fullscreen: true,
            strict_mode: false,
            break_sound: true,
            excluded_apps: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct TimerSnapshot {
    pub phase: TimerPhase,
    pub remaining_seconds: u32,
    pub total_seconds: u32,
    pub pause_remaining_seconds: Option<u32>,
    pub breaks_completed_today: u32,
    pub breaks_skipped_today: u32,
    pub settings: TimerSettings,
}

struct TimerInner {
    phase: TimerPhase,
    remaining_seconds: u32,
    total_seconds: u32,
    pause_remaining_seconds: Option<u32>,
    breaks_completed_today: u32,
    breaks_skipped_today: u32,
    settings: TimerSettings,
    config_path: Option<PathBuf>,
}

impl TimerInner {
    fn new() -> Self {
        let settings = TimerSettings::default();
        let total = settings.work_minutes * 60;
        Self {
            phase: TimerPhase::Working,
            remaining_seconds: total,
            total_seconds: total,
            pause_remaining_seconds: None,
            breaks_completed_today: 0,
            breaks_skipped_today: 0,
            settings,
            config_path: None,
        }
    }

    fn save_config(&self) {
        if let Some(ref p) = self.config_path {
            if let Some(parent) = p.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            if let Ok(json) = serde_json::to_string_pretty(&self.settings) {
                let _ = std::fs::write(p, json);
            }
        }
    }

    fn snapshot(&self) -> TimerSnapshot {
        TimerSnapshot {
            phase: self.phase,
            remaining_seconds: self.remaining_seconds,
            total_seconds: self.total_seconds,
            pause_remaining_seconds: self.pause_remaining_seconds,
            breaks_completed_today: self.breaks_completed_today,
            breaks_skipped_today: self.breaks_skipped_today,
            settings: self.settings.clone(),
        }
    }

    fn reset_to_work(&mut self) {
        let total = self.settings.work_minutes.max(1) * 60;
        self.phase = TimerPhase::Working;
        self.remaining_seconds = total;
        self.total_seconds = total;
        self.pause_remaining_seconds = None;
    }

    fn enter_break(&mut self) {
        let total = self.settings.break_seconds.max(5);
        self.phase = TimerPhase::Break;
        self.remaining_seconds = total;
        self.total_seconds = total;
        self.pause_remaining_seconds = None;
    }
}

#[derive(Clone)]
pub struct TimerState {
    inner: Arc<Mutex<TimerInner>>,
}

impl TimerState {
    pub fn init_config_path(&self, path: PathBuf) {
        if let Ok(mut inner) = self.inner.try_lock() {
            if let Ok(raw) = std::fs::read_to_string(&path) {
                if let Ok(saved) = serde_json::from_str::<TimerSettings>(&raw) {
                    inner.settings = saved;
                    let total = inner.settings.work_minutes.max(1) * 60;
                    inner.remaining_seconds = total;
                    inner.total_seconds = total;
                }
            }
            inner.config_path = Some(path);
        }
    }

    pub async fn pause_with_app(&self, app: &AppHandle, minutes: Option<u32>) -> TimerSnapshot {
        let snapshot = {
            let mut inner = self.inner.lock().await;
            inner.phase = TimerPhase::Paused;
            inner.pause_remaining_seconds = minutes.map(|m| m.max(1) * 60);
            inner.snapshot()
        };
        hide_break_overlay(app);
        let _ = app.emit("timer-tick", &snapshot);
        snapshot
    }

    pub async fn trigger_break_with_app(&self, app: &AppHandle) -> TimerSnapshot {
        let snapshot = {
            let mut inner = self.inner.lock().await;
            inner.enter_break();
            inner.snapshot()
        };
        show_break_overlay(app);
        let _ = app.emit("timer-tick", &snapshot);
        snapshot
    }
}

impl Default for TimerState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new(TimerInner::new())),
        }
    }
}

#[cfg(target_os = "windows")]
fn is_user_idle(threshold_seconds: u32) -> bool {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

    unsafe {
        let mut info = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if GetLastInputInfo(&mut info) == 0 {
            return false;
        }
        let now = GetTickCount();
        let elapsed_ms = now.wrapping_sub(info.dwTime);
        elapsed_ms >= threshold_seconds.saturating_mul(1000)
    }
}

#[cfg(not(target_os = "windows"))]
fn is_user_idle(_threshold_seconds: u32) -> bool {
    false
}

#[cfg(target_os = "windows")]
fn is_fullscreen_busy() -> bool {
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };

    unsafe {
        let mut state = 0;
        if SHQueryUserNotificationState(&mut state) == 0 {
            return state == QUNS_BUSY
                || state == QUNS_RUNNING_D3D_FULL_SCREEN
                || state == QUNS_PRESENTATION_MODE;
        }
    }
    false
}

#[cfg(not(target_os = "windows"))]
fn is_fullscreen_busy() -> bool {
    false
}

const OVERLAY_PREFIX: &str = "break-overlay";

fn show_break_overlay(app: &AppHandle) {
    let monitors = app.available_monitors().unwrap_or_default();
    if monitors.is_empty() {
        let label = format!("{OVERLAY_PREFIX}-0");
        if let Some(win) = app.get_webview_window(&label) {
            let _ = win.show();
            let _ = win.set_focus();
            return;
        }
        let url = WebviewUrl::App("index.html#/break-overlay".into());
        if let Ok(win) = WebviewWindowBuilder::new(app, &label, url)
            .title("EyeGuard Break")
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .fullscreen(true)
            .resizable(false)
            .focused(true)
            .build()
        {
            let _ = win.show();
        }
        return;
    }

    for (idx, monitor) in monitors.into_iter().enumerate() {
        let label = format!("{OVERLAY_PREFIX}-{idx}");
        if let Some(win) = app.get_webview_window(&label) {
            let _ = win.show();
            if idx == 0 {
                let _ = win.set_focus();
            }
            continue;
        }

        let pos = monitor.position();
        let size = monitor.size();
        let url = WebviewUrl::App("index.html#/break-overlay".into());
        if let Ok(win) = WebviewWindowBuilder::new(app, &label, url)
            .title("EyeGuard Break")
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .position(pos.x as f64, pos.y as f64)
            .inner_size(size.width as f64, size.height as f64)
            .focused(idx == 0)
            .build()
        {
            let _ = win.show();
        }
    }
}

fn hide_break_overlay(app: &AppHandle) {
    for (label, win) in app.webview_windows() {
        if label.starts_with(OVERLAY_PREFIX) {
            let _ = win.hide();
        }
    }
}

#[cfg(target_os = "windows")]
fn current_local_hour() -> u32 {
    use windows_sys::Win32::System::SystemInformation::GetLocalTime;
    use windows_sys::Win32::Foundation::SYSTEMTIME;
    unsafe {
        let mut st = SYSTEMTIME {
            wYear: 0,
            wMonth: 0,
            wDayOfWeek: 0,
            wDay: 0,
            wHour: 0,
            wMinute: 0,
            wSecond: 0,
            wMilliseconds: 0,
        };
        GetLocalTime(&mut st);
        st.wHour as u32
    }
}

#[cfg(not(target_os = "windows"))]
fn current_local_hour() -> u32 {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    ((secs / 3600) % 24) as u32
}

pub fn spawn_timer_loop(
    app: AppHandle,
    state: TimerState,
    stats: StatsState,
    display: DisplayState,
) {
    tauri::async_runtime::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(1));
        let mut tick_count: u64 = 0;
        loop {
            interval.tick().await;
            tick_count += 1;

            // Check Night Shift schedule once per minute using local system time.
            if tick_count % 60 == 1 {
                display.apply_schedule_for_hour(current_local_hour());
            }

            // Re-apply gamma ramp periodically so Windows waking from monitor-off
            // doesn't permanently reset Night Shift / brightness / RGB calibration.
            if tick_count % 5 == 0 {
                display.reapply_current();
            }

            let mut completed_break = false;
            let mut active_screen_second = false;

            let (snapshot, open_overlay, close_overlay) = {
                let mut inner = state.inner.lock().await;
                let mut open_overlay = false;
                let mut close_overlay = false;

                let idle = inner.settings.auto_pause_idle
                    && is_user_idle(inner.settings.idle_timeout_seconds);
                let fullscreen =
                    inner.settings.auto_pause_fullscreen && is_fullscreen_busy();

                match inner.phase {
                    TimerPhase::Paused => {
                        if let Some(rem) = inner.pause_remaining_seconds {
                            if rem <= 1 {
                                inner.reset_to_work();
                            } else {
                                inner.pause_remaining_seconds = Some(rem - 1);
                            }
                        }
                    }
                    TimerPhase::AutoPausedIdle => {
                        if !idle {
                            if fullscreen {
                                inner.phase = TimerPhase::AutoPausedFullscreen;
                            } else {
                                inner.phase = TimerPhase::Working;
                            }
                        }
                    }
                    TimerPhase::AutoPausedFullscreen => {
                        if !fullscreen {
                            if idle {
                                inner.phase = TimerPhase::AutoPausedIdle;
                            } else {
                                inner.phase = TimerPhase::Working;
                            }
                        }
                    }
                    TimerPhase::Working => {
                        if idle {
                            inner.phase = TimerPhase::AutoPausedIdle;
                        } else if fullscreen {
                            inner.phase = TimerPhase::AutoPausedFullscreen;
                        } else {
                            active_screen_second = true;
                            if inner.remaining_seconds == 11 {
                                let _ = app.emit("pre-break-warning", 10u32);
                            }
                            if inner.remaining_seconds <= 1 {
                                inner.enter_break();
                                open_overlay = true;
                            } else {
                                inner.remaining_seconds -= 1;
                            }
                        }
                    }
                    TimerPhase::Break => {
                        if inner.remaining_seconds <= 1 {
                            inner.breaks_completed_today += 1;
                            completed_break = true;
                            inner.reset_to_work();
                            close_overlay = true;
                        } else {
                            inner.remaining_seconds -= 1;
                        }
                    }
                }

                (inner.snapshot(), open_overlay, close_overlay)
            };

            if active_screen_second {
                stats.record_screen_second();
            }
            if completed_break {
                stats.record_break_completed();
            }

            if open_overlay {
                show_break_overlay(&app);
            } else if close_overlay {
                hide_break_overlay(&app);
            }

            let _ = app.emit("timer-tick", &snapshot);
        }
    });
}

#[tauri::command]
pub async fn get_timer_state(state: tauri::State<'_, TimerState>) -> Result<TimerSnapshot, String> {
    let inner = state.inner.lock().await;
    Ok(inner.snapshot())
}

#[tauri::command]
pub async fn update_timer_settings(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
    settings: TimerSettings,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        let work_changed = inner.settings.work_minutes != settings.work_minutes;
        inner.settings = TimerSettings {
            work_minutes: settings.work_minutes.clamp(1, 120),
            break_seconds: settings.break_seconds.clamp(5, 600),
            idle_timeout_seconds: settings.idle_timeout_seconds.clamp(30, 3600),
            auto_pause_idle: settings.auto_pause_idle,
            auto_pause_fullscreen: settings.auto_pause_fullscreen,
            strict_mode: settings.strict_mode,
            break_sound: settings.break_sound,
            excluded_apps: settings
                .excluded_apps
                .into_iter()
                .map(|s| s.trim().to_lowercase())
                .filter(|s| !s.is_empty())
                .collect(),
        };
        if work_changed && inner.phase == TimerPhase::Working {
            inner.reset_to_work();
        }
        inner.save_config();
        inner.snapshot()
    };
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn pause_timer(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
    minutes: Option<u32>,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        inner.phase = TimerPhase::Paused;
        inner.pause_remaining_seconds = minutes.map(|m| m.max(1) * 60);
        inner.snapshot()
    };
    hide_break_overlay(&app);
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn resume_timer(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        inner.phase = TimerPhase::Working;
        inner.pause_remaining_seconds = None;
        if inner.remaining_seconds == 0 {
            inner.reset_to_work();
        }
        inner.snapshot()
    };
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn snooze_break(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
    seconds: u32,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        let snooze_secs = seconds.clamp(30, 600);
        inner.phase = TimerPhase::Working;
        inner.remaining_seconds = snooze_secs;
        inner.total_seconds = snooze_secs;
        inner.pause_remaining_seconds = None;
        inner.snapshot()
    };
    hide_break_overlay(&app);
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn extend_break(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
    seconds: i32,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        if inner.phase == TimerPhase::Break {
            let next = (inner.remaining_seconds as i64) + (seconds as i64);
            let clamped = next.clamp(20, 3600) as u32;
            if clamped > inner.total_seconds {
                inner.total_seconds = clamped;
            }
            inner.remaining_seconds = clamped;
        }
        inner.snapshot()
    };
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn skip_break(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
    stats: tauri::State<'_, StatsState>,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        if inner.phase == TimerPhase::Break {
            inner.breaks_skipped_today += 1;
            stats.record_break_skipped();
        }
        inner.reset_to_work();
        inner.snapshot()
    };
    hide_break_overlay(&app);
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[tauri::command]
pub async fn trigger_break_now(
    app: AppHandle,
    state: tauri::State<'_, TimerState>,
) -> Result<TimerSnapshot, String> {
    let snapshot = {
        let mut inner = state.inner.lock().await;
        inner.enter_break();
        inner.snapshot()
    };
    show_break_overlay(&app);
    let _ = app.emit("timer-tick", &snapshot);
    Ok(snapshot)
}

#[derive(Debug, Clone, Serialize)]
pub struct RunningAppInfo {
    pub name: String,
    pub icon_data_url: Option<String>,
}

#[cfg(target_os = "windows")]
#[tauri::command]
pub fn list_running_apps_with_icons() -> Vec<RunningAppInfo> {
    use std::process::Command;

    let ps_script = r#"
Add-Type -AssemblyName System.Drawing
$seen = @{}
$result = @()
Get-Process | Where-Object { $_.Path -and $_.ProcessName } | ForEach-Object {
    $name = ($_.ProcessName + '.exe').ToLower()
    if (-not $seen.ContainsKey($name)) {
        $seen[$name] = $true
        $b64 = $null
        try {
            $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($_.Path)
            if ($icon) {
                $bmp = $icon.ToBitmap()
                $ms = New-Object System.IO.MemoryStream
                $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
                $b64 = 'data:image/png;base64,' + [Convert]::ToBase64String($ms.ToArray())
                $ms.Dispose()
                $bmp.Dispose()
                $icon.Dispose()
            }
        } catch {}
        $result += [PSCustomObject]@{ name = $name; icon_data_url = $b64 }
    }
}
$result | Sort-Object name | ConvertTo-Json -Compress
"#;

    if let Ok(output) = Command::new("powershell")
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", ps_script])
        .output()
    {
        let stdout = String::from_utf8_lossy(&output.stdout);
        if let Ok(parsed) = serde_json::from_str::<Vec<serde_json::Value>>(stdout.trim()) {
            return parsed
                .into_iter()
                .filter_map(|v| {
                    let name = v.get("name")?.as_str()?.to_string();
                    let icon_data_url = v
                        .get("icon_data_url")
                        .and_then(|x| x.as_str())
                        .map(|s| s.to_string());
                    Some(RunningAppInfo {
                        name,
                        icon_data_url,
                    })
                })
                .collect();
        }
    }
    Vec::new()
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
pub fn list_running_apps_with_icons() -> Vec<RunningAppInfo> {
    Vec::new()
}

#[cfg(target_os = "windows")]
#[tauri::command]
pub fn list_running_apps() -> Vec<String> {
    use std::collections::BTreeSet;
    use std::process::Command;

    let mut apps = BTreeSet::new();
    if let Ok(output) = Command::new("tasklist").args(["/FO", "CSV", "/NH"]).output() {
        let stdout = String::from_utf8_lossy(&output.stdout);
        for line in stdout.lines() {
            if let Some(rest) = line.strip_prefix('"') {
                if let Some((name, _)) = rest.split_once('"') {
                    let lower = name.trim().to_lowercase();
                    if lower.ends_with(".exe") {
                        apps.insert(lower);
                    }
                }
            }
        }
    }
    apps.into_iter().collect()
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
pub fn list_running_apps() -> Vec<String> {
    Vec::new()
}
