import type { SystemHealth, SystemsHealth, SystemStatus } from "@/lib/dataSource/types";
import { Card } from "@/components/primitives/Card";
import { StatusDot, StatusPill } from "@/components/primitives/StatusDot";
import { STATUS_META } from "@/lib/status";
import { ageDays } from "@/lib/format";

const ORDER: SystemStatus[] = ["fail", "warn", "unknown", "ok"];

function slaLine(s: SystemHealth): string {
  if (s.lagDays !== null && s.lagDays !== undefined) {
    const w = s.sla.warnDays,
      f = s.sla.failDays;
    return `lag ${s.lagDays.toFixed(1)}d${w && f ? ` · warn ${w}d / fail ${f}d` : ""}`;
  }
  if (s.count !== null && s.count !== undefined) {
    const w = s.sla.warnCount,
      f = s.sla.failCount;
    return `count ${s.count}${w && f ? ` · warn ${w} / fail ${f}` : ""}`;
  }
  return s.detail;
}

function SystemCard({ s }: { s: SystemHealth }) {
  return (
    <Card padding="md" hover className={`ring-1 ring-inset ${STATUS_META[s.status].ring}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <StatusDot status={s.status} pulse />
          <p className="font-medium text-ink">{s.label}</p>
        </div>
        <StatusPill status={s.status} />
      </div>
      <p className="mt-3 text-xs text-ink-soft">{slaLine(s)}</p>
      <div className="mt-2 flex items-center justify-between text-[11px] text-ink-faint">
        <span>{s.cadence}</span>
        <span>{s.signal ? ageDays(s.signal) : "no signal"}</span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-ink-faint">{s.detail}</p>
    </Card>
  );
}

export function SystemsBoard({ health }: { health: SystemsHealth }) {
  const sorted = [...health.systems].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status),
  );

  return (
    <div className="space-y-6">
      {/* summary chips */}
      <div className="flex flex-wrap gap-3">
        {(["ok", "warn", "fail", "unknown"] as SystemStatus[]).map((st) => (
          <div
            key={st}
            className={`flex items-center gap-2 rounded-2xl border border-hairline px-4 py-2 ${STATUS_META[st].bg}`}
          >
            <span className={`h-2 w-2 rounded-full ${STATUS_META[st].dot}`} />
            <span className="text-lg font-semibold text-ink">{health.summary[st]}</span>
            <span className="text-xs text-ink-faint">{STATUS_META[st].label}</span>
          </div>
        ))}
      </div>

      {/* anomalies */}
      {health.anomalies.length > 0 && (
        <Card padding="md" className="border-fail/30">
          <p className="eyebrow text-fail">Needs attention · {health.anomalies.length}</p>
          <ul className="mt-3 space-y-2">
            {health.anomalies.map((a) => (
              <li key={a.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <StatusDot status={a.status} /> {a.label}
                </span>
                <span className="text-xs text-ink-faint">{slaLine(a)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* all systems */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sorted.map((s) => (
          <SystemCard key={s.key} s={s} />
        ))}
      </div>
    </div>
  );
}
