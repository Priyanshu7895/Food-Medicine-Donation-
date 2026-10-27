const router = require("express").Router();
const path = require("path");
const fs = require("fs");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const { protect, authorize } = require("../middleware/auth");
const { PRIVATE_DIR } = require("../middleware/uploadDoc");
const { notify } = require("../utils/notify");
const { startPickup } = require("../utils/pickup");
const { startOfTodayUTC, DAY } = require("../utils/expiry");

// All admin routes require a logged-in admin
router.use(protect, authorize("admin"));

// --- Dashboard overview (simple counters) ---
router.get("/overview", async (req, res) => {
  try {
    const [totalUsers, totalDonors, totalNgos, totalDonations, pendingRequests, pendingNgos] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "donor" }),
      User.countDocuments({ role: "ngo" }),
      Donation.countDocuments(),
      Request.countDocuments({ status: "pending" }),
      User.countDocuments({ role: "ngo", verificationStatus: "pending" }),
    ]);
    res.json({ totalUsers, totalDonors, totalNgos, totalDonations, pendingRequests, pendingNgos });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- Analytics (charts) ---
router.get("/analytics", async (req, res) => {
  try {
    const now = new Date();
    const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const today = startOfTodayUTC();

    const [
      monthlyRaw, byCategory, byStatus, requestsByStatus, topDonors,
      totalUsers, totalDonors, totalNgos, verifiedNgos, pendingNgos, expiringSoon,
    ] = await Promise.all([
      Donation.aggregate([
        { $match: { createdAt: { $gte: firstMonth } } },
        { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      ]),
      Donation.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      Donation.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Request.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Donation.aggregate([
        {
          $group: {
            _id: "$donorId",
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          },
        },
        { $sort: { completed: -1, total: -1 } },
        { $limit: 5 },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "donor" } },
        { $unwind: "$donor" },
        { $project: { _id: 1, total: 1, completed: 1, name: "$donor.name" } },
      ]),
      User.countDocuments(),
      User.countDocuments({ role: "donor" }),
      User.countDocuments({ role: "ngo" }),
      User.countDocuments({ role: "ngo", verificationStatus: { $nin: ["pending", "rejected"] } }),
      User.countDocuments({ role: "ngo", verificationStatus: "pending" }),
      Donation.countDocuments({
        status: "available",
        expiryDate: { $gte: new Date(today), $lte: new Date(today + 7 * DAY) },
      }),
    ]);

    // Fill in months with zero donations so the chart always shows 6 bars
    const monthly = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const hit = monthlyRaw.find((r) => r._id.y === d.getUTCFullYear() && r._id.m === d.getUTCMonth() + 1);
      monthly.push({
        label: d.toLocaleString("en", { month: "short", timeZone: "UTC" }),
        count: hit ? hit.count : 0,
      });
    }

    const toMap = (rows) => rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});
    const status = toMap(byStatus);
    const reqs = toMap(requestsByStatus);
    const approvedTotal = (reqs.approved || 0) + (reqs.completed || 0);
    const decided = approvedTotal + (reqs.rejected || 0);

    res.json({
      totals: {
        users: totalUsers,
        donors: totalDonors,
        ngos: totalNgos,
        verifiedNgos,
        pendingNgos,
        donations: Object.values(status).reduce((a, b) => a + b, 0),
        completed: status.completed || 0,
        expiringSoon,
        pendingRequests: reqs.pending || 0,
        approvalRate: decided ? Math.round((approvedTotal / decided) * 100) : null,
      },
      monthly,
      category: { food: toMap(byCategory).food || 0, medicine: toMap(byCategory).medicine || 0 },
      status: { available: status.available || 0, requested: status.requested || 0, completed: status.completed || 0 },
      requests: {
        pending: reqs.pending || 0,
        awaitingPickup: reqs.approved || 0,
        completed: reqs.completed || 0,
        rejected: reqs.rejected || 0,
        cancelled: reqs.cancelled || 0,
      },
      topDonors,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- NGO verification ---
router.get("/ngos", async (req, res) => {
  try {
    const ngos = await User.find({ role: "ngo" }).select("-password").sort({ createdAt: -1 });
    res.json(
      ngos.map((n) => ({
        _id: n._id,
        name: n.name,
        email: n.email,
        phone: n.phone,
        city: n.city,
        registrationNumber: n.registrationNumber,
        hasCertificate: !!n.certificate,
        verificationStatus: n.verificationStatus || "approved",
        verificationNote: n.verificationNote,
        createdAt: n.createdAt,
      }))
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put("/ngos/:id/verify", async (req, res) => {
  try {
    const { status, note = "" } = req.body;
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be 'approved' or 'rejected'" });
    }

    const ngo = await User.findOneAndUpdate(
      { _id: req.params.id, role: "ngo" },
      { verificationStatus: status, verificationNote: status === "rejected" ? note : "" },
      { new: true }
    );
    if (!ngo) return res.status(404).json({ message: "NGO not found" });

    notify(ngo._id, {
      type: status === "approved" ? "ngo_approved" : "ngo_rejected",
      title: status === "approved" ? "Your NGO is verified" : "Your NGO verification was not approved",
      message:
        status === "approved"
          ? "Congratulations! You can now request donations on the portal."
          : `An admin could not verify your organisation.${note ? ` Reason: ${note}` : ""}`,
      link: "/ngo-dashboard",
    });

    res.json({ _id: ngo._id, verificationStatus: ngo.verificationStatus, verificationNote: ngo.verificationNote });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Streams the private certificate file to the admin
router.get("/ngos/:id/certificate", async (req, res) => {
  try {
    const ngo = await User.findOne({ _id: req.params.id, role: "ngo" }).select("certificate");
    if (!ngo || !ngo.certificate) return res.status(404).json({ message: "No certificate uploaded" });

    const file = path.resolve(PRIVATE_DIR, path.basename(ngo.certificate)); // basename blocks path traversal
    if (!fs.existsSync(file)) return res.status(404).json({ message: "Certificate file is missing" });
    res.sendFile(file);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- Users ---
router.get("/users", async (req, res) => {
  try {
    const users = await User.find().select("-password -certificate").sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete("/users/:id", async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: "You can't remove your own admin account" });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: "User removed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- Donations ---
router.get("/donations", async (req, res) => {
  try {
    const donations = await Donation.find().populate("donorId", "name email").sort({ createdAt: -1 });
    res.json(donations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete("/donations/:id", async (req, res) => {
  try {
    const donation = await Donation.findByIdAndDelete(req.params.id);
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    await Request.deleteMany({ donationId: donation._id });
    res.json({ message: "Donation removed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- Requests ---
router.get("/requests", async (req, res) => {
  try {
    const requests = await Request.find()
      .select("-pickupNonce")
      .populate("donationId")
      .populate("ngoId", "name email")
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put("/requests/:id", async (req, res) => {
  try {
    const { status } = req.body; // "approved" or "rejected"
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be 'approved' or 'rejected'" });
    }

    const request = await Request.findById(req.params.id).populate("donationId").populate("ngoId", "name");
    if (!request) return res.status(404).json({ message: "Request not found" });
    if (request.status !== "pending") {
      return res.status(400).json({ message: "This request has already been decided" });
    }

    request.status = status;
    if (status === "approved") startPickup(request); // issue the OTP / QR for the handover
    await request.save();

    // Approved: the item stays reserved until the donor confirms pickup.
    // Rejected: it goes back on the list.
    const donation = request.donationId; // null if the donor deleted it meanwhile
    if (donation) {
      donation.status = status === "approved" ? "requested" : "available";
      await donation.save();
    }

    const ngoName = request.ngoId ? request.ngoId.name : "the NGO";
    const title = donation ? donation.title : "the donation";

    if (request.ngoId) {
      notify(request.ngoId._id, {
        type: status === "approved" ? "request_approved" : "request_rejected",
        title: status === "approved" ? "Your request was approved" : "Your request was not approved",
        message:
          status === "approved"
            ? `Your request for "${title}" was approved. Collect it from the donor and show them the pickup code on your requests page. The donor confirms the handover with it.`
            : `Your request for "${title}" was not approved. The item is available to others again.`,
        link: "/ngo-dashboard/requests",
      });
    }
    if (donation && status === "approved") {
      notify(donation.donorId, {
        type: "pickup_ready",
        title: "Your donation was approved for pickup",
        message: `"${title}" was approved for ${ngoName}. When they collect it, enter the code they show you (or scan their QR) on your dashboard to confirm the handover.`,
        link: "/donor-dashboard",
      });
    }

    res.json({ _id: request._id, status: request.status });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
