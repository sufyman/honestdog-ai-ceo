# Architecture

The system has three layers: **the agent org** (reasoning + orchestration, Claude),
**the generation fleet** (bulk work, Gemini on AWS Lambda), and **the state**
(plain files + the product CMS as the source of truth).

```mermaid
flowchart TD
    subgraph human [Owner]
        H[Human: merges PRs · approves prod writes · owns the budget]
    end

    subgraph agents [Agent org — Claude subagents, plain .md files]
        CEO[ceo / Opus<br/>metrics → priorities → delegation → review]
        LOG[lead-organic-growth / Opus]
        LCV[lead-conversion / Opus]
        KW[keyword-researcher]
        CS[content-strategist]
        SEO[technical-seo]
        CRO[cro-analyst]
        FE[frontend-implementer]
        QA[qa-reviewer]
    end

    subgraph tools [Live systems via MCP / CLI — read-only for agents]
        CMS[(Product CMS)]
        GA[GA4 + Search Console]
        AH[Ahrefs]
        GH[GitHub]
    end

    subgraph fleet [Gemini generation fleet — AWS Lambda]
        BLOG[content engine<br/>grounded gen + AI review]
        BREED[breed/health generator]
        SOCIAL[social carousel engine]
        SYNC[breeder-sync orchestrator<br/>scrape + LLM dedup]
    end

    CEO -->|Task: brief + DoD| LOG
    CEO -->|Task: brief + DoD| LCV
    LOG --> KW & CS & SEO
    LCV --> CRO
    LOG & LCV -->|spec| FE --> QA -->|PR| GH
    GH -->|merge| H

    CEO -.reads.-> CMS & GA & AH
    LOG -.reads.-> GA & AH
    LCV -.reads.-> GA & CMS

    LOG -->|dryRun → review → run| BLOG & BREED & SOCIAL
    SYNC -->|writes via gated path| CMS
    BLOG & BREED -->|drafts| CMS
```

## Layer 1 — the agent org (Claude)

Every employee is a subagent defined in a Markdown file with YAML frontmatter:
a `name`, a `description` (when to invoke it), the **exact tool allow-list** it may
use, and the model tier. Leads run on the strongest model; specialists on a faster
one. The body of the file is the system prompt — its mandate, how it thinks, its
guardrails, and its output contract.

Two design choices do most of the work:

- **Hiring = writing a file.** A subagent holding the `Task` tool can spawn others.
  The CEO spawns leads; leads spawn specialists. Creating a role is a reviewed PR,
  so the org chart has the same audit trail as the code.
- **Tight tool allow-lists per role.** The CEO and analysts get *read-only*
  analytics + CMS tools. Only `frontend-implementer` can edit code. Only a human
  can merge or write to production. Capability is scoped at the agent boundary.

## Layer 2 — the generation fleet (Gemini on Lambda)

Bulk generation, translation and fact-checking run as ~20 self-contained AWS
Lambdas, each owning its own dependencies and deploy script. The agent tier never
free-writes long content in-session: it invokes a lambda in `dryRun` mode, reads
the structured report, and only then runs it for real. Model IDs are never
hardcoded — they're read from a single config file so "always use the latest model"
is one edit, not a grep-and-replace.

Two patterns from this layer are documented with real code:
[grounded generation + review](./patterns/grounded-generation.md) and
[LLM-as-tie-breaker dedup](./patterns/llm-dedup.md).

## Layer 3 — state

- **The north star lives in the product CMS**, not in an LLM's head. A deterministic
  script pulls it with prior-window deltas; analytics tools only *enrich* it. If a
  metric is missing the agent says so — it never invents a number.
- **Company memory is append-only files**: OKRs + guardbands, an immutable decision
  log, an experiment registry, the roster (who created whom, and each role's
  Definition of Done), and a token/€ budget ledger.

## The control loop

`snapshot → enrich → decide → delegate → execute → review → record`, run daily as a
slash command (`/ceo-standup`) and weekly as a heavier planning pass
(`/ceo-planning`) that rewrites the OKR scorecard and reviews the experiment ledger.
Because every step reads and writes plain files, any run is fully reconstructable
after the fact — which is also what makes graduating to higher autonomy safe.
