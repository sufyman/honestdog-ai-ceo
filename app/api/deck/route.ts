import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const run = promisify(execFile);

// The generator spawns git (and optionally the Agent SDK) — Node runtime only.
export const runtime = "nodejs";

/**
 * One-click weekly board deck. Runs the same self-contained generator the CLI
 * runs (scripts/board-deck.mjs) so there is no duplicate logic, then returns the
 * public URL of the generated HTML (served from /public/decks).
 */
export async function POST(req: Request) {
  const wantPdf = new URL(req.url).searchParams.get("pdf") === "1";
  const script = path.join(process.cwd(), "scripts", "board-deck.mjs");
  const args = wantPdf ? [script, "--pdf"] : [script];

  try {
    const { stdout } = await run("node", args, {
      cwd: process.cwd(),
      timeout: 120_000,
      env: process.env,
      maxBuffer: 8 * 1024 * 1024,
    });
    const week = stdout.match(/board-(\d{4}-W\d{2})\.html/)?.[1] ?? null;
    const narrativeSource = stdout.match(/narrative source: (\w+)/)?.[1] ?? "unknown";
    return Response.json({
      ok: true,
      week,
      narrativeSource,
      html: week ? `/decks/board-${week}.html` : null,
      pdf: wantPdf && week ? `/decks/board-${week}.pdf` : null,
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
