import { hasAgentAuth } from "@/lib/agent/client";

export const runtime = "nodejs";

/** Liveness + config probe (for a future hosted smoke test). */
export async function GET() {
  return Response.json({
    ok: true,
    dataSource: process.env.DATA_SOURCE ?? "filesystem",
    agentAuthConfigured: hasAgentAuth(),
  });
}
