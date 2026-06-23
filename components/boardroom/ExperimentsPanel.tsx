import type { Metrics } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { pct } from "@/lib/format";

export function ExperimentsPanel({ metrics }: { metrics: Metrics }) {
  const entries = Object.entries(metrics.experiments);
  if (entries.length === 0) return null;

  return (
    <Card padding="lg">
      <p className="eyebrow">Live experiments</p>
      <div className="mt-4 space-y-4">
        {entries.map(([id, exp]) => {
          const rate = (exp.conversion_rate_7d ?? {}) as Record<string, number>;
          const control = rate.control ?? null;
          const treatment = rate.treatment ?? null;
          const lift =
            control && treatment ? ((treatment - control) / control) * 100 : null;
          const ready = exp.signup_significance?.ready;
          const enabled = exp.flag?.enabled;

          return (
            <div key={id} className="rounded-2xl border border-hairline bg-panel-2/50 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate font-mono text-sm text-ink">{id}</p>
                <span
                  className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${
                    enabled ? "bg-ok/12 text-ok" : "bg-unknown/12 text-unknown"
                  }`}
                >
                  {enabled ? `live · ${exp.flag?.rolloutPct ?? 100}%` : "off"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-faint">Control 7d</p>
                  <p className="mt-0.5 font-semibold text-ink">{pct(control)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-faint">Treatment 7d</p>
                  <p className="mt-0.5 font-semibold text-brand-bright">{pct(treatment)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-faint">Rel. lift</p>
                  <p className={`mt-0.5 font-semibold ${lift && lift > 0 ? "text-ok" : "text-ink"}`}>
                    {lift === null ? "—" : `${lift > 0 ? "+" : ""}${lift.toFixed(0)}%`}
                  </p>
                </div>
              </div>

              <p className="mt-2 text-xs text-ink-faint">
                {ready
                  ? "Significance reached — ready to call."
                  : `Gathering data${exp.signup_significance?.readiness_note ? ` · ${exp.signup_significance.readiness_note}` : ""}.`}
              </p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
