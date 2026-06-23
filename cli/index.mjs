#!/usr/bin/env node
/**
 * `npx ai-ceo` — spin up an AI C-suite for any company.
 *
 * Give it a website + GitHub repo (+ your AI provider). It clones the repo, reads
 * the site, the C-suite analyzes everything, and you get a first board report +
 * backlog — rendered in a local dashboard you can then chat with.
 *
 * Self-hosted, bring-your-own-AI. Your code + keys never leave your machine.
 *
 * Usage:
 *   node cli/index.mjs --website acme.com --github acme/acme [--company "Acme"] [--yes] [--no-launch]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn } from "node:child_process";
import { analyzeRepo, repoSignals } from "./ingest/repo.mjs";
import { analyzeWebsite } from "./ingest/website.mjs";
import { complete, providerLabel } from "./ai.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "..");
const TEMPLATES = path.join(APP_DIR, "templates", "agents");

// ── args ─────────────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith("--")) {
      const key = k.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[(i++, i)] : true;
      a[key] = val;
    }
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, (x) => res(x.trim())));
const log = (s) => console.log(s);

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
function ghUrl(g) {
  if (/^https?:\/\//.test(g)) return g.replace(/\.git$/, "") + ".git";
  return `https://github.com/${g.replace(/\.git$/, "")}.git`;
}
function ghSlug(g) {
  const m = g.match(/github\.com[:/]+([^/]+\/[^/.]+)/) || g.match(/^([^/]+\/[^/]+)$/);
  return m?.[1]?.replace(/\.git$/, "");
}

function writeJSON(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2));
}
function writeText(p, s) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
}
/** Drop any chatty preamble before the first markdown heading. */
function stripPreamble(md) {
  const i = md.search(/^#{1,3} /m);
  return (i > 0 ? md.slice(i) : md).trim();
}

const GENERIC_ORG = (company, northStar) => ({
  company,
  northStar,
  nodes: [
    { id: "ceo", role: "Chief Executive", agent: "ceo", reportsTo: null, owns: ["okrs", "prioritization"] },
    { id: "cmo", role: "Chief Marketing Officer", agent: "cmo", reportsTo: "ceo", owns: ["growth", "content", "brand"], employees: [] },
    { id: "cpo", role: "Chief Product Officer", agent: "cpo", reportsTo: "ceo", owns: ["product", "ux", "experiments"], employees: [] },
    { id: "coo", role: "Chief Operating Officer", agent: "coo", reportsTo: "ceo", owns: ["ops", "partnerships"], employees: [] },
    { id: "cto", role: "Chief Technology Officer", agent: "cto", reportsTo: "ceo", owns: ["infra", "code", "security"], employees: [] },
  ],
});

async function main() {
  log("\n🤖  AI CEO — onboarding\n");
  log(`    AI provider: ${providerLabel()}\n`);

  // 1. inputs
  let website = args.website || (await ask("Website URL (e.g. acme.com): "));
  let github = args.github || (await ask("GitHub repo (owner/repo or URL): "));
  const slug = ghSlug(github);
  let company = args.company || (await ask(`Company name [${slug?.split("/")[1] ?? "your-co"}]: `)) || slug?.split("/")[1] || "your-co";
  const home = args.home || path.join(os.homedir(), ".ai-ceo", slugify(company));
  const codebase = path.join(home, "codebase");

  log(`\n→ Workspace: ${home}\n`);

  // 2. clone
  log("📦  Cloning repository…");
  fs.mkdirSync(home, { recursive: true });
  if (fs.existsSync(codebase)) fs.rmSync(codebase, { recursive: true, force: true });
  // depth 100 so recent commit/contributor stats are meaningful (not a 1-commit shallow)
  execFileSync("git", ["clone", "--depth", "100", "--no-tags", ghUrl(github), codebase], { stdio: "ignore" });

  // 3. ingest
  log("🔎  Reading the codebase and the website…");
  const [repo, site] = await Promise.all([analyzeRepo(codebase, slug), analyzeWebsite(website)]);
  writeJSON(path.join(home, "context", "repo.json"), repo);
  writeJSON(path.join(home, "context", "site.json"), site);

  // 4. company context + proposed north-star (AI)
  log("🧠  The CEO is building the company context…");
  const ctxRaw = await complete({
    system:
      "You are an analyst building a one-page company context for an AI C-suite. Be factual and concise, grounded ONLY in the provided data; if something is unknown, say so. Output ONLY the markdown content — start with a heading, no preamble, and do not call any tools.",
    prompt: `From the website and repository summaries below, write the company context as markdown: what the company/product does, who it's for, its stage, the tech stack, and current signals. End with EXACTLY one final line of the form:\nNorth-star: <the single most important metric to grow>\n\nWEBSITE:\n${JSON.stringify(site, null, 2)}\n\nREPOSITORY:\n${JSON.stringify({ ...repo, readmeExcerpt: repo.readmeExcerpt?.slice(0, 1500) }, null, 2)}`,
  });
  const contextMd = stripPreamble(ctxRaw);
  const northStar = contextMd.match(/North-star:\s*(.+)$/im)?.[1]?.trim() || "Primary growth metric";
  writeText(path.join(home, "company-context.md"), contextMd + "\n");
  log(`    Proposed north-star: ${northStar}`);

  // 5. clarifying question (interactive)
  let extra = "";
  if (!args.yes) {
    const ok = await ask(`\n   Use "${northStar}" as the north-star? [Y/n or type a replacement]: `);
    if (ok && !/^y(es)?$/i.test(ok) && ok.toLowerCase() !== "") {
      if (!/^n(o)?$/i.test(ok)) extra = `Owner set the north-star to: ${ok}`;
    }
    const goal = await ask("   In one line, what's your #1 goal for the next quarter? (optional): ");
    if (goal) extra += `\nOwner's #1 goal this quarter: ${goal}`;
    if (extra) writeText(path.join(home, "company-context.md"), contextMd + `\n\n## Owner input\n${extra}\n`);
  }

  // 6. first board report (AI — CTO may read the cloned repo)
  log("\n🧩  The C-suite is reviewing everything (this can take a minute)…");
  const ceoPersona = fs.readFileSync(path.join(TEMPLATES, "ceo.md"), "utf8").replace(/^---[\s\S]*?---/, "").trim();
  const report = await complete({
    allowTools: true,
    cwd: codebase,
    system: `${ceoPersona}\n\nYou are doing your FIRST board review of a company you just joined. You may READ the codebase at the working directory to verify technical claims. After any reading, output ONLY the markdown report starting with "## Snapshot" — no preamble.`,
    prompt: `Produce the FIRST BOARD REPORT in markdown with EXACTLY these sections:\n## Snapshot\n(2–3 sentences: what they do + the headline opportunity)\n## Marketing (CMO)\n(top finding + recommendation)\n## Product (CPO)\n(top finding + recommendation)\n## Operations (COO)\n(top finding + recommendation)\n## Technology (CTO)\n(top finding — cite at least one real file/path you read — + recommendation)\n## Backlog\n(5 concrete next actions, each as: \`- [owner] action — targets <metric>\`, ordered by leverage)\n\nBe specific and grounded. North-star to grow: ${northStar}.${extra ? "\nOwner input: " + extra : ""}\n\nCOMPANY CONTEXT:\n${contextMd.slice(0, 3500)}\n\nWEBSITE:\n${JSON.stringify(site).slice(0, 1500)}`,
  });
  const date = new Date().toISOString().slice(0, 10);
  writeText(path.join(home, "reports", `${date}.md`), `# First board report — ${company}\n\n${stripPreamble(report)}\n`);

  // 7. write the rest of the workspace
  writeJSON(path.join(home, "config.json"), {
    company,
    website: site.url ?? website,
    github: slug,
    northStar,
    provider: (process.env.AI_CEO_PROVIDER || "claude").toLowerCase(),
    theme: { brand: "#4469d7", brandBright: "#6d8cf0", brandDeep: "#223a9a" },
    connectors: ["github", "website"],
  });
  writeJSON(path.join(home, "state", "org.json"), GENERIC_ORG(company, northStar));
  writeJSON(path.join(home, "metrics", "latest.json"), {
    snapshotDate: date,
    generatedAt: new Date().toISOString(),
    northStar: {
      metric: northStar,
      conversations_today: 0,
      conversations_7d: 0,
      conversations_prev_7d: 0,
      conversations_30d: 0,
      conversations_prev_30d: 0,
      conversations_lifetime: 0,
      wow_pct: 0,
      mom_pct: 0,
      unlock_breakdown_30d: {},
    },
    signals: repoSignals(repo),
    experiments: {},
    _errors: ["North-star not yet connected to a data source — showing repo signals + the board report."],
  });
  fs.mkdirSync(path.join(home, "agents"), { recursive: true });
  for (const f of fs.readdirSync(TEMPLATES)) fs.copyFileSync(path.join(TEMPLATES, f), path.join(home, "agents", f));

  rl.close();
  log(`\n✅  Done. Workspace ready at ${home}`);
  log(`    • company-context.md   • reports/${date}.md   • metrics + org + agents\n`);

  // 8. launch
  if (args["no-launch"]) {
    log(`To open the dashboard:\n  AI_CEO_HOME=${home} AI_CEO_CODEBASE=${codebase} npm --prefix ${APP_DIR} run dev\n`);
    return;
  }
  log("🚀  Launching the dashboard on http://localhost:4100 …\n");
  const child = spawn("npm", ["run", "dev"], {
    cwd: APP_DIR,
    stdio: "inherit",
    env: { ...process.env, AI_CEO_HOME: home, AI_CEO_CODEBASE: codebase },
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}

main().catch((e) => {
  console.error("\n✗ onboarding failed:", e.message || e);
  rl.close();
  process.exit(1);
});
