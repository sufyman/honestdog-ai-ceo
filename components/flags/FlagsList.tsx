import type { Flags } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { StatusDot } from "@/components/primitives/StatusDot";
import { ageDays } from "@/lib/format";

function reviewTone(decision: string | null): { label: string; cls: string } {
  switch (decision) {
    case "APPROVED":
      return { label: "approved", cls: "bg-ok/12 text-ok" };
    case "CHANGES_REQUESTED":
      return { label: "changes requested", cls: "bg-fail/12 text-fail" };
    case "REVIEW_REQUIRED":
      return { label: "review required", cls: "bg-warn/12 text-warn" };
    default:
      return { label: "awaiting review", cls: "bg-unknown/12 text-unknown" };
  }
}

export function FlagsList({ flags }: { flags: Flags }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Autonomous-system regressions */}
      <Card padding="lg">
        <div className="flex items-center justify-between">
          <p className="eyebrow text-fail">Flagged issues</p>
          <span className="text-xs text-ink-faint">{flags.anomalies.length}</span>
        </div>
        {flags.anomalies.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No system anomalies. Everything within SLA. 🎉</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {flags.anomalies.map((a) => (
              <li key={a.key} className="rounded-2xl border border-hairline bg-panel-2/50 p-3">
                <div className="flex items-center gap-2">
                  <StatusDot status={a.status} pulse />
                  <span className="font-medium text-ink">{a.label}</span>
                  <span className="ml-auto text-xs text-ink-faint">
                    {a.signal ? ageDays(a.signal) : ""}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">{a.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* PRs awaiting the owner's merge */}
      <Card padding="lg">
        <div className="flex items-center justify-between">
          <p className="eyebrow">PRs needing approval</p>
          <span className="text-xs text-ink-faint">{flags.prsNeedingApproval.length}</span>
        </div>
        {flags.prsNeedingApproval.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">
            No open PRs in the approval queue (or <span className="font-mono">gh</span> is unavailable).
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {flags.prsNeedingApproval.map((pr) => {
              const tone = reviewTone(pr.reviewDecision);
              return (
                <li key={pr.number} className="rounded-2xl border border-hairline bg-panel-2/50 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={pr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-medium text-ink hover:text-brand-bright hover:underline"
                    >
                      #{pr.number} {pr.title}
                    </a>
                    <span className={`shrink-0 rounded-pill px-2 py-0.5 text-[11px] font-semibold ${tone.cls}`}>
                      {tone.label}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-ink-faint">
                    {pr.branch}
                    {pr.author ? ` · @${pr.author}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
