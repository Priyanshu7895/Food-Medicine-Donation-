const DAY = 86400000;

// Expiry dates are stored as UTC midnight of the chosen day, so compare calendar days.
export function getExpiry(expiryDate) {
  if (!expiryDate) return { state: "none", days: null, label: "" };
  const d = new Date(expiryDate);
  if (Number.isNaN(d.getTime())) return { state: "none", days: null, label: "" };

  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const target = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.round((target - today) / DAY);

  if (days < 0) return { state: "expired", days, label: "Expired" };
  if (days === 0) return { state: "today", days, label: "Expires today" };
  if (days <= 7) return { state: "soon", days, label: `Expires in ${days} day${days === 1 ? "" : "s"}` };
  return { state: "ok", days, label: `Expires ${formatDate(expiryDate)}` };
}

export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "YYYY-MM-DD" for today + offsetDays, in the browser's local time (for <input type="date" min>)
export function isoDateFromToday(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Keep in sync with MEDICINE_MIN_SHELF_DAYS in backend/.env (default 90)
export const MEDICINE_MIN_DAYS = 90;

export function timeAgo(value) {
  const s = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}
