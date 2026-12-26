import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  BookOpen,
  Briefcase,
  CalendarClock,
  Film,
  Gamepad2,
  Globe,
  Moon,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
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

const PROFILE_ICONS: Record<string, typeof Briefcase> = {
  work: Briefcase,
  browsing: Globe,
  reading: BookOpen,
  movie: Film,
  gaming: Gamepad2,
};

const DISPLAY_PROFILES: {
  id: string;
  label: string;
  night_shift_enabled: boolean;
  color_temp_kelvin: number;
  brightness_percent: number;
  red_balance: number;
  green_balance: number;
  blue_balance: number;
  gamma_curve: number;
}[] = [
  {
    id: "work",
    label: "Work",
    night_shift_enabled: true,
    color_temp_kelvin: 5200,
    brightness_percent: 90,
    red_balance: 100,
    green_balance: 100,
    blue_balance: 96,
    gamma_curve: 1.0,
  },
  {
    id: "browsing",
    label: "Browsing",
    night_shift_enabled: true,
    color_temp_kelvin: 4600,
    brightness_percent: 80,
    red_balance: 100,
    green_balance: 98,
    blue_balance: 92,
    gamma_curve: 1.0,
  },
  {
    id: "reading",
    label: "Reading",
    night_shift_enabled: true,
    color_temp_kelvin: 3400,
    brightness_percent: 65,
    red_balance: 100,
    green_balance: 90,
    blue_balance: 78,
    gamma_curve: 1.05,
  },
  {
    id: "movie",
    label: "Movie",
    night_shift_enabled: true,
    color_temp_kelvin: 5800,
    brightness_percent: 85,
    red_balance: 100,
    green_balance: 100,
    blue_balance: 100,
    gamma_curve: 1.15,
  },
  {
    id: "gaming",
    label: "Gaming",
    night_shift_enabled: false,
    color_temp_kelvin: 6500,
    brightness_percent: 100,
    red_balance: 100,
    green_balance: 100,
    blue_balance: 100,
    gamma_curve: 1.1,
  },
];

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

  const activeProfileId =
    DISPLAY_PROFILES.find(
      (p) =>
        p.night_shift_enabled === display.settings.night_shift_enabled &&
        (!p.night_shift_enabled || p.color_temp_kelvin === display.settings.color_temp_kelvin) &&
        p.brightness_percent === display.settings.brightness_percent &&
        p.red_balance === display.settings.red_balance &&
        p.green_balance === display.settings.green_balance &&
        p.blue_balance === display.settings.blue_balance &&
        Math.abs(p.gamma_curve - display.settings.gamma_curve) < 0.01,
    )?.id ?? "custom";

  const applyProfile = (p: (typeof DISPLAY_PROFILES)[number]) => {
    const next = {
      ...display.settings,
      night_shift_enabled: p.night_shift_enabled,
      color_temp_kelvin: p.color_temp_kelvin,
      brightness_percent: p.brightness_percent,
      red_balance: p.red_balance,
      green_balance: p.green_balance,
      blue_balance: p.blue_balance,
      gamma_curve: p.gamma_curve,
    };
    setDisplay((prev) => ({
      ...prev,
      settings: next,
      active_kelvin: next.night_shift_enabled ? next.color_temp_kelvin : 6500,
    }));
    invoke<DisplaySnapshot>("update_display_settings", { settings: next }).catch(() => {});
  };

  // Persist user's last custom settings whenever they aren't matching a built-in profile.
  useEffect(() => {
    if (activeProfileId === "custom") {
      localStorage.setItem(
        "eyeguard-custom-display-profile",
        JSON.stringify({
          night_shift_enabled: display.settings.night_shift_enabled,
          color_temp_kelvin: display.settings.color_temp_kelvin,
          brightness_percent: display.settings.brightness_percent,
          red_balance: display.settings.red_balance,
          green_balance: display.settings.green_balance,
          blue_balance: display.settings.blue_balance,
          gamma_curve: display.settings.gamma_curve,
        }),
      );
    }
  }, [activeProfileId, display.settings]);

  const applySavedCustom = () => {
    try {
      const raw = localStorage.getItem("eyeguard-custom-display-profile");
      if (!raw) return;
      const saved = JSON.parse(raw);
      const next = { ...display.settings, ...saved };
      setDisplay((prev) => ({
        ...prev,
        settings: next,
        active_kelvin: next.night_shift_enabled ? next.color_temp_kelvin : 6500,
      }));
      invoke<DisplaySnapshot>("update_display_settings", { settings: next }).catch(() => {});
    } catch {
      // Ignore malformed localStorage entry.
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ paddingTop: 0, borderBottom: "none", paddingBottom: 0, flexWrap: "wrap" }}>
          <div>
            <h3 className="card-title">Display Profiles</h3>
            <p className="card-subtitle">One-click presets tuned for your activity.</p>
          </div>
          <div className="segmented" style={{ flexWrap: "wrap" }}>
            {DISPLAY_PROFILES.map((p) => {
              const Icon = PROFILE_ICONS[p.id] ?? Sliders;
              return (
                <button
                  key={p.id}
                  className={`btn ${activeProfileId === p.id ? "active" : ""}`}
                  onClick={() => applyProfile(p)}
                >
                  <Icon size={14} />
                  {p.label}
                </button>
              );
            })}
            <button
              className={`btn ${activeProfileId === "custom" ? "active" : ""}`}
              onClick={applySavedCustom}
              title="Switch back to your last saved custom settings"
            >
              <SlidersHorizontal size={14} />
              Custom
            </button>
          </div>
        </div>
      </div>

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
