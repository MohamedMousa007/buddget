# Financial planner discovery

Research and design package for the Budget Builder as a financial-planning system (it began as a rebuild of onboarding and the builder; since 2026-12-03 onboarding is the app's separate guided tour, see below). Owner brief: 2026-12-01. **This phase changes nothing under `src/` and applies no migration** (`DECISIONS.md`, S5). Implementation starts only after the owner approves the direction.

Branch `claude/buddget-financial-planning-arch-d0a0d2`.

## Start here

Read in this order. Each step says what to take from it; when two documents differ, `DECISIONS.md` governs, then `21-adopted-changes.md`, then the numbered documents.

1. `00-owner-brief.md`: the brief, unedited.
2. `DECISIONS.md`: what the owner settled (S1-S9), what the lead proposed (D1-D21), what the owner adopted on 2026-12-01 (D22-D33, with clarifications K1-K8), two product choices with their values (D34, D35), the three councils' rulings (D36 to D39), the credit-card ruling (D40), the onboarding change (D41), and what is still open (O5, O7, O8; O1 is closed as a gate).
3. `24-builder-on-new-onboarding.md`: the newest owner instruction (2026-12-03, D41). The planner no longer designs onboarding; the builder starts from the Budget page's empty state, reads what the app's guided tour recorded, asks only what is missing and starts from scratch when there is no data. It supersedes the onboarding parts of documents 04, 05, 07, 12, 15, 22 and of earlier decisions.
4. `21-adopted-changes.md`: the single list of rulings (A1-A13), engine and intake fixes (B1-B13) and document changes (C) that every document now follows.
5. `20-council-verdicts.md` and `19-validation-report.md`: the evidence behind those rulings. Read 19 section 1 and section 5.
6. `18-review-and-rulings.md` (part 4 is the status after validation) and `17-adversarial-review-engine.md`: what the earlier reviews found and what was done.
7. The simulation, two pages: the app mockup (the journey as it would look in the app, with a person chooser and "Start empty"): https://claude.ai/artifact/CMdEfrxVDEGLnt7bCUkRJk, and the reviewer lab (the same journey beside a reviewer panel): https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv. `16-simulation.md` says how to run them and what to try. The prototype implements the adopted rulings and D36 to D40; `simulation/CHANGES.md` lists every row with its status and test, `simulation/PLAN_SHAPE.md` the plan object, and `simulation/UI_NOTES.md` the screens. The links show the pages as last published and may lag the folder.
8. `CONSISTENCY.md`: every edit made to bring the package into agreement, and the contradictions that could not be resolved.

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
| 20 | `20-council-verdicts.md` | Five councils: the eight pending decisions; keeping market values current; transcript edits, Arabic and countries (D36 to D38); varying income (D39); and the thirty findings without the owner's report (O1) |
| 21 | `21-adopted-changes.md` | What the owner adopted on 2026-12-01: rulings A1 to A13, fixes B1 to B13, document and interface instructions |
| 22 | `22-design-review.md` | Design review of the journey: making it fun, clear and educational inside the design system; where existing pickers apply; new components for approval |
| 23 | `23-legal-and-arabic-review-pack.md` | For the lawyer and the native Arabic writer: 14 legal questions, every held text with a proposed Arabic wording to correct, a 63-term glossary |
| 24 | `24-builder-on-new-onboarding.md` | The budget builder on top of the app's new guided tour: what changed, the contract (what the builder receives), the "already known" rules and four starts, what is removed, conflicts for the onboarding session, owner decisions, plan (D41) |
| | `research/06-saudi-verification.md` | The second check of Saudi Arabia's values: inflation, weekend and peg confirmed; saving rates and local gold not verified |
| | `research/05-country-values.md` | Live two-source exchange rates (142 passed the check; 141 are held in the prototype), values for Saudi Arabia, UAE, Kuwait and the United States, and the two Egypt sources of open item O8 |
| | `CONSISTENCY.md` | Every edit made to reconcile the package, and the contradictions left |
| | `DECISIONS.md` | The decision log: S1-S9, D1-D41, clarifications and rulings K1-K8, open items O1-O8 |
| | `audit/00` to `02` | Findings from the brief; code audits of onboarding and of the builder, engine and AI |

## Change of 2026-12-03: onboarding moved out of this package

The owner replaced the planner's onboarding with a separate guided tour (the onboarding branch, `docs/product/onboarding-v2/BUILD_PLAN_V5.md`) and asked that the builder continue from what the tour recorded, while still starting from scratch when there is no data (`DECISIONS.md` D41, `24-builder-on-new-onboarding.md`). The onboarding screens and journey, the planner's own SMS and reminders step, stage C's "new onboarding" and `profile_facts` as the stage B store are superseded; the engine, the questions (now the gap and from-scratch path), the review, pay dates, cards, countries and Arabic stay. Documents 04, 05, 07, 12, 15, 06, 13, 22, 11 and 14 carry a dated note; historical records (00, 17 to 20) are not edited. The prototype in `simulation/` is being changed by another agent and still shows the old onboarding chapters until then. `CONSISTENCY.md` section 9 lists what is left contradictory.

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

Current totals (both rerun on 2026-12-02 from `simulation/`): `node check.mjs` passes 40,326 checks (8 personas x 3 stages x 3 versions of the month, 162 named tests, including a 300-profile seeded property test); `node smoke.mjs` runs 26,170 renders in all, with an 11,006-render sweep, a 6,300-step random walk, 214 questions answered through their own fields (74 bad values refused), 365 Ask Buddgy answers checked figure by figure, 1,272 Arabic renders and 558 pages of the app mockup, with no crash, no broken value and no dead control. The engine is frozen after Round 12 of `CHANGES.md`.

## Limits the reader should know

- The owner's own testing report and screenshots were not supplied. Findings are taken from the brief's wording and from the 2026-12-01 QA campaign; no screenshot is described anywhere.
- The code audits are from reading source. Nothing was run against the app. "Before" screenshots of today's app were not taken; they need signed-in browser runs on the dev site, done only on the owner's word.
- About half of the Egyptian price topics could be verified from pages opened on the day; the rest are marked unverified and carry no number. Legal research is partial and is not legal advice. Official tariffs are held for later and are not plan inputs in the first version.
- The simulation's people are invented. The model's reading of their descriptions is a recorded output; everything after it is computed live. The prototype follows the adopted decisions; the specification in `08` governs where they differ, except for the nineteen points the specification left open, which were decided during implementation and are listed in `simulation/CHANGES.md` (`08` section 4.2). Passing its own checks does not make the prototype right: the first prototype passed its suite while wrong for two of eight validation people.
- The validation (document 19) found the engine's arithmetic sound and the steps before it not yet accurate enough for users. Several items need a person: a lawyer, a local debt adviser, a native Arabic financial writer and an approver of slow market values (`18`, part 4).
- The replay of the eight validation people with the new questions answered used answers written by the engine's author from each person's truth file, not by an independent player. On saved inputs only one of eight (v8) gets a verdict and none a wrong one; the rest stop at "needs information". It should be repeated by someone else (`simulation/CHANGES.md`).
- The table of shared ranges starts empty; nothing is shown from it until a range is verified (K7). Two product values are proposals the owner can change: the minimum group size of 30 and the 1%-of-income rule for "Prices updated" (D34, D35).
- Rows `simulation/CHANGES.md` marks partly done or not done: A2 (a duplicate split across a sentence and a later answer), A11 (no approval queue), A12 and A13 (outside the engine), and one-off events nobody mentions (B10).

## Validation history

Independent testers and graders, compared with a counsellor's answer for each person (details and an honest reading in `16-simulation.md`; the gap is the difference from the counsellor as a share of the counsellor's income, and the sets of people differ from row to row).

