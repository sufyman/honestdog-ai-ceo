# Agents

Each agent is a Markdown file: YAML frontmatter (`name`, `description`, a strict
tool allow-list, model tier) + a system-prompt body (mandate, how-it-thinks,
guardrails, output contract). This folder holds **redacted excerpts** of two of
them; the rest of the roster is described below.

| Agent | Reports to | Model | Owns | Can edit code? |
|---|---|---|---|---|
| [`ceo`](./ceo.md) | owner | Opus | Priorities, delegation, PR review, the daily/weekly cycle | no |
| `lead-organic-growth` | ceo | Opus | Top of funnel: traffic, indexed pages, rankings, backlinks | no |
| [`lead-conversion`](./lead-conversion.md) | ceo | Opus | Bottom of funnel: visitor → first conversation | no |
| `keyword-researcher` | lead-organic-growth | fast | Keyword/topic gaps with volume + intent | no |
| `content-strategist` | lead-organic-growth | fast | Turns opportunities into content-lambda payloads (dry-run first) | no |
| `technical-seo` | lead-organic-growth | fast | Indexation, crawlability, schema, internal links | no |
| `cro-analyst` | lead-conversion | fast | Funnel drop-off, segmentation, experiment design + measurement | no |
| `frontend-implementer` | shared pool | fast | Implements specs on worktree branches behind feature flags | **yes** |
| `qa-reviewer` | shared pool | fast | Adversarial review + CI gate before any human merge | no (read + run tests) |

Two principles:

- **Hiring is a pull request.** A new role is a new file in this folder, logged in
  the roster. The org chart is version-controlled.
- **Capability is scoped at the agent boundary.** Note the `Can edit code?` column:
  only one role can `Edit`, and even it cannot merge. The CEO and analysts hold
  *read-only* tools. This is how a fleet of autonomous agents stays safe — not by
  trusting them, but by not handing them the dangerous tools in the first place.
