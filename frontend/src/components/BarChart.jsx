// Simple responsive SVG bar chart. data: [{ label, value }]
export default function BarChart({ data, height = 210, ariaLabel = "Bar chart" }) {
  const W = 520;
  const H = height;
  const pad = { t: 24, r: 8, b: 30, l: 8 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = (W - pad.l - pad.r) / data.length;
  const barW = Math.min(46, slot * 0.56);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={ariaLabel}>
      <defs>
        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="rgba(15,23,42,0.14)" />
      {data.map((d, i) => {
        const h = (d.value / max) * (H - pad.t - pad.b);
        const x = pad.l + i * slot + (slot - barW) / 2;
        const y = H - pad.b - h;
        return (
          <g key={d.label + i}>
            <rect x={x} y={y} width={barW} height={Math.max(h, 2)} rx="8" fill="url(#barGradient)" />
            <text x={x + barW / 2} y={y - 7} textAnchor="middle" className="chart-val">{d.value}</text>
            <text x={x + barW / 2} y={H - 9} textAnchor="middle" className="chart-lbl">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
