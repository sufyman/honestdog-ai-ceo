/**
 * Dependency-free inline-SVG sparkline. Renders a smooth line + soft area fill.
 * Degrades gracefully for 0/1 points (the metric history starts tiny and grows).
 */
export function Sparkline({
  values,
  width = 132,
  height = 40,
  color = "var(--color-brand-bright)",
  className = "",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}) {
  const pts = values.filter((v) => typeof v === "number" && !Number.isNaN(v));
  if (pts.length < 2) {
    return (
      <svg width={width} height={height} className={className} aria-hidden>
        <line
          x1="0"
          y1={height - 4}
          x2={width}
          y2={height - 4}
          stroke="var(--color-hairline)"
          strokeWidth="2"
          strokeDasharray="3 4"
        />
      </svg>
    );
  }

  const pad = 3;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const stepX = (width - pad * 2) / (pts.length - 1);
  const x = (i: number) => pad + i * stepX;
  const y = (v: number) => pad + (height - pad * 2) * (1 - (v - min) / span);

  const line = pts.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`;
  const gradId = `sparkfill-${pts.length}-${Math.round(min)}-${Math.round(max)}`;

  return (
    <svg width={width} height={height} className={className} aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="2.5" fill={color} />
    </svg>
  );
}
