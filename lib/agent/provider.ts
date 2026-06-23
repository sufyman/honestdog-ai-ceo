import { readFileSync } from "node:fs";
import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { codebaseRoot, workspaceRoot } from "../workspace";
import { agentModel, maxBudgetUsd } from "./client";

/**
 * The agentic provider seam — chosen so the system NEVER incurs metered Anthropic
 * API billing:
 *   - "claude"  → Claude Agent SDK using the LOCAL Claude subscription (~/.claude).
 *                 No ANTHROPIC_API_KEY. Full read-only tool use. Default; best for
 *                 the local demo and the strongest "Claude C-suite" story.
 *   - "gemini"  → Gemini REST (Google credits) for headless/hosted runs where no
 *                 local Claude login exists. Context-grounded, no live tool use.
 * Select with AI_CEO_PROVIDER=claude|gemini.
 *
 * ⚠️ Do NOT set ANTHROPIC_API_KEY unless you intend metered billing — the SDK would
 * prefer it over the subscription.
 */

export type AgentEvent =
  | { type: "text"; value: string }
  | { type: "tool"; name: string; detail: string }
  | { type: "done"; costUsd: number }
  | { type: "error"; message: string };

export type Provider = "claude" | "gemini" | "openai";

export function activeProvider(): Provider {
  const p = process.env.AI_CEO_PROVIDER?.toLowerCase();
  if (p === "gemini") return "gemini";
  if (p === "openai") return "openai";
  return "claude";
}

export function providerLabel(): string {
  switch (activeProvider()) {
    case "gemini":
      return "Gemini (Google credits)";
    case "openai":
      return "OpenAI (context-fed)";
    default:
      return "Claude (local subscription)";
  }
}

export interface TurnInput {
  systemPrompt: string;
  prompt: string;
  /** Claude only: allow read-only tools so the agent can dig into the repo. */
  allowTools?: boolean;
  maxTurns?: number;
}

export async function* streamAgentTurn(input: TurnInput): AsyncGenerator<AgentEvent> {
  switch (activeProvider()) {
    case "gemini":
      yield* streamGemini(input);
      break;
    case "openai":
      yield* streamOpenAI(input);
      break;
    default:
      yield* streamClaude(input);
  }
}

// ── Claude (local subscription) ──────────────────────────────────────────────
const READ_TOOLS = ["Read", "Grep", "Glob", "WebSearch", "WebFetch"];
const DENY_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit", "Bash", "Task"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toolDetail(block: any): string {
  const i = block?.input ?? {};
  return String(i.file_path || i.path || i.pattern || i.query || i.url || "").slice(0, 80);
}

async function* streamClaude(input: TurnInput): AsyncGenerator<AgentEvent> {
  try {
    const stream = query({
      prompt: input.prompt,
      options: {
        cwd: codebaseRoot(),
        model: agentModel(),
        systemPrompt: input.systemPrompt,
        permissionMode: "bypassPermissions",
        allowedTools: input.allowTools ? READ_TOOLS : [],
        disallowedTools: DENY_TOOLS,
        maxTurns: input.maxTurns ?? (input.allowTools ? 12 : 2),
        maxBudgetUsd: maxBudgetUsd(),
        // token-level deltas → smooth "typing" in the UI
        includePartialMessages: true,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
    });

    // Per assistant turn: if we streamed token deltas, skip the turn's full-text block
    // (avoid double-emitting). If no deltas arrived (older SDK), fall back to the full text.
    let deltaChars = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const msg of stream as AsyncIterable<any>) {
      if (msg?.type === "stream_event") {
        const ev = msg.event;
        if (ev?.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) {
          deltaChars += ev.delta.text.length;
          yield { type: "text", value: ev.delta.text };
        }
      } else if (msg?.type === "assistant") {
        for (const b of msg.message?.content ?? []) {
          if (b?.type === "tool_use") yield { type: "tool", name: b.name, detail: toolDetail(b) };
          else if (b?.type === "text" && b.text && deltaChars === 0) yield { type: "text", value: b.text };
        }
        deltaChars = 0; // reset for the next turn
      } else if (msg?.type === "result") {
        yield { type: "done", costUsd: msg.total_cost_usd ?? 0 };
      }
    }
  } catch (e) {
    yield { type: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

// ── Gemini (Google credits, headless/hosted) ─────────────────────────────────
function geminiModel(): string {
  try {
    const cfg = JSON.parse(readFileSync(path.join(workspaceRoot(), "gemini-models.json"), "utf8"));
    return cfg.models?.pro || "gemini-flash-latest";
  } catch {
    return "gemini-flash-latest";
  }
}

async function* streamGemini(input: TurnInput): AsyncGenerator<AgentEvent> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    yield { type: "error", message: "GEMINI_API_KEY not set (required when AI_CEO_PROVIDER=gemini)." };
    return;
  }
  const model = geminiModel();
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: input.prompt }] }],
          generationConfig: { temperature: 0.5 },
        }),
      },
    );
    if (!res.ok || !res.body) {
      yield { type: "error", message: `Gemini ${res.status}: ${(await res.text()).slice(0, 150)}` };
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          const j = JSON.parse(payload);
          const parts = (j?.candidates?.[0]?.content?.parts ?? []) as Array<{ text?: string }>;
          const text = parts.map((p) => p.text ?? "").join("");
          if (text) yield { type: "text", value: text };
        } catch {
          /* partial JSON across chunks — ignore, the next read completes it */
        }
      }
    }
    yield { type: "done", costUsd: 0 };
  } catch (e) {
    yield { type: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

// ── OpenAI (bring-your-key, context-fed) ─────────────────────────────────────
// No agentic file tools (that's Claude-only). The C-suite gets the repo/site
// summarised into the prompt instead. Billed on the user's own OpenAI account.
async function* streamOpenAI(input: TurnInput): AsyncGenerator<AgentEvent> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    yield { type: "error", message: "OPENAI_API_KEY not set (required when AI_CEO_PROVIDER=openai)." };
    return;
  }
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o",
        stream: true,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.prompt },
        ],
      }),
    });
    if (!res.ok || !res.body) {
      yield { type: "error", message: `OpenAI ${res.status}: ${(await res.text()).slice(0, 150)}` };
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const text = JSON.parse(payload)?.choices?.[0]?.delta?.content ?? "";
          if (text) yield { type: "text", value: text };
        } catch {
          /* partial JSON across chunks — ignore */
        }
      }
    }
    yield { type: "done", costUsd: 0 };
  } catch (e) {
    yield { type: "error", message: e instanceof Error ? e.message : String(e) };
  }
}
