# 15. Implementation roadmap

Status: proposal for owner approval. No work below starts before that approval (DECISIONS S5). **Updated 2026-12-03 (D41, document 24):** onboarding is no longer a planner deliverable; see section 8 for the dependency on the onboarding branch.

## 0. Staged approval (revised after the council, decisions D16, D23 and D33)

The council's Skeptic and Pragmatist both held that the whole programme below is more than one owner and 60 testers (no source for the number 60 is held in this package) should commit to at once, and that nothing yet shows the builder's architecture is what holds users back. The recommendation, adopted by the owner on 2026-12-01 (O3 resolved), is therefore three stages, each with its own go-ahead. The workstreams in section 2 are unchanged; what changes is how many are approved now, and three amendments from the second council (document 20):

1. **Duplicate-free writing moves into stage A** and is **stage B's exit gate** over real records (D23). All three voices overruled the lead: fixing duplicate records comes first, not last. Stage B cannot pass until one income is counted once over real records.
2. **The validation harness is the release gate for every stage** (D33): independent people with a truth table and a counsellor's answer, fresh runs, an independent recalculation (document 19). Every finding of document 19 section 5 is a failing acceptance test that blocks its stage (document 14, Theme 15).
3. **A read-only run of the new engine over all testers' real records comes before stage B** (D33): no screens, no model, no migration. It also shows how many duplicates the records already hold.

| Stage | Scope | Workstreams | New tables | Ends with |
|---|---|---|---|---|
| **A. Honest fixes on today's builder** | Delete the AI amount nudge (`build` refinement) and the `adjust` ability to set a stated bill. Show the engine's own reasons and risks, which are generated and never displayed. Let a plan over income be accepted, labelled as a shortfall plan. Add rate, rate type, standing and expected-by to debts. Create records when the user confirms an answer, not at build. **A "same as this one?" card before any new record is written, so one thing is recorded once (D23)** | Small, on existing files | None (columns on `debts`) | Shipped to testers; the harness passes the stage A criteria |
| **Before B** | The read-only run of engine v3 over real tester records (above) | W0, a read-only adapter | None | Its result is read before stage B starts |
| **B. Engine v3 and the new review** | Engine v3 in `src/lib/planner`, behind a flag, fed by an adapter over the app's own records plus `financialProfile.budgetProfile` (D41; `profile_facts` is deferred). Shadow run beside v2 on tester profiles, differences logged. Then the new review: status headline, sources per line, three versions, pay dates, shortfall mode (needs and essential known costs first, then the user's own ranking of everything else that is owed, no engine-chosen order, K3; a dated legal-risk payment funded before lifestyle, K6), suggested trims the user accepts, "prices updated", the evidence classes with observed data from existing transactions, the checklist | W0 (contracts), W2 (engine), the review half of W7, an adapter instead of W1 and W3 | None | **Exit gate: no income, debt or bill counted twice over the testers' real records.** Then a two-week read with testers: do they accept a plan, keep it, and correct it? Go or no-go on stage C. The harness must pass |
| **C. One profile, new journey, description and voice** | open questions replacing the Studio graph; the category library; global values by snapshot (held tariffs and calculators are not plan inputs, D29); description and voice; Buddgy on the same profile | W1, W3, W4, W5, W6, the rest of W7, W8, W9, W10 | All | Per feature, each behind the flag; the harness passes. The description and voice path does not start until matching, schedule checking and number-word parsing pass the harness |

Stage B's testers are not low-literacy or in debt (council 1, Critic), so their evidence cannot settle stage C alone. The Skeptic's premise, that no usage data shows the builder's architecture is the bottleneck, is unanswered by this package; the read-only run and the two-week read are the response.

Start in week one whatever is approved, because they are slow, cost no engineering time, and one of them may already apply to the live app (open items O5, O6): the Apple organisation and positioning question; the Egyptian data-protection questions (the owner engages a lawyer now, O5); the AI providers' data terms; a local debt-practice reviewer for the shortfall wording, the legal-risk flag and the ranking screen (O7); a named approver for slow global values (about ten approvals a year, D32); a native Arabic financial writer; confirming the two unverified market facts (O8).

Risk of staging, stated by the Skeptic against their own recommendation: the adapter in stage B keeps the old answer bag and five disagreeing stores alive, and may become permanent. Stage C exists to remove them; the two-week read is a decision point, not a place to stop by default.

