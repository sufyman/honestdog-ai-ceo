import type { OrgNode as OrgNodeT, OrgEmployee } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { StatusPill } from "@/components/primitives/StatusDot";

function EmployeeChip({ e }: { e: OrgEmployee }) {
  return (
    <span
      title={e.description ?? e.id}
      className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs ${
        e.exists
          ? "border-hairline bg-panel-2 text-ink-soft"
          : "border-dashed border-hairline text-ink-faint"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${e.exists ? "bg-brand-bright" : "bg-unknown"}`} />
      {e.id}
    </span>
  );
}

/** A C-suite lead card: role, agent, health roll-up, owned areas, and its team. */
export function OrgNode({ node }: { node: OrgNodeT }) {
  return (
    <Card padding="md" hover className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-ink">{node.role}</p>
          <p className="font-mono text-xs text-ink-faint">
            {node.agent}
            {node.model ? ` · ${node.model}` : ""}
          </p>
        </div>
        {node.health && <StatusPill status={node.health} />}
      </div>

      {node.owns.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {node.owns.map((o) => (
            <span key={o} className="rounded-pill bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand-bright">
              {o}
            </span>
          ))}
        </div>
      )}

      {node.employeeDetails.length > 0 && (
        <div className="mt-auto pt-4">
          <p className="text-[11px] uppercase tracking-wide text-ink-faint">
            Team · {node.employeeDetails.length}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {node.employeeDetails.map((e) => (
              <EmployeeChip key={e.id} e={e} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
