import type { Metrics, MetricsPoint } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { DeltaBadge } from "@/components/primitives/DeltaBadge";
import { Sparkline } from "@/components/primitives/Sparkline";
import { num, signedPct } from "@/lib/format";

const UNLOCK_COLOR: Record<string, string> = {
  free: "bg-brand",
  featured: "bg-ok",
  locked: "bg-warn",
};

export function NorthStarHero({ metrics, history }: { metrics: Metrics; history: MetricsPoint[] }) {
  const ns = metrics.northStar;
  const label = metrics.northStarLabel ?? "North star";
  const series30 = history.map((p) => p.conversations_30d);
  const unlock = Object.entries(ns.unlock_breakdown_30d ?? {});
  const unlockTotal = unlock.reduce((s, [, v]) => s + v, 0) || 1;

  return (
    <Card padding="lg" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/20 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="eyebrow">North star · {label}</p>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-6xl font-semibold leading-none tracking-tight text-ink">
              {num(ns.conversations_30d)}
            </span>
            <DeltaBadge value={ns.mom_pct} label="MoM" />
          </div>
          <p className="mt-2 text-sm text-ink-soft">{label.toLowerCase()} · last 30 days</p>

          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-faint">Last 7 days</p>
              <p className="mt-0.5 flex items-center gap-2 text-xl font-semibold text-ink">
                {num(ns.conversations_7d)} <DeltaBadge value={ns.wow_pct} label="WoW" />
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-faint">Today</p>
              <p className="mt-0.5 text-xl font-semibold text-ink">{num(ns.conversations_today)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-faint">Lifetime</p>
              <p className="mt-0.5 text-xl font-semibold text-ink">{num(ns.conversations_lifetime)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <Sparkline values={series30} width={200} height={64} />
          <p className="mt-2 text-xs text-ink-faint">
            30-day trend · {history.length} snapshot{history.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* unlock / segment mix — only meaningful with ≥2 segments */}
      {unlock.length >= 2 && (
        <div className="relative mt-7">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-ink-faint">Mix · 30d</p>
            <p className="text-xs text-ink-faint">
              {unlock.map(([k, v]) => `${k} ${Math.round((v / unlockTotal) * 100)}%`).join(" · ")}
            </p>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-pill bg-panel-2">
            {unlock.map(([k, v]) => (
              <div
                key={k}
                className={UNLOCK_COLOR[k] ?? "bg-unknown"}
                style={{ width: `${(v / unlockTotal) * 100}%` }}
                title={`${k}: ${v} (${signedPct((v / unlockTotal) * 100).replace("+", "")})`}
              />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
