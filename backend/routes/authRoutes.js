const router = require("express").Router();
const { register, login, getMe } = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const uploadDoc = require("../middleware/uploadDoc");

// Sign-up is multipart so NGOs can attach their registration certificate.
router.post("/register", uploadDoc.single("certificate"), register);
router.post("/login", login);
router.get("/me", protect, getMe);

module.exports = router;
