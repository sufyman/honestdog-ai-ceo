import type { SystemStatus } from "./dataSource/types";

/** Shared visual mapping for system/org health statuses. Uses @theme colors. */
export const STATUS_META: Record<
  SystemStatus,
  { label: string; text: string; bg: string; dot: string; ring: string }
> = {
  ok: { label: "Healthy", text: "text-ok", bg: "bg-ok/12", dot: "bg-ok", ring: "ring-ok/30" },
  warn: { label: "Warning", text: "text-warn", bg: "bg-warn/12", dot: "bg-warn", ring: "ring-warn/30" },
  fail: { label: "Failing", text: "text-fail", bg: "bg-fail/12", dot: "bg-fail", ring: "ring-fail/40" },
  unknown: {
    label: "Unknown",
    text: "text-unknown",
    bg: "bg-unknown/12",
    dot: "bg-unknown",
    ring: "ring-unknown/30",
  },
};