## 1. Shape of the full programme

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
| W2 | Engine v3 | `planner/money`, `schedule`, `normalize`, `allocate`, `cashflow`, `debts`, outlooks, readiness, with the simulation's checks ported (101 named tests, `simulation/CHANGES.md`) and every review finding from document 17 closed; the nineteen decisions in document 08 section 4.2 and rulings K5 to K8 written as tests | W0 | High: financial correctness | Opus, reviewed by a second Opus pass and the council | Mandatory: unit and property tests |
| W3 | Profile and write path | `profileSnapshot`, `confirmFacts`, registry complete, review dates, legacy mapping | W0, W1 | High: single source of truth | Opus | Mandatory: integration |
| W4 | Market data | Snapshot builder with the feed guards, immutable daily cut, approval-only screen for slow values, shared ranges when verified (the table starts empty and nothing is shown until a range is verified, K7; app totals only from groups of at least 30, D34), the "prices updated" notice with its materiality rule (D35), registry rows from research 03. **Not in the first version: tariff tables and calculators as plan inputs (D29)** | W0, W1 | Medium | Sonnet | Unit for the guards and the cut; integration for the snapshot job |
| W5 | Intake | Extraction route and schema, validators, resolution, golden set in two languages, voice on the description screen | W0 | High: trust | Opus for schema, validators and evaluation; Sonnet for route and UI | Mandatory: golden-set evaluation gate |
| W6 | Questionnaire | Open-question registry (with the already-known rules of document 07, section 3.0), navigation and resume rules for the builder; the onboarding screens are out of scope (D41) | W2, W3 | Medium | Sonnet; Opus for navigation and resume | Targeted Playwright: resume, back, double tap |
| W7 | Builder and review | Checklist, questions, plan review, line sheet with sources, scenarios, pay-date view, category library, manual mode on the same engine | W2, W3, W4 | Medium | Sonnet | Playwright journey; mockup approval first for each screen |
| W8 | Buddgy | Profile digest, four tools, typed changes, templated explanations in both languages, number guard | W2, W3 | Medium | Sonnet; Opus for the number guard | Unit; chat evaluation set |
| W9 | Permissions and consent | AI consent, SMS disclosure, reminder switches, settings to withdraw each, web deletion page | W5, W6 | Medium: store review | Sonnet | Native device checks |
| W10 | Integration and release | Shadow mode, flag rollout, removal list, store declarations, native builds | All | High | Fable (lead), Opus for the release review | Full suite on the owner's word; cloud QA runner; **the validation harness as a gate for every stage (D33)** |

Parallel waves, two local sessions at a time as the laptop rule requires: wave A is W1 and W2; wave B is W3 and W4; wave C is W5 and W6; wave D is W7 and W8; then W9 and W10. Each session owns the files in its row and no others; the ownership map from W0 is the referee. Shared types change only through the lead.

## 3. Order of user-visible value

