import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import LocationPicker from "./LocationPicker.jsx";
import { isoDateFromToday, MEDICINE_MIN_DAYS } from "../utils/expiry.js";

const EMPTY = {
  title: "",
  category: "food",
  quantity: "",
  description: "",
  expiryDate: "",
  city: "",
  address: "",
  location: null,
};

// Shared by AddDonation and EditDonation.
// initial: partial form values (+ `imageUrl` of the current photo)
// onSubmit: async (FormData) => void   (throw to show an error)
export default function DonationForm({ initial, onSubmit, submitLabel, savingLabel, imageLabel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isMedicine = form.category === "medicine";
  const minDate = useMemo(() => isoDateFromToday(isMedicine ? MEDICINE_MIN_DAYS : 0), [isMedicine]);

  useEffect(() => {
    if (!image) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // When editing, an unchanged date must not be blocked by the browser's `min` check
  // (an older listing can legitimately be closer to expiry than a new one is allowed to be).
  const minAttr = initial?.expiryDate && form.expiryDate === initial.expiryDate ? undefined : minDate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isMedicine && !form.expiryDate) {
      setError("Expiry date is required for medicine.");
      return;
    }

    const fd = new FormData();
    ["title", "category", "quantity", "description", "expiryDate", "city", "address"].forEach((k) =>
      fd.append(k, form[k] ?? "")
    );
    fd.append("lat", form.location ? form.location.lat : "");
    fd.append("lng", form.location ? form.location.lng : "");
    if (image) fd.append("image", image);

    setLoading(true);
    try {
      await onSubmit(fd);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const shownImage = preview || initial?.imageUrl;

  return (
    <form onSubmit={handleSubmit} className="card p-4 border-0 shadow-sm">
      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="mb-3">
        <label className="form-label" htmlFor="df-title">Title</label>
        <input id="df-title" name="title" className="form-control" value={form.title} onChange={handleChange} required />
      </div>

      <div className="row">
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor="df-category">Category</label>
          <select id="df-category" name="category" className="form-select" value={form.category} onChange={handleChange}>
            <option value="food">Food</option>
            <option value="medicine">Medicine</option>
          </select>
        </div>
        <div className="col-md-6 mb-3">
          <label className="form-label" htmlFor="df-qty">Quantity</label>
          <input id="df-qty" name="quantity" className="form-control" placeholder="e.g. 10 kg, 50 packets" value={form.quantity} onChange={handleChange} required />
        </div>
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor="df-desc">Description</label>
        <textarea id="df-desc" name="description" className="form-control" rows="3" value={form.description} onChange={handleChange} />
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor="df-expiry">
          {isMedicine ? "Expiry date (required)" : "Expiry / best-before date (optional)"}
        </label>
        <input id="df-expiry" type="date" name="expiryDate" className="form-control" min={minAttr} value={form.expiryDate} onChange={handleChange} required={isMedicine} />
        <div className="form-text">
          {isMedicine
            ? `Medicine must have at least ${MEDICINE_MIN_DAYS} days of shelf life left and should be sealed and unopened.`
            : "Expired food can't be listed. Items disappear from the NGO list on their expiry date."}
        </div>
      </div>

      <div className="row">
        <div className="col-md-5 mb-3">
          <label className="form-label" htmlFor="df-city">City / area</label>
          <input id="df-city" name="city" className="form-control" value={form.city} onChange={handleChange} placeholder="e.g. Sector 12" />
        </div>
        <div className="col-md-7 mb-3">
          <label className="form-label" htmlFor="df-address">Pickup address (shared only after approval)</label>
          <input id="df-address" name="address" className="form-control" value={form.address} onChange={handleChange} placeholder="House / shop, street, landmark" />
        </div>
      </div>

      <div className="mb-3">
        <label className="form-label">Pickup location on map (optional)</label>
        <LocationPicker value={form.location} onChange={(location) => setForm((f) => ({ ...f, location }))} />
        <div className="form-text">
          Verified NGOs see this pin to find donations nearby. Place it near your area if you prefer not to share the exact spot.
        </div>
      </div>

      <div className="mb-4">
        <label className="form-label" htmlFor="df-image">{imageLabel}</label>
        <input id="df-image" type="file" accept="image/*" className="form-control" onChange={(e) => setImage(e.target.files[0] || null)} />
        {shownImage && <img src={shownImage} alt="Donation preview" className="form-preview mt-2" />}
      </div>

      <div className="d-flex gap-2">
        <button className="btn btn-brand" disabled={loading}>
          {loading ? savingLabel : submitLabel}
        </button>
        <Link to="/donor-dashboard" className="btn btn-outline-secondary">Cancel</Link>
      </div>
    </form>
  );
}
