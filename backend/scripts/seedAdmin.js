// Creates (or promotes) the admin account. Admin sign-up is no longer open to the public.
//   npm run seed:admin
// Reads ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD from backend/.env
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

(async () => {
  const email = (process.env.ADMIN_EMAIL || "").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || "Portal Admin";

  if (!email || !password) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.");
    process.exit(1);
  }
  if (password.length < 6) {
    console.error("ADMIN_PASSWORD must be at least 6 characters.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/donationPortal");
  const hashed = await bcrypt.hash(password, 10);

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = "admin";
    existing.password = hashed;
    existing.verificationStatus = "approved";
    await existing.save();
    console.log(`Updated existing user ${email}: role set to admin and password reset.`);
  } else {
    await User.create({ name, email, password: hashed, role: "admin" });
    console.log(`Admin created: ${email}`);
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
