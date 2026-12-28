<div align="center">

<img src="src-tauri/icons/128x128.png" alt="EyeGuard Logo" width="96" height="96" />

# EyeGuard

**A lightweight, privacy-first Screen Eye Health desktop app built with Tauri v2, React, TypeScript & Rust.**

*Protect your eyes. Build calmer screen habits. Keep 100% of your data on your device.*

<br />

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support%20EyeGuard-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/akshaytare)
[![Website](https://img.shields.io/badge/Website-Live%20Site-0ea5e9?style=for-the-badge)](https://akshay-tare.github.io/EyeGuard/)
[![User Guide](https://img.shields.io/badge/Docs-User%20Guide-10b981?style=for-the-badge)](docs/USER_GUIDE.md)
[![Developer Guide](https://img.shields.io/badge/Docs-Developer%20Guide-a78bfa?style=for-the-badge)](docs/DEVELOPER_GUIDE.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8?style=for-the-badge)](LICENSE)

[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0ea5e9?style=flat-square)](#download--install)
[![Tauri v2](https://img.shields.io/badge/Built%20with-Tauri%20v2-24C8D8?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Rust](https://img.shields.io/badge/Rust-Native%20Backend-orange?style=flat-square&logo=rust&logoColor=white)](https://www.rust-lang.org/)

</div>

---

## ✨ Features

| Feature | Description |
| :--- | :--- |
| **⏱ 20-20-20 Break Timer** | Customizable work/break cadence with **20-20-20**, **Pomodoro 25/5**, and **Deep Work 50/10** presets. |
| **🧘 Multi-Monitor Break Overlay** | Calm glassmorphic overlay across all displays with a **16-tip wellness library**, **Screen Off**, **`-5m/-1m/+1m/+2m/+5m/+10m`** pills, **Strict Mode**, and a minimal two-note harmonic bell. |
| **🌙 Night Shift & Display Profiles** | Instant one-click profiles (**Work**, **Browsing**, **Reading**, **Movie**, **Gaming**, **Custom**), warm-to-daylight Kelvin slider (`2700K–6500K`), and local-time scheduling. |
| **🎛 RGB & Gamma Calibration** | Real-time Red/Green/Blue balance, gamma curve, brightness dimming, and **Reset All Display** (preserves brightness). |
| **🤖 Smart Auto-Pause** | Automatically pauses during idle time and fullscreen apps, games, or presentations. |
| **🧩 Searchable App Exclusions** | Pick running apps with **real Windows `.exe` icons** or type executable names manually. |
| **📊 Stats, Streaks & Export** | Daily goal adherence bar, active screen time, streaks, 7-day chart, and one-click **CSV / JSON export**. |
| **⌨ Global Hotkeys** | System-wide **`Ctrl+Alt+B`** (Break Now) and **`Ctrl+Alt+P`** (Pause 1 hour) from any app. |
| **📷 Opt-In Webcam Monitor** | 100% local camera preview with device selector and configurable blink/distance/posture thresholds. |
| **🎨 Modern Desktop Polish** | Calm **Dark** & crisp **Light** themes, smooth transitions, system tray quick controls, and Windows startup toggle. |

---

## 📥 Download & Install

Grab the latest release from [**GitHub Releases**](https://github.com/akshay-tare/EyeGuard/releases):

| OS | Recommended | Alternative | Notes |
| :--- | :--- | :--- | :--- |
| ![Windows](https://img.shields.io/badge/Windows-0078D6?style=flat-square&logo=windows&logoColor=white) | [**`EyeGuard_0.1.0_x64-setup.exe`**](https://github.com/akshay-tare/EyeGuard/releases/download/v0.1.0/EyeGuard_0.1.0_x64-setup.exe) | [`EyeGuard_0.1.0_x64_en-US.msi`](https://github.com/akshay-tare/EyeGuard/releases/download/v0.1.0/EyeGuard_0.1.0_x64_en-US.msi) | Windows 10 / 11 (x64) |
| ![macOS](https://img.shields.io/badge/macOS-000000?style=flat-square&logo=apple&logoColor=white) | [**Download `.dmg`**](https://github.com/akshay-tare/EyeGuard/releases/tag/v0.1.0) | — | Drag to Applications |
| ![Linux](https://img.shields.io/badge/Linux-FCC624?style=flat-square&logo=linux&logoColor=black) | [**Download `.AppImage`**](https://github.com/akshay-tare/EyeGuard/releases/tag/v0.1.0) | [`.deb`](https://github.com/akshay-tare/EyeGuard/releases/tag/v0.1.0) | `chmod +x` to run AppImage |

> **Windows SmartScreen:** Since EyeGuard is free and open source (unsigned), click **More info → Run anyway** on first launch if prompted.
>
> 📖 Looking for detailed instructions? Check out the full [**User Guide →**](docs/USER_GUIDE.md)

---

## ⌨ Global Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl` + `Alt` + `B` | Trigger an eye break immediately |
| `Ctrl` + `Alt` + `P` | Pause timer for 1 hour |

---

## 🛠 Development

```bash
# 1. Clone the repository
git clone git@github.com:akshay-tare/EyeGuard.git
cd EyeGuard

# 2. Install frontend dependencies
npm install

# 3. Run in development mode
npm run tauri dev

# 4. Build production installers (.exe / .msi / .dmg / .AppImage)
npm run tauri build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) if you'd like to contribute!

---

## 🗂 Project Structure

```text
├── docs/USER_GUIDE.md      # Comprehensive user documentation
├── src/
│   ├── components/         # Reusable UI components (Toggle)
│   ├── data/               # 16-tip wellness library (healthTips.ts)
│   ├── pages/              # Dashboard, Timer, Display, Stats, Settings, Guide
│   ├── utils/              # Shared formatting helpers
│   ├── BreakOverlay.tsx    # Multi-monitor break overlay
│   └── VisionMonitor.tsx   # Opt-in local webcam monitor
└── src-tauri/src/
    ├── timer.rs            # 20-20-20 engine, idle/fullscreen checks, app icons
    ├── display.rs          # Night Shift, RGB/Gamma calibration, Screen Off
    ├── stats.rs            # Local JSON stats, streaks, CSV/JSON export
    ├── autostart.rs        # Windows startup registry toggle
    └── lib.rs              # Tauri bootstrap, tray menu, global hotkeys
```

---

## 🔒 Privacy First

**Zero telemetry. Zero cloud sync. Zero accounts.**

All settings and stats stay strictly on your machine in `%LOCALAPPDATA%\com.eyeguard.desktop\` (`eyeguard-stats.json`, `eyeguard-timer.json`, `eyeguard-display.json`). The optional webcam monitor processes frames locally inside your device.

---

<div align="center">

### Made with care for tired eyes

If **EyeGuard** helps you feel better at your desk, consider supporting its development:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-akshaytare-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/akshaytare)

<br />

[MIT License](LICENSE) © 2026 [Akshay Tare](https://github.com/akshay-tare)

</div>
