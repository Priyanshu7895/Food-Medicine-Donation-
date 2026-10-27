import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../../api/axios.js";
import DonationForm from "../../components/DonationForm.jsx";
import { useToast } from "../../context/ToastContext.jsx";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace("/api", "");

export default function EditDonation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDonation = async () => {
      try {
        const { data } = await API.get("/donations/mine");
        const donation = data.find((d) => d._id === id);
        if (!donation) {
          setError("Donation not found");
          return;
        }
        if (donation.status !== "available") {
          setError("Only donations that are still available can be edited.");
          return;
        }
        const coords = donation.location?.coordinates;
        setInitial({
          title: donation.title,
          category: donation.category,
          quantity: donation.quantity,
          description: donation.description || "",
          expiryDate: donation.expiryDate ? donation.expiryDate.slice(0, 10) : "",
          city: donation.city || "",
          address: donation.address || "",
          location: coords ? { lat: coords[1], lng: coords[0] } : null,
          imageUrl: donation.image ? `${API_BASE}${donation.image}` : "",
        });
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load donation");
      }
    };
    fetchDonation();
  }, [id]);

  const handleSubmit = async (formData) => {
    await API.put(`/donations/${id}`, formData, { headers: { "Content-Type": "multipart/form-data" } });
    toast.success("Changes saved.");
    navigate("/donor-dashboard");
  };

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!initial) return <p className="text-muted">Loading...</p>;

  return (
    <div className="row justify-content-center">
      <div className="col-lg-8">
        <h2 className="fw-bold mb-4">Edit donation</h2>
        <DonationForm
          initial={initial}
          onSubmit={handleSubmit}
          submitLabel="Save changes"
          savingLabel="Saving..."
          imageLabel="Replace photo (optional)"
        />
      </div>
    </div>
  );
}
