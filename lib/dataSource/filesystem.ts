import { readdir } from "node:fs/promises";
import { dataPath } from "../workspace";
import { readTextSafe } from "../parse/markdown";
import { parseDecisions } from "../parse/decisions";
import { parseReports } from "../parse/reports";
import { parseExperiments } from "../parse/experiments";
import { getShipped, getOpenPRs } from "../parse/git-activity";
import { getOrgManifest } from "../org/manifest";
import { loadConfig } from "../config";
import type {
  ActivityItem,
  DataSource,
  Flags,
  GenericFunnel,
  Metrics,
  MetricsPoint,
  SignalTile,
  SystemsHealth,
} from "./types";

async function readJson<T>(absPath: string): Promise<T | null> {
  const raw = await readTextSafe(absPath);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const EMPTY_SYSTEMS: SystemsHealth = {
  snapshotDate: "",
  generatedAt: "",
  summary: { total: 0, ok: 0, warn: 0, fail: 0, unknown: 0 },
  anomalies: [],
  systems: [],
};

/** Strip the non-experiment `source` key the snapshot stores alongside exp_* blocks. */
function cleanExperiments(raw: Record<string, unknown> | undefined): Metrics["experiments"] {
  const out: Metrics["experiments"] = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (k === "source") continue;
    if (v && typeof v === "object") out[k] = v as Metrics["experiments"][string];
  }
  return out;
}

/** "Conversations created (buyer→breeder…)" → "Conversations". */
function shortNorthStarLabel(metric: string | undefined): string | undefined {
  if (!metric) return undefined;
  return metric.split(/ created| \(|:/)[0].trim() || metric;
}

/** Secondary tiles. Generic workspaces provide `signals` directly; the the host project
 *  snapshot is mapped from its supply/engagement/social blocks (only non-empty). */
function buildSignals(raw: Record<string, unknown>): SignalTile[] {
  const out: SignalTile[] = [];
  const supply = (raw.supply as Record<string, number>) ?? {};
  const eng = raw.engagement as Record<string, number> | null;
  const social = raw.social as Record<string, unknown> | null;
  if (supply.breeders_total > 0) out.push({ label: "Breeders", value: supply.breeders_total, note: "verified supply" });
  if (supply.breeds_total > 0) out.push({ label: "Breeds", value: supply.breeds_total, note: "catalogue" });
  if (social?.instagram_followers)
    out.push({
      label: "IG followers",
      value: social.instagram_followers as number,
      note: social.week ? `social · ${social.week}` : "owned media",
    });
  if (eng?.profile_views_30d) out.push({ label: "Profile views", value: eng.profile_views_30d, note: "30 days" });
  return out;
}

/** Map the the host project engagement/funnel blocks into the generic funnel (or none). */
function buildFunnel(raw: Record<string, unknown>, nsLabel: string): GenericFunnel | undefined {
  const eng = raw.engagement as Record<string, number> | null;
  if (!eng) return undefined;
  const rf = raw.reliableFunnel as Record<string, number> | null;
  const ns = raw.northStar as Record<string, number> | undefined;
  return {
    stages: [
      { label: "Sessions", value: eng.sessions_7d ?? null },
      { label: "Profile views", value: eng.profile_views_7d ?? null },
      { label: nsLabel, value: ns?.conversations_7d ?? null, accent: true },
    ],
    rate7d: rf?.profile_view_to_conversation_pct_7d ?? null,
    rate30d: rf?.profile_view_to_conversation_pct_30d ?? null,
    rateLabel: "view→contact",
  };
}

function normalizeMetrics(raw: Record<string, unknown>): Metrics {
  const m = {
    ...(raw as unknown as Metrics),
    experiments: cleanExperiments(raw.experiments as Record<string, unknown>),
  };
  const label =
    (raw.northStarLabel as string) ?? shortNorthStarLabel(m.northStar?.metric) ?? loadConfig().northStar;
  m.northStarLabel = label;
  // Use a provided generic block only when it has the generic shape — the host project's
  // snapshot carries a legacy `funnel` (deprecated GA4) that must NOT be used here.
  m.signals = Array.isArray(raw.signals) ? (raw.signals as SignalTile[]) : buildSignals(raw);
  const rawFunnel = raw.funnel as GenericFunnel | undefined;
  m.funnel = rawFunnel && Array.isArray(rawFunnel.stages) ? rawFunnel : buildFunnel(raw, label ?? "");
  return m;
}

/**
 * Reads the workspace's plain files straight off disk (config + state + metrics).
 * LOCAL/self-hosted — a hosted multi-tenant instance would use a `git`/`s3` source.
 */
export const filesystemSource: DataSource = {
  async getMetrics() {
    const raw = await readJson<Record<string, unknown>>(dataPath("metrics", "latest.json"));
    if (!raw) throw new Error("metrics/latest.json not found — set AI_CEO_HOME to a valid workspace.");
    return normalizeMetrics(raw);
  },

  async getMetricsHistory() {
    const dir = dataPath("metrics", "history");
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
    } catch {
      return [];
    }
    const points: MetricsPoint[] = [];
    for (const f of files) {
      const j = await readJson<Metrics>(dataPath("metrics", "history", f));
      if (!j?.northStar) continue;
      points.push({
        date: j.snapshotDate ?? f.replace(/\.json$/, ""),
        conversations_7d: j.northStar.conversations_7d,
        conversations_30d: j.northStar.conversations_30d,
        profile_views_7d: j.engagement?.profile_views_7d ?? null,
      });
    }
    return points;
  },

  async getSystemsHealth() {
    return (await readJson<SystemsHealth>(dataPath("metrics", "systems-health.json"))) ?? EMPTY_SYSTEMS;
  },

  async getSystemsHistory() {
    const dir = dataPath("metrics", "systems-health");
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
    } catch {
      return [];
    }
    const out: SystemsHealth[] = [];
    for (const f of files) {
      const j = await readJson<SystemsHealth>(dataPath("metrics", "systems-health", f));
      if (j) out.push(j);
    }
    return out;
  },

  async getOrg() {
    const { systems } = await this.getSystemsHealth();
    return getOrgManifest(systems);
  },

  getReports: () => parseReports(),
  getDecisions: () => parseDecisions(),
  getExperiments: () => parseExperiments(),

  async getActivity() {
    const [shipped, decisions, reports] = await Promise.all([
      getShipped(20),
      parseDecisions(),
      parseReports(),
    ]);
    const items: ActivityItem[] = [
      ...shipped,
      ...decisions.slice(0, 12).map((d) => ({
        kind: "decision" as const,
        date: d.date,
        title: d.title,
        detail: "decision log",
      })),
      ...reports.slice(0, 8).map((r) => ({
        kind: "report" as const,
        date: r.date,
        title: r.title,
        detail: r.kind === "weekly" ? "weekly report" : "standup",
      })),
    ];
    return items.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 50);
  },

  async getFlags(): Promise<Flags> {
    const [{ anomalies }, prs] = await Promise.all([this.getSystemsHealth(), getOpenPRs()]);
    return { anomalies, prsNeedingApproval: prs.filter((p) => !p.isDraft) };
  },
};
