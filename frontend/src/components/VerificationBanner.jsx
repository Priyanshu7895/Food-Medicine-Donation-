// Shown to NGOs until an admin approves them.
export default function VerificationBanner({ status, note }) {
  if (!status || status === "approved") return null;

  if (status === "pending") {
    return (
      <div className="verify-banner verify-pending" role="status">
        <strong>Verification in progress.</strong> An admin is reviewing your organisation. You can browse
        donations now and request them as soon as you are approved. We'll notify you.
      </div>
    );
  }
  return (
    <div className="verify-banner verify-rejected" role="alert">
      <strong>Verification was not approved.</strong>{" "}
      {note ? `Reason: ${note}. ` : ""}Please contact the portal admin to fix this.
    </div>
  );
}
