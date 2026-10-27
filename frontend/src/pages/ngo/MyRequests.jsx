import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import QrCode from "../../components/QrCode.jsx";
import { RowSkeletons } from "../../components/Skeleton.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { effectiveStatus, formatOtp, formatDateTime } from "../../utils/pickup.js";

// One approved request: pickup code + QR the donor uses to confirm the handover.
function PickupCard({ request, onNewCode, onCancel, busy }) {
  const d = request.donationId;
  const donor = d.donorId || {};
  const p = request.pickup;
  const locked = p && p.attemptsLeft === 0;
  const usable = p && !p.expired && !locked;

  return (
    <div className="card p-3 pickup-card h-100">
      <div className="fw-semibold">{d.title}</div>
      <div className="small text-muted mb-3">{d.quantity}</div>

      {usable ? (
        <div className="pickup-code-row">
          <QrCode value={p.qr} size={150} label={`Pickup QR code for ${d.title}`} />
          <div>
            <div className="small text-muted">Pickup code</div>
            <div className="otp-digits" aria-label={`Pickup code ${p.otp.split("").join(" ")}`}>{formatOtp(p.otp)}</div>
            <div className="small text-muted">Valid until {formatDateTime(p.expiresAt)}</div>
          </div>
        </div>
      ) : (
        <div className="alert alert-warning small py-2">
          {locked
            ? "This code was locked after too many wrong attempts."
            : "This code has expired."}{" "}
          Generate a new one before you meet the donor.
        </div>
      )}

      <p className="small text-muted mt-3 mb-2">
        Show this to the donor when you collect the items. They confirm the handover on their dashboard.
        Don't share the code before you meet.
      </p>

      <dl className="small mb-3 pickup-details">
        <dt>Donor</dt>
        <dd>{donor.name || "Not available"}</dd>
        {donor.phone && (<><dt>Phone</dt><dd>{donor.phone}</dd></>)}
        {donor.email && (<><dt>Email</dt><dd>{donor.email}</dd></>)}
        <dt>Pickup address</dt>
        <dd>{d.address || d.city || "Not provided. Contact the donor."}</dd>
      </dl>

      <div className="d-flex gap-2 mt-auto">
        <button className="btn btn-sm btn-outline-glow" disabled={busy} onClick={() => onNewCode(request)}>
          New code
        </button>
        <button className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => onCancel(request)}>
          Cancel request
        </button>
      </div>
    </div>
  );
}

export default function MyRequests() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    try {
      const { data } = await API.get("/requests/mine");
      setRequests(data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const newCode = async (request) => {
    setBusyId(request._id);
    try {
      const { data } = await API.post(`/requests/${request._id}/new-code`);
      setRequests((prev) => prev.map((r) => (r._id === request._id ? { ...r, pickup: data } : r)));
      toast.success("New pickup code generated. The old one no longer works.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't generate a new code");
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async (request) => {
    const msg =
      request.status === "approved"
        ? "Cancel this approved pickup? The donation goes back on the list."
        : "Cancel this request?";
    if (!window.confirm(msg)) return;
    setBusyId(request._id);
    try {
      await API.post(`/requests/${request._id}/cancel`);
      toast.success("Request cancelled.");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't cancel the request");
    } finally {
      setBusyId(null);
    }
  };

  const ready = requests.filter((r) => r.status === "approved" && r.donationId && r.donationId.status !== "completed");

  return (
    <div>
      <h2 className="fw-bold mb-4">My requests</h2>
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <RowSkeletons />
      ) : requests.length === 0 ? (
        <div className="alert alert-light border">
          You haven't requested any donations yet. <Link to="/ngo-dashboard/available">Find donations</Link>
        </div>
      ) : (
        <>
          {ready.length > 0 && (
            <div className="mb-4">
              <h5 className="mb-3">Ready for pickup</h5>
              <div className="row g-3">
                {ready.map((r) => (
                  <div className="col-lg-6" key={r._id}>
                    <PickupCard request={r} onNewCode={newCode} onCancel={cancel} busy={busyId === r._id} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="table-responsive">
            <table className="table align-middle bg-white shadow-sm rounded">
              <thead>
                <tr>
                  <th>Donation</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Requested on</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td>{r.donationId?.title || "Donation removed"}</td>
                    <td className="text-capitalize">{r.donationId?.category || "—"}</td>
                    <td>{r.donationId?.quantity || "—"}</td>
                    <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td><StatusBadge status={effectiveStatus(r)} /></td>
                    <td>
                      {r.status === "pending" && (
                        <button className="btn btn-sm btn-outline-danger" disabled={busyId === r._id} onClick={() => cancel(r)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
