# Contributing to EyeGuard

Thank you for contributing to **EyeGuard**! All improvements — bug fixes, UI polish, documentation, and new eye-health features — are welcome.

## Getting Started

1. **Prerequisites**:
   - [Node.js](https://nodejs.org/) 20+
   - [Rust](https://www.rust-lang.org/tools/install) (stable)
   - [Tauri v2 prerequisites](https://tauri.app/start/prerequisites/) for your OS
2. **Fork & clone** the repository:
   ```bash
   git clone https://github.com/<your-username>/EyeGuard.git
   cd EyeGuard
   ```
3. **Install dependencies & run in dev mode**:
   ```bash
   npm install
   npm run tauri dev
   ```

## Project Structure

- `src/pages/` — Individual app pages (`DashboardPage`, `TimerPage`, `DisplayPage`, `StatsPage`, `SettingsPage`)
- `src/components/` — Reusable UI components (`Toggle`)
- `src/utils/` — Shared formatting helpers (`format.ts`)
- `src/types.ts` — Shared TypeScript interfaces matching the Rust backend
- `src-tauri/src/` — Rust backend (`timer.rs`, `display.rs`, `stats.rs`, `autostart.rs`, `lib.rs`)

## Pull Request Guidelines

- Run `npm run build` and `cargo check --manifest-path src-tauri/Cargo.toml` before opening a PR.
- Keep commits focused and descriptive.
- Add brief comments/docstrings when introducing new modules or non-obvious logic.
