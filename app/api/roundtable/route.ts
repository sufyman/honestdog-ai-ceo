import { streamRoundtable } from "@/lib/agent/roundtable";
import { providerLabel } from "@/lib/agent/provider";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET() {
  return Response.json({ provider: providerLabel() });
}

/** Phase 3 — convene the C-suite on an issue. Streams the discussion as SSE. */
export async function POST(req: Request) {
  let body: { issue?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  const issue = (body.issue ?? "").trim();
  if (!issue) return Response.json({ error: "issue required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        for await (const ev of streamRoundtable({ issue })) send(ev);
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
