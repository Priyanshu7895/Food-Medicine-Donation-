const nodemailer = require("nodemailer");

let transporter = null;
let warned = false;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true", // true for port 465
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
};

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Builds a simple, email-client-safe HTML message.
exports.renderEmail = ({ name, title, message, link }) => {
  const base = process.env.CLIENT_URL || "http://localhost:5173";
  const button = link
    ? `<p style="margin:24px 0 0"><a href="${esc(base + link)}" style="background:#0d9488;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">Open in Donation Portal</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f7f9fd;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e9f2">
      <tr><td style="background:linear-gradient(135deg,#14b8a6,#7c3aed);padding:20px 28px;color:#fff;font-size:18px;font-weight:700">Donation Portal</td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0 0 6px;color:#5b6780;font-size:14px">Hi ${esc(name || "there")},</p>
        <h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>
        <p style="margin:0;line-height:1.6;font-size:15px">${esc(message)}</p>
        ${button}
      </td></tr>
      <tr><td style="padding:16px 28px;background:#f7f9fd;color:#8892a6;font-size:12px">You are receiving this because you have an account on Donation Portal.</td></tr>
    </table>
  </td></tr></table></body></html>`;
};

// Never throws: a failed email must not break the request that triggered it.
exports.sendMail = async ({ to, subject, html }) => {
  try {
    const t = getTransporter();
    if (!t) {
      if (!warned) {
        console.warn("[mail] SMTP_HOST not set - emails are disabled (in-app notifications still work).");
        warned = true;
      }
      return false;
    }
    await t.sendMail({
      from: process.env.MAIL_FROM || `"Donation Portal" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    console.error("[mail] failed to send:", err.message);
    return false;
  }
};
