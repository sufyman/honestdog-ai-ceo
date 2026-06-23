#!/usr/bin/env node
/**
 * board-deck — synthesize the AI CEO's weekly board presentation from the
 * existing ai-ceo plain files. One self-contained, portable HTML file (no external
 * assets — emailable), with an optional A4-landscape PDF (`--pdf`).
 *
 * Reuses the philosophy of experiment-screenshot-deck.mjs: build one HTML file,
 * inline everything. Difference: data slides are rendered from JSON (deterministic
 * — the model never touches a metric). Only the closing "Learnings & Hypotheses"
 * slide is written by the CEO agent via the Claude Agent SDK, and it falls back to
 * a deterministic summary when no ANTHROPIC_API_KEY is set — so the deck ALWAYS builds.
 *
 * Usage:
 *   node scripts/board-deck.mjs            → public/decks/board-<week>.html
 *   node scripts/board-deck.mjs --pdf      → also writes board-<week>.pdf (needs puppeteer)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = process.env.AI_CEO_REPO_ROOT || path.resolve(__dirname, "..", "..", "..");
const AI = (...p) => path.join(REPO_ROOT, "ai-ceo", ...p);
const WANT_PDF = process.argv.includes("--pdf");

// ── tiny utils ───────────────────────────────────────────────────────────────
const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const nf = new Intl.NumberFormat("de-DE");
const num = (n) => (n === null || n === undefined || Number.isNaN(n) ? "—" : nf.format(n));
const signed = (n) => (n === null || n === undefined ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`);
const pct = (n, d = 2) => (n === null || n === undefined ? "—" : `${n.toFixed(d)}%`);

function readJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}
function readText(p) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
}
function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// inline SVG sparkline (mirrors the app's Sparkline)
function sparkline(values, { width = 440, height = 120, color = "#6d8cf0" } = {}) {
  const pts = values.filter((v) => typeof v === "number" && !Number.isNaN(v));
  if (pts.length < 2) return `<svg width="${width}" height="${height}"></svg>`;
  const pad = 8;
  const min = Math.min(...pts),
    max = Math.max(...pts),
    span = max - min || 1;
  const stepX = (width - pad * 2) / (pts.length - 1);
  const x = (i) => pad + i * stepX;
  const y = (v) => pad + (height - pad * 2) * (1 - (v - min) / span);
  const line = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`;
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    <path d="${area}" fill="url(#g)"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1])}" r="4" fill="${color}"/>
  </svg>`;
}

function gitShipped(limit = 12) {
  try {
    const out = execFileSync("git", ["-C", REPO_ROOT, "log", `-n${limit}`, "--date=short", "--pretty=format:%cd\x1f%s"], {
      encoding: "utf8",
    });
    return out
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const [date, ...rest] = l.split("\x1f");
        const subject = rest.join("\x1f");
        return { date, subject, pr: subject.match(/\(#(\d+)\)/)?.[1] ?? null };
      });
  } catch {
    return [];
  }
}

// ── narrative (the one generated slide) ──────────────────────────────────────
function deterministicNarrative({ metrics, health, experiments }) {
  const ns = metrics?.northStar ?? {};
  const learnings = [];
  const hypotheses = [];

  if (typeof ns.wow_pct === "number") {
    learnings.push(
      `Conversations are ${ns.wow_pct >= 0 ? "up" : "down"} ${signed(ns.wow_pct)} WoW (${num(ns.conversations_7d)} in the last 7d) and ${signed(ns.mom_pct)} MoM — ${ns.wow_pct >= 0 ? "momentum is positive" : "watch the dip"}.`,
    );
  }
  const fails = (health?.anomalies ?? []).filter((a) => a.status === "fail");
  if (fails.length) {
    learnings.push(
      `${fails.length} autonomous system(s) are failing SLA: ${fails.map((f) => f.label).join(", ")} — a supply/freshness risk owned by the COO.`,
    );
  }
  const exp = Object.entries(experiments || {})[0];
  if (exp) {
    const r = exp[1].conversion_rate_7d || {};
    if (r.control && r.treatment) {
      const lift = ((r.treatment - r.control) / r.control) * 100;
      learnings.push(
        `Experiment ${exp[0]} shows treatment ${pct(r.treatment)} vs control ${pct(r.control)} (${lift > 0 ? "+" : ""}${lift.toFixed(0)}% rel.), ${exp[1].signup_significance?.ready ? "significance reached" : "not yet significant"}.`,
      );
      hypotheses.push(
        `If we ${lift > 0 ? "roll the treatment toward 100% once significant" : "revise the treatment"}, Conversations/visit should move — measure DB-first vs control.`,
      );
    }
  }
  if (typeof metrics?.reliableFunnel?.profile_view_to_conversation_pct_7d === "number") {
    hypotheses.push(
      `If we lift the profile-view→Conversation rate (now ${pct(metrics.reliableFunnel.profile_view_to_conversation_pct_7d)}) by reducing application friction, north-star grows without more traffic.`,
    );
  }
  if (fails.length) {
    hypotheses.push(`If we restore the failing scrapers, supply freshness recovers and demand has more to land on.`);
  }
  return { learnings: learnings.slice(0, 4), hypotheses: hypotheses.slice(0, 3), source: "deterministic" };
}

function narrativePrompt(context) {
  return `Using ONLY the data below — never invent or change a number — write this week's board "Learnings & Hypotheses".
Return STRICT lines, nothing else:
LEARNING: <one concise learning from the data>
(3 LEARNING lines)
HYPOTHESIS: <one falsifiable bet for next week: the lever + the metric it should move>
(2 HYPOTHESIS lines)

DATA:
${JSON.stringify(context, null, 2)}`;
}

function parseNarrative(text) {
  const learnings = [...text.matchAll(/LEARNING:\s*(.+)/g)].map((m) => m[1].trim());
  const hypotheses = [...text.matchAll(/HYPOTHESIS:\s*(.+)/g)].map((m) => m[1].trim());
  return learnings.length || hypotheses.length ? { learnings, hypotheses } : null;
}

function ceoPersona() {
  return (
    readText(path.join(REPO_ROOT, ".claude", "agents", "ceo.md")).replace(/^---[\s\S]*?---/, "").trim() ||
    "You are the AI CEO."
  );
}

async function geminiNarrative(context) {
  let model = "gemini-flash-latest";
  try {
    model = JSON.parse(readText(path.join(REPO_ROOT, "gemini-models.json"))).models?.pro || model;
  } catch {}
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: ceoPersona() }] },
        contents: [{ parts: [{ text: narrativePrompt(context) }] }],
        generationConfig: { temperature: 0.4 },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const j = await res.json();
  return j?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
}

async function claudeNarrative(context) {
  const { query } = await import("@anthropic-ai/claude-agent-sdk");
  const stream = query({
    prompt: narrativePrompt(context),
    options: {
      cwd: REPO_ROOT,
      model: process.env.AI_CEO_MODEL || "opus",
      systemPrompt: ceoPersona(),
      permissionMode: "plan",
      allowedTools: [],
      maxTurns: 1,
      maxBudgetUsd: Number(process.env.AI_CEO_MAX_BUDGET_USD || "1.5"),
    },
  });
  let text = "";
  for await (const msg of stream) {
    if (msg?.type === "assistant")
      for (const b of msg.message?.content ?? []) if (b && "text" in b) text += b.text;
    else if (msg?.type === "result" && typeof msg.result === "string") text = msg.result;
  }
  return text;
}

/**
 * Narrative provider order (cost-safe — never metered Anthropic API):
 *   1. Gemini if GEMINI_API_KEY (Google credits) — the headless/cron default.
 *   2. Claude local subscription ONLY when explicitly opted in (AI_CEO_PROVIDER=claude).
 *   3. Deterministic fallback — always works, free, offline.
 */
