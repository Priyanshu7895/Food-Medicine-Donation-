const crypto = require("crypto");

// Wrong guesses allowed per code before it locks (the NGO then generates a new one).
const MAX_ATTEMPTS = 5;

const ttlHours = () => Number(process.env.PICKUP_CODE_HOURS) || 48;

const hmac = (label, request) =>
  crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(`${label}:${request._id}:${request.pickupNonce}`)
    .digest("hex");

// 6-digit code the donor can type
const otpFor = (request) => String(parseInt(hmac("otp", request).slice(0, 12), 16) % 1000000).padStart(6, "0");

// 64-char secret carried inside the QR code
const tokenFor = (request) => hmac("qr", request);

// What the QR image encodes. The request id lets the donor's scanner check it is
// scanning the right pickup before anything is sent to the server.
const qrPayload = (request) => `dp1:${request._id}:${tokenFor(request)}`;

const safeEqual = (a, b) => {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

// True when `code` is the request's current OTP (6 digits) or QR token (64 hex chars).
const matches = (request, code) => {
  const c = String(code || "").trim().toLowerCase();
  if (!request.pickupNonce) return false;
  if (/^\d{6}$/.test(c)) return safeEqual(c, otpFor(request));
  if (/^[a-f0-9]{64}$/.test(c)) return safeEqual(c, tokenFor(request));
  return false;
};

// Issues a fresh code: new nonce, new expiry, attempts reset. Call before saving.
const startPickup = (request) => {
  request.pickupNonce = crypto.randomBytes(16).toString("hex");
  request.pickupExpiresAt = new Date(Date.now() + ttlHours() * 3600 * 1000);
  request.pickupAttempts = 0;
};

// What the NGO is shown (never sent to anyone else).
const describePickup = (request) => ({
  otp: otpFor(request),
  qr: qrPayload(request),
  expiresAt: request.pickupExpiresAt,
  expired: !request.pickupExpiresAt || Date.now() > new Date(request.pickupExpiresAt).getTime(),
  attemptsLeft: Math.max(0, MAX_ATTEMPTS - (request.pickupAttempts || 0)),
});

module.exports = { MAX_ATTEMPTS, matches, startPickup, describePickup };
