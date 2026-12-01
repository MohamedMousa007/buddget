# Financial planner discovery

Research and design package for rebuilding onboarding and the Budget Builder as a financial-planning system. Owner brief: 2026-12-01. **This phase changes nothing under `src/` and applies no migration** (`DECISIONS.md`, S5). Implementation starts only after the owner approves the direction.

Branch `claude/buddget-financial-planning-arch-d0a0d2`.

## Start here

Read in this order. Each step says what to take from it; when two documents differ, `DECISIONS.md` governs, then `21-adopted-changes.md`, then the numbered documents.

1. `00-owner-brief.md`: the brief, unedited.
2. `DECISIONS.md`: what the owner settled (S1-S9), what the lead proposed (D1-D21), what the owner adopted on 2026-12-01 (D22-D33, with clarifications K1-K8), two product choices with their values (D34, D35), and what is still open (O1, O5, O7, O8).
3. `21-adopted-changes.md`: the single list of rulings (A1-A13), engine and intake fixes (B1-B13) and document changes (C) that every document now follows.
4. `20-council-verdicts.md` and `19-validation-report.md`: the evidence behind those rulings. Read 19 section 1 and section 5.
5. `18-review-and-rulings.md` (part 4 is the status after validation) and `17-adversarial-review-engine.md`: what the earlier reviews found and what was done.
6. The simulation: https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv (shared by link; version 3, the rebuilt interface), and `16-simulation.md` for what to try. The prototype now implements the adopted rulings; `simulation/CHANGES.md` lists every row with its status and test, and `simulation/UI_NOTES.md` lists the screens of the page, which was rebuilt for beginners. The link is to the page as last published and may not show the rebuilt version.
7. `CONSISTENCY.md`: every edit made to bring the package into agreement, and the contradictions that could not be resolved.

## The package

| # | Document | Brief deliverable |
|---|---|---|
| 01 | `01-vision-and-principles.md` | 1 Product vision and principles |
| 02 | `02-research-dossier.md` + `research/01` to `04` | 2 Research dossier and evidence registers |
| 03 | `03-planning-methodology.md` | 3 Financial-planning methodology |
| 04 | `04-intake-checklist.md` | 4 Financial intake checklist |
| 05 | `05-onboarding-vs-builder.md` | 5 Onboarding versus Budget Builder |
| 06 | `06-data-and-memory-architecture.md` | 6 Data and memory architecture |
| 07 | `07-questionnaire-spec.md` | 7 Dynamic questionnaire |
| 08 | `08-planning-engine.md` | 8 Deterministic planning engine |
| 09 | `09-currency-and-market-data.md` | 9 Currency and market data |
| 10 | `10-ai-architecture.md` | 10 Buddgy AI architecture |
| 11 | `11-education-and-motivation.md` | 11 Educational and motivational strategy |
| 12 | `12-journey-and-mockups.md` + the simulation page | 12 UX journey and mockups |
| 13 | `13-technical-blueprint.md` | 13 Technical implementation blueprint |
| 14 | `14-traceability-matrix.md` | 14 Finding-to-solution traceability |
| 15 | `15-roadmap.md` | 15 Implementation roadmap |
| 16 | `16-simulation.md` + `simulation/` | 16 Proof of concept and simulation |
| 17 | `17-adversarial-review-engine.md` | Independent challenge of the engine |
| 18 | `18-review-and-rulings.md` | Council verdict, what changed after review, the lead's rulings on every open point, and (part 4) the status after validation and the second council |
| 19 | `19-validation-report.md` | Independent validation of the frozen package: determinism, accuracy against people, market values, coverage of the brief. Report only |
| 20 | `20-council-verdicts.md` | Three councils: the eight pending decisions; keeping market values current; and transcript edits, Arabic and countries (D36 to D38) |
| 21 | `21-adopted-changes.md` | What the owner adopted on 2026-12-01: rulings A1 to A13, fixes B1 to B13, document and interface instructions |
| 22 | `22-design-review.md` | Design review of the journey: making it fun, clear and educational inside the design system; where existing pickers apply; new components for approval |
| 23 | `23-legal-and-arabic-review-pack.md` | For the lawyer and the native Arabic writer: 14 legal questions, every held text with a proposed Arabic wording to correct, a 63-term glossary |
| | `research/05-country-values.md` | Live two-source exchange rates for 142 currencies, values for Saudi Arabia, UAE, Kuwait and the United States, and the two Egypt sources of open item O8 |
| | `CONSISTENCY.md` | Every edit made to reconcile the package, and the contradictions left |
| | `DECISIONS.md` | The decision log: S1-S9, D1-D35, clarifications and rulings K1-K8, open items O1-O8 |
| | `audit/00` to `02` | Findings from the brief; code audits of onboarding and of the builder, engine and AI |

