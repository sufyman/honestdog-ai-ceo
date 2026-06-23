#!/usr/bin/env node
/**
 * The opt-in "act on it" path. Hand a backlog item to the CTO and it works it.
 *
 * Tiers (safe by default → escalating, each explicit):
 *   (default)    PROPOSE  — read-only: writes a change plan to the workspace + prints it.
 *   --write      APPLY    — Claude-only: edits the cloned codebase on a NEW branch + commits
 *                           locally. Nothing is pushed.
 *   --open-pr    PR       — implies --write: pushes the branch and opens a DRAFT PR (needs
 *                           push access + gh auth). A human reviews and merges.
 *
 * Usage:
 *   node cli/implement.mjs --home ~/.ai-ceo/acme --task "add a sitemap.xml route" [--write] [--open-pr]
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { complete } from "./ai.mjs";

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith("--")) {
      const key = k.slice(2);
      a[key] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[(i++, i)] : true;
    }
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
const log = (s) => console.log(s);
const die = (s) => {
  console.error(`✗ ${s}`);
  process.exit(1);
};

const home = args.home || process.env.AI_CEO_HOME;
const task = args.task;
const base = args.base || "main";
const doWrite = Boolean(args.write || args["open-pr"]);
const doPR = Boolean(args["open-pr"]);
const provider = (process.env.AI_CEO_PROVIDER || "claude").toLowerCase();

if (!home || !task) die("need --home <workspace> and --task \"<what to implement>\"");
const codebase = path.join(home, "codebase");
if (!fs.existsSync(codebase)) die(`no codebase at ${codebase} — run onboarding first`);
if (doWrite && provider !== "claude")
  die("writing requires AI_CEO_PROVIDER=claude (only Claude can edit the repo agentically); without --write you still get a read-only proposal.");

const cfg = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(home, "config.json"), "utf8"));
  } catch {
    return {};
  }
})();
const ctoPersona = (() => {
  try {
    return fs.readFileSync(path.join(home, "agents", "cto.md"), "utf8").replace(/^---[\s\S]*?---/, "").trim();
  } catch {
    return "You are the CTO.";
  }
})();
const git = (a) => execFileSync("git", ["-C", codebase, ...a], { encoding: "utf8" }).trim();

async function main() {
  // ── PROPOSE (always; the safe default output) ──────────────────────────────
  if (!doWrite) {
    log(`\n🧭  Proposing an implementation for: ${task}\n`);
    const proposal = await complete({
      allowTools: true,
      cwd: codebase,
      system: `${ctoPersona}\n\nYou are scoping a change. Read the code to ground it. Do NOT edit any files — output a plan only.`,
      prompt: `Propose how to implement this backlog item in this codebase:\n"${task}"\n\nOutput markdown:\n## Plan\n## Files to change (each: path — what)\n## Risks\nBe concrete and cite real paths.`,
    });
    const date = new Date().toISOString().slice(0, 10);
    const out = path.join(home, "proposals", `${date}-${slug(task)}.md`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, `# Proposal — ${task}\n\n${proposal.trim()}\n`);
    log(proposal.trim());
    log(`\n📝  Saved → ${out}`);
    log(`\nTo actually apply it on a branch:  node cli/implement.mjs --home ${home} --task "${task}" --write`);
    return;
  }

  // ── APPLY (--write) ────────────────────────────────────────────────────────
  const branch = `ai-ceo/${slug(task)}`;
  log(`\n⚙️   Implementing on branch ${branch} (read-only everywhere else)…\n`);
  try {
    git(["checkout", "-b", branch]);
  } catch {
    git(["checkout", branch]);
  }

  await complete({
    writeTools: true,
    cwd: codebase,
    system: `${ctoPersona}\n\nYou are implementing a change directly in the working directory. Make the SMALLEST correct change that satisfies the task. Edit/create only the necessary files. Do not run commands or push.`,
    prompt: `Implement this in the codebase at the working directory:\n"${task}"\n\nWhen finished, briefly summarize what you changed.`,
  });

  const status = git(["status", "--porcelain"]);
  if (!status) {
    log("ℹ️   The agent made no file changes. Nothing to commit.");
    return;
  }
  git(["add", "-A"]);
  git(["commit", "-m", `feat: ${task}\n\nImplemented by the AI CEO (CTO). Review before merge.`]);
  log("✅  Committed on " + branch + ":\n" + git(["show", "--stat", "--oneline", "HEAD"]));

  if (!doPR) {
    log(`\nReview the diff, then push + open a PR yourself, or re-run with --open-pr.`);
    return;
  }

  // ── PR (--open-pr) ─────────────────────────────────────────────────────────
  log("\n🚀  Pushing and opening a DRAFT PR…");
  try {
    git(["push", "-u", "origin", branch]);
  } catch {
    die("push failed — the cloned repo has no write access. Add a remote you can push to (or run with your own GitHub auth) and retry.");
  }
  try {
    const url = execFileSync(
      "gh",
      ["pr", "create", "--draft", "--base", base, "--head", branch, "--title", `[AI CEO] ${task}`, "--body", `Implemented by the AI CEO's CTO. **Draft — review before merging.**\n\nTask: ${task}`, ...(cfg.github ? ["--repo", cfg.github] : [])],
      { cwd: codebase, encoding: "utf8" },
    ).trim();
    log(`✅  Draft PR opened: ${url}`);
  } catch {
    die("gh pr create failed — ensure `gh` is installed and authenticated. The branch is pushed; you can open the PR manually.");
  }
}

function slug(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

main().catch((e) => die(e.message || String(e)));
