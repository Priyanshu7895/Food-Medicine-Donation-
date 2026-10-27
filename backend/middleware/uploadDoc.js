const multer = require("multer");
const path = require("path");
const fs = require("fs");

// NGO registration certificates are private: they live outside /uploads (which is
// served publicly) and are only streamed to admins through an authenticated route.
const PRIVATE_DIR = path.join(__dirname, "..", "private_uploads");
fs.mkdirSync(PRIVATE_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PRIVATE_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname).toLowerCase());
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const okExt = [".pdf", ".jpg", ".jpeg", ".png", ".webp"].includes(ext);
  const okMime = ["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.mimetype);
  if (okExt && okMime) return cb(null, true);
  cb(new Error("Only PDF or image files (jpg, png, webp) are allowed for the certificate"));
};

const uploadDoc = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

module.exports = uploadDoc;
module.exports.PRIVATE_DIR = PRIVATE_DIR;
