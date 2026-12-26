import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ShieldCheck } from "lucide-react";

/**
 * Opt-in, 100% local webcam monitor page.
 * All camera frames stay strictly inside the user's device (no uploads or cloud calls).
 * Users can pick a camera device and configure blink-rate, distance, and posture thresholds.
 */
export function VisionMonitor() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [enabled, setEnabled] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [blinkThreshold, setBlinkThreshold] = useState(12);
  const [distanceAlert, setDistanceAlert] = useState(true);
  const [postureAlert, setPostureAlert] = useState(true);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        const cams = list.filter((d) => d.kind === "videoinput");
        setDevices(cams);
        if (cams.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(cams[0].deviceId);
        }
      })
      .catch(() => {});

    return () => {
      stopStream();
    };
  }, []);

  const toggleCamera = async () => {
    setError(null);
    if (enabled) {
      stopStream();
      setEnabled(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera API is not available in this environment.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId } }
          : true,
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setEnabled(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not access webcam.";
      setError(msg);
      setEnabled(false);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <h3 className="card-title">Local-Only Webcam Monitor</h3>
            <p className="card-subtitle">
              Opt-in camera preview for blink rate, posture, and screen-distance
              checks. Video frames stay strictly on your device.
            </p>
          </div>
          <button
            className={enabled ? "btn" : "btn btn-primary"}
            onClick={toggleCamera}
          >
            {enabled ? <CameraOff size={15} /> : <Camera size={15} />}
            {enabled ? "Disable Camera" : "Enable Camera"}
          </button>
        </div>

        <div className="row">
          <span>Privacy mode</span>
          <span className="badge">
            <ShieldCheck size={13} />
            100% On-Device · No Upload
          </span>
        </div>

        {devices.length > 0 && (
          <div className="row">
            <span>Camera device</span>
            <select
              className="input-num"
              style={{ width: 220 }}
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
            >
              {devices.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Camera ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 10 }}>
            {error}
          </p>
        )}

        {enabled && (
          <div style={{ marginTop: 16 }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: "100%",
                maxWidth: 420,
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "#000",
                transform: "scaleX(-1)",
              }}
            />
          </div>
        )}
      </div>

      <div className="card stack">
        <h3 className="card-title">Alert Thresholds</h3>
        <div className="row">
          <span>Low blink-rate alert (blinks / min)</span>
          <input
            className="input-num"
            type="number"
            min={5}
            max={25}
            value={blinkThreshold}
            onChange={(e) =>
              setBlinkThreshold(Math.max(5, Math.min(25, Number(e.target.value) || 12)))
            }
          />
        </div>
        <div className="row">
          <span>Screen-distance reminder (too close)</span>
          <input
            type="checkbox"
            checked={distanceAlert}
            onChange={(e) => setDistanceAlert(e.target.checked)}
          />
        </div>
        <div className="row">
          <span>Posture reminder (head tilt / slouch)</span>
          <input
            type="checkbox"
            checked={postureAlert}
            onChange={(e) => setPostureAlert(e.target.checked)}
          />
        </div>
      </div>
    </div>
  );
}
