# 15. Implementation roadmap

Status: proposal for owner approval. No work below starts before that approval (DECISIONS S5).

## 1. Shape

Contracts first, then parallel build behind a flag, then the journey on top. The order is set by what blocks what, not by what is visible first.

```
 W0 contracts ──┬── W1 data model ──┬── W3 profile + write path ──┬── W6 questionnaire + onboarding ──┐
                │                   │                             │                                   │
                ├── W2 engine ──────┼─────────────────────────────┼── W7 builder + review ───────────┤── W10 integration, QA, release
                │                   │                             │                                   │
                ├── W4 market data ─┘                             ├── W8 Buddgy tools + explain ─────┤
                │                                                 │                                   │
                └── W5 intake (extraction, cards, voice) ─────────┴── W9 permissions + consent ──────┘
```

## 2. Workstreams

| # | Workstream | Delivers | Depends on | Risk | Model | Tests |
|---|---|---|---|---|---|---|
| W0 | Shared contracts | TypeScript types for profile, fact, snapshot, plan, trace, candidate, proposal; the fact registry skeleton; the category library; policy file; file ownership map | Approval of this package | Low | Fable (lead) | Type-check only |
| W1 | Data model | Migrations M1 to M5, types regenerated, sync wiring, backfill M6 written and dry-run on a copy | W0 | High: live database, sync | Opus | Mandatory: migration, RLS, sync on two devices |
| W2 | Engine v3 | `planner/money`, `schedule`, `normalize`, `allocate`, `cashflow`, `debts`, outlooks, readiness, with the simulation's checks ported and every review finding from document 17 closed | W0 | High: financial correctness | Opus, reviewed by a second Opus pass and the council | Mandatory: unit and property tests |
| W3 | Profile and write path | `profileSnapshot`, `confirmFacts`, registry complete, review dates, legacy mapping | W0, W1 | High: single source of truth | Opus | Mandatory: integration |
| W4 | Market data | Tables, snapshot builder, admin entry screen, calculators, registry rows from research 03 | W0, W1 | Medium | Sonnet | Unit for calculators; integration for the snapshot job |
| W5 | Intake | Extraction route and schema, validators, resolution, golden set in two languages, voice on the description screen | W0 | High: trust | Opus for schema, validators and evaluation; Sonnet for route and UI | Mandatory: golden-set evaluation gate |
| W6 | Questionnaire and onboarding | Open-question registry, the eight onboarding screens, navigation and resume rules | W2, W3 | Medium | Sonnet; Opus for navigation and resume | Targeted Playwright: resume, back, double tap |
| W7 | Builder and review | Checklist, questions, plan review, line sheet with sources, scenarios, pay-date view, category library, manual mode on the same engine | W2, W3, W4 | Medium | Sonnet | Playwright journey; mockup approval first for each screen |
| W8 | Buddgy | Profile digest, four tools, typed changes, templated explanations in both languages, number guard | W2, W3 | Medium | Sonnet; Opus for the number guard | Unit; chat evaluation set |
| W9 | Permissions and consent | AI consent, SMS disclosure, reminder switches, settings to withdraw each, web deletion page | W5, W6 | Medium: store review | Sonnet | Native device checks |
| W10 | Integration and release | Shadow mode, flag rollout, removal list, store declarations, native builds | All | High | Fable (lead), Opus for the release review | Full suite on the owner's word; cloud QA runner |

Parallel waves, two local sessions at a time as the laptop rule requires: wave A is W1 and W2; wave B is W3 and W4; wave C is W5 and W6; wave D is W7 and W8; then W9 and W10. Each session owns the files in its row and no others; the ownership map from W0 is the referee. Shared types change only through the lead.

## 3. Order of user-visible value

| Release | The user gets | Flag |
|---|---|---|
| R1 | Nothing visible. Engine v3 in shadow beside v2; data model and backfill live | Staff |
| R2 | The checklist and the new plan review on the existing data, with sources and the three versions; pay dates | Staff, then new accounts |
| R3 | The new onboarding; open questions instead of the Studio graph; category library; manual mode on the new engine | New accounts |
| R4 | Talk or type, with cards; voice on the description screen | After the golden-set gate and the legal prerequisites |
| R5 | Buddgy on the same profile; typed changes; explanations from the trace | |
| R6 | Old paths removed | After one full release cycle |

R2 comes before the new onboarding on purpose: it proves the engine on real profiles and gives existing testers the honest review first, and it does not depend on any legal prerequisite.

## 4. Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Apple treats the planner as "money management" needing a licensed institution | Medium | Release blocked on iOS | Organisation account, positioning as tracking and planning information, review notes, legal view before R3 |
| Egypt data-protection licence and cross-border permit | High that work is needed | Legal exposure | Lawyer engaged before R4; the description feature waits for it |
| Extraction puts a wrong number in a record | Medium | Trust | Amount-in-quote check, read-back, nothing saved before confirmation, golden-set gate, edit and reject logged |
| Users confirm numbers that are wrong | High | A confident wrong plan | "Confirmed" is not called "accurate"; the observed class from transactions; estimates replaced over time; month-close comparison |
| Engine v3 disagrees with v2 on real profiles in ways users dislike | Medium | Confusion at switch | Shadow mode with diffs; the review explains each line; existing plan stays until the user accepts the new one |
| Market tables go stale | High without an owner | Wrong estimates | Named reviewer, review dates, stale label, calculators only where an official price exists |
| Old native builds write the old answer bag | Certain for a while | Data drift | Additive schema, both paths under the flag, minimum-version gate before removal |
| Scope | High | Late | The release order above; each release is useful alone |
| Arabic copy quality | Medium | The product reads as translated | Native writer from W0; copy tables, not strings in code |

## 5. What is deliberately later

Gross-to-net pay; flat-rate loan arithmetic beyond asking which it is; district-level rent data; investment planning of any kind; shared household plans across two accounts; countries beyond Egypt (the registry and engine are ready, the tables are not); automatic matching of transactions to plan lines beyond what exists; consented Egyptian case studies.

## 6. First week after approval

1. W0: freeze the contracts; the lead writes the ownership map.
2. Port `simulation/check.mjs` into the repository's test runner as failing tests.
3. Open the legal and store prerequisites (document 13, section 11) in parallel; they have the longest lead time.
4. Name the market-table reviewer and the Arabic writer.
5. Start wave A.
