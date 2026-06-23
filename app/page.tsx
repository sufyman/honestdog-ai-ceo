import { getDataSource } from "@/lib/dataSource";
import { PageHeader } from "@/components/primitives/Card";
import { NorthStarHero } from "@/components/boardroom/NorthStarHero";
import { FunnelStrip } from "@/components/boardroom/FunnelStrip";
import { SupplyTiles } from "@/components/boardroom/SupplyTiles";
import { ExperimentsPanel } from "@/components/boardroom/ExperimentsPanel";
import { DeckButton } from "@/components/DeckButton";
import { Welcome } from "@/components/Welcome";
import { shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BoardroomPage() {
  const ds = getDataSource();
  const data = await Promise.all([ds.getMetrics(), ds.getMetricsHistory(), ds.getOrg()]).catch(() => null);
  // no snapshot yet (fresh workspace, pre-onboarding) — guide instead of crashing
  if (!data) return <Welcome />;
  const [metrics, history, org] = data;

  return (
    <>
      <PageHeader
        eyebrow="Boardroom"
        title={`${org.company} — live`}
        subtitle={`The autonomous company at a glance. Snapshot ${shortDate(metrics.snapshotDate)}.`}
        right={
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-pill border border-hairline bg-panel px-3 py-1.5 text-xs text-ink-soft sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> autonomous
            </span>
            <DeckButton />
          </div>
        }
      />

      <div className="space-y-6">
        <NorthStarHero metrics={metrics} history={history} />

        {metrics.signals && metrics.signals.length > 0 && <SupplyTiles signals={metrics.signals} />}

        {(metrics.funnel || Object.keys(metrics.experiments).length > 0) && (
          <div className="grid gap-6 lg:grid-cols-2">
            {metrics.funnel && <FunnelStrip funnel={metrics.funnel} />}
            <ExperimentsPanel metrics={metrics} />
          </div>
        )}

        {metrics._errors && metrics._errors.length > 0 && (
          <div className="rounded-2xl border border-fail/30 bg-fail/10 p-4 text-sm text-fail">
            Snapshot reported {metrics._errors.length} error(s): {metrics._errors.join("; ")}
          </div>
        )}
      </div>
    </>
  );
}
