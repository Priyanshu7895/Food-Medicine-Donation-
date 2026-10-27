const Notification = require("../models/Notification");
const User = require("../models/User");
const { sendMail, renderEmail } = require("./mailer");

// Creates an in-app notification and (optionally) sends an email. Never throws.
const notify = async (userId, { type = "info", title, message = "", link = "" }, { email = true } = {}) => {
  try {
    await Notification.create({ userId, type, title, message, link });
    if (email) {
      const user = await User.findById(userId).select("email name");
      if (user && user.email) {
        // fire and forget
        sendMail({ to: user.email, subject: title, html: renderEmail({ name: user.name, title, message, link }) });
      }
    }
  } catch (err) {
    console.error("[notify] failed:", err.message);
  }
};

// In-app only, to every admin (no emails, to avoid spamming).
const notifyAdmins = async (payload) => {
  try {
    const admins = await User.find({ role: "admin" }).select("_id");
    await Promise.all(admins.map((a) => notify(a._id, payload, { email: false })));
  } catch (err) {
    console.error("[notifyAdmins] failed:", err.message);
  }
};

module.exports = { notify, notifyAdmins };
