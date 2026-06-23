import { dataPath } from "../workspace";
import type { DecisionEntry } from "../dataSource/types";
import { readTextSafe, splitOnHeading, parseDatedHeading } from "./markdown";

/** Parse ai-ceo/state/decisions.md (newest-at-top, "### DATE · title" blocks). */
export async function parseDecisions(): Promise<DecisionEntry[]> {
  const md = await readTextSafe(dataPath("state", "decisions.md"));
  if (!md) return [];
  return splitOnHeading(md, "### ").map((block) => {
    const { date, title } = parseDatedHeading(block.heading);
    return { date, title, body: block.body };
  });
}
