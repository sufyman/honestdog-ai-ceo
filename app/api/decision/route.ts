import { readFile, writeFile } from "node:fs/promises";
import { dataPath } from "@/lib/workspace";

export const runtime = "nodejs";

/**
 * Append a roundtable outcome to ai-ceo/state/decisions.md (newest-at-top), so it
 * shows up in the Activity feed — closing the loop from discussion → decision.
 * Writing under ai-ceo/ is allowed by the autonomy policy (analysis/decisions are auto).
 */
export async function POST(req: Request) {
  let body: { issue?: string; synthesis?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  const issue = (body.issue ?? "").trim();
  const synthesis = (body.synthesis ?? "").trim();
  if (!issue || !synthesis) return Response.json({ error: "issue + synthesis required" }, { status: 400 });

  const date = new Date().toISOString().slice(0, 10);
  const block = `### ${date} · [roundtable] ${issue}\n\n${synthesis}\n\n**Owner:** AI CEO roundtable (dashboard).\n`;

  const path = dataPath("state", "decisions.md");
  try {
    const md = await readFile(path, "utf8");
    const marker = "---\n";
    const idx = md.indexOf(marker);
    const updated =
      idx === -1
        ? `${md}\n\n---\n\n${block}\n`
        : md.slice(0, idx + marker.length) + `\n${block}\n---\n` + md.slice(idx + marker.length);
    await writeFile(path, updated);
    return Response.json({ ok: true, date });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
