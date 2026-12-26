//! Display & Night Shift controller for EyeGuard.
//! Uses Windows `GetDeviceGammaRamp` / `SetDeviceGammaRamp` to adjust color temperature
//! and brightness dimming, backs up the original ramp to restore on Quit, and saves
//! user preferences to `eyeguard-display.json`.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

fn default_pct() -> u32 {
    100
}

fn default_gamma() -> f32 {
    1.0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisplaySettings {
    pub night_shift_enabled: bool,
    pub color_temp_kelvin: u32,
    pub brightness_percent: u32,
    pub schedule_enabled: bool,
    pub schedule_start_hour: u32,
    pub schedule_end_hour: u32,
    #[serde(default = "default_pct")]
    pub red_balance: u32,
    #[serde(default = "default_pct")]
    pub green_balance: u32,
    #[serde(default = "default_pct")]
    pub blue_balance: u32,
    #[serde(default = "default_gamma")]
    pub gamma_curve: f32,
}

impl Default for DisplaySettings {
    fn default() -> Self {
        Self {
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
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct DisplaySnapshot {
    pub settings: DisplaySettings,
    pub active_kelvin: u32,
    pub gamma_supported: bool,
    pub brightness_mode: String,
}

struct DisplayInner {
    settings: DisplaySettings,
    original_ramp: Option<[[u16; 256]; 3]>,
    config_path: Option<PathBuf>,
}

#[derive(Clone)]
pub struct DisplayState {
    inner: Arc<Mutex<DisplayInner>>,
}

impl Default for DisplayState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new(DisplayInner {
                settings: DisplaySettings::default(),
                original_ramp: None,
                config_path: None,
            })),
        }
    }
}

/// Convert color temperature in Kelvin (1000–40000) to normalized RGB multipliers (0.0–1.0)
/// using Tanner Helland's approximation.
fn kelvin_to_rgb(kelvin: u32) -> (f64, f64, f64) {
    let temp = (kelvin.clamp(1000, 40000) as f64) / 100.0;

    let red = if temp <= 66.0 {
        255.0
    } else {
        let r = temp - 60.0;
        (329.698727446 * r.powf(-0.1332047592)).clamp(0.0, 255.0)
    };

    let green = if temp <= 66.0 {
        (99.4708025861 * temp.ln() - 161.1195681661).clamp(0.0, 255.0)
    } else {
        let g = temp - 60.0;
        (288.1221695283 * g.powf(-0.0755148492)).clamp(0.0, 255.0)
    };

    let blue = if temp >= 66.0 {
        255.0
    } else if temp <= 19.0 {
        0.0
    } else {
        let b = temp - 10.0;
        (138.5177312231 * b.ln() - 305.0447927307).clamp(0.0, 255.0)
    };

    (red / 255.0, green / 255.0, blue / 255.0)
}

#[cfg(target_os = "windows")]
fn backup_gamma_ramp() -> Option<[[u16; 256]; 3]> {
    use windows_sys::Win32::Graphics::Gdi::{GetDC, ReleaseDC};
    use windows_sys::Win32::UI::ColorSystem::GetDeviceGammaRamp;

    unsafe {
        let hdc = GetDC(std::ptr::null_mut());
        if hdc.is_null() {
            return None;
        }
        let mut ramp = [[0u16; 256]; 3];
        let ok = GetDeviceGammaRamp(hdc, ramp.as_mut_ptr() as *mut _);
        ReleaseDC(std::ptr::null_mut(), hdc);
        if ok != 0 {
            Some(ramp)
        } else {
            None
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn backup_gamma_ramp() -> Option<[[u16; 256]; 3]> {
    None
}

#[cfg(target_os = "windows")]
fn get_wmi_brightness() -> Option<u32> {
    use std::process::Command;
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-WindowStyle",
            "Hidden",
            "-Command",
            "(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty CurrentBrightness)",
        ])
        .output()
        .ok()?;
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    text.parse::<u32>().ok().map(|v| v.clamp(0, 100))
}

#[cfg(not(target_os = "windows"))]
fn get_wmi_brightness() -> Option<u32> {
    None
}

#[cfg(target_os = "windows")]
fn set_wmi_brightness(percent: u32) -> bool {
    use std::process::Command;
    let val = percent.clamp(0, 100);
    let cmd = format!(
        "$m = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1; if ($m) {{ Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{{ Timeout = 1; Brightness = {} }} | Out-Null; 'OK' }}",
        val
    );
    Command::new("powershell")
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &cmd])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).contains("OK"))
        .unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
fn set_wmi_brightness(_percent: u32) -> bool {
    false
}

