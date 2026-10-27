const router = require("express").Router();
const User = require("../models/User");
const Donation = require("../models/Donation");
const { notExpiredFilter } = require("../utils/expiry");

// @route   GET /api/public/stats
// @desc    Public counters for the landing page (no login needed, no personal data)
router.get("/stats", async (req, res) => {
  try {
    const [totalDonations, completedDonations, activeDonations, donors, verifiedNgos] = await Promise.all([
      Donation.countDocuments(),
      Donation.countDocuments({ status: "completed" }),
      Donation.countDocuments({ status: "available", ...notExpiredFilter() }),
      User.countDocuments({ role: "donor" }),
      User.countDocuments({ role: "ngo", verificationStatus: { $nin: ["pending", "rejected"] } }),
    ]);
    res.json({ totalDonations, completedDonations, activeDonations, donors, verifiedNgos });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
