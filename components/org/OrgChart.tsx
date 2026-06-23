import type { OrgManifest } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { OrgNode } from "./OrgNode";

/** CEO on top, the four C-suite leads (with their teams) fanning out below. */
export function OrgChart({ org }: { org: OrgManifest }) {
  const ceo = org.nodes.find((n) => n.reportsTo === null);
  const leads = org.nodes.filter((n) => n.reportsTo === ceo?.id);
  const employeeCount = org.nodes.reduce((s, n) => s + n.employeeDetails.length, 0);

  return (
    <div className="flex flex-col items-center">
      {/* CEO */}
      {ceo && (
        <Card padding="lg" className="relative w-full max-w-md overflow-hidden text-center">
          <div className="pointer-events-none absolute inset-x-0 -top-16 h-32 bg-brand/20 blur-3xl" />
          <p className="eyebrow relative">{ceo.role}</p>
          <p className="relative mt-1 font-mono text-sm text-ink">
            {ceo.agent}
            {ceo.model ? ` · ${ceo.model}` : ""}
          </p>
          <p className="relative mt-2 text-sm text-ink-soft">{org.northStar}</p>
          <p className="relative mt-3 text-xs text-ink-faint">
            {leads.length} leads · {employeeCount} specialists
          </p>
        </Card>
      )}

      {/* connector */}
      <div className="h-8 w-px bg-hairline" />

      {/* C-suite */}
      <div className="grid w-full gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {leads.map((lead) => (
          <OrgNode key={lead.id} node={lead} />
        ))}
      </div>
    </div>
  );
}
