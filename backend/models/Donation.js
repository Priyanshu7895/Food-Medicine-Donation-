const mongoose = require("mongoose");

// GeoJSON point: coordinates are [longitude, latitude]
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const donationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: ["food", "medicine"], required: true },
    quantity: { type: String, required: true },
    description: { type: String, default: "" },
    expiryDate: { type: Date },
    image: { type: String, default: "" },
    city: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    location: { type: pointSchema, default: undefined },
    status: {
      type: String,
      enum: ["available", "requested", "completed"],
      default: "available",
    },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

donationSchema.index({ location: "2dsphere" });
donationSchema.index({ status: 1, expiryDate: 1 });

module.exports = mongoose.model("Donation", donationSchema);
