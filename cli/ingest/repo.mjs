import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const SKIP = new Set([".git", "node_modules", "dist", "build", ".next", "vendor", "target", ".venv"]);
const CODE_EXT = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".rb", ".java", ".kt", ".php", ".c", ".cpp", ".cs", ".swift", ".vue", ".svelte",
]);

function git(dir, args) {
  try {
    return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", timeout: 8000 }).trim();
  } catch {
    return "";
  }
}

function readSafe(p, max = 4000) {
  try {
    return fs.readFileSync(p, "utf8").slice(0, max);
  } catch {
    return "";
  }
}

/** Walk up to `maxFiles`, counting code files by extension (skips vendored dirs). */
function walk(root, maxFiles = 6000) {
  const byExt = {};
  let total = 0;
  const stack = [root];
  while (stack.length && total < maxFiles) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.name.startsWith(".") && e.name !== ".github") continue;
      if (SKIP.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(full);
      else {
        total++;
        const ext = path.extname(e.name).toLowerCase();
        if (CODE_EXT.has(ext)) byExt[ext] = (byExt[ext] ?? 0) + 1;
      }
    }
  }
  return { byExt, total };
}

function depsFrom(dir) {
  const out = [];
  const pj = path.join(dir, "package.json");
  if (fs.existsSync(pj)) {
    try {
      const p = JSON.parse(fs.readFileSync(pj, "utf8"));
      out.push(...Object.keys({ ...p.dependencies, ...p.devDependencies }));
    } catch {}
  }
  for (const f of ["requirements.txt", "pyproject.toml", "go.mod", "Cargo.toml", "Gemfile"]) {
    if (fs.existsSync(path.join(dir, f))) out.push(`(${f})`);
  }
  return out;
}

async function githubStats(slug) {
  if (!slug) return {};
  try {
    const res = await fetch(`https://api.github.com/repos/${slug}`, {
      headers: { "User-Agent": "ai-ceo-cli", Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return {};
    const j = await res.json();
    return { stars: j.stargazers_count, openIssues: j.open_issues_count, description: j.description, topics: j.topics };
  } catch {
    return {};
  }
}

/** Analyze a cloned repository into a summary the C-suite reasons over. */
export async function analyzeRepo(dir, slug) {
  const { byExt, total } = walk(dir);
  const primaryLanguage = Object.entries(byExt).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "unknown";
  const deps = depsFrom(dir);
  const readme = readSafe(path.join(dir, "README.md")) || readSafe(path.join(dir, "readme.md"));
  const hasCI = fs.existsSync(path.join(dir, ".github", "workflows")) || fs.existsSync(path.join(dir, ".gitlab-ci.yml"));
  const hasTests = ["test", "tests", "__tests__", "spec"].some((d) => fs.existsSync(path.join(dir, d)));
  const structure = (() => {
    try {
      return fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((e) => !e.name.startsWith(".") && !SKIP.has(e.name))
        .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
        .slice(0, 40);
    } catch {
      return [];
    }
  })();

  const commits30d = git(dir, ["log", "--since=30.days", "--oneline"]).split("\n").filter(Boolean).length;
  const contributors = git(dir, ["shortlog", "-sn", "--no-merges", "HEAD"]).split("\n").filter(Boolean).length;
  const lastCommitDate = git(dir, ["log", "-1", "--date=short", "--pretty=%cd"]);
  const gh = await githubStats(slug);

  return {
    primaryLanguage,
    languages: byExt,
    fileCount: total,
    deps: deps.slice(0, 60),
    depCount: deps.length,
    readmeExcerpt: readme,
    hasCI,
    hasTests,
    structure,
    git: { commits30d, contributors, lastCommitDate },
    github: gh,
  };
}

/** Deterministic metric tiles derived from the repo (no LLM). */
export function repoSignals(summary) {
  const s = [];
  if (summary.github?.stars != null) s.push({ label: "GitHub stars", value: summary.github.stars, note: "repo" });
  s.push({ label: "Commits / 30d", value: summary.git.commits30d, note: "velocity" });
  s.push({ label: "Contributors", value: summary.git.contributors, note: "recent" });
  if (summary.github?.openIssues != null) s.push({ label: "Open issues", value: summary.github.openIssues, note: "backlog" });
  return s;
}
