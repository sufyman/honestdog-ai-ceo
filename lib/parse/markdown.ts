import { readFile } from "node:fs/promises";

/** Read a UTF-8 file, returning "" if it's missing (snapshots are partial by design). */
export async function readTextSafe(p: string): Promise<string> {
  try {
    return await readFile(p, "utf8");
  } catch {
    return "";
  }
}

export interface HeadingBlock {
  heading: string; // text after the marker, e.g. "2026-06-09 · Social engine LIVE"
  body: string;
}

/**
 * Split markdown into blocks at a given heading marker (e.g. "### ").
 * Each block is the heading text + everything up to the next same-level heading.
 * `---` rules between blocks are dropped.
 */
export function splitOnHeading(md: string, marker = "### "): HeadingBlock[] {
  const lines = md.split("\n");
  const blocks: HeadingBlock[] = [];
  let current: HeadingBlock | null = null;

  for (const line of lines) {
    if (line.startsWith(marker)) {
      if (current) blocks.push(current);
      current = { heading: line.slice(marker.length).trim(), body: "" };
    } else if (current) {
      if (line.trim() === "---") continue;
      current.body += line + "\n";
    }
  }
  if (current) blocks.push(current);
  return blocks.map((b) => ({ ...b, body: b.body.trim() }));
}

/**
 * Tolerant frontmatter parser for .claude/agents/*.md. Unlike strict YAML
 * (gray-matter/js-yaml), it splits each frontmatter line on the FIRST colon only,
 * so values that themselves contain colons — e.g. `description: ... Phase 0: read-only`
 * — parse correctly instead of throwing. Mirrors Claude Code's lenient loader.
 */
export function parseFrontmatter(raw: string): { data: Record<string, string>; content: string } {
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n([\s\S]*))?$/);
  if (!m) return { data: {}, content: raw };
  const [, fm, body = ""] = m;
  const data: Record<string, string> = {};
  for (const line of fm.split("\n")) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s?(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim();
  }
  return { data, content: body };
}

/** Pull a leading ISO date (YYYY-MM-DD) off a heading like "2026-06-09 · Title". */
export function parseDatedHeading(heading: string): { date: string | null; title: string } {
  const m = heading.match(/^(\d{4}-\d{2}-\d{2})\s*[·:–-]?\s*(.*)$/);
  if (m) return { date: m[1], title: m[2].trim() || heading };
  return { date: null, title: heading };
}
