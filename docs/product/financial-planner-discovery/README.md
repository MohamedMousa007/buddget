# Financial planner discovery

Research and design package for rebuilding onboarding and the Budget Builder as a financial-planning system. Owner brief: 2026-12-01. This phase changes nothing under `src/` and applies no migration (see `DECISIONS.md`, S5).

Branch `claude/buddget-financial-planning-arch-d0a0d2`, worktree `.claude/worktrees/buddgy-qa-campaign-plan-833337`.

## Task graph

| Id | Work | Model | Depends on | Output | Status |
|---|---|---|---|---|---|
| A1 | Code audit: first launch, onboarding, accounts, income, SMS and push, persistence, sync | Sonnet | none | `audit/01-onboarding.md` | pending |
| A2 | Code audit: builder, question graph, situation AI, engine, review, categories, market data, Buddgy memory; extract v5 decisions | Sonnet | none | `audit/02-builder-engine-ai.md` | pending |
| R1 | Financial-planning methodology and order of operations | Sonnet | none | `research/01-financial-planning.md` | pending |
| R2 | Behaviour, education, motivation, onboarding case studies | Sonnet | none | `research/02-behaviour-education.md` | pending |
| R3 | Egypt market data and household practice | Sonnet | none | `research/03-egypt-market.md` | pending |
| R4 | Law, platform policy, privacy | Sonnet | none | `research/04-law-platform-privacy.md` | pending |
| E1 | Engine specification and method comparison | Opus | A2, R1 | `spec/08-planning-engine.md` | pending |
| L1 | Lead synthesis: vision, methodology, intake checklist, data and memory, questionnaire, AI, market data, journey | Fable | A1, A2, R1-R4 | `01`-`15` in this folder | pending |
| P1 | Simulation: engine prototype, synthetic personas, self-check | Fable | E1 | `simulation/` | pending |
| M1 | Journey mockups (before and after) | Fable | L1, P1 | `mockups/`, artifact | pending |
| X1 | Adversarial review | Opus + council | E1, P1, L1 | `16-adversarial-review.md` | pending |

## Rules for every agent

- Read `DECISIONS.md` first. Write only your own output file. No installs, type-checks, tests, dev servers or git commands.
- Research: every claim carries a URL, the date you fetched it and a short supporting quote (under 15 words). Mark each row `fetched` or `recalled`. Prices, tariffs, rates and policies must be fetched, never recalled. Never invent a source.
- Synthetic data only. No real user's records in any file.

## Resume

If this session restarts, read this table, `DECISIONS.md`, and the files that exist, then continue from the first row not marked done.
