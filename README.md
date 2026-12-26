# EyeGuard

A lightweight, privacy-first **Windows Screen Eye Health** desktop app built with **Tauri v2**, **React**, **TypeScript**, and **Rust**.

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support%20EyeGuard-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/akshaytare)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8?style=for-the-badge)](LICENSE)
[![User Guide](https://img.shields.io/badge/Docs-User%20Guide-10b981?style=for-the-badge)](docs/USER_GUIDE.md)

## Features

- **20-20-20 Break Timer**: Customizable work/break cadence with **20-20-20**, **Pomodoro 25/5**, and **Deep Work 50/10** presets.
- **Multi-Monitor Break Overlay**: Always-on-top, glassmorphic overlay spawned across all connected displays with rotating guided eye exercises, **Strict Mode**, **Snooze (+2m)**, **Skip**, and a soft ambient chime.
- **Smart Auto-Pause**: Automatically pauses during idle time (`GetLastInputInfo`) and fullscreen apps / presentations (`SHQueryUserNotificationState`).
- **Night Shift & Dimming**: Windows `SetDeviceGammaRamp` color temperature (`2700K–6500K`) with local-time scheduling, warm-to-daylight slider, brightness dimming, and automatic backup & restore on exit.
- **Global Hotkeys**: System-wide shortcuts — `Ctrl+Alt+B` (break now) and `Ctrl+Alt+P` (pause 1 hour).
- **App Exclusions Picker**: Searchable picker with real Windows `.exe` icons (plus manual entry) to manage excluded apps.
- **Local Stats & Streaks**: Tracks active screen time, daily goal adherence, streaks, 7-day chart, and one-click **CSV / JSON export**.
- **Privacy-First Webcam Monitor**: Opt-in, 100% local camera preview with device selector and alert threshold settings. Zero frames leave your device.
- **System Tray & Windows Startup**: Minimizes cleanly to the tray with quick actions and an optional **Launch on Windows startup** toggle.
- **Light & Dark Themes**: Calm dark mode and crisp light mode persisted locally.

## Tech Stack

- **Desktop Shell**: [Tauri v2](https://tauri.app/) (Rust + Win32 APIs via `windows-sys`)
- **Frontend**: React 19, TypeScript, Vite, `lucide-react`
- **Packaging**: Windows NSIS (`.exe`) and WiX (`.msi`) installers

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run tauri dev

# Build Windows installers (.exe / .msi)
npm run tauri build
```

## Privacy

All settings, stats, and webcam previews stay strictly on your local machine inside your Windows app data directory (`eyeguard-stats.json`, `eyeguard-timer.json`, `eyeguard-display.json`). There is no telemetry, no cloud sync, and no external tracking.

## Support

If EyeGuard helps protect your eyes, consider supporting its development:

https://buymeacoffee.com/akshaytare

## License

[MIT](LICENSE) © Akshay Tare
