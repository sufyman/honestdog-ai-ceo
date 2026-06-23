import { getDataSource } from "@/lib/dataSource";
import { PageHeader } from "@/components/primitives/Card";
import { SystemsBoard } from "@/components/systems/SystemsBoard";
import { shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SystemsPage() {
  const health = await getDataSource().getSystemsHealth();

  return (
    <>
      <PageHeader
        eyebrow="Systems health"
        title="The autonomous fleet"
        subtitle={`Outcome-freshness monitoring of every autonomous system — measured by the data it emits, not CloudWatch. Snapshot ${shortDate(health.snapshotDate)}.`}
      />
      {health.systems.length === 0 ? (
        <p className="text-sm text-ink-soft">No systems-health snapshot found.</p>
      ) : (
        <SystemsBoard health={health} />
      )}
    </>
  );
}
