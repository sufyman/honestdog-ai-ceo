import { getDataSource } from "@/lib/dataSource";
import { PageHeader } from "@/components/primitives/Card";
import { FlagsList } from "@/components/flags/FlagsList";

export const dynamic = "force-dynamic";

export default async function FlagsPage() {
  const flags = await getDataSource().getFlags();

  return (
    <>
      <PageHeader
        eyebrow="Approvals & flags"
        title="What needs you"
        subtitle="System regressions to act on, and the PRs the autonomous org opened for your merge. The org proposes; you approve."
      />
      <FlagsList flags={flags} />
    </>
  );
}
