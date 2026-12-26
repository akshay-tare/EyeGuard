<div align="center">

# EyeGuard — User Guide

**Protect your eyes, build healthier screen habits, and keep your data 100% private.**

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support%20EyeGuard-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/akshaytare)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8?style=for-the-badge)](../LICENSE)
[![Back to README](https://img.shields.io/badge/←%20Back%20to-README-10b981?style=for-the-badge)](../README.md)

</div>

---

## Table of Contents

1. [Getting Started](#1-getting-started)
2. [How the 20-20-20 Rule Works](#2-how-the-20-20-20-rule-works)
3. [Breaks & Timer](#3-breaks--timer)
4. [The Break Overlay](#4-the-break-overlay)
5. [Display Profiles & Night Shift](#5-display-profiles--night-shift)
6. [Display Calibration (RGB & Gamma)](#6-display-calibration-rgb--gamma)
7. [Smart Auto-Pause & Excluded Apps](#7-smart-auto-pause--excluded-apps)
8. [Stats, Streaks & Export](#8-stats-streaks--export)
9. [Global Keyboard Shortcuts](#9-global-keyboard-shortcuts)
10. [System Tray & Windows Startup](#10-system-tray--windows-startup)
11. [Privacy & Local Data](#11-privacy--local-data)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. Getting Started

1. Download the latest installer from **GitHub Releases**:
   - **Windows**: `EyeGuard_x64-setup.exe` (NSIS) or `EyeGuard_x64_en-US.msi`
   - **macOS**: `.dmg`
   - **Linux**: `.AppImage` or `.deb`
2. Launch **EyeGuard**. It opens the main dashboard and adds an icon to your **system tray**.
3. Closing the window minimizes EyeGuard to the tray so protection stays active in the background.

---

## 2. How the 20-20-20 Rule Works

```mermaid
flowchart LR
    A["Work Session<br/>(20 min)"] --> B["Pre-Break Warning<br/>(10s before)"]
    B --> C["Break Overlay<br/>(20 sec)"]
    C --> D["Look 20 ft away<br/>+ Guided Tip"]
    D --> A
```

Every **20 minutes** of active screen time, EyeGuard gently reminds you to look at something **20 feet away** for **20 seconds**.

---

## 3. Breaks & Timer

Navigate to **Breaks & Timer** in the sidebar to customize your rhythm:

| Preset | Work Interval | Break Duration | Best For |
| :--- | :---: | :---: | :--- |
| **20-20-20** | 20 min | 20 sec | All-day eye relief |
| **Pomodoro 25/5** | 25 min | 5 min | Focused sprint sessions |
| **Deep Work 50/10** | 50 min | 10 min | Long coding or design blocks |

You can also customize:
- **Daily break goal** (default: `12` breaks/day) with live adherence progress on the Dashboard.
- **Strict Mode** — hides **Skip Break** and **Snooze +2m** until the break finishes.
- **Gentle break chime** — minimal two-note harmonic bell synthesized with zero audio asset bloat (toggleable ON/OFF).
- **Custom break reminders** — add personal cues (*"Drink water"*, *"Drop shoulders"*) that rotate alongside the built-in 16-tip library.

---

## 4. The Break Overlay

When a break begins, a calm, glassmorphic overlay appears across **all connected monitors**:

- **Tip Counter (`Tip X / 16`)** — top-left corner showing your position in the curated wellness library (**Eye Care**, **Posture**, **Hydration**, **Breathing**, **Stretch**).
- **Screen Off** — top-right corner button to power off your monitors cleanly. Move your mouse or press any key to wake them (your display calibration is automatically re-applied on wake).
- **Live Time Pills (`-5m`, `-1m`, `+1m`, `+2m`, `+5m`, `+10m`)** — adjust the active break on the fly (enforces a **20-second minimum floor**).
- **Next Tip** — cycle smoothly through all 16 predefined tips and your custom reminders.
- **Snooze +2m** — dismisses the break and reminds you again in 2 minutes.
- **Skip Break** — skips the current break and resets the work timer.

---

## 5. Display Profiles & Night Shift

Open **Display & Night Shift** to pick one-click presets tuned for your activity:

| Profile | Color Temp | Brightness | R / G / B | Gamma |
| :--- | :---: | :---: | :---: | :---: |
| **Work** | `5200K` | `90%` | `100 / 100 / 96` | `1.00` |
| **Browsing** | `4600K` | `80%` | `100 / 98 / 92` | `1.00` |
| **Reading** | `3400K` | `65%` | `100 / 90 / 78` | `1.05` |
| **Movie** | `5800K` | `85%` | `100 / 100 / 100` | `1.15` |
| **Gaming** | `6500K` (Off) | `100%` | `100 / 100 / 100` | `1.10` |
| **Custom** | Saved | Saved | Saved | Saved |

> [!TIP]
> Dragging the **Color Temperature** slider automatically turns **Night Shift ON** and saves your tweaks to the **Custom** profile — so you can switch to **Work** or **Movie** and jump right back to **Custom** anytime.

You can also enable **Night Shift Schedule** to automatically activate warm tones during evening hours using your local Windows time.

---

## 6. Display Calibration (RGB & Gamma)

Fine-tune your screen with instant, zero-lag GPU gamma ramp controls:
- **Red / Green / Blue balance** (`50%–100%`)
- **Gamma curve** (`0.80–1.40`)
- **Reset All Display** — restores neutral `6500K`, `100%` R/G/B, and `1.00` gamma while **keeping your current brightness** intact.

> [!NOTE]
> EyeGuard uses a safe Windows gamma range (`55%–100%`) internally for dimming so GPU drivers never reject the gamma ramp.

---

## 7. Smart Auto-Pause & Excluded Apps

EyeGuard automatically pauses your timer when:
- **You are idle** (no keyboard/mouse activity for your configured timeout).
- **A fullscreen app, game, or presentation is active**.

Under **Breaks & Timer → Exclusions & Custom Reminders**, use the **searchable running-app picker** (with real Windows `.exe` icons) or type an executable name manually (e.g., `photoshop.exe`, `vlc.exe`).

---

## 8. Stats, Streaks & Export

Open **Stats & Insights** to view:
- **Today's Screen Time** (active non-idle time)
- **Current & Best Streak** (consecutive days with completed breaks)
- **7-Day Bar Chart** of completed 20-20-20 breaks
- One-click **Export CSV** and **Export JSON** buttons

---

## 9. Global Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl` + `Alt` + `B` | Trigger a break immediately from any app |
| `Ctrl` + `Alt` + `P` | Pause the timer for 1 hour from any app |

---

## 10. System Tray & Windows Startup

Right-click the **EyeGuard** icon in your system tray for instant actions:
- **Open EyeGuard**
- **Take Break Now**
- **Toggle Night Shift**
- **Pause 1 hour**
- **Quit** (safely restores your original monitor gamma ramp and flushes stats)

Toggle **Launch on Windows startup** inside **Settings** to start EyeGuard automatically when you sign in.

---

## 11. Privacy & Local Data

EyeGuard is **100% local and privacy-first**. No telemetry, no accounts, no cloud sync.

All configuration and stats live locally in:
```text
%LOCALAPPDATA%\com.eyeguard.desktop\
├── eyeguard-stats.json
├── eyeguard-timer.json
└── eyeguard-display.json
```

The optional **Eye & Posture** webcam preview runs strictly on your device — zero video frames are ever stored or uploaded.

---

## 12. Troubleshooting

- **Night Shift / RGB sliders don't change the screen**: Check that **Windows Night light** and **HDR** are disabled in Windows Display Settings, as they override GPU gamma ramps.
- **Monitor wakes up at full brightness**: EyeGuard automatically re-applies your saved gamma ramp every 5 seconds after wake.
- **Reset everything cleanly**: Go to **Settings → Reset All Settings**.

---

<div align="center">

If **EyeGuard** helps keep your eyes fresh, consider supporting the project:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-akshaytare-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/akshaytare)

</div>
