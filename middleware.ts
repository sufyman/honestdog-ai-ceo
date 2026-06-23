import { NextResponse, type NextRequest } from "next/server";

/**
 * Opt-in shared-secret gate. When AI_CEO_ACCESS_TOKEN is set (i.e. when the app is
 * exposed beyond localhost on the always-on host), every request must present it via
 * HTTP Basic Auth (username ignored, password = the token). Without the env var, the
 * gate is OFF so local `npm run dev` stays frictionless.
 *
 * This protects the token-spending endpoints (chat/roundtable run the Claude
 * subscription) and the company data from anyone else on the network/tailnet.
 * Transport encryption (Tailscale/HTTPS) is still recommended — see HOSTING.md.
 */
export function middleware(req: NextRequest) {
  const token = process.env.AI_CEO_ACCESS_TOKEN;
  if (!token) return NextResponse.next();

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const password = atob(header.slice(6)).split(":")[1] ?? "";
      // constant-ish comparison; tokens are long random strings
      if (password.length === token.length && password === token) return NextResponse.next();
    } catch {
      /* malformed header → fall through to 401 */
    }
  }

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="AI CEO Mission Control", charset="UTF-8"' },
  });
}

export const config = {
  // Everything except Next internals and the unauthenticated health probe.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health).*)"],
};
