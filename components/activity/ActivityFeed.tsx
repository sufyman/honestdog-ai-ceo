import type { ActivityItem, ActivityKind } from "@/lib/dataSource/types";
import { shortDate } from "@/lib/format";

const KIND: Record<ActivityKind, { label: string; dot: string; text: string }> = {
  shipped: { label: "Shipped", dot: "bg-ok", text: "text-ok" },
  decision: { label: "Decision", dot: "bg-brand-bright", text: "text-brand-bright" },
  report: { label: "Report", dot: "bg-warn", text: "text-warn" },
  experiment: { label: "Experiment", dot: "bg-unknown", text: "text-unknown" },
};

export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-ink-soft">No activity found.</p>;
  }

  return (
    <ol className="relative ml-1 border-l border-hairline">
      {items.map((item, i) => {
        const k = KIND[item.kind];
        return (
          <li key={i} className="relative ml-5 pb-5">
            <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ${k.dot} ring-4 ring-canvas`} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className={`text-[11px] font-semibold uppercase tracking-wide ${k.text}`}>{k.label}</span>
              <span className="text-xs text-ink-faint">{item.date ? shortDate(item.date) : "—"}</span>
              {item.detail && <span className="text-xs text-ink-faint">· {item.detail}</span>}
            </div>
            <p className="mt-0.5 text-sm leading-snug text-ink">
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="decoration-hairline underline-offset-2 hover:text-brand-bright hover:underline"
                >
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
