/**
 * Provider-agnostic completion for the CLI (non-streaming), mirroring the dashboard's
 * provider seam so onboarding honours the same cost rule:
 *   claude  → Agent SDK on the local subscription (can READ the cloned repo).
 *   openai  → OpenAI API (bring-your-key), context-fed.
 *   gemini  → Gemini REST (Google credits), context-fed.
 * Never requires ANTHROPIC_API_KEY.
 */

function provider() {
  const p = (process.env.AI_CEO_PROVIDER || "claude").toLowerCase();
  return p === "gemini" || p === "openai" ? p : "claude";
}

export function providerLabel() {
  return { claude: "Claude (local subscription)", openai: "OpenAI", gemini: "Gemini" }[provider()];
}

async function claudeComplete({ system, prompt, allowTools, writeTools, cwd }) {
  const { query } = await import("@anthropic-ai/claude-agent-sdk");
  // writeTools (the implementer) is opt-in + Claude-only; otherwise read-only or none.
  const allowed = writeTools
    ? ["Read", "Grep", "Glob", "Edit", "Write", "MultiEdit"]
    : allowTools
      ? ["Read", "Grep", "Glob"]
      : [];
  let text = "";
  for await (const msg of query({
    prompt,
    options: {
      cwd: cwd || process.cwd(),
      model: process.env.AI_CEO_MODEL || "opus",
      systemPrompt: system,
      // safety comes from the allow/deny tool lists, not the mode (plan mode would
      // force a plan-then-exit cycle that breaks a simple completion).
      permissionMode: "bypassPermissions",
      allowedTools: allowed,
      disallowedTools: writeTools ? ["Bash", "Task"] : ["Edit", "Write", "MultiEdit", "Bash", "Task"],
      maxTurns: allowTools || writeTools ? 24 : 3,
      maxBudgetUsd: Number(process.env.AI_CEO_MAX_BUDGET_USD || "2"),
    },
  })) {
    if (msg?.type === "assistant")
      for (const b of msg.message?.content ?? []) if (b?.type === "text") text += b.text;
    else if (msg?.type === "result" && typeof msg.result === "string") text = msg.result;
  }
  return text;
}

async function geminiComplete({ system, prompt }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY required for AI_CEO_PROVIDER=gemini");
  const model = process.env.GEMINI_MODEL || "gemini-pro-latest";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4 },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  return j?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
}

async function openaiComplete({ system, prompt }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY required for AI_CEO_PROVIDER=openai");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o",
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  return j?.choices?.[0]?.message?.content ?? "";
}

/**
 * Run one completion. `allowTools` (claude only) lets the agent read the cloned repo
 * — used for the CTO's codebase review. Other providers are context-fed.
 */
export async function complete(opts) {
  const p = provider();
  if (p === "gemini") return geminiComplete(opts);
  if (p === "openai") return openaiComplete(opts);
  return claudeComplete(opts);
}
