import { getDataSource } from "../dataSource";
import { loadConfig } from "../config";
import { dataPath } from "../workspace";
import { readTextSafe } from "../parse/markdown";
import { loadAgentDef } from "./client";
import { streamAgentTurn, type AgentEvent } from "./provider";

/** Company-specific knowledge produced at onboarding (workspace/company-context.md). */
export async function companyContext(): Promise<string> {
  return (await readTextSafe(dataPath("company-context.md"))).trim();
}

export type ChatRole = "user" | "assistant";
export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export type ChatEvent = AgentEvent;

export const CHAT_AGENTS = ["ceo", "cmo", "cpo", "coo", "cto"] as const;
export type ChatAgent = (typeof CHAT_AGENTS)[number];

/** A compact, always-grounded snapshot injected into the system prompt. */
export async function liveContext(): Promise<string> {
  try {
    const ds = getDataSource();
    const [m, h] = await Promise.all([ds.getMetrics(), ds.getSystemsHealth()]);
    const ns = m.northStar;
    const label = m.northStarLabel ?? "north star";
    const anomalies = h.anomalies.map((a) => `${a.label} (${a.status})`).join(", ") || "none";
    const lines = [
      `LIVE SNAPSHOT (${m.snapshotDate}):`,
      `- North star (${label}): 30d ${ns.conversations_30d} (MoM ${ns.mom_pct}%), 7d ${ns.conversations_7d} (WoW ${ns.wow_pct}%).`,
    ];
    if (m.signals?.length) lines.push(`- Signals: ${m.signals.map((s) => `${s.label} ${s.value}`).join(", ")}.`);
    if (m.funnel?.rate7d != null) lines.push(`- Funnel rate (7d): ${m.funnel.rate7d}%.`);
    lines.push(
      `- Systems health: ${h.summary.ok} ok / ${h.summary.warn} warn / ${h.summary.fail} fail. Anomalies: ${anomalies}.`,
    );
    return lines.join("\n");
  } catch {
    return "";
  }
}

/** Load a C-suite agent's persona (the body of its .claude/agents/*.md). */
export async function agentPersona(agent: string): Promise<string> {
  const def = await loadAgentDef(agent);
  return def?.prompt || `You are the ${agent.toUpperCase()} of ${loadConfig().company}.`;
}

/** Flatten a multi-turn history into one prompt (stateless server). */
function compilePrompt(messages: ChatMessage[]): string {
  if (messages.length <= 1) return messages[0]?.content ?? "";
  const history = messages
    .slice(0, -1)
    .map((m) => `${m.role === "user" ? "Owner" : "You"}: ${m.content}`)
    .join("\n");
  return `Conversation so far:\n${history}\n\nOwner: ${messages[messages.length - 1].content}\n\nRespond as yourself, concisely.`;
}

/**
 * Stream one assistant response from a chosen C-suite agent. Delegates generation
 * to the provider (Claude-local or Gemini). Never throws — failures surface as an
 * `error` event so the UI degrades gracefully.
 */
export async function* streamAgentChat(opts: {
  agent: ChatAgent;
  messages: ChatMessage[];
}): AsyncGenerator<ChatEvent> {
  const [persona, ctx, company] = await Promise.all([
    agentPersona(opts.agent),
    liveContext(),
    companyContext(),
  ]);

  const systemPrompt = [
    persona,
    company ? `\n--- COMPANY CONTEXT ---\n${company}` : "",
    "\n---\nYou are in a live chat with the owner (your board) inside the AI CEO dashboard.",
    "Answer concisely and specifically, grounded in real data. If tools are available, use Read/Grep/Glob to check specifics before asserting them.",
    "You cannot make changes here; you observe and advise. Never claim to have edited code, merged a PR, or run a job.",
    ctx ? `\n${ctx}` : "",
  ].join("\n");

  yield* streamAgentTurn({
    systemPrompt,
    prompt: compilePrompt(opts.messages),
    allowTools: true,
    maxTurns: 12,
  });
}
