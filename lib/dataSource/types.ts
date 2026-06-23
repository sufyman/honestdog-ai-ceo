/**
 * Shapes the dashboard reads. These mirror the existing ai-ceo plain files
 * (ai-ceo/metrics/*.json, ai-ceo/state/*) — kept deliberately tolerant: snapshots
 * carry pending-enrichment blocks and extra fields the UI ignores.
 */

// ── metrics/latest.json ──────────────────────────────────────────────────────
export interface NorthStar {
  metric: string;
  conversations_today: number;
  conversations_7d: number;
  conversations_prev_7d: number;
  conversations_30d: number;
  conversations_prev_30d: number;
  conversations_lifetime: number;
  wow_pct: number;
  mom_pct: number;
  unlock_breakdown_30d: Record<string, number>;
}

export interface Engagement {
  status: string;
  sessions_7d: number;
  pageviews_7d: number;
  pageviews_30d: number;
  profile_views_7d: number;
  profile_views_30d: number;
}

export interface ReliableFunnel {
  profile_view_to_conversation_pct_7d: number;
  profile_view_to_conversation_pct_30d: number;
}

export interface SocialSnapshot {
  status: string;
  week?: string;
  instagram_followers?: number;
  facebook_followers?: number;
  instagram_reach_7d?: number;
  carousels_7d?: number;
  sentiment?: string;
  shitstorm?: { flag: boolean; reason?: string };
  summary?: string;
}

/** A single experiment block under metrics.experiments.exp_* */
export interface ExperimentMetric {
  flag?: { enabled: boolean; rolloutPct: number };
  exposures_total?: Record<string, number>;
  exposures_7d?: Record<string, number>;
  conversions_7d?: Record<string, number>;
  conversion_rate_7d?: Record<string, number>;
  signup_significance?: {
    pValue?: number;
    significant?: boolean;
    ready?: boolean;
    readiness_note?: string;
  };
  [k: string]: unknown;
}

/** A secondary metric tile (generic — replaces the dog-specific supply tiles). */
export interface SignalTile {
  label: string;
  value: number | null;
  note?: string;
}

export interface FunnelStageG {
  label: string;
  value: number | null;
  accent?: boolean;
}

/** A generic funnel; the boardroom hides the strip when this is absent. */
export interface GenericFunnel {
  stages: FunnelStageG[];
  rate7d?: number | null;
  rate30d?: number | null;
  rateLabel?: string;
}

export interface Metrics {
  snapshotDate: string;
  generatedAt: string;
  /** The north-star counts (field names are the internal value at each window). */
  northStar: NorthStar;
  /** short display label, e.g. "Conversations" / "Signups" — normalized in getMetrics */
  northStarLabel?: string;
  /** secondary metric tiles — normalized from the snapshot (or provided generically) */
  signals?: SignalTile[];
  /** optional funnel; rendered only when present */
  funnel?: GenericFunnel;
  // ── the host project-shaped blocks (optional; a generic workspace omits them) ──
  supply?: { breeders_total: number; breeds_total: number };
  engagement?: Engagement | null;
  reliableFunnel?: ReliableFunnel | null;
  social?: SocialSnapshot | null;
  /** keyed by experiment id (the `source` key is stripped on read) */
  experiments: Record<string, ExperimentMetric>;
  _errors?: string[];
}

/** One point per daily snapshot in metrics/history/, for sparklines. */
export interface MetricsPoint {
  date: string;
  conversations_7d: number;
  conversations_30d: number;
  profile_views_7d: number | null;
}

// ── metrics/systems-health.json ──────────────────────────────────────────────
export type SystemStatus = "ok" | "warn" | "fail" | "unknown";

export interface SystemHealth {
  key: string;
  label: string;
  cadence: string;
  status: SystemStatus;
  lagDays: number | null;
  count: number | null;
  sla: {
    warnDays?: number;
    failDays?: number;
    warnCount?: number;
    failCount?: number;
  };
  signal: string | null;
  detail: string;
  extra?: Record<string, unknown>;
}

export interface SystemsHealth {
  snapshotDate: string;
  generatedAt: string;
  summary: { total: number; ok: number; warn: number; fail: number; unknown: number };
  anomalies: SystemHealth[];
  systems: SystemHealth[];
}

// ── state/org.json (+ .claude/agents/*.md enrichment) ────────────────────────
export interface OrgNodeRaw {
  id: string;
  role: string;
  agent: string;
  reportsTo: string | null;
  owns: string[];
  systemsHealthKeys?: string[];
  employees?: string[];
}

export interface OrgManifestRaw {
  company: string;
  northStar: string;
  nodes: OrgNodeRaw[];
}

/** An employee under a C-suite node, enriched from its agent file. */
export interface OrgEmployee {
  id: string;
  /** one-line description from the agent file frontmatter, if present */
  description: string | null;
  model: string | null;
  /** true if a .claude/agents/<id>.md file backs this employee */
  exists: boolean;
}

/** A node enriched for rendering: agent metadata + a health roll-up. */
export interface OrgNode extends OrgNodeRaw {
  description: string | null;
  model: string | null;
  exists: boolean;
  /** worst status among this node's systemsHealthKeys (null if it owns none) */
  health: SystemStatus | null;
  employeeDetails: OrgEmployee[];
}

export interface OrgManifest {
  company: string;
  northStar: string;
  nodes: OrgNode[];
}

// ── reports / decisions / experiments registry (markdown) ────────────────────
export interface ReportDoc {
  /** filename without extension, e.g. "2026-06-22" or "weekly/2026-W25" */
  id: string;
  date: string | null;
  kind: "daily" | "weekly";
  /** first H1/headline line */
  title: string;
  body: string;
}

export interface DecisionEntry {
  date: string | null;
  /** the heading text after the date, e.g. "[heartbeat] ..." */
  title: string;
  body: string;
}

export interface ExperimentEntry {
  id: string;
  title: string;
  status: string | null;
  body: string;
}

// ── activity + flags (git/gh + parsed state) ─────────────────────────────────
export type ActivityKind = "shipped" | "decision" | "report" | "experiment";

export interface ActivityItem {
  kind: ActivityKind;
  date: string | null;
  title: string;
  detail?: string;
  url?: string;
}

export interface OpenPR {
  number: number;
  title: string;
  url: string;
  branch: string;
  author: string;
  reviewDecision: string | null;
  isDraft: boolean;
  createdAt: string | null;
}

export interface Flags {
  anomalies: SystemHealth[];
  prsNeedingApproval: OpenPR[];
}

// ── the interface every data source implements ───────────────────────────────
export interface DataSource {
  getMetrics(): Promise<Metrics>;
  getMetricsHistory(): Promise<MetricsPoint[]>;
  getSystemsHealth(): Promise<SystemsHealth>;
  getSystemsHistory(): Promise<SystemsHealth[]>;
  getOrg(): Promise<OrgManifest>;
  getReports(): Promise<ReportDoc[]>;
  getDecisions(): Promise<DecisionEntry[]>;
  getExperiments(): Promise<ExperimentEntry[]>;
  getActivity(): Promise<ActivityItem[]>;
  getFlags(): Promise<Flags>;
}
