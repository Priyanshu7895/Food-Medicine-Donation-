// The QR code on the NGO's screen encodes:  dp1:<requestId>:<64-char token>
export function parsePickupQr(text) {
  const m = /^dp1:([a-f0-9]{24}):([a-f0-9]{64})$/i.exec(String(text || "").trim());
  return m ? { requestId: m[1].toLowerCase(), token: m[2].toLowerCase() } : null;
}

// Requests approved before pickup codes existed have a delivered donation but still say
// "approved". Treat those as delivered.
export function effectiveStatus(request) {
  if (request.status === "approved" && request.donationId && request.donationId.status === "completed") {
    return "completed";
  }
  return request.status;
}

export const formatOtp = (otp = "") => `${otp.slice(0, 3)} ${otp.slice(3)}`.trim();

export const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
