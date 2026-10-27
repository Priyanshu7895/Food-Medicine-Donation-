const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const { PRIVATE_DIR } = require("../middleware/uploadDoc");
const { notify, notifyAdmins } = require("../utils/notify");

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  verificationStatus: user.verificationStatus || "approved",
});

// Removes an uploaded certificate when the sign-up is rejected after upload.
const discardUpload = (file) => {
  if (file) fs.unlink(path.join(PRIVATE_DIR, file.filename), () => {});
};

exports.register = async (req, res) => {
  const fail = (code, message) => {
    discardUpload(req.file);
    return res.status(code).json({ message });
  };

  try {
    const { name, email, password, role, phone, city, registrationNumber } = req.body;

    if (!name || !email || !password || !role) return fail(400, "All fields are required");
    if (role === "admin") {
      return fail(403, "Admin accounts can't be created from the sign-up form");
    }
    if (!["donor", "ngo"].includes(role)) return fail(400, "Invalid role");
    if (password.length < 6) return fail(400, "Password must be at least 6 characters");

    if (role === "ngo" && (!registrationNumber || !registrationNumber.trim() || !city || !city.trim())) {
      return fail(400, "NGOs must provide a registration number and a city");
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return fail(400, "Email is already registered");

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashed,
      role,
      phone: phone || "",
      city: city || "",
      ...(role === "ngo" && {
        registrationNumber: registrationNumber.trim(),
        certificate: req.file ? req.file.filename : "",
        verificationStatus: "pending",
      }),
    });

    if (role === "ngo") {
      notifyAdmins({
        type: "ngo_pending",
        title: "New NGO waiting for verification",
        message: `${user.name} (reg. no. ${user.registrationNumber}) has registered and needs review.`,
        link: "/admin-dashboard?tab=ngos",
      });
      notify(user._id, {
        type: "ngo_registered",
        title: "Registration received",
        message:
          "Thanks for registering. An admin will verify your organisation shortly. You can browse donations now and request them once you are approved.",
        link: "/ngo-dashboard",
      });
    }

    const token = signToken(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    discardUpload(req.file);
    res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(400).json({ message: "Invalid email or password" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: "Invalid email or password" });

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password -certificate");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ ...user.toObject(), verificationStatus: user.verificationStatus || "approved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
