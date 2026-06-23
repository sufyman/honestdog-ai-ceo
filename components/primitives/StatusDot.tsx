import type { SystemStatus } from "@/lib/dataSource/types";
import { STATUS_META } from "@/lib/status";

export function StatusDot({ status, pulse = false }: { status: SystemStatus; pulse?: boolean }) {
  const m = STATUS_META[status];
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      {pulse && status !== "ok" && (
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${m.dot} opacity-60`} />
      )}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${m.dot}`} />
    </span>
  );
}

export function StatusPill({ status }: { status: SystemStatus }) {
  const m = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold ${m.bg} ${m.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}
