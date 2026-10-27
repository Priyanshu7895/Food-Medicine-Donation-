const DAY = 86400000;

// Midnight (UTC) of today, as a timestamp. Expiry dates are stored as UTC midnight.
const startOfTodayUTC = () => {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
};

const minMedicineDays = () => Number(process.env.MEDICINE_MIN_SHELF_DAYS) || 90;

// Returns an error message, or null when the expiry date is acceptable.
exports.validateExpiry = (category, expiryDate) => {
  if (category === "medicine" && !expiryDate) {
    return "Expiry date is required for medicine";
  }
  if (!expiryDate) return null;

  const d = new Date(expiryDate);
  if (Number.isNaN(d.getTime())) return "Expiry date is not valid";

  const daysLeft = Math.round((d.getTime() - startOfTodayUTC()) / DAY);
  if (daysLeft < 0) return "This item has already expired and can't be donated";

  if (category === "medicine") {
    const min = minMedicineDays();
    if (daysLeft < min) {
      return `Medicine must have at least ${min} days of shelf life left (this one has ${daysLeft})`;
    }
  }
  return null;
};

// Mongo filter that keeps only donations that have not expired (or have no expiry).
exports.notExpiredFilter = () => ({
  $or: [
    { expiryDate: { $exists: false } },
    { expiryDate: null },
    { expiryDate: { $gte: new Date(startOfTodayUTC()) } },
  ],
});

exports.startOfTodayUTC = startOfTodayUTC;
exports.DAY = DAY;
exports.minMedicineDays = minMedicineDays;
