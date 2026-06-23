import { existsSync } from "node:fs";
import path from "node:path";

/**
 * A "workspace" is the directory holding one company's AI-CEO state — config, org,
 * agents, metrics, reports. The dashboard serves ONE workspace per running instance.
 *
 * Resolution: `AI_CEO_HOME` env → else walk up from cwd to the monorepo root that
 * contains `ai-ceo/metrics` (the host project's in-repo workspace, for back-compat).
 *
 * Two layouts are supported transparently:
 *   - "monorepo": <root>/ai-ceo/{state,metrics,reports} + <root>/.claude/agents
 *                 (the host project — its live instance keeps working unchanged)
 *   - "flat":     <workspace>/{config.json,state,metrics,reports,agents}
 *                 (a generic `npx ai-ceo` workspace, e.g. ~/.ai-ceo/<slug>)
 */
let cachedRoot: string | null = null;

export function workspaceRoot(): string {
  if (cachedRoot) return cachedRoot;
  const env = process.env.AI_CEO_HOME;
  if (env && existsSync(env)) {
    cachedRoot = path.resolve(env);
    return cachedRoot;
  }
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(dir, "ai-ceo", "metrics"))) {
      cachedRoot = dir;
      return cachedRoot;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  cachedRoot = path.resolve(process.cwd(), "..", "..");
  return cachedRoot;
}

export type Layout = "monorepo" | "flat";

export function layout(): Layout {
  return existsSync(path.join(workspaceRoot(), "ai-ceo")) ? "monorepo" : "flat";
}

/** Root of the company DATA (state/metrics/reports live under here). */
function dataRoot(): string {
  return layout() === "monorepo" ? path.join(workspaceRoot(), "ai-ceo") : workspaceRoot();
}

/** Directory holding the agent `.md` files. */
function agentsRoot(): string {
  return layout() === "monorepo"
    ? path.join(workspaceRoot(), ".claude", "agents")
    : path.join(workspaceRoot(), "agents");
}

/**
 * The codebase the agents should READ (the Claude Agent SDK `cwd`, and the git dir
 * for activity). For the host project this is the monorepo itself; for a generic workspace
 * the CLI clones the target repo and sets `AI_CEO_CODEBASE` to it.
 */
export function codebaseRoot(): string {
  const env = process.env.AI_CEO_CODEBASE;
  if (env && existsSync(env)) return path.resolve(env);
  return workspaceRoot();
}

export const dataPath = (...p: string[]) => path.join(dataRoot(), ...p);
export const agentsPath = (...p: string[]) => path.join(agentsRoot(), ...p);
export const configPath = () => path.join(dataRoot(), "config.json");
