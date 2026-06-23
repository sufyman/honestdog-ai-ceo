import { readdir } from "node:fs/promises";
import { dataPath } from "../workspace";
import type { ReportDoc } from "../dataSource/types";
import { readTextSafe } from "./markdown";

async function listMd(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".md"));
  } catch {
    return [];
  }
}

function firstHeadline(md: string, fallback: string): string {
  for (const line of md.split("\n")) {
    const t = line.trim();
    if (t.startsWith("# ")) return t.slice(2).trim();
    if (t && !t.startsWith("#")) return t.replace(/^[-*]\s*/, "");
  }
  return fallback;
}

/** Daily reports (reports/*.md) + weekly (reports/weekly/*.md), newest first. */
export async function parseReports(): Promise<ReportDoc[]> {
  const out: ReportDoc[] = [];

  for (const file of await listMd(dataPath("reports"))) {
    const body = await readTextSafe(dataPath("reports", file));
    const id = file.replace(/\.md$/, "");
    out.push({ id, date: id.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null, kind: "daily", title: firstHeadline(body, id), body });
  }

  for (const file of await listMd(dataPath("reports", "weekly"))) {
    const body = await readTextSafe(dataPath("reports", "weekly", file));
    const id = `weekly/${file.replace(/\.md$/, "")}`;
    out.push({ id, date: null, kind: "weekly", title: firstHeadline(body, id), body });
  }

  return out.sort((a, b) => (b.date ?? b.id).localeCompare(a.date ?? a.id));
}
