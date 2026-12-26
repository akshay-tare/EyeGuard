import { invoke } from "@tauri-apps/api/core";
import { CalendarClock, Moon, Sun } from "lucide-react";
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
          <span>Color Temperature ({display.settings.color_temp_kelvin}K)</span>
          <input
            className="kelvin-slider"
            type="range"
            min={2700}
            max={6500}
            step={100}
            value={display.settings.color_temp_kelvin}
            onChange={(e) =>
              updateDisplay("color_temp_kelvin", Number(e.target.value))
            }
            style={{ width: 220 }}
          />
        </div>
        <div className="row">
          <span>Presets</span>
          <div className="segmented">
            <button className="btn" onClick={() => applyPreset(3200)}>
              Warm (3200K)
            </button>
            <button className="btn" onClick={() => applyPreset(4200)}>
              Evening (4200K)
            </button>
            <button className="btn" onClick={onResetDisplay}>
              Reset (6500K)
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
