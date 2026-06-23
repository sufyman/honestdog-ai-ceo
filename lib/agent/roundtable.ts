import { agentPersona, liveContext, companyContext } from "./chat";
import { streamAgentTurn } from "./provider";

/** The C-suite, in speaking order. Each exec weighs in, then the CEO synthesizes. */
export const ROLES: Record<string, string> = {
  ceo: "Chief Executive",
  cmo: "Chief Marketing Officer",
  cpo: "Chief Product Officer",
  coo: "Chief Operating Officer",
  cto: "Chief Technology Officer",
};
const EXECS = ["cmo", "cpo", "coo", "cto"] as const;

export type RoundtableEvent =
  | { type: "status"; value: string }
  | { type: "speaker"; agent: string; role: string }
  | { type: "text"; agent: string; value: string }
  | { type: "tool"; agent: string; name: string; detail: string }
  | { type: "done"; costUsd: number }
  | { type: "error"; message: string };

/**
 * Convene the C-suite on an issue. Each exec gives a brief domain take (grounded
 * in the live snapshot), then the CEO synthesizes one decision. Streamed sequentially
 * so the UI shows the room "discussing". Uses the provider seam (Claude-local / Gemini).
 */
export async function* streamRoundtable(opts: { issue: string }): AsyncGenerator<RoundtableEvent> {
  const issue = opts.issue.trim();
  yield { type: "status", value: "Convening the C-suite…" };

  const [ctx, company] = await Promise.all([liveContext(), companyContext()]);
  const companyBlock = company ? `\n--- COMPANY CONTEXT ---\n${company}` : "";
  let costUsd = 0;
  const contributions: { agent: string; role: string; text: string }[] = [];

  for (const exec of EXECS) {
    const role = ROLES[exec];
    yield { type: "speaker", agent: exec, role };
    const persona = await agentPersona(exec);
    const systemPrompt = [
      persona,
      companyBlock,
      "\n---\nYou are in a board roundtable convened by the CEO. Give YOUR domain's perspective on the issue in 2–4 sentences, grounded in the live data: the key risk or opportunity from where you sit, and your concrete recommendation.",
      "If this is genuinely outside your domain, say so in one line and defer. Be specific and brief — no preamble.",
      ctx ? `\n${ctx}` : "",
    ].join("\n");

    let text = "";
    for await (const ev of streamAgentTurn({
      systemPrompt,
      prompt: `Issue: ${issue}`,
      allowTools: false,
      maxTurns: 2,
    })) {
      if (ev.type === "text") {
        text += ev.value;
        yield { type: "text", agent: exec, value: ev.value };
      } else if (ev.type === "tool") {
        yield { type: "tool", agent: exec, name: ev.name, detail: ev.detail };
      } else if (ev.type === "done") {
        costUsd += ev.costUsd;
      } else if (ev.type === "error") {
        // one exec failing shouldn't sink the room
        yield { type: "text", agent: exec, value: `(unavailable: ${ev.message})` };
      }
    }
    contributions.push({ agent: exec, role, text: text.trim() });
  }

  // CEO synthesis
  yield { type: "status", value: "The CEO is synthesizing a decision…" };
  yield { type: "speaker", agent: "ceo", role: ROLES.ceo };
  const ceoPersona = await agentPersona("ceo");
  const synthesisSystem = [
    ceoPersona,
    companyBlock,
    "\n---\nYou convened your C-suite on the issue below and heard each exec. Synthesize their input into ONE clear, decisive call.",
    "Output: 3–5 sentences — the decision, which single exec owns it, and the one metric it should move — then a final line starting exactly with 'Decision: ' summarising it in one sentence.",
    ctx ? `\n${ctx}` : "",
  ].join("\n");
  const inputBlock = contributions.map((c) => `${c.role} (${c.agent}): ${c.text || "(no input)"}`).join("\n\n");

  for await (const ev of streamAgentTurn({
    systemPrompt: synthesisSystem,
    prompt: `Issue: ${issue}\n\nC-suite input:\n${inputBlock}`,
    allowTools: false,
    maxTurns: 2,
  })) {
    if (ev.type === "text") yield { type: "text", agent: "ceo", value: ev.value };
    else if (ev.type === "tool") yield { type: "tool", agent: "ceo", name: ev.name, detail: ev.detail };
    else if (ev.type === "done") costUsd += ev.costUsd;
    else if (ev.type === "error") yield { type: "error", message: ev.message };
  }

  yield { type: "done", costUsd };
}
