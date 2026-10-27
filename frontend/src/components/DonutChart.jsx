// SVG donut with a legend. data: [{ label, value, color }]
export default function DonutChart({ data, size = 168, thickness = 22, ariaLabel = "Donut chart" }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  let offset = 0;

  return (
    <div className="donut-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={ariaLabel}>
        <circle cx={mid} cy={mid} r={r} fill="none" stroke="rgba(15,23,42,0.07)" strokeWidth={thickness} />
        {total > 0 &&
          data.map((d) => {
            const len = (d.value / total) * c;
            const circle = (
              <circle
                key={d.label}
                cx={mid}
                cy={mid}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={thickness}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${mid} ${mid})`}
              />
            );
            offset += len;
            return circle;
          })}
        <text x={mid} y={mid + 2} textAnchor="middle" className="donut-total">{total}</text>
        <text x={mid} y={mid + 20} textAnchor="middle" className="chart-lbl">total</text>
      </svg>
      <ul className="chart-legend">
        {data.map((d) => (
          <li key={d.label}>
            <span className="legend-dot" style={{ background: d.color }} />
            <span className="text-capitalize">{d.label}</span>
            <strong>{d.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