#[cfg(target_os = "windows")]
fn set_gamma_ramp(
    kelvin: u32,
    brightness_percent: u32,
    red_balance: u32,
    green_balance: u32,
    blue_balance: u32,
    gamma_curve: f32,
) -> bool {
    use windows_sys::Win32::Graphics::Gdi::{GetDC, ReleaseDC};
    use windows_sys::Win32::UI::ColorSystem::SetDeviceGammaRamp;

    let (r_mul, g_mul, b_mul) = kelvin_to_rgb(kelvin);
    let dim = (brightness_percent.clamp(10, 100) as f64) / 100.0;
    let r_bal = (red_balance.clamp(50, 100) as f64) / 100.0;
    let g_bal = (green_balance.clamp(50, 100) as f64) / 100.0;
    let b_bal = (blue_balance.clamp(50, 100) as f64) / 100.0;
    let exp = 1.0 / (gamma_curve.clamp(0.8, 1.4) as f64);

    let mut ramp = [[0u16; 256]; 3];
    for i in 0..256 {
        let norm = (i as f64) / 255.0;
        let curved = norm.powf(exp);
        let base = curved * 65535.0 * dim;
        ramp[0][i] = (base * r_mul * r_bal).round().clamp(0.0, 65535.0) as u16;
        ramp[1][i] = (base * g_mul * g_bal).round().clamp(0.0, 65535.0) as u16;
        ramp[2][i] = (base * b_mul * b_bal).round().clamp(0.0, 65535.0) as u16;
    }

    unsafe {
        let hdc = GetDC(std::ptr::null_mut());
        if hdc.is_null() {
            return false;
        }
        let ok = SetDeviceGammaRamp(hdc, ramp.as_ptr() as *const _);
        ReleaseDC(std::ptr::null_mut(), hdc);
        ok != 0
    }
}

#[cfg(not(target_os = "windows"))]
fn set_gamma_ramp(
    _kelvin: u32,
    _brightness_percent: u32,
    _red_balance: u32,
    _green_balance: u32,
    _blue_balance: u32,
    _gamma_curve: f32,
) -> bool {
    false
}

#[cfg(target_os = "windows")]
fn apply_raw_ramp(ramp: &[[u16; 256]; 3]) -> bool {
    use windows_sys::Win32::Graphics::Gdi::{GetDC, ReleaseDC};
    use windows_sys::Win32::UI::ColorSystem::SetDeviceGammaRamp;

    unsafe {
        let hdc = GetDC(std::ptr::null_mut());
        if hdc.is_null() {
            return false;
        }
        let ok = SetDeviceGammaRamp(hdc, ramp.as_ptr() as *const _);
        ReleaseDC(std::ptr::null_mut(), hdc);
        ok != 0
    }
}

#[cfg(not(target_os = "windows"))]
fn apply_raw_ramp(_ramp: &[[u16; 256]; 3]) -> bool {
    false
}

impl DisplayState {
    pub fn init_config_path(&self, path: PathBuf) {
        if let Ok(mut inner) = self.inner.lock() {
            if let Ok(raw) = std::fs::read_to_string(&path) {
                if let Ok(saved) = serde_json::from_str::<DisplaySettings>(&raw) {
                    inner.settings = saved;
                }
            }
            // Sync with real Windows hardware backlight if available.
            if let Some(hw) = get_wmi_brightness() {
                inner.settings.brightness_percent = hw.max(10);
            }
            DisplayState::apply_current(&mut inner);
            inner.config_path = Some(path);
        }
    }

    fn save_config(inner: &DisplayInner) {
        if let Some(ref p) = inner.config_path {
            if let Some(parent) = p.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            if let Ok(json) = serde_json::to_string_pretty(&inner.settings) {
                let _ = std::fs::write(p, json);
            }
        }
    }

    fn snapshot_from(inner: &DisplayInner) -> DisplaySnapshot {
        let active_kelvin = if inner.settings.night_shift_enabled {
            inner.settings.color_temp_kelvin
        } else {
            6500
        };
        DisplaySnapshot {
            settings: inner.settings.clone(),
            active_kelvin,
            gamma_supported: cfg!(target_os = "windows"),
            brightness_mode: if get_wmi_brightness().is_some() {
                "Hardware Backlight (WMI)".to_string()
            } else {
                "Software Dimming (Gamma)".to_string()
            },
        }
    }

