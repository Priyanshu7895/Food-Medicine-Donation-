const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["donor", "ngo", "admin"], default: "donor" },

    phone: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },

    // NGO verification. Defaults to "approved" so accounts created before this
    // feature existed keep working; new NGO sign-ups are set to "pending".
    registrationNumber: { type: String, trim: true, default: "" },
    certificate: { type: String, default: "" }, // file name inside backend/private_uploads
    verificationStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "approved" },
    verificationNote: { type: String, default: "" },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

module.exports = mongoose.model("User", userSchema);
