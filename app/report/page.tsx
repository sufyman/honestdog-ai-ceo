import { getDataSource } from "@/lib/dataSource";
import { PageHeader, Card } from "@/components/primitives/Card";
import { Markdown } from "@/components/Markdown";
import { shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const reports = await getDataSource().getReports();
  const latest = reports[0];

  return (
    <>
      <PageHeader
        eyebrow="Board report"
        title="The C-suite's report"
        subtitle={
          latest
            ? `Latest · ${shortDate(latest.date)}`
            : "No report yet — run onboarding (npx ai-ceo) to generate the first one."
        }
      />
      {latest ? (
        <Card padding="lg">
          <Markdown>{latest.body}</Markdown>
        </Card>
      ) : (
        <p className="text-sm text-ink-soft">Nothing to show.</p>
      )}
    </>
  );
}
