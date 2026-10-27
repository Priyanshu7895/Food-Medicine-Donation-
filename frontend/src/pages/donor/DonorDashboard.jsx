import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../api/axios.js";
import DonationCard from "../../components/DonationCard.jsx";
import PickupConfirmModal from "../../components/PickupConfirmModal.jsx";
import Reveal from "../../components/Reveal.jsx";
import CountUp from "../../components/CountUp.jsx";
import { CardSkeletons } from "../../components/Skeleton.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { getExpiry } from "../../utils/expiry.js";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "available", label: "Available" },
  { key: "pickup", label: "Awaiting pickup" },
  { key: "requested", label: "Requested" },
  { key: "completed", label: "Delivered" },
  { key: "expired", label: "Expired" },
];

const isExpired = (d) => d.status === "available" && getExpiry(d.expiryDate).state === "expired";

export default function DonorDashboard() {
  const toast = useToast();
  const [donations, setDonations] = useState([]);
  const [received, setReceived] = useState([]);
  const [filter, setFilter] = useState("all");
  const [pickupFor, setPickupFor] = useState(null); // donation whose pickup is being confirmed
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [mine, reqs] = await Promise.all([API.get("/donations/mine"), API.get("/requests/received")]);
      setDonations(mine.data);
      setReceived(reqs.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load donations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // newest request per donation, so the card can say who asked for it
  const requestByDonation = useMemo(() => {
    const map = {};
    received.forEach((r) => {
      if (!map[r.donationId]) map[r.donationId] = r;
    });
    return map;
  }, [received]);

  // approved by the admin, but the handover hasn't been confirmed yet
  const awaitingPickup = (d) => d.status === "requested" && requestByDonation[d._id]?.status === "approved";

  const stats = useMemo(
    () => ({
      total: donations.length,
      available: donations.filter((d) => d.status === "available" && !isExpired(d)).length,
      delivered: donations.filter((d) => d.status === "completed").length,
      expiring: donations.filter((d) => {
        const s = getExpiry(d.expiryDate).state;
        return d.status === "available" && (s === "soon" || s === "today");
      }).length,
    }),
    [donations]
  );

  const pickupCount = donations.filter(awaitingPickup).length;

  const visible = donations.filter((d) => {
    if (filter === "all") return true;
    if (filter === "expired") return isExpired(d);
    if (filter === "pickup") return awaitingPickup(d);
    if (filter === "requested") return d.status === "requested" && !awaitingPickup(d);
    return d.status === filter;
  });

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this donation?")) return;
    try {
      await API.delete(`/donations/${id}`);
      setDonations((prev) => prev.filter((d) => d._id !== id));
      toast.success("Donation deleted.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete");
    }
  };

  const handleRelease = async (donation) => {
    const req = requestByDonation[donation._id];
    if (!req) return;
    if (!window.confirm("Release this donation? The NGO will be told and the item goes back on the list for others.")) return;
    try {
      await API.post(`/requests/${req._id}/cancel`);
      toast.success("Donation released. It's available to other NGOs again.");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't release the donation");
    }
  };

  const requestNote = (d) => {
    const r = requestByDonation[d._id];
    if (!r || !r.ngoId) return null;
    if (r.status === "approved") {
      return d.status === "completed" ? (
        <>Delivered to <strong>{r.ngoId.name}</strong></>
      ) : (
        <>Approved for <strong>{r.ngoId.name}</strong>. Confirm the pickup once they collect it.</>
      );
    }
    if (r.status === "completed") return <>Delivered to <strong>{r.ngoId.name}</strong></>;
    if (r.status === "pending") return <>Requested by <strong>{r.ngoId.name}</strong>, waiting for admin review</>;
    return null;
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">My donations</h2>
        <Link to="/donor-dashboard/add" className="btn btn-brand">+ Add donation</Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && pickupCount > 0 && (
        <div className="pickup-alert" role="status">
          <strong>{pickupCount} donation{pickupCount === 1 ? " is" : "s are"} approved and waiting to be collected.</strong>{" "}
          When the NGO arrives, tap "Confirm pickup" and enter their code or scan their QR.
          <button type="button" className="bell-link ms-2" onClick={() => setFilter("pickup")}>Show them</button>
        </div>
      )}

      {!loading && !error && (
        <div className="row g-3 mb-4">
          {[
            ["Posted", stats.total],
            ["Available now", stats.available],
            ["Delivered", stats.delivered],
            ["Expiring within 7 days", stats.expiring],
          ].map(([label, value]) => (
            <div className="col-6 col-md-3" key={label}>
              <div className="card stat-card h-100">
                <p className="text-muted mb-1 small">{label}</p>
                <h3 className="fw-bold mb-0"><CountUp value={value} /></h3>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && donations.length > 0 && (
        <div className="chip-row mb-4" role="tablist" aria-label="Filter donations">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`chip ${filter === f.key ? "active" : ""}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              {f.key === "pickup" && pickupCount > 0 && <span className="tab-count">{pickupCount}</span>}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <CardSkeletons count={3} />
      ) : donations.length === 0 ? (
        <div className="alert alert-light border">
          You haven't posted any donations yet. Click "Add donation" to get started.
        </div>
      ) : visible.length === 0 ? (
        <div className="alert alert-light border">Nothing here for this filter.</div>
      ) : (
        <div className="row g-4">
          {visible.map((d, i) => (
            <Reveal className="col-sm-6 col-lg-4" key={d._id} delay={(i % 3) * 100}>
              <DonationCard
                donation={d}
                extra={requestNote(d)}
                footer={
                  awaitingPickup(d) ? (
                    <div className="d-flex gap-2">
                      <button className="btn btn-sm btn-brand" onClick={() => setPickupFor(d)}>
                        Confirm pickup
                      </button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => handleRelease(d)}>
                        Release
                      </button>
                    </div>
                  ) : (
                    <div className="d-flex gap-2">
                      {d.status === "available" && (
                        <Link to={`/donor-dashboard/edit/${d._id}`} className="btn btn-sm btn-outline-secondary">
                          Edit
                        </Link>
                      )}
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(d._id)}>
                        Delete
                      </button>
                    </div>
                  )
                }
              />
            </Reveal>
          ))}
        </div>
      )}

      {pickupFor && requestByDonation[pickupFor._id] && (
        <PickupConfirmModal
          request={requestByDonation[pickupFor._id]}
          donation={pickupFor}
          onClose={() => setPickupFor(null)}
          onConfirmed={() => {
            setPickupFor(null);
            toast.success("Pickup confirmed. Thank you for donating!");
            load();
          }}
        />
      )}
    </div>
  );
}
