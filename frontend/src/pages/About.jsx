import Reveal from "../components/Reveal.jsx";

export default function About() {
  return (
    <div className="row justify-content-center">
      <div className="col-lg-8">
        <Reveal>
          <div className="section-eyebrow mb-2">About</div>
          <h2 className="section-title mb-4">About this <span className="text-gradient">project</span></h2>
        </Reveal>
        <Reveal delay={100}>
          <p className="text-secondary fs-5">
            The Food &amp; Medicine Donation Portal is a MERN-stack web application built to bridge
            the gap between people who have surplus food or medicine to give and the NGOs that
            distribute it to those in need.
          </p>
        </Reveal>
        <Reveal delay={150}>
          <p className="text-secondary">
            Donors can list items with details like quantity, category, and expiry date. NGOs browse
            and request available items, and admins oversee the whole process — approving requests,
            managing users, and keeping listings accurate.
          </p>
        </Reveal>
        <Reveal delay={200}>
          <div className="glass p-4 mt-4">
            <ul className="check-list mb-0">
              <li>Role-based access for Donors, NGOs, and Admins</li>
              <li>Secure authentication with JWT</li>
              <li>Real-time status tracking for every donation</li>
              <li>Responsive design that works on any device</li>
            </ul>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
