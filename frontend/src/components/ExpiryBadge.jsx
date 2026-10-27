import { getExpiry } from "../utils/expiry.js";

export default function ExpiryBadge({ expiryDate }) {
  const { state, label } = getExpiry(expiryDate);
  if (state === "none") return null;
  return <span className={`badge expiry-${state}`}>{label}</span>;
}
