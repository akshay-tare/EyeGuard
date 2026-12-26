//! Manages launching EyeGuard automatically when the user signs in to Windows.
//! Uses the standard per-user registry key `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`
//! so no administrator privileges are required.

#[cfg(target_os = "windows")]
use std::process::Command;

/// Registry path for per-user startup programs on Windows.
const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
/// Name of the EyeGuard entry stored inside `RUN_KEY`.
const VALUE_NAME: &str = "EyeGuard";

#[cfg(target_os = "windows")]
fn is_autostart_enabled_impl() -> bool {
    Command::new("reg")
        .args(["query", RUN_KEY, "/v", VALUE_NAME])
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
fn is_autostart_enabled_impl() -> bool {
    false
}

#[cfg(target_os = "windows")]
fn set_autostart_impl(enabled: bool) -> Result<bool, String> {
    if enabled {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let exe_path = format!("\"{}\"", exe.to_string_lossy());
        let status = Command::new("reg")
            .args([
                "add",
                RUN_KEY,
                "/v",
                VALUE_NAME,
                "/t",
                "REG_SZ",
                "/d",
                &exe_path,
                "/f",
            ])
            .status()
            .map_err(|e| e.to_string())?;
        if status.success() {
            Ok(true)
        } else {
            Err("Failed to enable Windows startup entry".to_string())
        }
    } else {
        let _ = Command::new("reg")
            .args(["delete", RUN_KEY, "/v", VALUE_NAME, "/f"])
            .status();
        Ok(false)
    }
}

#[cfg(not(target_os = "windows"))]
fn set_autostart_impl(_enabled: bool) -> Result<bool, String> {
    Ok(false)
}

#[tauri::command]
pub fn get_autostart_enabled() -> bool {
    is_autostart_enabled_impl()
}

#[tauri::command]
pub fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    set_autostart_impl(enabled)
}
