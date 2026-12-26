mod autostart;
mod display;
mod stats;
mod timer;

use display::DisplayState;
use serde::Serialize;
use stats::StatsState;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent, Emitter,
};
use timer::TimerState;

#[derive(Debug, Clone, Serialize)]
pub struct AppStatus {
    pub app_name: String,
    pub version: String,
    pub platform: String,
    pub minimize_to_tray: bool,
}

#[tauri::command]
fn get_app_status() -> AppStatus {
    AppStatus {
        app_name: "EyeGuard".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        platform: std::env::consts::OS.to_string(),
        minimize_to_tray: true,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let timer_state = TimerState::default();
    let display_state = DisplayState::default();
    let stats_state = StatsState::default();

    tauri::Builder::default()
        .manage(timer_state.clone())
        .manage(display_state.clone())
        .manage(stats_state.clone())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    use tauri_plugin_global_shortcut::{Code, Modifiers, ShortcutState};
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let app_handle = app.clone();
                    let state = app.state::<TimerState>().inner().clone();
                    if shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::KeyB) {
                        tauri::async_runtime::spawn(async move {
                            let _ = state.trigger_break_with_app(&app_handle).await;
                        });
                    } else if shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::KeyP) {
                        tauri::async_runtime::spawn(async move {
                            let _ = state.pause_with_app(&app_handle, Some(60)).await;
                        });
                    }
                })
                .build(),
        )
        .setup(move |app| {
            if let Ok(dir) = app.path().app_local_data_dir() {
                stats_state.init_path(dir.join("eyeguard-stats.json"));
                display_state.init_config_path(dir.join("eyeguard-display.json"));
                timer_state.init_config_path(dir.join("eyeguard-timer.json"));
            }

            let show_item = MenuItem::with_id(app, "show", "Open EyeGuard", true, None::<&str>)?;
            let break_item =
                MenuItem::with_id(app, "break_now", "Take Break Now", true, None::<&str>)?;
            let night_shift_item =
                MenuItem::with_id(app, "night_shift", "Toggle Night Shift", true, None::<&str>)?;
            let pause_item = MenuItem::with_id(app, "pause", "Pause 1 hour", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &break_item,
                    &night_shift_item,
                    &pause_item,
                    &quit_item,
                ],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("EyeGuard — Screen Eye Health")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "break_now" => {
                        let app_handle = app.clone();
                        let state = app.state::<TimerState>().inner().clone();
                        tauri::async_runtime::spawn(async move {
                            let _ = state.trigger_break_with_app(&app_handle).await;
                        });
                    }
                    "night_shift" => {
                        let display = app.state::<DisplayState>().inner().clone();
                        let snapshot = display.toggle_night_shift();
                        let _ = app.emit("display-updated", &snapshot);
                    }
                    "pause" => {
                        let app_handle = app.clone();
                        let state = app.state::<TimerState>().inner().clone();
                        tauri::async_runtime::spawn(async move {
                            let _ = state.pause_with_app(&app_handle, Some(60)).await;
                        });
                    }
                    "quit" => {
                        let display = app.state::<DisplayState>().inner().clone();
                        display.restore_original();
                        let stats = app.state::<StatsState>().inner().clone();
                        stats.flush();
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;

            // Register global hotkeys (Ctrl+Alt+B = Break Now, Ctrl+Alt+P = Pause 1h).
            {
                use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};
                let break_sc = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyB);
                let pause_sc = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyP);
                let _ = app.global_shortcut().register(break_sc);
                let _ = app.global_shortcut().register(pause_sc);
            }

            // Start the 20-20-20 background ticker loop.
            timer::spawn_timer_loop(
                app.handle().clone(),
                timer_state.clone(),
                stats_state.clone(),
                display_state.clone(),
            );

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_app_status,
            autostart::get_autostart_enabled,
            autostart::set_autostart_enabled,
            timer::get_timer_state,
            timer::update_timer_settings,
            timer::pause_timer,
            timer::resume_timer,
            timer::snooze_break,
            timer::extend_break,
            timer::skip_break,
            timer::trigger_break_now,
            timer::list_running_apps,
            timer::list_running_apps_with_icons,
            display::get_display_state,
            display::update_display_settings,
            display::reset_display,
            display::turn_off_monitors,
            stats::get_stats_snapshot,
            stats::export_stats_csv,
            stats::export_stats_json
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
