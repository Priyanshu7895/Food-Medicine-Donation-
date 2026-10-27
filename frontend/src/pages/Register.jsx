import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import API from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Reveal from "../components/Reveal.jsx";

const dashboardPath = {
  donor: "/donor-dashboard",
  ngo: "/ngo-dashboard",
  admin: "/admin-dashboard",
};

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "donor",
    phone: "",
    city: "",
    registrationNumber: "",
  });
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const isNgo = form.role === "ngo";
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (isNgo && certificate) fd.append("certificate", certificate);

      const { data } = await API.post("/auth/register", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      login(data.token, data.user);
      if (data.user.role === "ngo") {
        toast.info("Account created. An admin will verify your NGO shortly.");
      }
      navigate(dashboardPath[data.user.role]);
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Reveal direction="zoom"><div className="card auth-card p-4">
      <h3 className="fw-bold mb-4 text-center">Create an account</h3>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label" htmlFor="reg-role">I am registering as</label>
          <select id="reg-role" name="role" className="form-select" value={form.role} onChange={handleChange}>
            <option value="donor">Donor (individual, restaurant, store, clinic)</option>
            <option value="ngo">NGO or charity</option>
          </select>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="reg-name">{isNgo ? "Organisation name" : "Full name"}</label>
          <input id="reg-name" name="name" className="form-control" value={form.name} onChange={handleChange} required />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="reg-email">Email</label>
          <input id="reg-email" type="email" name="email" className="form-control" value={form.email} onChange={handleChange} required />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="reg-password">Password</label>
          <input id="reg-password" type="password" name="password" className="form-control" value={form.password} onChange={handleChange} required minLength={6} />
        </div>

        {isNgo && (
          <div className="ngo-fields mb-3">
            <p className="small text-muted mb-3">
              An admin checks these details before your NGO can request donations.
            </p>
            <div className="mb-3">
              <label className="form-label" htmlFor="reg-regno">Registration number</label>
              <input id="reg-regno" name="registrationNumber" className="form-control" value={form.registrationNumber} onChange={handleChange} required />
            </div>
            <div className="row">
              <div className="col-6 mb-3">
                <label className="form-label" htmlFor="reg-city">City</label>
                <input id="reg-city" name="city" className="form-control" value={form.city} onChange={handleChange} required />
              </div>
              <div className="col-6 mb-3">
                <label className="form-label" htmlFor="reg-phone">Phone (optional)</label>
                <input id="reg-phone" name="phone" className="form-control" value={form.phone} onChange={handleChange} />
              </div>
            </div>
            <div>
              <label className="form-label" htmlFor="reg-cert">Registration certificate (PDF or image, optional)</label>
              <input id="reg-cert" type="file" accept=".pdf,image/*" className="form-control" onChange={(e) => setCertificate(e.target.files[0] || null)} />
              <div className="form-text">Only admins can open this file.</div>
            </div>
          </div>
        )}

        <button className="btn btn-brand w-100" disabled={loading}>
          {loading ? "Creating account..." : "Register"}
        </button>
      </form>
      <p className="text-center mt-3 mb-0 small">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div></Reveal>
  );
}
