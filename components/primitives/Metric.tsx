import type { ReactNode } from "react";

/** A labeled metric: eyebrow label, large value, optional delta + sub + chart. */
export function Metric({
  label,
  value,
  delta,
  sub,
  chart,
  size = "md",
}: {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  sub?: ReactNode;
  chart?: ReactNode;
  size?: "md" | "lg";
}) {
  return (
    <div className="flex h-full flex-col">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">{label}</p>
      <div className="mt-1.5 flex items-end gap-2.5">
        <span
          className={`font-semibold leading-none tracking-tight text-ink ${
            size === "lg" ? "text-5xl" : "text-3xl"
          }`}
        >
          {value}
        </span>
        {delta}
      </div>
      {sub && <p className="mt-2 text-sm text-ink-soft">{sub}</p>}
      {chart && <div className="mt-auto pt-3">{chart}</div>}
    </div>
  );
}
