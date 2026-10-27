import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Reveal from "../../components/Reveal.jsx";
import CountUp from "../../components/CountUp.jsx";
import VerificationBanner from "../../components/VerificationBanner.jsx";
import { effectiveStatus } from "../../utils/pickup.js";

export default function NgoDashboard() {
  const { user, refreshUser } = useAuth();
  const [requests, setRequests] = useState(null);

  useEffect(() => {
    refreshUser(); // pick up a verification decision made since the last login
    API.get("/requests/mine")
      .then(({ data }) => setRequests(data))
      .catch(() => setRequests([]));
  }, [refreshUser]);

  const count = (status) => (requests || []).filter((r) => effectiveStatus(r) === status).length;

  return (
    <div>
      <h2 className="fw-bold mb-1">Welcome, {user?.name}</h2>
      <p className="text-muted mb-4">Browse available donations or track your requests.</p>

      <VerificationBanner status={user?.verificationStatus} note={user?.verificationNote} />

      {requests && (
        <div className="row g-3 mb-4">
          {[
            ["Requests made", requests.length],
            ["Waiting for review", count("pending")],
            ["Ready for pickup", count("approved")],
            ["Delivered", count("completed")],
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

      <div className="row g-4">
        <Reveal className="col-md-6">
          <Link to="/ngo-dashboard/available" className="text-decoration-none">
            <div className="card stat-card h-100">
              <h5 className="mb-2">Find donations</h5>
              <p className="text-muted mb-0">
                Search the list or open the map to see food and medicine close to you.
              </p>
            </div>
          </Link>
        </Reveal>
        <Reveal className="col-md-6" delay={120}>
          <Link to="/ngo-dashboard/requests" className="text-decoration-none">
            <div className="card stat-card h-100">
              <h5 className="mb-2">My requests</h5>
              <p className="text-muted mb-0">
                Track your requests, and get the pickup code and donor details once a request is approved.
              </p>
            </div>
          </Link>
        </Reveal>
      </div>
    </div>
  );
}
