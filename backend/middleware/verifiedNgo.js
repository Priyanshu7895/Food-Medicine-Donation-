const User = require("../models/User");

// Only NGOs that an admin has approved may request donations.
module.exports = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("verificationStatus");
    if (!user) return res.status(401).json({ message: "Account no longer exists" });

    const status = user.verificationStatus || "approved";
    if (status === "approved") return next();

    return res.status(403).json({
      message:
        status === "pending"
          ? "Your NGO is waiting for admin verification. You can request donations once it is approved."
          : "Your NGO verification was rejected. Please contact the admin.",
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
