import { signedPct, trend } from "@/lib/format";

/**
 * A signed % pill with a directional arrow. By default "up = good" (green).
 * Set `goodDirection="down"` for metrics where a drop is good (none in Phase 1,
 * but the funnel-leak surfaces may want it later).
 */
export function DeltaBadge({
  value,
  goodDirection = "up",
  label,
}: {
  value: number | null | undefined;
  goodDirection?: "up" | "down";
  label?: string;
}) {
  const dir = trend(value);
  const good = dir === "flat" ? null : (dir === goodDirection ? true : false);
  const tone =
    good === null ? "text-ink-soft bg-panel-2" : good ? "text-ok bg-ok/12" : "text-fail bg-fail/12";
  const arrow = dir === "up" ? "↑" : dir === "down" ? "↓" : "→";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-xs font-semibold ${tone}`}
    >
      <span aria-hidden>{arrow}</span>
      {signedPct(value)}
      {label && <span className="font-medium text-ink-faint">{label}</span>}
    </span>
  );
}
