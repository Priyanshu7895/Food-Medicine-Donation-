import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

// Live camera scanner (plus "choose a photo" fallback). Calls onResult(text) for every QR it reads.
// The camera only works on https:// or http://localhost, so a clear message is shown otherwise.
export default function QrScanner({ onResult }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [state, setState] = useState("starting"); // starting | scanning | error
  const [message, setMessage] = useState("");
  const [photoError, setPhotoError] = useState("");

  onResultRef.current = onResult;

  useEffect(() => {
    let stopped = false;
    let raf = 0;
    let stream = null;
    let last = { text: "", at: 0 };

    const tick = () => {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
        const scale = Math.min(1, 640 / video.videoWidth); // smaller frames scan faster
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "dontInvert" });
        if (found && found.data) {
          const now = Date.now();
          // the same code stays in view for many frames: report it once every 3 seconds at most
          if (found.data !== last.text || now - last.at > 3000) {
            last = { text: found.data, at: now };
            onResultRef.current(found.data);
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    const start = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setState("error");
        setMessage("The camera is only available on https:// or localhost. Type the 6-digit code instead, or choose a photo of the QR.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        setState("scanning");
        raf = requestAnimationFrame(tick);
      } catch (err) {
        setState("error");
        setMessage(
          err && err.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access for this site, or type the 6-digit code instead."
            : "Couldn't open a camera on this device. Type the 6-digit code instead, or choose a photo of the QR."
        );
      }
    };

    start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handlePhoto = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError("");
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(data.data, data.width, data.height);
      URL.revokeObjectURL(url);
      if (found && found.data) onResultRef.current(found.data);
      else setPhotoError("No QR code found in that photo. Try a sharper, closer picture.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPhotoError("Couldn't read that image.");
    };
    img.src = url;
  };

  return (
    <div>
      {state !== "error" && (
        <div className="scanner-box">
          <video ref={videoRef} playsInline muted aria-label="Camera preview" />
          <div className="scanner-frame" aria-hidden="true" />
          {state === "starting" && <div className="scanner-note">Starting camera...</div>}
        </div>
      )}
      <canvas ref={canvasRef} hidden />
      {state === "scanning" && <p className="small text-muted mt-2 mb-2">Point the camera at the QR code on the NGO's screen.</p>}
      {state === "error" && <div className="alert alert-warning small">{message}</div>}

      <label className="btn btn-sm btn-outline-glow mt-1 mb-0">
        Choose a photo of the QR
        <input type="file" accept="image/*" hidden onChange={handlePhoto} />
      </label>
      {photoError && <div className="alert alert-danger py-2 small mt-2 mb-0">{photoError}</div>}
    </div>
  );
}
