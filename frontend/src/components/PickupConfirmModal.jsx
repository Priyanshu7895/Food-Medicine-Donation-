import { useEffect, useRef, useState } from "react";
import API from "../api/axios.js";
import QrScanner from "./QrScanner.jsx";
import { parsePickupQr } from "../utils/pickup.js";

// Donor confirms the handover: type the NGO's 6-digit code, or scan its QR code.
export default function PickupConfirmModal({ request, donation, onClose, onConfirmed }) {
  const [tab, setTab] = useState("otp");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(true);
  const busyRef = useRef(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (tab === "otp" && inputRef.current) inputRef.current.focus();
  }, [tab]);

  const submit = async (value) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await API.post(`/requests/${request._id}/verify-pickup`, { code: value });
      onConfirmed();
      return true;
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't confirm the pickup. Please try again.");
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleOtp = (e) => {
    e.preventDefault();
    if (code.length === 6) submit(code);
  };

  const handleScan = async (text) => {
    if (busyRef.current) return;
    const parsed = parsePickupQr(text);
    if (!parsed) {
      setError("That isn't a Donation Portal pickup code.");
      return;
    }
    if (parsed.requestId !== String(request._id)) {
      setError("This QR code belongs to a different pickup.");
      return;
    }
    setScanning(false); // stop the camera so a stale code can't be sent again and again
    await submit(parsed.token);
  };

  return (
    <div className="pk-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pk-dialog" role="dialog" aria-modal="true" aria-labelledby="pk-title">
        <div className="d-flex justify-content-between align-items-start mb-3">
          <div>
            <h5 id="pk-title" className="mb-1">Confirm pickup</h5>
            <p className="small text-muted mb-0">
              "{donation.title}" for {request.ngoId?.name || "the NGO"}. Only confirm once the items are in their hands.
            </p>
          </div>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>

        <div className="chip-row mb-3" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "otp"} className={`chip ${tab === "otp" ? "active" : ""}`} onClick={() => { setTab("otp"); setError(""); }}>
            Type the code
          </button>
          <button type="button" role="tab" aria-selected={tab === "scan"} className={`chip ${tab === "scan" ? "active" : ""}`} onClick={() => { setTab("scan"); setScanning(true); setError(""); }}>
            Scan QR
          </button>
        </div>

        {error && <div className="alert alert-danger py-2 small" role="alert">{error}</div>}

        {tab === "otp" ? (
          <form onSubmit={handleOtp}>
            <label className="form-label" htmlFor="pk-code">6-digit code shown by the NGO</label>
            <input
              id="pk-code"
              ref={inputRef}
              className="form-control otp-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            <button className="btn btn-brand w-100 mt-3" disabled={busy || code.length !== 6}>
              {busy ? "Confirming..." : "Confirm pickup"}
            </button>
          </form>
        ) : scanning ? (
          <QrScanner onResult={handleScan} />
        ) : (
          <div>
            <p className="small text-muted">{busy ? "Confirming..." : "Scanning stopped."}</p>
            {!busy && (
              <button type="button" className="btn btn-sm btn-outline-glow" onClick={() => { setError(""); setScanning(true); }}>
                Scan again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
