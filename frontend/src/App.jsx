import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import ScrollUI from "./components/ScrollUI.jsx";

import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";

import DonorDashboard from "./pages/donor/DonorDashboard.jsx";
import AddDonation from "./pages/donor/AddDonation.jsx";
import EditDonation from "./pages/donor/EditDonation.jsx";

import NgoDashboard from "./pages/ngo/NgoDashboard.jsx";
import AvailableDonations from "./pages/ngo/AvailableDonations.jsx";
import MyRequests from "./pages/ngo/MyRequests.jsx";

import AdminDashboard from "./pages/admin/AdminDashboard.jsx";

// Re-mounts on route change so every page fades/slides in.
function PageWrap({ children }) {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  return (
    <main key={pathname} className={`page-enter ${isHome ? "" : "container py-4"}`}>
      {children}
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="bg-orbs" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>
      <ScrollUI />
      <Navbar />
      <PageWrap>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Donor routes */}
          <Route
            path="/donor-dashboard"
            element={
              <ProtectedRoute allowedRoles={["donor"]}>
                <DonorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/donor-dashboard/add"
            element={
              <ProtectedRoute allowedRoles={["donor"]}>
                <AddDonation />
              </ProtectedRoute>
            }
          />
          <Route
            path="/donor-dashboard/edit/:id"
            element={
              <ProtectedRoute allowedRoles={["donor"]}>
                <EditDonation />
              </ProtectedRoute>
            }
          />

          {/* NGO routes */}
          <Route
            path="/ngo-dashboard"
            element={
              <ProtectedRoute allowedRoles={["ngo"]}>
                <NgoDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo-dashboard/available"
            element={
              <ProtectedRoute allowedRoles={["ngo"]}>
                <AvailableDonations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo-dashboard/requests"
            element={
              <ProtectedRoute allowedRoles={["ngo"]}>
                <MyRequests />
              </ProtectedRoute>
            }
          />

          {/* Admin routes */}
          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </PageWrap>
    </BrowserRouter>
  );
}
