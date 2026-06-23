# HonestDog AI-CEO — an autonomous agent organization

> A sanitized case study of a production system that runs a real company's growth
> with a hierarchy of LLM agents. The product code and live data stay private;
> this repo documents the **architecture, the agent design, and the safety model**.

[HonestDog](https://honestdog.de) is a German dog-marketplace startup (SEO-first,
B2B cost-per-lead) that I build and operate. To run growth without a team, I built
an **AI operating company**: a CEO agent that reads the business metrics every day,
sets priorities, and delegates to a hierarchy of specialist agents that research,
write code, and ship — each behind explicit safety gates.

This is the system I point to for **Applied AI / Solutions Architect / Forward-Deployed
Engineer** conversations: it's not a demo, it's a multi-agent system making real
decisions against a real P&L, with the guardrails that make that survivable.

---

## The idea in one paragraph

The entire organization is **plain Markdown files, reviewed like code**. An "employee"
is a Claude subagent defined in a `.md` file. A subagent that holds the `Task` tool can
spawn other subagents — that is literally how the CEO and leads "hire". Adding a role is
a reviewed pull request. Claude does all the *reasoning, orchestration, coding and review*;
a fleet of Gemini-backed AWS Lambdas does the *bulk generation, translation and
fact-checking*. The agent tier never free-writes content in-session — it triggers a
lambda in `dryRun` mode, reviews the report, then runs it for real.

## Org chart

```
ceo (Opus) ── reads metrics, sets the week's priorities, delegates, reviews PRs, reports
 ├── lead-organic-growth (Opus)   top of funnel: traffic, indexed pages, rankings, backlinks
 │     ├── keyword-researcher          ├── technical-seo
 │     └── content-strategist          └── schema / internal-linking
 └── lead-conversion (Opus)        bottom of funnel: visitor → first buyer↔breeder contact
       └── cro-analyst
 (shared pool) frontend-implementer · qa-reviewer
```

A redacted copy of the two top-level agent prompts lives in [`agents/`](./agents).
The full design is in [`architecture.md`](./architecture.md).

## The daily loop

1. **Snapshot** — a deterministic script pulls the north-star metric (first
   buyer↔breeder conversations) from the CMS, with prior-window deltas. No LLM in
   this step: the number has to be trustworthy.
2. **Enrich** — the CEO agent fills the funnel / traffic / rankings blanks using
   read-only analytics tools wired in over **MCP** (Search Console, GA4, Ahrefs,
   the product DB).
3. **Decide** — it compares each metric to its OKR guardband, names the *single
   largest absolute opportunity* (biggest drop-off in users, not %), and delegates
   1–2 crisp briefs to the leads.
4. **Execute** — a lead spawns specialists to locate the problem, then hands
   `frontend-implementer` an exact spec. Code ships on a worktree branch →
   `qa-reviewer` gate → PR.
5. **Record** — every cycle appends to an immutable decision log and writes a
   scannable report. The owner can grasp the company's state in 30 seconds.

## Why it's interesting (for an Applied-AI reviewer)

- **A real agent hierarchy, not a toy.** Agents read metrics, make trade-offs,
  delegate, and review each other's code. The leverage rule ("name the one biggest
  thing, not ten small things") is encoded in the prompt.
- **Safety is designed in, not bolted on.** Autonomy is *earned across phases*
  (see below). The review gate, CI-green requirement and rollback path exist
  **before** any autonomy is granted.
- **Division of intelligence.** Expensive reasoning (Claude) is separated from
  cheap bulk work (Gemini Lambdas). The agent tier orchestrates; it doesn't grind.
- **Tool use over MCP.** Agents reach live business systems (analytics, CMS, AWS)
  through MCP servers — the same integration surface these roles build for customers.
- **Production LLM patterns** that survived contact with reality:
  - [`patterns/grounded-generation.md`](./patterns/grounded-generation.md) —
    grounded generation **then an AI review gate**, with source citations, before
    anything publishes.
  - [`patterns/llm-dedup.md`](./patterns/llm-dedup.md) — a cheap, temperature-0
    LLM as a tie-breaker for fuzzy record matching, with **hallucinated-ID
    rejection** so the model can never invent a match.

## The autonomy model

Full autonomy is the *destination*, not the default. Each capability graduates
only after the machinery to make it safe is proven.

| Action | Phase 0 | Phase 1 (current) | Phase 2 (full) |
|---|---|---|---|
| Read metrics; write analysis/reports | auto | auto | auto |
| Lambda `dryRun`; open a branch + PR | — | auto | auto |
| Merge product code to `main` | — | **human** | auto *iff* CI-green + reviewer ✓ + not hot-path |
| Production data writes | — | **human** (dry-run → report → apply) | allow-listed safe collections only |
| Deploy infra / spend money | — | **human** | human (always) |

**Hot-path denylist — never auto-merges, regardless of CI:** authentication,
payments/checkout, and the conversation-creation write path. Some changes are
never worth automating.

**Always-on guardrails:** a tool deny-list (no destructive ops), an **editorial
ethics filter** (the system refuses to generate buying/breeder content for
breeds where that would promote inhumane breeding), a "latest-model-only" rule
sourced from a single config file, and "the CMS has no undo, so every write is
dry-run → report → apply, where the report *is* the rollback spec."

## What's in this repo

| Path | What |
|---|---|
| [`architecture.md`](./architecture.md) | Full architecture + a Mermaid diagram of the hierarchy and tool wiring |
| [`agents/`](./agents) | Redacted copies of the CEO and a lead agent prompt + the roster |
| [`patterns/grounded-generation.md`](./patterns/grounded-generation.md) | Grounded-generate-then-review content pattern (real code) |
| [`patterns/llm-dedup.md`](./patterns/llm-dedup.md) | LLM-as-tie-breaker record matching (real code) |

## What's *not* here (on purpose)

This is a sanitized excerpt of a private production system. Removed: API keys and
tokens, customer/breeder data, exact revenue and conversion numbers, internal
endpoint IDs, and the product source. What remains — the architecture, the agent
prompts, the autonomy policy, and the two LLM patterns — is the transferable part.

---

*Built and operated solo by [Sufyan Osamah](https://sufyanosamah.com). MIT licensed.*
