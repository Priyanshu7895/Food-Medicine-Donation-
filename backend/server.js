const path = require("path");
// Load .env from the backend folder no matter where `node` is started from
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

// Local-development safety net: if .env is missing or not loaded, fall back to
// sensible defaults so login/register still work instead of crashing with
// "secretOrPrivateKey must have a value". In production these MUST be set.
if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/donationPortal";
  console.warn("[warn] MONGO_URI not set - using local MongoDB default.");
}
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    console.error("JWT_SECRET is required in production. Set it in your host's environment settings.");
    process.exit(1);
  }
  process.env.JWT_SECRET = "dev_only_secret_change_me_" + require("crypto").randomBytes(16).toString("hex");
  console.warn("[warn] JWT_SECRET not set - using a temporary dev secret (logins reset on restart). Create backend/.env to make it permanent.");
}

const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
  res.send("Food & Medicine Donation Portal API is running");
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/donations", require("./routes/donationRoutes"));
app.use("/api/requests", require("./routes/requestRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/public", require("./routes/publicRoutes"));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  // Upload problems (wrong file type, file too large) are the user's to fix, not server errors
  if (err.name === "MulterError" || (err.message && err.message.startsWith("Only "))) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 5 MB)" : err.message;
    return res.status(400).json({ message });
  }
  console.error(err.stack);
  res.status(500).json({ message: "Server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
