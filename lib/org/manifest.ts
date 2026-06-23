import { dataPath, agentsPath } from "../workspace";
import { loadConfig } from "../config";
import { readTextSafe, parseFrontmatter } from "../parse/markdown";
import type {
  OrgEmployee,
  OrgManifest,
  OrgManifestRaw,
  OrgNode,
  SystemHealth,
  SystemStatus,
} from "../dataSource/types";

const STATUS_RANK: Record<SystemStatus, number> = { ok: 0, unknown: 1, warn: 2, fail: 3 };

/** Read an agent file's frontmatter (description/model) and whether it exists on disk. */
async function loadAgentMeta(name: string): Promise<OrgEmployee> {
  const raw = await readTextSafe(agentsPath(`${name}.md`));
  if (!raw) return { id: name, description: null, model: null, exists: false };
  const { data } = parseFrontmatter(raw);
  return {
    id: name,
    description: data.description ?? null,
    model: data.model ?? null,
    exists: true,
  };
}

/** Worst status among a node's owned systems (null if it owns none). */
function rollupHealth(keys: string[] | undefined, byKey: Map<string, SystemHealth>): SystemStatus | null {
  if (!keys || keys.length === 0) return null;
  let worst: SystemStatus | null = null;
  for (const k of keys) {
    const s = byKey.get(k);
    if (!s) continue;
    if (worst === null || STATUS_RANK[s.status] > STATUS_RANK[worst]) worst = s.status;
  }
  return worst;
}

/** Read ai-ceo/state/org.json + enrich nodes for rendering. */
export async function getOrgManifest(systems: SystemHealth[]): Promise<OrgManifest> {
  const raw = await readTextSafe(dataPath("state", "org.json"));
  if (!raw) {
    const cfg = loadConfig();
    return { company: cfg.company, northStar: cfg.northStar, nodes: [] };
  }

  const parsed = JSON.parse(raw) as OrgManifestRaw;
  const byKey = new Map(systems.map((s) => [s.key, s]));

  const nodes: OrgNode[] = await Promise.all(
    parsed.nodes.map(async (n) => {
      const meta = await loadAgentMeta(n.agent);
      const employeeDetails = await Promise.all((n.employees ?? []).map((e) => loadAgentMeta(e)));
      return {
        ...n,
        description: meta.description,
        model: meta.model,
        exists: meta.exists,
        health: rollupHealth(n.systemsHealthKeys, byKey),
        employeeDetails,
      };
    }),
  );

  return { company: parsed.company, northStar: parsed.northStar, nodes };
}
