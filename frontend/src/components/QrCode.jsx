import { useEffect, useState } from "react";
import QRCode from "qrcode";

// Renders `value` as a QR code image (generated in the browser, nothing is sent anywhere).
export default function QrCode({ value, size = 200, label = "QR code" }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { width: size * 2, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => !cancelled && setSrc(url))
      .catch(() => !cancelled && setSrc(""));
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!src) return <div className="skeleton" style={{ width: size, height: size }} aria-hidden="true" />;
  return <img src={src} alt={label} width={size} height={size} className="qr-img" />;
}
