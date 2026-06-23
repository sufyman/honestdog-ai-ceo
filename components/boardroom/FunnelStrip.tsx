import type { GenericFunnel } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { num, pct } from "@/lib/format";

/** A generic funnel strip. Rendered only when the snapshot carries funnel data. */
export function FunnelStrip({ funnel }: { funnel: GenericFunnel }) {
  if (!funnel?.stages?.length) return null;
  const hasRate = funnel.rate7d !== null && funnel.rate7d !== undefined;
  return (
    <Card padding="lg">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">Funnel · 7d</p>
          <p className="mt-1 text-sm text-ink-soft">
            {funnel.stages.map((s) => s.label).join(" → ")}
          </p>
        </div>
        {hasRate && (
          <div className="text-right">
            <p className="text-3xl font-semibold text-ink">{pct(funnel.rate7d)}</p>
            <p className="text-xs text-ink-faint">
              {funnel.rateLabel ?? "rate"} · 30d {pct(funnel.rate30d)}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-stretch gap-2">
        {funnel.stages.map((s, i) => (
          <div key={s.label} className="flex flex-1 items-center gap-2">
            <div
              className={`flex-1 rounded-2xl border px-4 py-3 ${
                s.accent ? "border-brand/40 bg-brand/10" : "border-hairline bg-panel-2/60"
              }`}
            >
              <p className="text-xs uppercase tracking-wide text-ink-faint">{s.label}</p>
              <p className={`mt-1 text-2xl font-semibold ${s.accent ? "text-brand-bright" : "text-ink"}`}>
                {num(s.value)}
              </p>
            </div>
            {i < funnel.stages.length - 1 && <span className="text-ink-faint">→</span>}
          </div>
        ))}
      </div>
    </Card>
  );
}
