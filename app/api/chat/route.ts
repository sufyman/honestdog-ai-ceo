import { streamAgentChat, CHAT_AGENTS, type ChatAgent, type ChatMessage } from "@/lib/agent/chat";
import { hasAgentAuth } from "@/lib/agent/client";

// The SDK spawns a Node subprocess — must be the Node runtime, not edge.
export const runtime = "nodejs";
export const maxDuration = 120;

/** Config probe for the chat UI (shows whether an API key is configured). */
export async function GET() {
  return Response.json({ agentAuthConfigured: hasAgentAuth(), agents: CHAT_AGENTS });
}

/**
 * Phase 2 — live 2-way C-suite chat. Streams a chosen agent's response as SSE.
 * Body: { agent: "ceo"|"cmo"|"cpo"|"coo"|"cto", messages: [{role, content}] }.
 */
export async function POST(req: Request) {
  let body: { agent?: string; messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const agent: ChatAgent = (CHAT_AGENTS as readonly string[]).includes(body.agent ?? "")
    ? (body.agent as ChatAgent)
    : "ceo";
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) {
    return Response.json({ error: "messages required" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        for await (const ev of streamAgentChat({ agent, messages })) send(ev);
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
