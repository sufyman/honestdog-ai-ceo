# AI CEO

> Give any company an autonomous **AI C-suite**. Point it at your GitHub repo and website, and a CEO, CMO, CPO, COO, and CTO read your codebase, product, and market — then run alongside you: a live dashboard, a weekly board deck, and a C-suite you can chat with and convene on hard problems.

Self-hosted. Bring your own AI. Your code and keys never leave your machine.

```bash
npx ai-ceo --website yoursite.com --github you/your-repo
```

That's it. It clones your repo, reads your site, the C-suite analyzes everything, and you get a **grounded first board report + backlog** — opened in a local dashboard at http://localhost:4100.

---

## What the onboarding does

1. **Ingests** your repo (languages, dependencies, CI, tests, recent activity, GitHub stars/issues) and your website (positioning, SEO, structured data).
2. **Asks** a clarifying question and **proposes a north-star** metric.
3. The **C-suite reviews everything** — and the **CTO reads your actual code** to ground its findings.
4. Writes a **first board report**: a finding per domain (Marketing / Product / Operations / Technology) and a prioritized, owner-tagged backlog.

> Tried on the [Hono](https://hono.dev) framework, the CTO verified its "zero dependencies" claim against `package.json`, confirmed the `RegExpRouter` implementation, and caught a real "12kB vs 14kB" copy mismatch between the README and the site — unprompted.

## What you get (the dashboard)

| Surface | What it shows |
|---|---|
| **Boardroom** | Your north-star, signals, and trend at a glance |
| **Org** | The C-suite + their domains, with live health |
| **Chat** | Talk to any exec — grounded in your live data and code |
| **Roundtable** | Convene the whole C-suite on an issue → one decision you can save |
| **Report** | The board report + backlog |
| **Systems / Flags** | Health of your automated systems and what needs your approval |

Plus a one-click **weekly board deck** (`npm run deck` → portable HTML / PDF).

## Bring your own AI

Set `AI_CEO_PROVIDER` (and the matching key) — nothing requires a metered Anthropic key:

- **`claude`** *(default)* — the **Claude Agent SDK on your local Claude subscription**. Best quality, and the only mode where the CTO truly *reads* your code. No API key, no metered billing.
- **`openai`** — `OPENAI_API_KEY`. Context-fed (the repo/site are summarized into the prompt).
- **`gemini`** — `GEMINI_API_KEY`. Context-fed, on Google credits.

## Private by design

- The clone, the analysis, and your keys all stay **on your machine**.
- The agents are **read-only** by default — they observe and advise; they never edit your code or push anything.
- Self-host it 24/7 on your own always-on machine and reach it privately over Tailscale — see [HOSTING.md](./HOSTING.md).

## How it works

One **workspace** per company (`~/.ai-ceo/<company>/`): `config.json`, a generated `company-context.md`, the C-suite agent files, and the metrics/report/state the dashboard renders. Point `AI_CEO_HOME` at a workspace and the dashboard serves it. The agentic layer is provider-pluggable; the agent personas are plain markdown you can edit; the data is plain files you can read.

## Run from source

```bash
git clone <this-repo> && cd ai-ceo && npm install
npm run onboard -- --website yoursite.com --github you/repo   # onboarding
npm run dev                                                   # http://localhost:4100
```

Verify with `npm run typecheck` and `npm run lint`. (Don't run `npm run build` during development — `next dev` is the workflow.)

## License

[MIT](./LICENSE)

## Case study

This project began as the autonomous C-suite for a real startup. The original architecture write-up, redacted agent prompts, and production LLM patterns are in [`case-study/`](case-study/).
