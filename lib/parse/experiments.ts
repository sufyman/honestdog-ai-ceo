import { dataPath } from "../workspace";
import type { ExperimentEntry } from "../dataSource/types";
import { readTextSafe, splitOnHeading } from "./markdown";

/** Parse the EXP-* blocks out of ai-ceo/state/experiments.md. */
export async function parseExperiments(): Promise<ExperimentEntry[]> {
  const md = await readTextSafe(dataPath("state", "experiments.md"));
  if (!md) return [];

  return splitOnHeading(md, "### ")
    .filter((b) => /^EXP-\d{8}-\d{2}/.test(b.heading))
    .map((b) => {
      const id = b.heading.match(/EXP-\d{8}-\d{2}/)?.[0] ?? b.heading;
      const title = b.heading.replace(/^EXP-\d{8}-\d{2}\s*[·:–-]?\s*/, "").trim();
      const status = b.body.match(/\*\*Status:\*\*\s*([^\n·]+)/)?.[1]?.trim() ?? null;
      return { id, title, status, body: b.body };
    });
}
