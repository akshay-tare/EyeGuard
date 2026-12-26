import {
  BookOpen,
  Clock,
  Keyboard,
  MonitorOff,
  ShieldCheck,
  SunMedium,
} from "lucide-react";

/**
 * In-app comprehensive User Guide covering EyeGuard's core concepts,
 * break overlay controls, display profiles, hotkeys, and local privacy model.
 */
export function GuidePage() {
  return (
    <div className="stack">
      <div className="card">
        <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BookOpen size={17} color="var(--accent)" />
          Quick Start — The 20-20-20 Rule
        </h3>
        <p className="card-subtitle" style={{ marginTop: 6 }}>
          Every <strong>20 minutes</strong> of screen time, look at something{" "}
          <strong>20 feet away</strong> for <strong>20 seconds</strong>. EyeGuard runs
          quietly in your system tray and guides each break automatically.
        </p>
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Clock size={16} color="var(--accent)" />
            Breaks & Timer
          </h3>
          <p className="card-subtitle">
            Choose between <strong>20-20-20</strong>, <strong>Pomodoro 25/5</strong>, or{" "}
            <strong>Deep Work 50/10</strong>, or set your own interval.
          </p>
          <p className="card-subtitle">
            During a break, use <strong>-5m / -1m / +1m / +2m / +5m / +10m</strong> to
            adjust time (minimum 20s), <strong>Next Tip</strong> to browse the 16-tip
            wellness library, or <strong>Snooze +2m</strong> to delay the break.
          </p>
          <p className="card-subtitle">
            Enable <strong>Strict Mode</strong> to hide Skip & Snooze until the break completes.
          </p>
        </div>

        <div className="card stack">
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SunMedium size={16} color="var(--warning)" />
            Display Profiles & Calibration
          </h3>
          <p className="card-subtitle">
            Pick one-click profiles: <strong>Work</strong>, <strong>Browsing</strong>,{" "}
            <strong>Reading</strong>, <strong>Movie</strong>, or <strong>Gaming</strong>.
            Tweaking any slider automatically saves to your <strong>Custom</strong> profile.
          </p>
          <p className="card-subtitle">
            Use <strong>Display Calibration</strong> to fine-tune Red, Green, Blue, and
            Gamma. <strong>Reset All Display</strong> resets warmth/RGB/gamma while keeping
            your current brightness.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack">
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MonitorOff size={16} color="var(--success)" />
            Screen Off & System Tray
          </h3>
          <p className="card-subtitle">
            Click <strong>Screen Off</strong> (top-right corner of the break screen) to
            power down your monitors cleanly. Move your mouse or press any key to wake
            them — EyeGuard automatically re-applies your display calibration on wake.
          </p>
          <p className="card-subtitle">
            Closing the main window minimizes EyeGuard to the system tray, where you can
            toggle <strong>Night Shift</strong>, <strong>Pause 1 hour</strong>, or{" "}
            <strong>Take Break Now</strong>.
          </p>
        </div>

        <div className="card stack">
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Keyboard size={16} color="var(--accent)" />
            Global Keyboard Shortcuts
          </h3>
          <div className="row" style={{ paddingTop: 4 }}>
            <span>Take break immediately</span>
            <span>
              <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Alt</kbd>+
              <kbd className="kbd">B</kbd>
            </span>
          </div>
          <div className="row">
            <span>Pause timer for 1 hour</span>
            <span>
              <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Alt</kbd>+
              <kbd className="kbd">P</kbd>
            </span>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={16} color="var(--success)" />
          Privacy & Local Data
        </h3>
        <p className="card-subtitle" style={{ marginTop: 6 }}>
          EyeGuard stores everything locally on your device inside{" "}
          <code>AppData\Local\com.eyeguard.desktop\</code> (<code>eyeguard-stats.json</code>,{" "}
          <code>eyeguard-timer.json</code>, <code>eyeguard-display.json</code>). There is{" "}
          <strong>no telemetry</strong>, no cloud sync, and webcam previews stay 100%
          on-device.
        </p>
      </div>
    </div>
  );
}
