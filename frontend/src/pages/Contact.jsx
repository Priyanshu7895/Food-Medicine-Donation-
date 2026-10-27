import { useState } from "react";
import Reveal from "../components/Reveal.jsx";

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    // This is a static demo form for the minor project — wire it up to a
    // backend endpoint or email service if you need it to actually send.
    setSubmitted(true);
  };

  return (
    <div className="row justify-content-center">
      <Reveal className="col-lg-6">
        <div className="section-eyebrow mb-2">Contact</div>
        <h2 className="section-title mb-4">Get in <span className="text-gradient">touch</span></h2>
        <div className="glass p-4">
        {submitted ? (
          <div className="alert alert-success">
            Thanks for reaching out — we'll get back to you soon.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label">Name</label>
              <input type="text" className="form-control" required />
            </div>
            <div className="mb-3">
              <label className="form-label">Email</label>
              <input type="email" className="form-control" required />
            </div>
            <div className="mb-3">
              <label className="form-label">Message</label>
              <textarea className="form-control" rows="4" required></textarea>
            </div>
            <button type="submit" className="btn btn-brand">Send Message</button>
          </form>
        )}
        </div>
      </Reveal>
    </div>
  );
}
