import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import BarChart from "../../components/BarChart.jsx";
import DonutChart from "../../components/DonutChart.jsx";
import CountUp from "../../components/CountUp.jsx";
import { RowSkeletons } from "../../components/Skeleton.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { downloadCsv } from "../../utils/csv.js";
import { formatDate } from "../../utils/expiry.js";

const TABS = ["overview", "ngos", "users", "donations", "requests"];
const TAB_LABEL = { overview: "Overview", ngos: "NGO verification", users: "Users", donations: "Donations", requests: "Requests" };

const stamp = () => new Date().toISOString().slice(0, 10);

export default function AdminDashboard() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "overview";
  const setTab = (t) => setParams(t === "overview" ? {} : { tab: t }, { replace: true });

  const [analytics, setAnalytics] = useState(null);
  const [ngos, setNgos] = useState([]);
  const [users, setUsers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [an, ng, us, dn, rq] = await Promise.all([
        API.get("/admin/analytics"),
        API.get("/admin/ngos"),
        API.get("/admin/users"),
        API.get("/admin/donations"),
        API.get("/admin/requests"),
      ]);
      setAnalytics(an.data);
      setNgos(ng.data);
      setUsers(us.data);
      setDonations(dn.data);
      setRequests(rq.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const refreshAnalytics = async () => {
    try {
      const { data } = await API.get("/admin/analytics");
      setAnalytics(data);
    } catch {
      /* charts will refresh on next load */
    }
  };

  const removeUser = async (id) => {
    if (!window.confirm("Remove this user?")) return;
    try {
      await API.delete(`/admin/users/${id}`);
      setUsers((prev) => prev.filter((u) => u._id !== id));
      setNgos((prev) => prev.filter((n) => n._id !== id));
      refreshAnalytics();
      toast.success("User removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove user");
    }
  };

  const removeDonation = async (id) => {
    if (!window.confirm("Remove this donation?")) return;
    try {
      await API.delete(`/admin/donations/${id}`);
      setDonations((prev) => prev.filter((d) => d._id !== id));
      setRequests((prev) => prev.filter((r) => r.donationId?._id !== id));
      refreshAnalytics();
      toast.success("Donation removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove donation");
    }
  };

  const decideRequest = async (id, status) => {
    try {
      const { data } = await API.put(`/admin/requests/${id}`, { status });
      setRequests((prev) => prev.map((r) => (r._id === id ? { ...r, status: data.status } : r)));
      const { data: donationsData } = await API.get("/admin/donations");
      setDonations(donationsData);
      refreshAnalytics();
      toast.success(status === "approved" ? "Request approved. The NGO was notified." : "Request rejected.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update the request");
    }
  };

  const verifyNgo = async (ngo, status) => {
    let note = "";
    if (status === "rejected") {
      note = window.prompt("Reason for rejecting (the NGO will see this):", "") ;
      if (note === null) return; // cancelled
    }
    try {
      const { data } = await API.put(`/admin/ngos/${ngo._id}/verify`, { status, note });
      setNgos((prev) =>
        prev.map((n) => (n._id === ngo._id ? { ...n, verificationStatus: data.verificationStatus, verificationNote: data.verificationNote } : n))
      );
      refreshAnalytics();
      toast.success(status === "approved" ? `${ngo.name} is now verified.` : `${ngo.name} was rejected.`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update verification");
    }
  };

  // The certificate sits behind admin-only auth, so fetch it as a file and open it in a new tab.
  const viewCertificate = async (ngo) => {
    try {
      const res = await API.get(`/admin/ngos/${ngo._id}/certificate`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error("Couldn't open the certificate.");
    }
  };

  if (loading) {
    return (
      <div>
        <h2 className="fw-bold mb-4">Admin dashboard</h2>
        <RowSkeletons count={5} />
      </div>
    );
  }
  if (error) return <div className="alert alert-danger">{error}</div>;

  const t = analytics?.totals;
  const pendingNgos = ngos.filter((n) => n.verificationStatus === "pending").length;

  const exportUsers = () =>
    downloadCsv(`users-${stamp()}.csv`, users.map((u) => ({ Name: u.name, Email: u.email, Role: u.role, City: u.city || "", Joined: formatDate(u.createdAt) })));
  const exportDonations = () =>
    downloadCsv(`donations-${stamp()}.csv`, donations.map((d) => ({
      Title: d.title, Category: d.category, Quantity: d.quantity, Donor: d.donorId?.name || "",
      City: d.city || "", Status: d.status, Expiry: d.expiryDate ? formatDate(d.expiryDate) : "", Posted: formatDate(d.createdAt),
    })));
  const exportRequests = () =>
    downloadCsv(`requests-${stamp()}.csv`, requests.map((r) => ({
      Donation: r.donationId?.title || "Donation removed", NGO: r.ngoId?.name || "", Status: r.status, Requested: formatDate(r.createdAt),
    })));

  const badge = (status) => <StatusBadge status={status} />;

  return (
    <div>
      <h2 className="fw-bold mb-4">Admin dashboard</h2>

      <ul className="nav nav-pills mb-4 flex-wrap gap-1">
        {TABS.map((key) => (
          <li className="nav-item" key={key}>
            <button className={`nav-link ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>
              {TAB_LABEL[key]}
              {key === "ngos" && pendingNgos > 0 && <span className="tab-count">{pendingNgos}</span>}
            </button>
          </li>
        ))}
      </ul>

      {tab === "overview" && analytics && (
        <div>
          <div className="row g-3 mb-4">
            {[
              ["Total users", t.users],
              ["Donations", t.donations],
              ["Delivered", t.completed],
              ["Verified NGOs", t.verifiedNgos],
              ["NGOs awaiting review", t.pendingNgos],
              ["Requests to review", t.pendingRequests],
              ["Expiring within 7 days", t.expiringSoon],
            ].map(([label, value]) => (
              <div className="col-6 col-md-3" key={label}>
                <div className="card stat-card h-100">
                  <p className="text-muted mb-1 small">{label}</p>
                  <h3 className="fw-bold mb-0"><CountUp value={value} /></h3>
                </div>
              </div>
            ))}
            <div className="col-6 col-md-3">
              <div className="card stat-card h-100">
                <p className="text-muted mb-1 small">Request approval rate</p>
                <h3 className="fw-bold mb-0">{t.approvalRate === null ? "—" : <><CountUp value={t.approvalRate} />%</>}</h3>
              </div>
            </div>
          </div>

          <div className="row g-4 mb-4">
            <div className="col-lg-7">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Donations per month</h5>
                <BarChart
                  data={analytics.monthly.map((m) => ({ label: m.label, value: m.count }))}
                  ariaLabel="Donations posted per month over the last six months"
                />
              </div>
            </div>
            <div className="col-lg-5">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Food vs medicine</h5>
                <DonutChart
                  ariaLabel="Donations by category"
                  data={[
                    { label: "food", value: analytics.category.food, color: "#16a34a" },
                    { label: "medicine", value: analytics.category.medicine, color: "#ea580c" },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-5">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Where donations stand</h5>
                <DonutChart
                  ariaLabel="Donations by status"
                  data={[
                    { label: "available", value: analytics.status.available, color: "#16a34a" },
                    { label: "requested", value: analytics.status.requested, color: "#d97706" },
                    { label: "delivered", value: analytics.status.completed, color: "#64748b" },
                  ]}
                />
              </div>
            </div>
            <div className="col-lg-7">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Top donors</h5>
                {analytics.topDonors.length === 0 ? (
                  <p className="text-muted mb-0">No donations yet.</p>
                ) : (
                  <ol className="top-list mb-0">
                    {analytics.topDonors.map((d) => (
                      <li key={d._id}>
                        <span className="fw-semibold">{d.name}</span>
                        <span className="text-muted small">{d.completed} delivered, {d.total} posted</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "ngos" && (
        <div>
          <p className="text-muted">Check each organisation's registration number and certificate before approving. Only approved NGOs can request donations.</p>
          {ngos.length === 0 ? (
            <div className="alert alert-light border">No NGOs have registered yet.</div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle bg-white shadow-sm rounded">
                <thead>
                  <tr><th>Organisation</th><th>Registration no.</th><th>City</th><th>Certificate</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {ngos.map((n) => (
                    <tr key={n._id}>
                      <td>
                        <div className="fw-semibold">{n.name}</div>
                        <div className="small text-muted">{n.email}</div>
                      </td>
                      <td>{n.registrationNumber || "—"}</td>
                      <td>{n.city || "—"}</td>
                      <td>
                        {n.hasCertificate ? (
                          <button className="btn btn-sm btn-outline-glow" onClick={() => viewCertificate(n)}>View</button>
                        ) : (
                          <span className="text-muted small">None uploaded</span>
                        )}
                      </td>
                      <td>
                        {badge(n.verificationStatus === "approved" ? "approved" : n.verificationStatus === "rejected" ? "rejected" : "pending")}
                        {n.verificationNote && <div className="small text-muted mt-1">{n.verificationNote}</div>}
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {n.verificationStatus !== "approved" && (
                            <button className="btn btn-sm btn-success" onClick={() => verifyNgo(n, "approved")}>Approve</button>
                          )}
                          {n.verificationStatus !== "rejected" && (
                            <button className="btn btn-sm btn-outline-danger" onClick={() => verifyNgo(n, "rejected")}>Reject</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "users" && (
        <div>
          <div className="d-flex justify-content-end mb-2">
            <button className="btn btn-sm btn-outline-glow" onClick={exportUsers} disabled={!users.length}>Export CSV</button>
          </div>
          <div className="table-responsive">
            <table className="table align-middle bg-white shadow-sm rounded">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th></th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td className="text-capitalize">{u.role}</td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => removeUser(u._id)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "donations" && (
        <div>
          <div className="d-flex justify-content-end mb-2">
            <button className="btn btn-sm btn-outline-glow" onClick={exportDonations} disabled={!donations.length}>Export CSV</button>
          </div>
          <div className="table-responsive">
            <table className="table align-middle bg-white shadow-sm rounded">
              <thead>
                <tr><th>Title</th><th>Category</th><th>Donor</th><th>Expiry</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {donations.map((d) => (
                  <tr key={d._id}>
                    <td>{d.title}</td>
                    <td className="text-capitalize">{d.category}</td>
                    <td>{d.donorId?.name || "—"}</td>
                    <td>{d.expiryDate ? formatDate(d.expiryDate) : "—"}</td>
                    <td>{badge(d.status)}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => removeDonation(d._id)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div>
          <div className="d-flex justify-content-end mb-2">
            <button className="btn btn-sm btn-outline-glow" onClick={exportRequests} disabled={!requests.length}>Export CSV</button>
          </div>
          <div className="table-responsive">
            <table className="table align-middle bg-white shadow-sm rounded">
              <thead>
                <tr><th>Donation</th><th>NGO</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td>{r.donationId?.title || "Donation removed"}</td>
                    <td>{r.ngoId?.name || "—"}</td>
                    <td>{badge(r.status)}</td>
                    <td>
                      {r.status === "pending" ? (
                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-success" onClick={() => decideRequest(r._id, "approved")}>Approve</button>
                          <button className="btn btn-sm btn-outline-danger" onClick={() => decideRequest(r._id, "rejected")}>Reject</button>
                        </div>
                      ) : (
                        <span className="text-muted small">
                          {{ approved: "Awaiting pickup", completed: "Picked up", cancelled: "Cancelled" }[r.status] || "Decided"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
