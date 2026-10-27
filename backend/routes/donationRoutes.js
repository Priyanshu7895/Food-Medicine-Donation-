const router = require("express").Router();
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const { protect, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { validateExpiry, notExpiredFilter } = require("../utils/expiry");
const { haversineKm, parseLocation, escapeRegex } = require("../utils/geo");

// @route   POST /api/donations
// @desc    Donor creates a new donation (with optional image and map location)
router.post("/", protect, authorize("donor"), upload.single("image"), async (req, res) => {
  try {
    const { title, category, quantity, description, expiryDate, city, address } = req.body;
    if (!title || !category || !quantity) {
      return res.status(400).json({ message: "Title, category and quantity are required" });
    }
    if (!["food", "medicine"].includes(category)) {
      return res.status(400).json({ message: "Category must be food or medicine" });
    }

    const expiryError = validateExpiry(category, expiryDate);
    if (expiryError) return res.status(400).json({ message: expiryError });

    const donation = await Donation.create({
      title,
      category,
      quantity,
      description,
      expiryDate: expiryDate || undefined,
      city: city || "",
      address: address || "",
      location: parseLocation(req.body) || undefined,
      image: req.file ? `/uploads/${req.file.filename}` : "",
      donorId: req.user.id,
    });

    res.status(201).json(donation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET /api/donations/mine
// @desc    Donor views their own donations
router.get("/mine", protect, authorize("donor"), async (req, res) => {
  try {
    const donations = await Donation.find({ donorId: req.user.id }).sort({ createdAt: -1 });
    res.json(donations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET /api/donations/available
// @desc    NGO browses live (non-expired) donations.
//          Query: category, search, sort=newest|expiry|nearest, lat, lng, radius (km)
router.get("/available", protect, authorize("ngo"), async (req, res) => {
  try {
    const { category, search, sort = "newest" } = req.query;
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = parseFloat(req.query.radius);
    const hasOrigin = Number.isFinite(lat) && Number.isFinite(lng);

    const and = [{ status: "available" }, notExpiredFilter()];
    if (category && ["food", "medicine"].includes(category)) and.push({ category });
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      and.push({ $or: [{ title: rx }, { description: rx }, { city: rx }] });
    }
    if (hasOrigin && Number.isFinite(radius) && radius > 0) {
      // $geoWithin + $centerSphere takes the radius in radians (km / earth radius)
      and.push({ location: { $geoWithin: { $centerSphere: [[lng, lat], radius / 6378.1] } } });
    }

    // The street address and donor contact stay private until an admin approves a request.
    const donations = await Donation.find({ $and: and })
      .select("-address")
      .populate("donorId", "name")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    if (hasOrigin) {
      donations.forEach((d) => {
        if (d.location && d.location.coordinates) {
          const [dLng, dLat] = d.location.coordinates;
          d.distanceKm = Math.round(haversineKm(lat, lng, dLat, dLng) * 10) / 10;
        }
      });
    }

    const far = Number.MAX_SAFE_INTEGER;
    if (sort === "expiry") {
      donations.sort((a, b) => {
        const ea = a.expiryDate ? new Date(a.expiryDate).getTime() : far;
        const eb = b.expiryDate ? new Date(b.expiryDate).getTime() : far;
        return ea - eb;
      });
    } else if (sort === "nearest" && hasOrigin) {
      donations.sort((a, b) => (a.distanceKm ?? far) - (b.distanceKm ?? far));
    }

    res.json(donations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   PUT /api/donations/:id
// @desc    Donor updates their own donation (only while it is still available)
router.put("/:id", protect, authorize("donor"), upload.single("image"), async (req, res) => {
  try {
    const donation = await Donation.findOne({ _id: req.params.id, donorId: req.user.id });
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    if (donation.status !== "available") {
      return res.status(400).json({ message: "Only available donations can be edited" });
    }

    const { title, category, quantity, description, expiryDate, city, address } = req.body;

    const nextCategory = category || donation.category;
    if (!["food", "medicine"].includes(nextCategory)) {
      return res.status(400).json({ message: "Category must be food or medicine" });
    }

    // Re-check expiry rules only when the donor actually changed the date or category.
    const oldExpiry = donation.expiryDate ? donation.expiryDate.toISOString().slice(0, 10) : "";
    const newExpiry = expiryDate === undefined ? oldExpiry : expiryDate;
    if (newExpiry !== oldExpiry || nextCategory !== donation.category) {
      const expiryError = validateExpiry(nextCategory, newExpiry);
      if (expiryError) return res.status(400).json({ message: expiryError });
    }

    if (title !== undefined) donation.title = title;
    donation.category = nextCategory;
    if (quantity !== undefined) donation.quantity = quantity;
    if (description !== undefined) donation.description = description;
    donation.expiryDate = newExpiry || undefined;
    if (city !== undefined) donation.city = city;
    if (address !== undefined) donation.address = address;
    if ("lat" in req.body || "lng" in req.body) donation.location = parseLocation(req.body) || undefined;
    if (req.file) donation.image = `/uploads/${req.file.filename}`;

    await donation.save();
    res.json(donation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   DELETE /api/donations/:id
// @desc    Donor deletes their own donation
router.delete("/:id", protect, authorize("donor"), async (req, res) => {
  try {
    const donation = await Donation.findOneAndDelete({ _id: req.params.id, donorId: req.user.id });
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    await Request.deleteMany({ donationId: donation._id });
    res.json({ message: "Donation deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
