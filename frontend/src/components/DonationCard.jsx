import StatusBadge from "./StatusBadge.jsx";
import ExpiryBadge from "./ExpiryBadge.jsx";
import { getExpiry } from "../utils/expiry.js";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", "");

export default function DonationCard({ donation, footer, extra }) {
  const imageSrc = donation.image ? `${API_BASE}${donation.image}` : null;
  const expired = getExpiry(donation.expiryDate).state === "expired";

  return (
    <div className={`card donation-card ${expired && donation.status === "available" ? "is-expired" : ""}`}>
      {imageSrc ? (
        <div className="card-img-wrap">
          <img src={imageSrc} alt={donation.title} />
        </div>
      ) : (
        <div className="no-image">No image</div>
      )}
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h5 className="card-title mb-0">{donation.title}</h5>
          <span className={`badge badge-${donation.category}`}>{donation.category}</span>
        </div>
        <p className="card-text text-muted mb-1 small">Qty: {donation.quantity}</p>
        {donation.description && (
          <p className="card-text small text-secondary">{donation.description}</p>
        )}

        <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
          <ExpiryBadge expiryDate={donation.expiryDate} />
          {donation.city && (
            <span className="loc-chip">
              {donation.city}
              {donation.distanceKm !== undefined && `, ${donation.distanceKm} km away`}
            </span>
          )}
          {!donation.city && donation.distanceKm !== undefined && (
            <span className="loc-chip">{donation.distanceKm} km away</span>
          )}
        </div>

        {donation.donorId?.name && (
          <p className="card-text small text-muted mb-2">Donor: {donation.donorId.name}</p>
        )}
        {extra && <div className="small mb-2">{extra}</div>}
        <div className="mt-auto d-flex justify-content-between align-items-center pt-2">
          <StatusBadge status={donation.status} />
          {footer}
        </div>
      </div>
    </div>
  );
}
