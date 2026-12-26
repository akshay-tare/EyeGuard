<div align="center">

# EyeGuard — Developer Guide

**Architecture, IPC reference, module map, and contribution guide for EyeGuard.**

[![Back to README](https://img.shields.io/badge/←%20Back%20to-README-10b981?style=for-the-badge)](../README.md)
[![User Guide](https://img.shields.io/badge/Docs-User%20Guide-38bdf8?style=for-the-badge)](USER_GUIDE.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-0ea5e9?style=for-the-badge)](../LICENSE)

</div>

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Project Structure](#2-project-structure)
3. [Tauri IPC Command Reference](#3-tauri-ipc-command-reference)
4. [Events Reference](#4-events-reference)
5. [Local Persistence & Schemas](#5-local-persistence--schemas)
6. [Windows Native Notes](#6-windows-native-notes)
7. [Security & Capabilities](#7-security--capabilities)
8. [CI/CD & Cross-Platform Builds](#8-cicd--cross-platform-builds)
9. [Local Development & Verification](#9-local-development--verification)

---

## 1. Architecture Overview

EyeGuard is a **Tauri v2** desktop application with a **React 19 + TypeScript** frontend and a **Rust** native backend.

```mermaid
flowchart LR
    subgraph Frontend["React + TypeScript (WebView2)"]
        App["App.tsx (Shell & State)"]
        Pages["src/pages/* (6 Pages)"]
        Overlay["BreakOverlay.tsx (break-overlay-*)"]
        Vision["VisionMonitor.tsx (Local Webcam)"]
    end

    subgraph IPC["Tauri v2 IPC"]
        Invoke["invoke() Commands"]
        Events["emit() Events"]
    end

    subgraph Backend["Rust Core (src-tauri/src)"]
        Timer["timer.rs (1s Tokio Loop)"]
        Display["display.rs (Gamma & Screen Off)"]
        Stats["stats.rs (Daily Stats & Export)"]
        Auto["autostart.rs (HKCU Run Key)"]
        Lib["lib.rs (Tray & Hotkeys)"]
    end

    App <--> Invoke
    Overlay <--> Invoke
    Events --> App
    Events --> Overlay
    Invoke <--> Backend
```

- **Main window (`main`)**: Standard desktop window with sidebar navigation. Closing hides it to the system tray.
- **Break overlay windows (`break-overlay-0`, `break-overlay-1`, …)**: Dynamically spawned across every monitor returned by `app.available_monitors()` using `index.html#/break-overlay`.

---

## 2. Project Structure

```text
├── .github/
│   ├── ISSUE_TEMPLATE/         # Bug report & feature request templates
│   └── workflows/release.yml   # Automated Windows / macOS / Linux CI builds
├── docs/
│   ├── USER_GUIDE.md           # End-user documentation
│   └── DEVELOPER_GUIDE.md      # This file
├── src/
│   ├── components/
│   │   └── Toggle.tsx          # Reusable pill toggle switch
│   ├── data/
│   │   └── healthTips.ts       # 16-tip categorized wellness library
│   ├── pages/
│   │   ├── DashboardPage.tsx   # Countdown ring, daily goal bar, summary cards
│   │   ├── TimerPage.tsx       # Presets, behavior toggles, icon app picker
│   │   ├── DisplayPage.tsx     # Profiles, Night Shift, RGB/Gamma, schedule
│   │   ├── StatsPage.tsx       # 7-day chart, streaks, CSV/JSON export
│   │   ├── SettingsPage.tsx    # Theme, autostart, hotkeys, Reset All
│   │   └── GuidePage.tsx       # In-app User Guide
│   ├── utils/
│   │   └── format.ts           # formatMMSS, formatDuration, phaseLabel
│   ├── types.ts                # Shared TS interfaces mirroring Rust structs
│   ├── BreakOverlay.tsx        # Multi-monitor break overlay
│   ├── VisionMonitor.tsx       # Opt-in 100% local webcam preview
│   ├── App.tsx                 # Root shell, state, IPC event listeners
│   ├── App.css                 # Theme tokens, animations, component styles
│   └── main.tsx                # Hash router (main app vs. break overlay)
└── src-tauri/
    ├── capabilities/
    │   └── default.json        # Tauri v2 window permissions
    ├── icons/                  # Generated .ico, .icns, .png, AppX icons
    ├── src/
    │   ├── main.rs             # Minimal binary entrypoint
    │   ├── lib.rs              # Bootstrap, tray menu, hotkeys, handlers
    │   ├── timer.rs            # Timer loop, Win32 idle/fullscreen, app icons
    │   ├── display.rs          # SetDeviceGammaRamp, schedule, Screen Off
    │   ├── stats.rs            # Daily stats, streaks, CSV/JSON export
    │   └── autostart.rs        # Windows startup registry toggle
    ├── Cargo.toml
    └── tauri.conf.json
```

---

## 3. Tauri IPC Command Reference

| Command | Module | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `get_app_status` | `lib.rs` | — | `AppStatus` | App name, version, OS platform, tray flag |
| `get_timer_state` | `timer.rs` | — | `TimerSnapshot` | Current timer phase, countdown, settings |
| `update_timer_settings` | `timer.rs` | `settings: TimerSettings` | `TimerSnapshot` | Validate, apply & persist timer settings |
| `pause_timer` | `timer.rs` | `minutes: Option<u32>` | `TimerSnapshot` | Pause countdown and hide overlays |
| `resume_timer` | `timer.rs` | — | `TimerSnapshot` | Resume active countdown |
| `snooze_break` | `timer.rs` | `seconds: u32` | `TimerSnapshot` | Dismiss break and remind after delay |
| `extend_break` | `timer.rs` | `seconds: i32` | `TimerSnapshot` | Add/subtract break time (min floor `20s`) |
| `skip_break` | `timer.rs` | — | `TimerSnapshot` | Skip break, increment counter, reset work |
| `trigger_break_now` | `timer.rs` | — | `TimerSnapshot` | Enter break immediately and show overlays |
| `list_running_apps` | `timer.rs` | — | `Vec<String>` | Running `.exe` names via `tasklist` |
| `list_running_apps_with_icons` | `timer.rs` | — | `Vec<RunningAppInfo>` | Running `.exe` names + base64 PNG icons |
| `get_display_state` | `display.rs` | — | `DisplaySnapshot` | Current display settings & mode |
| `update_display_settings` | `display.rs` | `settings: DisplaySettings` | `DisplaySnapshot` | Apply gamma ramp & persist config |
| `reset_display` | `display.rs` | — | `DisplaySnapshot` | Reset warmth/RGB/gamma (keeps brightness) |
| `turn_off_monitors` | `display.rs` | — | `()` | Power off monitors after 800 ms delay |
| `get_stats_snapshot` | `stats.rs` | — | `StatsSnapshot` | Today's stats, 7-day history, streaks |
| `export_stats_csv` | `stats.rs` | — | `String` | CSV dump of all daily stats |
| `export_stats_json` | `stats.rs` | — | `String` | Pretty JSON dump of all daily stats |
| `get_autostart_enabled` | `autostart.rs` | — | `bool` | Check `HKCU\...\Run\EyeGuard` |
| `set_autostart_enabled` | `autostart.rs` | `enabled: bool` | `bool` | Add or remove startup registry entry |

---

## 4. Events Reference

| Event | Payload | Emitted When |
| :--- | :--- | :--- |
| `timer-tick` | `TimerSnapshot` | Every second from the Tokio loop & on any timer command |
| `pre-break-warning` | `u32` (`10`) | 10 seconds before a break begins |
| `display-updated` | `DisplaySnapshot` | When Night Shift is toggled from the system tray |

---

## 5. Local Persistence & Schemas

Stored in `%LOCALAPPDATA%\com.eyeguard.desktop\` (Windows):

- **`eyeguard-timer.json`** — `TimerSettings` (saved immediately on change)
- **`eyeguard-display.json`** — `DisplaySettings` (saved on change; re-applied on startup)
- **`eyeguard-stats.json`** — `StatsStore` (`BTreeMap<YYYY-MM-DD, DailyStats>`, flushed every 30 active seconds and on Quit)
- **`localStorage`** (WebView) — `eyeguard-theme`, `eyeguard-daily-goal`, `eyeguard-custom-messages`, `eyeguard-custom-display-profile`

---

## 6. Windows Native Notes

- **Gamma Ramp (`SetDeviceGammaRamp`)**: Mapped to a safe `55%–100%` brightness range and enforced strictly monotonic so GPU drivers do not reject the ramp. Re-applied every 5 seconds in `timer.rs` so monitor wake from `SC_MONITORPOWER` does not leave the screen stuck at `100%` / `6500K`.
- **Monitor Power Off**: `SendMessageW(HWND_BROADCAST, WM_SYSCOMMAND, SC_MONITORPOWER, 2)` is delayed by **800 ms** on a spawned thread so the mouse click release does not immediately wake the display.
- **Cross-Platform Compilation**: All Windows-only code is gated with `#[cfg(target_os = "windows")]` so macOS and Linux CI builds succeed cleanly.

---

## 7. Security & Capabilities

In `src-tauri/capabilities/default.json`:
```json
"windows": ["main", "break-overlay-*"]
```
Any new dynamically created window label **must** be added here, otherwise Tauri v2 will silently block `invoke()` and `listen()` inside that window.

---

## 8. CI/CD & Cross-Platform Builds

[`.github/workflows/release.yml`](../.github/workflows/release.yml) runs `tauri-apps/tauri-action@v0` on every push to `main` and every `v*` tag across:
- `windows-latest` → `.exe` (NSIS) & `.msi`
- `macos-latest` → `.dmg` & `.app`
- `ubuntu-22.04` → `.AppImage` & `.deb`

Artifacts are uploaded to a draft GitHub Release (`EyeGuard v__VERSION__`).

---

## 9. Local Development & Verification

```bash
# Install dependencies
npm install

# Run in dev mode (Vite + Tauri hot reload)
npm run tauri dev

# Verify frontend TypeScript + Vite build
npm run build

# Verify Rust backend compilation
cargo check --manifest-path src-tauri/Cargo.toml

# Build production installers locally
npm run tauri build
```

For PR guidelines, see [CONTRIBUTING.md](../CONTRIBUTING.md).