| Release | The user gets | Flag |
|---|---|---|
| R0 | Stage A's honest fixes, including the "same as this one?" card; then the read-only run over real tester records | Testers |
| R1 | Nothing visible. Engine v3 in shadow beside v2; data model and backfill live | Staff |
| R2 | The checklist and the new plan review on the existing data, with sources and the three versions; pay dates | Staff, then new accounts |
| R3 | Open questions instead of the Studio graph (reading the tour's records); category library; manual mode on the new engine | New accounts |
| R4 | Talk or type, with cards; voice on the description screen | After the golden-set gate and the legal prerequisites |
| R5 | Buddgy on the same profile; typed changes; explanations from the trace | |
| R6 | Old paths removed | After one full release cycle |

R2 comes before the builder's questions on purpose: it proves the engine on real profiles and gives existing testers the honest review first, and it does not depend on any legal prerequisite.

## 4. Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Apple treats the planner as "money management" needing a licensed institution | Medium | Release blocked on iOS | Organisation account, positioning as tracking and planning information, review notes, legal view before R3 |
| Egypt data-protection licence and cross-border permit | High that work is needed | Legal exposure | Lawyer engaged before R4; the description feature waits for it |
| Extraction puts a wrong number in a record | Medium | Trust | Amount-in-quote check, read-back, nothing saved before confirmation, golden-set gate, edit and reject logged |
| Users confirm numbers that are wrong | High | A confident wrong plan | "Confirmed" is not called "accurate"; the observed class from transactions; estimates replaced over time; month-close comparison |
| Engine v3 disagrees with v2 on real profiles in ways users dislike | Medium | Confusion at switch | Shadow mode with diffs; the review explains each line; existing plan stays until the user accepts the new one |
| Global values go stale or a feed freezes | High without an owner | Wrong conversions | Feed guards, immutable daily snapshots, stale labels, a named approver for slow values; tariffs are not plan inputs in the first version (D29) |
| Something said twice is counted twice | Certain until fixed (document 19) | A household that is short is shown money left over | The "same as this one?" card in stage A; stage B's exit gate over real records; the validation harness |
| Old native builds write the old answer bag | Certain for a while | Data drift | Additive schema, both paths under the flag, minimum-version gate before removal |
| Scope | High | Late | The release order above; each release is useful alone |
| Arabic copy quality | Medium | The product reads as translated | Native writer from W0; copy tables, not strings in code |

## 5. What is deliberately later

Gross-to-net pay; official tariff tables and calculators as plan inputs (held, D29); district-level rent data; investment planning of any kind; shared household plans across two accounts; local price tables for countries beyond Egypt (changed on 2026-12-01 by D38: any country now plans as "no local prices held" and any held currency can be the plan currency; what stays later is the approved local tables for each country); automatic matching of transactions to plan lines beyond what exists; consented Egyptian case studies.

## 6. First week after approval

1. Open the legal, store and local-expertise prerequisites; they have the longest lead time. The hand-off is `23-legal-and-arabic-review-pack.md`: 14 questions for the lawyer, every held text with a proposed Arabic wording for the native writer to correct, and a 63-term glossary; the reviewer for the legal-risk rows (O7) is still to be named.
2. Stage A as one small pull request per fix, with the "same as this one?" card among the first.
3. W0: freeze the engine's contracts; port `simulation/check.mjs`, including the review's regression cases, into the repository's test runner as failing tests. Have someone other than the engine's author repeat the replay of the eight validation people with the new questions answered (`simulation/CHANGES.md` says the author wrote those answers).
4. Start W2 (engine v3) and the adapter.
5. Name the approver for slow values, the local debt-practice reviewer and the Arabic writer.
6. Turn the validation findings into failing acceptance tests (document 14, Theme 15) and set the harness up as the gate; engage the lawyer (O5).

## 7. Status on 2026-12-02 (context, not a change of plan)

- **O1 is closed as a gate** (council 5): the plan no longer waits for the owner's testing report. B06 and B20 need a device run; the report stays welcome (`DECISIONS.md`, O1).
- **Countries (D38)** change "local price tables for countries beyond Egypt" in section 5: any country plans as "no local prices held" and any held currency can be the plan currency; Egypt is the full pack, and Saudi Arabia has inflation and the weekend approved with saving rates and gold not held (`09` section 13). UAE, Kuwait and the United States have no pack. What stays later is the approved local pack for any other country.
- **Credit cards (D40) and varying income (D39)** are in the prototype (`08` section 14); port them with the engine in W2, not before.
- **The legal and Arabic review pack is the first-week hand-off** (section 6, step 1); O5 and O7 remain owner actions.
- **Two production pull requests are open and unmerged, listed as context only; nothing in this package depends on them and they are not part of this roadmap's staging:** #130, credit card money logic in the live app, and #131, an audit of the SMS queue. If #130 merges, the card model in W2 should be compared with it before the engine is ported.

## 8. Dependency on the onboarding branch (D41, document 24)

The planner no longer builds onboarding. The app's guided tour is built by the onboarding branch (`docs/product/onboarding-v2/BUILD_PLAN_V5.md`, draft PR #137, awaiting the owner's approval).

- **Stage B's store** is `financialProfile.budgetProfile` plus the app's records through an adapter. `profile_facts` and `profile_utterances` (W1, migration M1) are deferred, not deleted; revisit them only if the stage B evidence shows `budgetProfile` is not enough.
- **Depends on onboarding phase 1 (tour core):** the tour store and the record field `financialProfile.onboarding.tour` must exist before the builder can read tour status (document 24, section 2). Until then the adapter treats every user as start D (records only).
- **Joins at onboarding phase 6:** the intent cards on the Budget empty state open the builder, and approving a plan writes `tour.status.budget = 'done'`. The one end-to-end journey on dev.buddget.app is the join test (document 24, section 7, step 5).
- **Order:** document 24's steps 1 and 2 (contract, prototype with the four starts) come first; step 3 is the onboarding session's; step 4 is stages A then B here; step 5 is the join.
- **Stage C** is what remains after the above: description and voice (subject to D41's open decision 1), the category library, global values by snapshot and Buddgy on the same profile.
