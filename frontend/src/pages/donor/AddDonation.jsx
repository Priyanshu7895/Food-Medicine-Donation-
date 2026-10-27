import { useNavigate } from "react-router-dom";
import API from "../../api/axios.js";
import DonationForm from "../../components/DonationForm.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function AddDonation() {
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (formData) => {
    await API.post("/donations", formData, { headers: { "Content-Type": "multipart/form-data" } });
    toast.success("Donation posted. NGOs can see it now.");
    navigate("/donor-dashboard");
  };

  return (
    <div className="row justify-content-center">
      <div className="col-lg-8">
        <h2 className="fw-bold mb-4">Add donation</h2>
        <DonationForm
          onSubmit={handleSubmit}
          submitLabel="Post donation"
          savingLabel="Posting..."
          imageLabel="Photo (optional)"
        />
      </div>
    </div>
  );
}
