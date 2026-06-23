import { getDataSource } from "@/lib/dataSource";
import { PageHeader } from "@/components/primitives/Card";
import { OrgChart } from "@/components/org/OrgChart";

export const dynamic = "force-dynamic";

export default async function OrgPage() {
  const org = await getDataSource().getOrg();

  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title="The AI C-suite"
        subtitle="Every box is a Claude agent defined in .claude/agents. Each lead's badge shows the live health of the systems it owns."
      />
      {org.nodes.length === 0 ? (
        <p className="text-sm text-ink-soft">No org manifest found (ai-ceo/state/org.json).</p>
      ) : (
        <OrgChart org={org} />
      )}
    </>
  );
}