## Who did what

| Work | Model | Output |
|---|---|---|
| Lead: strategy, architecture, engine prototype (brought into line with documents 20 and 21 in a later engine round), simulation, synthesis documents 01, 03, 05-08, 10, 12, 13, 15, 16, 18 | Fable 5 | |
| Code audits, read only | Sonnet | `audit/01`, `audit/02` |
| Research: planning method; behaviour and education; Egypt market; law and platform policy | Sonnet | `research/01` to `04` |
| Drafts to the lead's decisions: 04, 09, 11, 14 | Sonnet, reviewed by the lead; reconciled with the adopted decisions on 2026-12-01 | |
| Independent validation (28 runs, recalculation, determinism audit, coverage audit) | Sonnet agents and Opus | `19`, `simulation/validation/` |
| Second council on pending decisions and market values | Council skill | `20` |
| Independent engine review | Opus | `17` |
| Council (Skeptic and Critic on Opus, Pragmatist on Sonnet, Architect is the lead) | Council skill | `18` |
| Citation spot-check | web fetch | `02`, section 2 |

## Checks

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

```bash
node docs/product/financial-planner-discovery/simulation/smoke.mjs
```

Current totals (from `simulation/CHANGES.md`): the first passes 29,360 checks in 101 named tests, including a 300-profile seeded property test run in all three versions of the month; the second runs 50,204 renders (every screen for every person, an 18,000-step random walk that types into fields, and 199 questions answered through their own fields, 66 bad values refused) with no crash, no broken value and no dead control. The lead reran both on 2026-12-01 and walked the page in a browser (typed answers, a refused answer, phone width, dark theme).

## Limits the reader should know

- The owner's own testing report and screenshots were not supplied. Findings are taken from the brief's wording and from the 2026-12-01 QA campaign; no screenshot is described anywhere.
- The code audits are from reading source. Nothing was run against the app. "Before" screenshots of today's app were not taken; they need signed-in browser runs on the dev site, done only on the owner's word.
- About half of the Egyptian price topics could be verified from pages opened on the day; the rest are marked unverified and carry no number. Legal research is partial and is not legal advice. Official tariffs are held for later and are not plan inputs in the first version.
- The simulation's people are invented. The model's reading of their descriptions is a recorded output; everything after it is computed live. The prototype follows the adopted decisions; the specification in `08` governs where they differ, except for the nineteen points the specification left open, which were decided during implementation and are listed in `simulation/CHANGES.md` (`08` section 4.2). Passing its own checks does not make the prototype right: the first prototype passed its suite while wrong for two of eight validation people.
- The validation (document 19) found the engine's arithmetic sound and the steps before it not yet accurate enough for users. Several items need a person: a lawyer, a local debt adviser, a native Arabic financial writer and an approver of slow market values (`18`, part 4).
- The replay of the eight validation people with the new questions answered used answers written by the engine's author from each person's truth file, not by an independent player. On saved inputs only one of eight (v8) gets a verdict and none a wrong one; the rest stop at "needs information". It should be repeated by someone else (`simulation/CHANGES.md`).
- The table of shared ranges starts empty; nothing is shown from it until a range is verified (K7). Two product values are proposals the owner can change: the minimum group size of 30 and the 1%-of-income rule for "Prices updated" (D34, D35).
- Rows `simulation/CHANGES.md` marks partly done or not done: A2 (a duplicate split across a sentence and a later answer), A11 (no approval queue), A12 and A13 (outside the engine), and one-off events nobody mentions (B10).
