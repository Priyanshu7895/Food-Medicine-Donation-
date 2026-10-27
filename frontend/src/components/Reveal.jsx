import useReveal from "../hooks/useReveal.js";

// Wrap anything to fade/slide it in on scroll.
// direction: "up" | "left" | "right" | "zoom"   delay: ms
export default function Reveal({ children, direction = "up", delay = 0, className = "", as: Tag = "div" }) {
  const [ref, visible] = useReveal();
  return (
    <Tag
      ref={ref}
      className={`reveal reveal-${direction} ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
