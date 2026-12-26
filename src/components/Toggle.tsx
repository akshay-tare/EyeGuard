/**
 * Props for the reusable pill toggle switch component.
 */
interface ToggleProps {
  /** Whether the switch is currently turned on. */
  checked: boolean;
  /** Callback fired with the new boolean state when the user toggles the switch. */
  onChange: (next: boolean) => void;
}

/**
 * Accessible pill-style toggle switch used across Settings, Breaks & Timer, and Display pages.
 * Styling is controlled by `.toggle` and `.toggle-slider` in `src/App.css`.
 */
export function Toggle({ checked, onChange }: ToggleProps) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="toggle-slider" />
    </label>
  );
}
