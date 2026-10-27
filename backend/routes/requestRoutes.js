const router = require("express").Router();
const mongoose = require("mongoose");
const Request = require("../models/Request");
const Donation = require("../models/Donation");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/auth");
const verifiedNgo = require("../middleware/verifiedNgo");
const { notExpiredFilter } = require("../utils/expiry");
const { notify, notifyAdmins } = require("../utils/notify");
const { MAX_ATTEMPTS, matches, startPickup, describePickup } = require("../utils/pickup");

// @route   POST /api/requests
// @desc    A verified NGO requests an available donation
router.post("/", protect, authorize("ngo"), verifiedNgo, async (req, res) => {
  try {
    const { donationId } = req.body;
    if (!donationId) return res.status(400).json({ message: "donationId is required" });
    if (!mongoose.isValidObjectId(donationId)) return res.status(404).json({ message: "Donation not found" });

    const exists = await Donation.exists({ _id: donationId });
    if (!exists) return res.status(404).json({ message: "Donation not found" });

    // Claim the donation atomically so two NGOs can't both request the same item.
    const donation = await Donation.findOneAndUpdate(
      { _id: donationId, status: "available", ...notExpiredFilter() },
      { status: "requested" },
      { new: true }
    );
    if (!donation) {
      return res.status(400).json({ message: "This donation is no longer available" });
    }

    let request;
    try {
      request = await Request.create({ donationId, ngoId: req.user.id });
    } catch (err) {
      await Donation.findByIdAndUpdate(donationId, { status: "available" });
      throw err;
    }

    const ngo = await User.findById(req.user.id).select("name");
    notify(donation.donorId, {
      type: "request_new",
      title: "An NGO requested your donation",
      message: `${ngo ? ngo.name : "An NGO"} requested "${donation.title}". An admin will review the request shortly.`,
      link: "/donor-dashboard",
    });
    notifyAdmins({
      type: "request_new",
      title: "New request to review",
      message: `${ngo ? ngo.name : "An NGO"} requested "${donation.title}".`,
      link: "/admin-dashboard?tab=requests",
    });

    res.status(201).json({ _id: request._id, status: request.status });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET /api/requests/mine
// @desc    NGO views its own requests. Approved requests carry the pickup OTP + QR payload.
router.get("/mine", protect, authorize("ngo"), async (req, res) => {
  try {
    const requests = await Request.find({ ngoId: req.user.id })
      .populate({ path: "donationId", populate: { path: "donorId", select: "name email phone" } })
      .sort({ createdAt: -1 })
      .lean();

    requests.forEach((r) => {
      // Pickup address and donor contact are only shared while a pickup is actually pending.
      if (r.status !== "approved" && r.donationId) {
        delete r.donationId.address;
        r.donationId.donorId = undefined;
      }
      if (r.status === "approved" && r.pickupNonce) {
        r.pickup = describePickup(r);
      }
      delete r.pickupNonce; // never leaves the server
    });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET /api/requests/received
// @desc    Donor sees which NGOs requested their donations
router.get("/received", protect, authorize("donor"), async (req, res) => {
  try {
    const mine = await Donation.find({ donorId: req.user.id }).select("_id");
    const requests = await Request.find({ donationId: { $in: mine.map((d) => d._id) } })
      .select("-pickupNonce")
      .populate("ngoId", "name city")
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   POST /api/requests/:id/verify-pickup
// @desc    Donor confirms the handover by entering the NGO's OTP or scanning its QR code.
//          body: { code } - 6-digit OTP, or the 64-character token from the QR code
router.post("/:id/verify-pickup", protect, authorize("donor"), async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: "Enter the pickup code" });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Request not found" });

    const request = await Request.findById(req.params.id).populate("donationId", "donorId title");
    if (!request || !request.donationId || String(request.donationId.donorId) !== req.user.id) {
      return res.status(404).json({ message: "Request not found" });
    }
    if (request.status === "completed") {
      return res.status(400).json({ message: "This pickup was already confirmed" });
    }
    if (request.status !== "approved" || !request.pickupNonce) {
      return res.status(400).json({ message: "This request isn't waiting for pickup" });
    }
    if (!request.pickupExpiresAt || Date.now() > request.pickupExpiresAt.getTime()) {
      return res.status(400).json({ message: "This code has expired. Ask the NGO to generate a new one." });
    }

    // Count the attempt BEFORE checking the code, atomically, so parallel guesses
    // can't slip past the limit.
    const counted = await Request.findOneAndUpdate(
      { _id: request._id, status: "approved", pickupAttempts: { $lt: MAX_ATTEMPTS } },
      { $inc: { pickupAttempts: 1 } },
      { new: true }
    );
    if (!counted) {
      return res.status(429).json({ message: "Too many wrong attempts. Ask the NGO to generate a new code." });
    }

    if (!matches(counted, code)) {
      const left = MAX_ATTEMPTS - counted.pickupAttempts;
      return res.status(400).json({
        message:
          left > 0
            ? `That code is wrong. ${left} attempt${left === 1 ? "" : "s"} left.`
            : "That code is wrong and the code is now locked. Ask the NGO to generate a new one.",
      });
    }

    const done = await Request.findOneAndUpdate(
      { _id: request._id, status: "approved" },
      {
        status: "completed",
        completedAt: new Date(),
        pickupAttempts: 0,
        $unset: { pickupNonce: 1, pickupExpiresAt: 1 },
      },
      { new: true }
    );
    if (!done) return res.status(400).json({ message: "This pickup was already confirmed" });

    await Donation.findByIdAndUpdate(request.donationId._id, { status: "completed" });

    const title = request.donationId.title;
    notify(done.ngoId, {
      type: "pickup_confirmed",
      title: "Pickup confirmed",
      message: `The donor confirmed that "${title}" was handed over. Thank you for the work you do.`,
      link: "/ngo-dashboard/requests",
    });
    notify(req.user.id, {
      type: "donation_completed",
      title: "Donation delivered",
      message: `Thank you. "${title}" is marked as delivered.`,
      link: "/donor-dashboard",
    }, { email: false });

    res.json({ message: "Pickup confirmed", status: "completed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   POST /api/requests/:id/new-code
// @desc    NGO generates a fresh pickup code (old one stops working, attempts reset)
router.post("/:id/new-code", protect, authorize("ngo"), verifiedNgo, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Request not found" });
    const request = await Request.findOne({ _id: req.params.id, ngoId: req.user.id, status: "approved" });
    if (!request) return res.status(404).json({ message: "No approved request found" });

    startPickup(request);
    await request.save();
    res.json(describePickup(request));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   POST /api/requests/:id/cancel
// @desc    NGO can cancel its pending/approved request; the donor can release an approved
//          one that was never collected. The donation becomes available again.
router.post("/:id/cancel", protect, authorize("donor", "ngo"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Request not found" });

    const request = await Request.findById(req.params.id)
      .populate("donationId", "donorId title")
      .populate("ngoId", "name");
    if (!request || !request.donationId) return res.status(404).json({ message: "Request not found" });

    const isNgo = req.user.role === "ngo" && request.ngoId && String(request.ngoId._id) === req.user.id;
    const isDonor = req.user.role === "donor" && String(request.donationId.donorId) === req.user.id;
    if (!isNgo && !isDonor) return res.status(404).json({ message: "Request not found" });

    const cancellable = isNgo ? ["pending", "approved"] : ["approved"];
    if (!cancellable.includes(request.status)) {
      return res.status(400).json({ message: "This request can't be cancelled at this stage" });
    }

    const wasApproved = request.status === "approved";
    request.status = "cancelled";
    request.pickupNonce = undefined;
    request.pickupExpiresAt = undefined;
    await request.save();
    await Donation.findByIdAndUpdate(request.donationId._id, { status: "available" });

    const title = request.donationId.title;
    const ngoName = request.ngoId ? request.ngoId.name : "The NGO";
    if (isNgo) {
      notify(request.donationId.donorId, {
        type: "request_cancelled",
        title: "A request was cancelled",
        message: `${ngoName} cancelled its request for "${title}". It is available to other NGOs again.`,
        link: "/donor-dashboard",
      });
    } else if (request.ngoId) {
      notify(request.ngoId._id, {
        type: "request_cancelled",
        title: "Pickup was released by the donor",
        message: `The donor released "${title}" because it wasn't collected. It's available to others again.`,
        link: "/ngo-dashboard/requests",
      });
    }
    if (wasApproved) {
      notifyAdmins({
        type: "request_cancelled",
        title: "An approved pickup was cancelled",
        message: `"${title}" went back to available (${isNgo ? "cancelled by the NGO" : "released by the donor"}).`,
        link: "/admin-dashboard?tab=requests",
      });
    }

    res.json({ message: "Request cancelled", status: "cancelled" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
