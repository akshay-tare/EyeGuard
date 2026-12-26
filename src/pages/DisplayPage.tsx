import { invoke } from "@tauri-apps/api/core";
import { CalendarClock, Moon, RotateCcw, Sliders, Sun } from "lucide-react";
import { Toggle } from "../components/Toggle";
import type { DisplaySettings, DisplaySnapshot } from "../types";

interface DisplayPageProps {
  display: DisplaySnapshot;
  setDisplay: React.Dispatch<React.SetStateAction<DisplaySnapshot>>;
  updateDisplay: <K extends keyof DisplaySettings>(
    key: K,
    value: DisplaySettings[K],
  ) => void;
  onResetDisplay: () => void;
}

/**
 * Display & Night Shift page for controlling Windows color temperature (`SetDeviceGammaRamp`),
 * software brightness dimming, quick warmth presets, and local-time scheduling.
 */
export function DisplayPage({
  display,
  setDisplay,
  updateDisplay,
  onResetDisplay,
}: DisplayPageProps) {
  const applyPreset = (kelvin: number) => {
    const next = {
      ...display.settings,
      night_shift_enabled: true,
      color_temp_kelvin: kelvin,
    };
    invoke<DisplaySnapshot>("update_display_settings", { settings: next })
      .then(setDisplay)
      .catch(() => {});
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Moon size={16} color="var(--warning)" />
              Night Shift (Color Temperature)
            </h3>
            <p className="card-subtitle">
              Uses Windows SetDeviceGammaRamp with automatic backup & restore on Quit.
            </p>
          </div>
          <Toggle
            checked={display.settings.night_shift_enabled}
            onChange={(next) => updateDisplay("night_shift_enabled", next)}
          />
        </div>
        <div className="row">
          <span>
            Color Temperature (
            {display.settings.night_shift_enabled
              ? `${display.settings.color_temp_kelvin}K`
              : "6500K · Off"}
            )
          </span>
          <input
            className="kelvin-slider"
            type="range"
            min={2700}
            max={6500}
            step={100}
            value={display.settings.color_temp_kelvin}
            onChange={(e) => {
              const kelvin = Number(e.target.value);
              const next = {
                ...display.settings,
                night_shift_enabled: true,
                color_temp_kelvin: kelvin,
              };
              setDisplay((prev) => ({ ...prev, settings: next, active_kelvin: kelvin }));
              invoke<DisplaySnapshot>("update_display_settings", { settings: next }).catch(() => {});
            }}
            style={{ width: 220, opacity: display.settings.night_shift_enabled ? 1 : 0.65 }}
          />
        </div>
        <div className="row">
          <span>Presets</span>
          <div className="segmented">
            <button
              className={`btn ${display.settings.night_shift_enabled && display.settings.color_temp_kelvin === 3200 ? "active" : ""}`}
              onClick={() => applyPreset(3200)}
            >
              Warm (3200K)
            </button>
            <button
              className={`btn ${display.settings.night_shift_enabled && display.settings.color_temp_kelvin === 4200 ? "active" : ""}`}
              onClick={() => applyPreset(4200)}
            >
              Evening (4200K)
            </button>
            <button
              className={`btn ${!display.settings.night_shift_enabled ? "active" : ""}`}
              onClick={onResetDisplay}
            >
              Daylight (6500K)
            </button>
          </div>
        </div>
      </div>

      <div className="card stack">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Sun size={16} color="var(--accent)" />
              Screen Brightness / Dimming
            </h3>
            <p className="card-subtitle">{display.brightness_mode}</p>
          </div>
          <span className="badge">{display.settings.brightness_percent}%</span>
        </div>
        <div className="row">
          <span>Brightness</span>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={display.settings.brightness_percent}
            onChange={(e) =>
              updateDisplay("brightness_percent", Number(e.target.value))
            }
            style={{ width: 220 }}
          />
        </div>
      </div>

      <div className="card stack">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Sliders size={16} color="var(--accent)" />
              Display Calibration (RGB & Gamma)
            </h3>
            <p className="card-subtitle">
              Fine-tune individual red, green, and blue channels plus the gamma curve.
            </p>
          </div>
          <button className="btn" onClick={onResetDisplay}>
            <RotateCcw size={14} />
            Reset All Display
          </button>
        </div>
        <div className="row">
          <span>Red Balance ({display.settings.red_balance}%)</span>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={display.settings.red_balance}
            onChange={(e) => updateDisplay("red_balance", Number(e.target.value))}
            style={{ width: 220, accentColor: "#ef4444" }}
          />
        </div>
        <div className="row">
          <span>Green Balance ({display.settings.green_balance}%)</span>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={display.settings.green_balance}
            onChange={(e) => updateDisplay("green_balance", Number(e.target.value))}
            style={{ width: 220, accentColor: "#22c55e" }}
          />
        </div>
        <div className="row">
          <span>Blue Balance ({display.settings.blue_balance}%)</span>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={display.settings.blue_balance}
            onChange={(e) => updateDisplay("blue_balance", Number(e.target.value))}
            style={{ width: 220, accentColor: "#3b82f6" }}
          />
        </div>
        <div className="row">
          <span>Gamma Curve ({display.settings.gamma_curve.toFixed(2)})</span>
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.05}
            value={display.settings.gamma_curve}
            onChange={(e) => updateDisplay("gamma_curve", Number(e.target.value))}
            style={{ width: 220 }}
          />
        </div>
      </div>

      <div className="card stack">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <CalendarClock size={16} color="var(--success)" />
              Night Shift Schedule
            </h3>
            <p className="card-subtitle">
              Automatically enable warm color temperature during evening hours (local time).
            </p>
          </div>
          <Toggle
            checked={display.settings.schedule_enabled}
            onChange={(next) => updateDisplay("schedule_enabled", next)}
          />
        </div>
        <div className="row">
          <span>Start hour (0–23)</span>
          <input
            className="input-num"
            type="number"
            min={0}
            max={23}
            value={display.settings.schedule_start_hour}
            onChange={(e) =>
              updateDisplay(
                "schedule_start_hour",
                Math.min(23, Math.max(0, Number(e.target.value) || 20)),
              )
            }
          />
        </div>
        <div className="row">
          <span>End hour (0–23)</span>
          <input
            className="input-num"
            type="number"
            min={0}
            max={23}
            value={display.settings.schedule_end_hour}
            onChange={(e) =>
              updateDisplay(
                "schedule_end_hour",
                Math.min(23, Math.max(0, Number(e.target.value) || 6)),
              )
            }
          />
        </div>
      </div>
    </div>
  );
}
