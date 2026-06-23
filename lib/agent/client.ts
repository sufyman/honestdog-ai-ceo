import { readdir } from "node:fs/promises";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { codebaseRoot, agentsPath } from "../workspace";
import { readTextSafe, parseFrontmatter } from "../parse/markdown";

/**
 * The Claude Agent SDK seam.
 *
 * Verified against the SDK: filesystem agents are NOT auto-discovered — you pass
 * them programmatically via the `agents` option. So we read the existing
 * .claude/agents/*.md ourselves (frontmatter → description/tools/model, body →
 * system prompt) and hand the C-suite to `query()`. The dashboard runs agents
 * READ-ONLY (`permissionMode: 'plan'`, a safe tool allowlist, a hard USD cap) —
 * it observes and synthesizes; it never writes product code or merges.
 *
 * Phase 1 uses exactly one call (the weekly-deck narrative, mirrored in
 * scripts/board-deck.mjs). Phase 2 turns on /api/chat with the same seam.
 */

export interface AgentDef {
  description: string;
  prompt: string;
  tools?: string[];
  model?: string;
}

/** The SDK has no MCP servers wired here — keep only built-in, read-only tools. */
const SAFE_READONLY_TOOLS = ["Read", "Glob", "Grep", "WebSearch", "WebFetch"];

const C_SUITE = ["ceo", "cmo", "cpo", "coo", "cto"];

function sanitizeTools(frontmatterTools: string | undefined): string[] {
  if (!frontmatterTools) return SAFE_READONLY_TOOLS;
  const wanted = frontmatterTools.split(",").map((t) => t.trim());
  return SAFE_READONLY_TOOLS.filter((t) => wanted.includes(t));
}

export async function loadAgentDef(name: string): Promise<AgentDef | null> {
  const raw = await readTextSafe(agentsPath(`${name}.md`));
  if (!raw) return null;
  const { data, content } = parseFrontmatter(raw);
  return {
    description: data.description ?? name,
    prompt: content.trim(),
    tools: sanitizeTools(data.tools),
    model: data.model || undefined,
  };
}

/** Load the C-suite (+ any employees passed) as an SDK `agents` dict. */
export async function loadCSuiteAgents(includeEmployees = false): Promise<Record<string, AgentDef>> {
  let names = [...C_SUITE];
  if (includeEmployees) {
    try {
      const files = (await readdir(agentsPath())).filter((f) => f.endsWith(".md"));
      names = [...new Set([...names, ...files.map((f) => f.replace(/\.md$/, ""))])];
    } catch {
      /* fall back to the C-suite only */
    }
  }
  const out: Record<string, AgentDef> = {};
  for (const n of names) {
    const def = await loadAgentDef(n);
    if (def) out[n] = def;
  }
  return out;
}

/** Is the active provider usable? Provider-aware so the UI banner is accurate. */
export function hasAgentAuth(): boolean {
  const provider = (process.env.AI_CEO_PROVIDER || "claude").toLowerCase();
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY);
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  // claude: the local subscription works without a key; an API key also works.
  return true;
}

export const agentModel = () => process.env.AI_CEO_MODEL || "opus";
export const maxBudgetUsd = () => Number(process.env.AI_CEO_MAX_BUDGET_USD || "1.5");

/**
 * Run a single read-only agent turn. Returns the SDK's async message stream so
 * callers can either drain it (deck narrative) or forward deltas (Phase-2 chat).
 */
export function ceoQuery(opts: {
  prompt: string;
  systemPrompt: string;
  allowedTools?: string[];
  maxTurns?: number;
}) {
  return query({
    prompt: opts.prompt,
    options: {
      cwd: codebaseRoot(),
      model: agentModel(),
      systemPrompt: opts.systemPrompt,
      permissionMode: "plan",
      allowedTools: opts.allowedTools ?? [],
      disallowedTools: ["Edit", "Write", "Bash", "Task"],
      maxTurns: opts.maxTurns ?? 1,
      maxBudgetUsd: maxBudgetUsd(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
  });
}

/** Drain a query stream into final text + cost. */
export async function collectText(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stream: AsyncIterable<any>,
): Promise<{ text: string; costUsd: number }> {
  let assembled = "";
  let result = "";
  let costUsd = 0;
  for await (const msg of stream) {
    if (msg?.type === "assistant") {
      for (const block of msg.message?.content ?? []) {
        if (block && typeof block === "object" && "text" in block) assembled += block.text;
      }
    } else if (msg?.type === "result") {
      if (typeof msg.result === "string") result = msg.result;
      costUsd = msg.total_cost_usd ?? 0;
    }
  }
  return { text: (result || assembled).trim(), costUsd };
}
