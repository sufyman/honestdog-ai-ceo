import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { codebaseRoot } from "../workspace";
import { loadConfig } from "../config";
import type { ActivityItem, OpenPR } from "../dataSource/types";

const run = promisify(execFile);
const SEP = "\x1f";

async function git(args: string[]): Promise<string> {
  try {
    const { stdout } = await run("git", ["-C", codebaseRoot(), ...args], {
      timeout: 8000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return stdout;
  } catch {
    return "";
  }
}

/** Recent commits to the current branch — "what shipped". PR squashes carry (#NNN). */
export async function getShipped(limit = 30): Promise<ActivityItem[]> {
  const out = await git([
    "log",
    `-n${limit}`,
    "--date=short",
    `--pretty=format:%h${SEP}%cd${SEP}%s`,
  ]);
  if (!out) return [];
  const slug = loadConfig().github;

  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, date, ...rest] = line.split(SEP);
      const subject = rest.join(SEP);
      const pr = subject.match(/\(#(\d+)\)/)?.[1];
      return {
        kind: "shipped" as const,
        date,
        title: subject,
        detail: pr ? `PR #${pr}` : hash,
        url: slug
          ? `https://github.com/${slug}/${pr ? `pull/${pr}` : `commit/${hash}`}`
          : undefined,
      };
    });
}

/** Open PRs from `gh` — the owner's approval queue. Empty if gh is absent/unauthed. */
export async function getOpenPRs(): Promise<OpenPR[]> {
  const slug = loadConfig().github;
  if (!slug) return [];
  let stdout = "";
  try {
    ({ stdout } = await run(
      "gh",
      [
        "pr",
        "list",
        "--repo",
        slug,
        "--state",
        "open",
        "--limit",
        "30",
        "--json",
        "number,title,url,headRefName,author,reviewDecision,isDraft,createdAt",
      ],
      { timeout: 12000, maxBuffer: 4 * 1024 * 1024 },
    ));
  } catch {
    return [];
  }

  try {
    const raw = JSON.parse(stdout) as Array<Record<string, unknown>>;
    return raw.map((p) => ({
      number: Number(p.number),
      title: String(p.title ?? ""),
      url: String(p.url ?? ""),
      branch: String(p.headRefName ?? ""),
      author:
        typeof p.author === "object" && p.author
          ? String((p.author as { login?: string }).login ?? "")
          : "",
      reviewDecision: (p.reviewDecision as string) || null,
      isDraft: Boolean(p.isDraft),
      createdAt: (p.createdAt as string) || null,
    }));
  } catch {
    return [];
  }
}