async function generateNarrative(context) {
  if (process.env.GEMINI_API_KEY) {
    try {
      const parsed = parseNarrative(await geminiNarrative(context));
      if (parsed) return { ...parsed, source: "gemini" };
    } catch (e) {
      console.warn(`[deck] Gemini narrative failed (${e.message || e}); falling back.`);
    }
  }
  if ((process.env.AI_CEO_PROVIDER || "").toLowerCase() === "claude") {
    try {
      const parsed = parseNarrative(await claudeNarrative(context));
      if (parsed) return { ...parsed, source: "claude" };
    } catch (e) {
      console.warn(`[deck] Claude narrative failed (${e.message || e}); falling back.`);
    }
  }
  return deterministicNarrative(context);
}

// ── slides ───────────────────────────────────────────────────────────────────
function slide(inner, kind = "") {
  return `<section class="slide ${kind}">${inner}</section>`;
}

function buildSlides({ week, metrics, health, experiments, shipped, history, narrative }) {
  const ns = metrics.northStar;
  const slides = [];

  // 1 — cover
  slides.push(
    slide(
      `<div class="cover">
        <div class="kicker">AI CEO · Weekly Board Update</div>
        <h1>${esc(metrics._company || "Your Company")}</h1>
        <div class="cover-week">${esc(week)} · snapshot ${esc(metrics.snapshotDate)}</div>
        <div class="cover-ns">
          <div class="big">${num(ns.conversations_30d)}</div>
          <div class="ns-label">Conversations · 30 days <span class="delta ${ns.mom_pct >= 0 ? "up" : "down"}">${signed(ns.mom_pct)} MoM</span></div>
        </div>
        <div class="cover-foot">Generated by the autonomous C-suite · narrative by ${narrative.source === "claude" ? "Claude (Agent SDK)" : "deterministic synthesis"}</div>
      </div>`,
      "cover-slide",
    ),
  );

  // 2 — north star
  slides.push(
    slide(`
      <h2>North star — Conversations</h2>
      <div class="stat-row">
        <div class="stat"><div class="v">${num(ns.conversations_7d)}</div><div class="l">last 7d <span class="delta ${ns.wow_pct >= 0 ? "up" : "down"}">${signed(ns.wow_pct)} WoW</span></div></div>
        <div class="stat"><div class="v">${num(ns.conversations_30d)}</div><div class="l">last 30d <span class="delta ${ns.mom_pct >= 0 ? "up" : "down"}">${signed(ns.mom_pct)} MoM</span></div></div>
        <div class="stat"><div class="v">${num(ns.conversations_lifetime)}</div><div class="l">lifetime</div></div>
      </div>
      <div class="chart">${sparkline(history.map((h) => h.conversations_30d))}<div class="cap">30-day Conversations across ${history.length} snapshots</div></div>
    `),
  );

  // 3 — reliable funnel
  const eng = metrics.engagement || {};
  const rf = metrics.reliableFunnel || {};
  slides.push(
    slide(`
      <h2>Reliable funnel <span class="sub">profile view → Conversation · GA4-free</span></h2>
      <div class="funnel">
        <div class="fstage"><div class="fv">${num(eng.sessions_7d)}</div><div class="fl">Sessions 7d</div></div>
        <span class="arrow">→</span>
        <div class="fstage"><div class="fv">${num(eng.profile_views_7d)}</div><div class="fl">Profile views 7d</div></div>
        <span class="arrow">→</span>
        <div class="fstage accent"><div class="fv">${num(ns.conversations_7d)}</div><div class="fl">Conversations 7d</div></div>
      </div>
      <div class="rate">View→contact: <strong>${pct(rf.profile_view_to_conversation_pct_7d)}</strong> (7d) · ${pct(rf.profile_view_to_conversation_pct_30d)} (30d)</div>
    `),
  );

  // 4 — what shipped
  slides.push(
    slide(`
      <h2>What shipped autonomously</h2>
      <ul class="ship">
        ${shipped
          .slice(0, 9)
          .map(
            (s) =>
              `<li><span class="when">${esc(s.date)}</span> ${esc(s.subject.replace(/\s*\(#\d+\)/, ""))} ${s.pr ? `<span class="pr">#${s.pr}</span>` : ""}</li>`,
          )
          .join("")}
        ${shipped.length === 0 ? "<li>No recent commits found.</li>" : ""}
      </ul>
    `),
  );

  // 5 — experiments
  const exps = Object.entries(experiments || {});
  slides.push(
    slide(`
      <h2>Experiments</h2>
      ${
        exps.length === 0
          ? `<p class="muted">No active experiments.</p>`
          : exps
              .map(([id, e]) => {
                const r = e.conversion_rate_7d || {};
                const lift = r.control && r.treatment ? ((r.treatment - r.control) / r.control) * 100 : null;
                return `<div class="exp">
                  <div class="exp-h"><span class="mono">${esc(id)}</span> <span class="pill ${e.flag?.enabled ? "on" : "off"}">${e.flag?.enabled ? `live · ${e.flag?.rolloutPct ?? 100}%` : "off"}</span></div>
                  <div class="exp-r">
                    <span>control <strong>${pct(r.control)}</strong></span>
                    <span>treatment <strong class="accent">${pct(r.treatment)}</strong></span>
                    <span>lift <strong>${lift === null ? "—" : `${lift > 0 ? "+" : ""}${lift.toFixed(0)}%`}</strong></span>
                    <span class="muted">${e.signup_significance?.ready ? "significant" : "gathering data"}</span>
                  </div>
                </div>`;
              })
              .join("")
      }
    `),
  );

  // 6 — flags / approvals
  const anomalies = health.anomalies || [];
  const openPRs = shipped.length ? [] : []; // PRs are pulled live in the dashboard; deck lists system flags
  slides.push(
    slide(`
      <h2>Flagged — needs the board</h2>
      <div class="cols">
        <div>
          <h3>System regressions (${anomalies.length})</h3>
          <ul class="flags">
            ${anomalies.map((a) => `<li class="${a.status}"><span class="dot"></span>${esc(a.label)} <span class="muted">· lag ${a.lagDays?.toFixed?.(0) ?? "?"}d</span></li>`).join("") || "<li class='ok'>All systems within SLA.</li>"}
          </ul>
        </div>
        <div>
          <h3>Approvals</h3>
          <p class="muted">Open PRs awaiting merge are shown live on the Flags screen (<span class="mono">gh pr list</span>). The org opens PRs; a human merges.</p>
        </div>
      </div>
    `),
  );

  // 7 — learnings & hypotheses (the generated slide)
  slides.push(
    slide(`
      <h2>Learnings &amp; hypotheses <span class="sub">${narrative.source === "claude" ? "written by the CEO agent" : "auto-summary"}</span></h2>
      <div class="cols">
        <div>
          <h3>What we learned</h3>
          <ul class="bullets">${narrative.learnings.map((l) => `<li>${esc(l)}</li>`).join("") || "<li>—</li>"}</ul>
        </div>
        <div>
          <h3>Hypotheses for next week</h3>
          <ul class="bullets hyp">${narrative.hypotheses.map((h) => `<li>${esc(h)}</li>`).join("") || "<li>—</li>"}</ul>
        </div>
      </div>
    `),
  );

  return slides.join("\n");
}

function deckHtml({ week, slidesHtml, company }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(company)} — Board Update ${esc(week)}</title>
<style>
  :root{--brand:#4469d7;--bright:#6d8cf0;--canvas:#0e1320;--panel:#161c2e;--panel2:#1e2740;--hair:#2a3450;--ink:#eef1f8;--soft:#aab4cc;--faint:#6b7693;--ok:#49bf26;--warn:#ff9f43;--fail:#ef4d56;}
  *{box-sizing:border-box}
  body{margin:0;background:var(--canvas);color:var(--ink);font-family:-apple-system,system-ui,Segoe UI,Roboto,sans-serif;}
  .slide{position:relative;width:100%;max-width:1100px;min-height:620px;margin:24px auto;padding:56px 60px;background:
    radial-gradient(ellipse 70% 40% at 80% -10%, rgba(68,105,215,.16), transparent 60%),var(--panel);
    border:1px solid var(--hair);border-radius:28px;overflow:hidden}
  h1{font-size:64px;margin:0;letter-spacing:-.02em}
  h2{font-size:34px;margin:0 0 28px;letter-spacing:-.01em}
  h2 .sub,h3 .sub{font-size:16px;color:var(--faint);font-weight:500;letter-spacing:0}
  h3{font-size:15px;text-transform:uppercase;letter-spacing:.08em;color:var(--bright);margin:0 0 12px}
  .kicker{font-size:13px;text-transform:uppercase;letter-spacing:.18em;color:var(--bright);font-weight:600}
  .cover{display:flex;flex-direction:column;height:100%;min-height:520px}
  .cover-week{color:var(--soft);margin-top:8px;font-size:18px}
  .cover-ns{margin-top:auto}
  .cover-ns .big{font-size:96px;font-weight:700;line-height:1;letter-spacing:-.03em}
  .ns-label{color:var(--soft);font-size:18px;margin-top:6px}
  .cover-foot{margin-top:28px;color:var(--faint);font-size:13px}
  .delta{font-size:.5em;font-weight:600;padding:2px 8px;border-radius:999px;margin-left:8px;vertical-align:middle}
  .delta.up{background:rgba(73,191,38,.14);color:var(--ok)} .delta.down{background:rgba(239,77,86,.14);color:var(--fail)}
  .stat-row{display:flex;gap:40px;margin-bottom:28px}
  .stat .v{font-size:52px;font-weight:700;letter-spacing:-.02em}
  .stat .l{color:var(--soft);font-size:15px;margin-top:4px}
  .chart{margin-top:20px} .cap{color:var(--faint);font-size:13px;margin-top:8px}
  .funnel{display:flex;align-items:center;gap:18px;margin:10px 0 28px}
  .fstage{flex:1;background:var(--panel2);border:1px solid var(--hair);border-radius:18px;padding:22px}
  .fstage.accent{background:rgba(68,105,215,.12);border-color:rgba(68,105,215,.4)}
  .fstage .fv{font-size:38px;font-weight:700} .fstage .fl{color:var(--soft);font-size:14px;margin-top:4px}
  .arrow{color:var(--faint);font-size:24px}
  .rate{font-size:18px;color:var(--soft)} .rate strong{color:var(--ink)}
  ul{margin:0;padding:0;list-style:none}
  .ship li{padding:11px 0;border-bottom:1px solid var(--hair);font-size:18px}
  .ship .when{color:var(--faint);font-size:14px;margin-right:12px;font-variant-numeric:tabular-nums}
  .ship .pr{color:var(--bright);font-size:14px;margin-left:6px}
  .exp{background:var(--panel2);border:1px solid var(--hair);border-radius:16px;padding:18px 20px;margin-bottom:14px}
  .exp-h{display:flex;justify-content:space-between;align-items:center}
  .exp-r{display:flex;gap:28px;margin-top:10px;font-size:16px;color:var(--soft)}
  .exp-r strong{color:var(--ink)} .accent{color:var(--bright)!important}
  .pill{font-size:13px;font-weight:600;padding:3px 10px;border-radius:999px}
  .pill.on{background:rgba(73,191,38,.14);color:var(--ok)} .pill.off{background:rgba(91,100,121,.2);color:var(--faint)}
  .mono{font-family:ui-monospace,monospace;font-size:15px}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:40px}
  .bullets li{padding:9px 0 9px 22px;position:relative;font-size:18px;line-height:1.4;color:var(--ink)}
  .bullets li:before{content:"";position:absolute;left:0;top:15px;width:8px;height:8px;border-radius:50%;background:var(--bright)}
  .bullets.hyp li:before{background:var(--ok)}
  .flags li{padding:9px 0;font-size:17px;display:flex;align-items:center;gap:10px}
  .flags .dot{width:9px;height:9px;border-radius:50%;background:var(--faint)}
  .flags li.fail .dot{background:var(--fail)} .flags li.warn .dot{background:var(--warn)} .flags li.ok{color:var(--soft)}
  .muted{color:var(--faint)}
  @media print{
    @page{size:A4 landscape;margin:0}
    body{background:#fff}
    .slide{margin:0;max-width:none;width:100%;min-height:100vh;border-radius:0;border:none;page-break-after:always;
      background:radial-gradient(ellipse 70% 40% at 80% -10%, rgba(68,105,215,.16), transparent 60%),var(--panel);
      -webkit-print-color-adjust:exact;print-color-adjust:exact}
  }
</style></head><body>
${slidesHtml}
</body></html>`;
}

// ── main ─────────────────────────────────────────────────────────────────────
async function main() {
  const metrics = readJson(AI("metrics", "latest.json"));
  if (!metrics) {
    console.error(`[deck] ai-ceo/metrics/latest.json not found under ${REPO_ROOT}. Set AI_CEO_REPO_ROOT.`);
    process.exit(1);
  }
  const health = readJson(AI("metrics", "systems-health.json")) || { anomalies: [], systems: [], summary: {} };
  const cfg = readJson(AI("config.json")) || {};
  const org = readJson(AI("state", "org.json")) || {};
  const company = cfg.company || org.company || "Your Company";
  metrics._company = company;

  // history for the sparkline
  let history = [];
  try {
    history = fs
      .readdirSync(AI("metrics", "history"))
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => readJson(AI("metrics", "history", f)))
      .filter((j) => j?.northStar)
      .map((j) => ({ date: j.snapshotDate, conversations_30d: j.northStar.conversations_30d }));
  } catch {
    history = [{ date: metrics.snapshotDate, conversations_30d: metrics.northStar.conversations_30d }];
  }

  const experiments = {};
  for (const [k, v] of Object.entries(metrics.experiments || {})) if (k !== "source" && v && typeof v === "object") experiments[k] = v;

  const shipped = gitShipped(12);
  const week = isoWeek();

  // the one generated slide (Claude with deterministic fallback)
  const decisionsTail = readText(AI("state", "decisions.md")).split("\n").slice(0, 50).join("\n");
  const narrative = await generateNarrative({
    metrics: { northStar: metrics.northStar, reliableFunnel: metrics.reliableFunnel, supply: metrics.supply },
    health: { anomalies: health.anomalies, summary: health.summary },
    experiments,
    decisionsTail,
    shipped: shipped.slice(0, 8).map((s) => s.subject),
  });
  console.log(`[deck] narrative source: ${narrative.source}`);

  const slidesHtml = buildSlides({ week, metrics, health, experiments, shipped, history, narrative });
  const html = deckHtml({ week, slidesHtml, company });

  const outDir = path.join(__dirname, "..", "public", "decks");
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, `board-${week}.html`);
  fs.writeFileSync(htmlPath, html);
  console.log(`[deck] ✅ ${htmlPath}`);

  if (WANT_PDF) {
    try {
      const puppeteer = (await import("puppeteer")).default;
      const browser = await puppeteer.launch();
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });
      const pdfPath = path.join(outDir, `board-${week}.pdf`);
      await page.pdf({ path: pdfPath, format: "A4", landscape: true, printBackground: true });
      await browser.close();
      console.log(`[deck] ✅ ${pdfPath}`);
    } catch (e) {
      console.warn(`[deck] --pdf skipped: ${e.message || e}. Install puppeteer (npm i puppeteer) or open the HTML and print to PDF.`);
    }
  } else {
    console.log("[deck] tip: open the HTML and Cmd-P → Save as PDF, or run with --pdf.");
  }
}

main().catch((e) => {
  console.error("[deck] FATAL:", e);
  process.exit(1);
});
