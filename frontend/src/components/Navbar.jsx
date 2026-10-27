import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from "./NotificationBell.jsx";

const dashboardPath = {
  donor: "/donor-dashboard",
  ngo: "/ngo-dashboard",
  admin: "/admin-dashboard",
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const link = ({ isActive }) => `nav-link nav-link-portal ${isActive ? "active" : ""}`;

  return (
    <nav className={`navbar navbar-expand-lg portal-nav sticky-top px-3 px-lg-5 ${scrolled ? "scrolled" : ""}`}>
      <div className="container-fluid">
        <Link className="navbar-brand navbar-brand-portal" to="/">
          <span className="brand-dot">❤</span> Donation<span className="text-gradient">Portal</span>
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navMenu"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navMenu">
          <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
            <li className="nav-item">
              <NavLink className={link} to="/" end>Home</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={link} to="/about">About</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={link} to="/contact">Contact</NavLink>
            </li>

            {!user && (
              <>
                <li className="nav-item">
                  <NavLink className={link} to="/login">Login</NavLink>
                </li>
                <li className="nav-item">
                  <Link className="btn btn-glow btn-sm mt-2 mt-lg-0 ms-lg-2" to="/register">
                    Register
                  </Link>
                </li>
              </>
            )}

            {user && (
              <>
                <li className="nav-item">
                  <NavLink className={link} to={dashboardPath[user.role]}>Dashboard</NavLink>
                </li>
                <li className="nav-item d-flex align-items-center ms-lg-2 mt-2 mt-lg-0">
                  <NotificationBell />
                  <span className="user-chip mx-3">
                    {user.name} · {user.role.toUpperCase()}
                  </span>
                  <button className="btn btn-outline-glow btn-sm" onClick={handleLogout}>
                    Logout
                  </button>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
