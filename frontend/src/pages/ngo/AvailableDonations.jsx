import { useCallback, useEffect, useState } from "react";
import API from "../../api/axios.js";
import DonationCard from "../../components/DonationCard.jsx";
import MapView from "../../components/MapView.jsx";
import Reveal from "../../components/Reveal.jsx";
import VerificationBanner from "../../components/VerificationBanner.jsx";
import { CardSkeletons } from "../../components/Skeleton.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const CATEGORIES = [
  { key: "", label: "All" },
  { key: "food", label: "Food" },
  { key: "medicine", label: "Medicine" },
];

export default function AvailableDonations() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [donations, setDonations] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [radius, setRadius] = useState("");
  const [view, setView] = useState("list");
  const [origin, setOrigin] = useState(null); // { lat, lng } from the browser's GPS
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestingId, setRequestingId] = useState(null);

  const canRequest = !user?.verificationStatus || user.verificationStatus === "approved";

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { sort };
      if (category) params.category = category;
      if (search) params.search = search;
      if (origin) {
        params.lat = origin.lat;
        params.lng = origin.lng;
        if (radius) params.radius = radius;
      }
      const { data } = await API.get("/donations/available", { params });
      setDonations(data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load donations");
    } finally {
      setLoading(false);
    }
    // `search` is applied on submit, so it is intentionally not a dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, sort, radius, origin]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchDonations();
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Your browser doesn't support location access.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSort("nearest");
        setLocating(false);
      },
      () => {
        toast.error("Couldn't get your location. Check that location access is allowed for this site.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const clearLocation = () => {
    setOrigin(null);
    setRadius("");
    if (sort === "nearest") setSort("newest");
  };

  const handleRequest = async (donation) => {
    const donationId = donation._id;
    setRequestingId(donationId);
    try {
      await API.post("/requests", { donationId });
      setDonations((prev) => prev.filter((d) => d._id !== donationId));
      toast.success(`Requested "${donation.title}". You'll be notified when an admin decides.`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to request donation");
      if (err.response?.status === 403) refreshUser();
    } finally {
      setRequestingId(null);
    }
  };

  const withPin = donations.filter((d) => d.location);

  return (
    <div>
      <h2 className="fw-bold mb-4">Available donations</h2>
      <VerificationBanner status={user?.verificationStatus} note={user?.verificationNote} />

      <form onSubmit={handleSearchSubmit} className="row g-2 mb-3">
        <div className="col-sm-7 col-md-5">
          <input
            className="form-control"
            placeholder="Search by title, description or area..."
            aria-label="Search donations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="col-sm-3 col-md-3">
          <select className="form-select" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="expiry">Expiring soonest</option>
            <option value="nearest" disabled={!origin}>Nearest first</option>
          </select>
        </div>
        <div className="col-sm-2">
          <button className="btn btn-brand w-100" type="submit">Search</button>
        </div>
      </form>

      <div className="d-flex flex-wrap gap-2 align-items-center mb-4">
        <div className="chip-row" role="tablist" aria-label="Category">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={category === c.key}
              className={`chip ${category === c.key ? "active" : ""}`}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <span className="chip-gap" />

        {!origin ? (
          <button type="button" className="btn btn-sm btn-outline-glow" onClick={useMyLocation} disabled={locating}>
            {locating ? "Finding you..." : "Near me"}
          </button>
        ) : (
          <>
            <select
              className="form-select form-select-sm radius-select"
              aria-label="Distance"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            >
              <option value="">Any distance</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
            </select>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={clearLocation}>
              Clear location
            </button>
          </>
        )}

        <div className="btn-group ms-auto" role="group" aria-label="View">
          <button type="button" className={`btn btn-sm ${view === "list" ? "btn-brand" : "btn-outline-glow"}`} onClick={() => setView("list")}>
            List
          </button>
          <button type="button" className={`btn btn-sm ${view === "map" ? "btn-brand" : "btn-outline-glow"}`} onClick={() => setView("map")}>
            Map
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <CardSkeletons count={3} />
      ) : donations.length === 0 ? (
        <div className="alert alert-light border">No available donations match your filters right now.</div>
      ) : view === "map" ? (
        <>
          <MapView donations={withPin} userLocation={origin} canRequest={canRequest} onRequest={handleRequest} />
          {withPin.length < donations.length && (
            <p className="small text-muted mt-2">
              {donations.length - withPin.length} listing{donations.length - withPin.length === 1 ? " has" : "s have"} no
              map pin. Switch to the list to see {donations.length - withPin.length === 1 ? "it" : "them"}.
            </p>
          )}
        </>
      ) : (
        <div className="row g-4">
          {donations.map((d, i) => (
            <Reveal className="col-sm-6 col-lg-4" key={d._id} delay={(i % 3) * 100}>
              <DonationCard
                donation={d}
                footer={
                  <button
                    className="btn btn-sm btn-brand"
                    disabled={requestingId === d._id || !canRequest}
                    title={canRequest ? "" : "Available once an admin verifies your NGO"}
                    onClick={() => handleRequest(d)}
                  >
                    {requestingId === d._id ? "Requesting..." : "Request"}
                  </button>
                }
              />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
