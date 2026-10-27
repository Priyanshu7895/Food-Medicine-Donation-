const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema(
  {
    donationId: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", required: true },
    ngoId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // pending -> approved (admin) -> completed (donor confirms pickup with the OTP / QR)
    // A request can also end as rejected (admin) or cancelled (donor or NGO).
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "completed", "cancelled"],
      default: "pending",
    },

    // Pickup verification. The OTP and QR token are NOT stored: they are derived from
    // this random nonce with a server secret (see utils/pickup.js), so a leaked database
    // does not reveal valid codes. A fresh nonce = a fresh code.
    pickupNonce: { type: String },
    pickupExpiresAt: { type: Date },
    pickupAttempts: { type: Number, default: 0 },
    completedAt: { type: Date },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

requestSchema.index({ donationId: 1, createdAt: -1 });

module.exports = mongoose.model("Request", requestSchema);