    fn apply_current(inner: &mut DisplayInner) {
        if inner.original_ramp.is_none() {
            inner.original_ramp = backup_gamma_ramp();
        }
        let active_kelvin = if inner.settings.night_shift_enabled {
            inner.settings.color_temp_kelvin
        } else {
            6500
        };
        let _ = set_gamma_ramp(
            active_kelvin,
            inner.settings.brightness_percent,
            inner.settings.red_balance,
            inner.settings.green_balance,
            inner.settings.blue_balance,
            inner.settings.gamma_curve,
        );
    }

    pub fn restore_original(&self) {
        if let Ok(inner) = self.inner.lock() {
            if let Some(ref ramp) = inner.original_ramp {
                let _ = apply_raw_ramp(ramp);
            } else {
                let _ = set_gamma_ramp(6500, 100, 100, 100, 100, 1.0);
            }
        }
    }

    pub fn toggle_night_shift(&self) -> DisplaySnapshot {
        let mut inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        inner.settings.night_shift_enabled = !inner.settings.night_shift_enabled;
        DisplayState::apply_current(&mut inner);
        DisplayState::save_config(&inner);
        DisplayState::snapshot_from(&inner)
    }

    /// Evaluate the Night Shift schedule for the given hour (0–23) and apply if changed.
    pub fn apply_schedule_for_hour(&self, hour: u32) {
        if let Ok(mut inner) = self.inner.lock() {
            if !inner.settings.schedule_enabled {
                return;
            }
            let start = inner.settings.schedule_start_hour;
            let end = inner.settings.schedule_end_hour;
            let should_enable = if start <= end {
                hour >= start && hour < end
            } else {
                hour >= start || hour < end
            };
            if inner.settings.night_shift_enabled != should_enable {
                inner.settings.night_shift_enabled = should_enable;
                DisplayState::apply_current(&mut inner);
            }
        }
    }
}

#[tauri::command]
pub fn get_display_state(state: tauri::State<'_, DisplayState>) -> Result<DisplaySnapshot, String> {
    let inner = state.inner.lock().map_err(|_| "lock poisoned".to_string())?;
    Ok(DisplayState::snapshot_from(&inner))
}

#[tauri::command]
pub fn update_display_settings(
    state: tauri::State<'_, DisplayState>,
    settings: DisplaySettings,
) -> Result<DisplaySnapshot, String> {
    let mut inner = state.inner.lock().map_err(|_| "lock poisoned".to_string())?;
    inner.settings = DisplaySettings {
        night_shift_enabled: settings.night_shift_enabled,
        color_temp_kelvin: settings.color_temp_kelvin.clamp(2700, 6500),
        brightness_percent: settings.brightness_percent.clamp(10, 100),
        schedule_enabled: settings.schedule_enabled,
        schedule_start_hour: settings.schedule_start_hour.min(23),
        schedule_end_hour: settings.schedule_end_hour.min(23),
        red_balance: settings.red_balance.clamp(50, 100),
        green_balance: settings.green_balance.clamp(50, 100),
        blue_balance: settings.blue_balance.clamp(50, 100),
        gamma_curve: settings.gamma_curve.clamp(0.8, 1.4),
    };
    let use_wmi = set_wmi_brightness(inner.settings.brightness_percent);
    if !use_wmi {
        DisplayState::apply_current(&mut inner);
    } else {
        // Keep gamma ramp strictly for Night Shift / RGB / Gamma curve when WMI controls brightness.
        let active_kelvin = if inner.settings.night_shift_enabled {
            inner.settings.color_temp_kelvin
        } else {
            6500
        };
        let _ = set_gamma_ramp(
            active_kelvin,
            100,
            inner.settings.red_balance,
            inner.settings.green_balance,
            inner.settings.blue_balance,
            inner.settings.gamma_curve,
        );
    }
    DisplayState::save_config(&inner);
    Ok(DisplayState::snapshot_from(&inner))
}

#[tauri::command]
pub fn reset_display(state: tauri::State<'_, DisplayState>) -> Result<DisplaySnapshot, String> {
    let mut inner = state.inner.lock().map_err(|_| "lock poisoned".to_string())?;
    inner.settings.night_shift_enabled = false;
    inner.settings.color_temp_kelvin = 4200;
    inner.settings.brightness_percent = 100;
    inner.settings.red_balance = 100;
    inner.settings.green_balance = 100;
    inner.settings.blue_balance = 100;
    inner.settings.gamma_curve = 1.0;
    if let Some(ref ramp) = inner.original_ramp {
        let _ = apply_raw_ramp(ramp);
    } else {
        let _ = set_gamma_ramp(6500, 100, 100, 100, 100, 1.0);
    }
    DisplayState::save_config(&inner);
    Ok(DisplayState::snapshot_from(&inner))
}
