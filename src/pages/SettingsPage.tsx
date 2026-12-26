import { invoke } from "@tauri-apps/api/core";
import { Coffee, RotateCcw } from "lucide-react";
import { Toggle } from "../components/Toggle";

interface SettingsPageProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  autostart: boolean;
  setAutostart: React.Dispatch<React.SetStateAction<boolean>>;
  onResetAll: () => void;
}

/**
 * Settings page for appearance (light/dark theme), system tray status,
 * Windows startup toggle, global hotkey reference, and Buy Me a Coffee support link.
 */
export function SettingsPage({
  theme,
  onToggleTheme,
  autostart,
  setAutostart,
  onResetAll,
}: SettingsPageProps) {
  return (
    <div className="card stack">
      <div className="row" style={{ paddingTop: 0 }}>
        <div>
          <div className="card-title">Appearance</div>
          <p className="card-subtitle">
            Switch between calm dark mode and crisp light mode.
          </p>
        </div>
        <button className="btn" onClick={onToggleTheme}>
          {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
        </button>
      </div>

      <div className="row">
        <div>
          <div className="card-title">Minimize to system tray</div>
          <p className="card-subtitle">
            Closing the window keeps EyeGuard running in the tray.
          </p>
        </div>
        <span className="badge">Active</span>
      </div>

      <div className="row">
        <div>
          <div className="card-title">Launch on Windows startup</div>
          <p className="card-subtitle">
            Automatically start EyeGuard in the system tray when you sign in.
          </p>
        </div>
        <Toggle
          checked={autostart}
          onChange={(next) => {
            setAutostart(next);
            invoke<boolean>("set_autostart_enabled", { enabled: next })
              .then(setAutostart)
              .catch(() => {});
          }}
        />
      </div>

      <div className="row">
        <div>
          <div className="card-title">Global Hotkeys</div>
          <p className="card-subtitle">
            <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Alt</kbd>+
            <kbd className="kbd">B</kbd> break now · <kbd className="kbd">Ctrl</kbd>+
            <kbd className="kbd">Alt</kbd>+<kbd className="kbd">P</kbd> pause 1 hour.
          </p>
        </div>
        <span className="badge">Active</span>
      </div>

      <div className="row">
        <div>
          <div className="card-title">Reset All Settings</div>
          <p className="card-subtitle">
            Restore default timer, display calibration, reminders, and appearance.
          </p>
        </div>
        <button
          className="btn"
          style={{ borderColor: "rgba(248, 113, 113, 0.45)", color: "var(--danger)" }}
          onClick={() => {
            if (window.confirm("Reset all EyeGuard settings back to defaults?")) {
              onResetAll();
            }
          }}
        >
          <RotateCcw size={14} />
          Reset All
        </button>
      </div>

      <div className="row">
        <div>
          <div className="card-title">Support EyeGuard</div>
          <p className="card-subtitle">
            Enjoying EyeGuard? Support ongoing development on Buy Me a Coffee.
          </p>
        </div>
        <a
          href="https://buymeacoffee.com/akshaytare"
          target="_blank"
          rel="noreferrer"
          className="btn"
          style={{ textDecoration: "none" }}
        >
          <Coffee size={15} />
          Buy Me a Coffee
        </a>
      </div>
    </div>
  );
}
