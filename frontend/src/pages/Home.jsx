import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Reveal from "../components/Reveal.jsx";
import CountUp from "../components/CountUp.jsx";

const dashboardPath = { donor: "/donor-dashboard", ngo: "/ngo-dashboard", admin: "/admin-dashboard" };

const roles = [
  { icon: "🎁", title: "Donors", text: "Post food or medicine donations in minutes, with quantity, expiry date, and a photo." },
  { icon: "🏥", title: "NGOs", text: "Browse available donations, filter what you need, and request items for your community." },
  { icon: "🛡️", title: "Admins", text: "Oversee users, donations, and requests to keep the platform running smoothly." },
];

const steps = [
  { title: "Donors list surplus items", text: "Add food or medicine with quantity, expiry date and a photo." },
  { title: "NGOs browse & request", text: "Verified NGOs search the listings and request what their community needs." },
  { title: "Admins approve", text: "Requests are reviewed so every donation reaches the right hands." },
  { title: "Track every status", text: "Available, requested, completed — everyone sees real-time progress." },
];

const ticker = ["Fresh food", "Essential medicine", "Zero waste", "Verified NGOs", "Transparent tracking", "Community first"];

// soft spotlight that follows the cursor on cards
const spotlight = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

export default function Home() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  // live numbers for the impact strip; the strip simply stays hidden if the API is unreachable
  useEffect(() => {
    API.get("/public/stats").then(({ data }) => setStats(data)).catch(() => {});
  }, []);

  return (
    <div>
      {/* HERO */}
      <section className="hero-section">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-7">
              <Reveal>
                <span className="pill mb-4"><span className="live" /> Connecting donors &amp; NGOs</span>
              </Reveal>
              <Reveal delay={100}>
                <h1 className="hero-title mb-4">
                  Share what you have.<br />
                  <span className="text-gradient">Reach who needs it.</span>
                </h1>
              </Reveal>
              <Reveal delay={200}>
                <p className="hero-sub mb-4">
                  The Food &amp; Medicine Donation Portal makes sure surplus food and medicine
                  reach the people who need them — quickly and transparently.
                </p>
              </Reveal>
              <Reveal delay={300}>
                <div className="d-flex flex-wrap gap-3">
                  {!user ? (
                    <>
                      <Link to="/register" className="btn btn-glow btn-lg px-4">Get Started →</Link>
                      <Link to="/login" className="btn btn-outline-glow btn-lg px-4">Login</Link>
                    </>
                  ) : (
                    <Link to={dashboardPath[user.role]} className="btn btn-glow btn-lg px-4">Go to Dashboard →</Link>
                  )}
                </div>
              </Reveal>
            </div>

            <div className="col-lg-5">
              <Reveal direction="zoom" delay={250}>
                <div className="hero-visual">
                  <div className="hero-ring" />
                  <div className="float-card fc-1">
                    <div className="emoji">🍎</div>
                    <div className="fw-semibold">Fresh food</div>
                    <div className="small text-muted">Posted by donors</div>
                  </div>
                  <div className="float-card fc-2">
                    <div className="emoji">💊</div>
                    <div className="fw-semibold">Medicine</div>
                    <div className="small text-muted">Checked for expiry</div>
                  </div>
                  <div className="float-card fc-3">
                    <div className="emoji">🤝</div>
                    <div className="fw-semibold">Delivered</div>
                    <div className="small text-muted">Tracked end to end</div>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
        <div className="scroll-hint d-none d-lg-block" />
      </section>

      {/* MARQUEE */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i}><b>✦</b>{t}</span>
          ))}
        </div>
      </div>

      {/* LIVE IMPACT */}
      {stats && (
        <section className="impact-strip">
          <div className="container">
            <div className="row g-4 text-center">
              {[
                ["Donations posted", stats.totalDonations],
                ["Delivered to NGOs", stats.completedDonations],
                ["Available right now", stats.activeDonations],
                ["Verified NGOs", stats.verifiedNgos],
              ].map(([label, value]) => (
                <div className="col-6 col-md-3" key={label}>
                  <div className="impact-number text-gradient"><CountUp value={value} /></div>
                  <div className="text-muted small">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ROLES */}
      <section className="section">
        <div className="container">
          <Reveal className="text-center mb-5">
            <div className="section-eyebrow mb-2">Who it's for</div>
            <h2 className="section-title">Built for every role</h2>
          </Reveal>
          <div className="row g-4">
            {roles.map((r, i) => (
              <div className="col-md-4" key={r.title}>
                <Reveal delay={i * 120} className="h-100">
                  <div className="card feature-card" onMouseMove={spotlight}>
                    <div className="feature-icon">{r.icon}</div>
                    <h5 className="mb-2">{r.title}</h5>
                    <p className="text-muted mb-0">{r.text}</p>
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="section">
        <div className="container">
          <div className="row g-5 align-items-center">
            <div className="col-lg-5">
              <Reveal direction="left">
                <div className="section-eyebrow mb-2">How it works</div>
                <h2 className="section-title mb-3">From surplus to support in four steps</h2>
                <p className="text-muted">
                  No middlemen and no guesswork — just a clear path from the person giving to the
                  organisation distributing.
                </p>
              </Reveal>
            </div>
            <div className="col-lg-7">
              <div className="steps">
                {steps.map((s, i) => (
                  <Reveal direction="right" delay={i * 100} key={s.title} className="step">
                    <span className="step-num">{i + 1}</span>
                    <h5 className="mb-1">{s.title}</h5>
                    <p className="text-muted mb-0">{s.text}</p>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="section pt-2">
          <div className="container">
            <Reveal direction="zoom">
              <div className="cta-box">
                <h2 className="section-title mb-3">Ready to make a difference?</h2>
                <p className="text-muted mb-4 mx-auto" style={{ maxWidth: 520 }}>
                  Join as a donor or an NGO and help food and medicine reach the people who need them.
                </p>
                <Link to="/register" className="btn btn-glow btn-lg px-5">Create your account</Link>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      <footer className="site-footer">
        <div className="container d-flex flex-wrap justify-content-between gap-2">
          <span>❤ Donation Portal — Food &amp; Medicine</span>
          <span>
            <Link to="/about" className="me-3 text-decoration-none">About</Link>
            <Link to="/contact" className="text-decoration-none">Contact</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
