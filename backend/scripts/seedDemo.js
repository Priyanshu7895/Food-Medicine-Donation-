// Fills the database with demo data so every feature (map, charts, verification) can be shown.
//   npm run seed:demo
// Safe to re-run: it only deletes/recreates accounts whose email ends in @demo.portal.
// Optional: DEMO_LAT / DEMO_LNG in .env move the demo pins to your own city.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const { startPickup } = require("../utils/pickup");

const PASSWORD = "Demo@1234";
const CENTER = { lat: parseFloat(process.env.DEMO_LAT) || 28.6139, lng: parseFloat(process.env.DEMO_LNG) || 77.209 };
const DAY = 86400000;

const daysFromNow = (n) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + n * DAY);
};
const monthsAgo = (m, day = 10) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - m, day, 10));
};
const jitter = (n) => (Math.random() - 0.5) * n;
const point = () => ({ type: "Point", coordinates: [CENTER.lng + jitter(0.14), CENTER.lat + jitter(0.14)] });

(async () => {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/donationPortal");

  // clean previous demo data
  const old = await User.find({ email: /@demo\.portal$/ }).select("_id");
  const oldIds = old.map((u) => u._id);
  const oldDonations = await Donation.find({ donorId: { $in: oldIds } }).select("_id");
  await Request.deleteMany({ $or: [{ ngoId: { $in: oldIds } }, { donationId: { $in: oldDonations.map((d) => d._id) } }] });
  await Donation.deleteMany({ donorId: { $in: oldIds } });
  await User.deleteMany({ _id: { $in: oldIds } });

  const hashed = await bcrypt.hash(PASSWORD, 10);
  const mk = (name, email, role, extra = {}) => ({ name, email, password: hashed, role, createdAt: monthsAgo(5), ...extra });

  const [admin, donor1, donor2, donor3, ngo1, ngo2, ngoPending] = await User.insertMany([
    mk("Demo Admin", "admin@demo.portal", "admin"),
    mk("Asha Kitchen", "donor@demo.portal", "donor", { city: "Delhi" }),
    mk("Fresh Basket Store", "donor2@demo.portal", "donor", { city: "Delhi" }),
    mk("Dr. Mehta Clinic", "donor3@demo.portal", "donor", { city: "Delhi" }),
    mk("Hope Foundation", "ngo@demo.portal", "ngo", { city: "Delhi", registrationNumber: "NGO/2019/48213", verificationStatus: "approved" }),
    mk("Seva Trust", "ngo2@demo.portal", "ngo", { city: "Delhi", registrationNumber: "NGO/2016/10977", verificationStatus: "approved" }),
    mk("New Dawn Society", "ngo3@demo.portal", "ngo", { city: "Delhi", registrationNumber: "NGO/2024/90311", verificationStatus: "pending" }),
  ]);

  const items = [
    // [title, category, quantity, donor, expiry in days (null = none), monthsAgo, status, city]
    ["Rice and dal packets", "food", "40 packets", donor1, 5, 0, "available"],
    ["Fresh vegetables crate", "food", "15 kg", donor2, 2, 0, "requested"],
    ["Packaged biscuits", "food", "60 packs", donor2, 45, 0, "available"],
    ["Paracetamol 500 mg strips", "medicine", "30 strips", donor3, 240, 0, "available"],
    ["ORS sachets", "medicine", "100 sachets", donor3, 400, 0, "available"],
    ["Cooked meals (veg)", "food", "50 boxes", donor1, 1, 0, "requested"],
    ["Bread loaves", "food", "25 loaves", donor2, 3, 1, "completed"],
    ["Vitamin C tablets", "medicine", "20 bottles", donor3, 300, 1, "completed"],
    ["Canned beans", "food", "80 cans", donor2, 200, 2, "completed"],
    ["Antiseptic solution", "medicine", "24 bottles", donor3, 500, 2, "completed"],
    ["Wheat flour", "food", "100 kg", donor1, 120, 3, "completed"],
    ["First-aid kits", "medicine", "15 kits", donor3, 700, 3, "completed"],
    ["Fruit baskets", "food", "12 baskets", donor1, 4, 4, "completed"],
    ["Cough syrup", "medicine", "18 bottles", donor3, 260, 4, "completed"],
    ["Milk powder tins", "food", "30 tins", donor2, 180, 5, "completed"],
  ];

  const donations = await Donation.insertMany(
    items.map(([title, category, quantity, donor, days, ago, status], i) => ({
      title, category, quantity, status,
      description: "Demo listing created by the seed script.",
      expiryDate: days === null ? undefined : daysFromNow(days),
      city: "Delhi",
      location: point(),
      donorId: donor._id,
      createdAt: ago === 0 ? new Date(Date.now() - i * 3600 * 1000) : monthsAgo(ago, 5 + i),
    }))
  );

  const requests = donations
    .filter((d) => d.status !== "available")
    .map((d, i) => {
      const base = { donationId: d._id, ngoId: (i % 2 ? ngo2 : ngo1)._id, createdAt: d.createdAt };
      if (d.status === "completed") return { ...base, status: "completed", completedAt: d.createdAt };
      if (d.title === "Cooked meals (veg)") {
        // approved and waiting for pickup: lets you try the OTP / QR confirmation right away
        const approved = { ...base, ngoId: ngo1._id, status: "approved" };
        startPickup(approved);
        return approved;
      }
      return { ...base, ngoId: ngo2._id, status: "pending" }; // waiting for the admin to review
    });
  await Request.insertMany(requests);

  console.log("Demo data created. All demo accounts use the password:", PASSWORD);
  console.log("  admin   admin@demo.portal");
  console.log("  donor   donor@demo.portal   (also donor2@, donor3@)");
  console.log("  ngo     ngo@demo.portal     (verified; ngo2@ also verified; ngo3@ is pending verification)");
  console.log("");
  console.log("Try the pickup flow: log in as ngo@demo.portal and open My requests to see the OTP + QR for");
  console.log('"Cooked meals (veg)". Then log in as donor@demo.portal and click "Confirm pickup" on that donation.');
  console.log("Try approvals: log in as admin@demo.portal, open Requests, and approve the pending request.");
  await mongoose.disconnect();
})().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