| Run | People | Verdict same as the counsellor | Mean gap | Worst gap |
|---|---|---|---|---|
| Frozen package | 8 | 6 of 8 | 67.3% | 255.4% |
| n1 | 8 | 7 of 8 | 27.2% | 71.7% |
| n2 | 11 | 11 of 11 | 30.5% | 153.6% |
| n4 | 11 | 10 of 11 | 20.3% | 107.1% |
| n5 | 11 | 10 of 11 | 17.3% | 107.1% |
| n6 | 5 | 3 of 5 | 3.4% | 14.25% |

## What is done, and what is open (2026-12-02)

**Done:** the research and design documents 01 to 23; the engine and the two pages, including any plan currency with per-currency decimals, country packs and "no local prices held", varying income on the usual month with the lean month (D39), credit cards as a way to pay (D40), several payments of one cost, deterministic re-reading of edited words (D36), an Arabic draft (D37), the legal and Arabic review pack (23); O1 closed as a gate; the engine frozen after Round 12.

**Open:**
- O5, a lawyer, and O7, the local debt-practice reviewer: owner and outside people; `23-legal-and-arabic-review-pack.md` is the hand-off.
- O8: the person who approves slow values and the native Arabic financial writer are still to be named; the IMF monthly series and the gold source are settled (`09`, section 13).
- An independent rerun after Round 12: the "Another payment" fix (N6-1) and the card fixes have been checked only by the engine's own tests; remaining known faults are listed in `16-simulation.md`.
- Rows `CHANGES.md` marks partly or not done (the last bullet under "Limits the reader should know" above); the shared-range table is empty (K7).
- Two production pull requests are open and unmerged, listed as context only: #130 (credit card money logic in the live app) and #131 (SMS queue audit). This package changes nothing under `src/` (S5).
- Disagreements between sources that were not resolved are in `CONSISTENCY.md`, section 8.

