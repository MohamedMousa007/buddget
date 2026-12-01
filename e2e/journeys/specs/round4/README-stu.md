# Round 4: Studio budget builder specs (stu-*)

Campaign 2026-11-30, workstream W7. Inputs: `docs/qa/campaign-2026-11-30-onboarding-budget/discovery/{studio-graph,engine,ui,lead-verification}.md`. **Designed, not yet run** (round 4 ran stu-1..5 as R4; the round 5 files and fixes have not run): nothing new has been executed, type-checked or compiled. The cloud `qa-runner` runs them against `https://dev.buddget.app` (the guard refuses any other `QA_BASE`) with `QA_WORKERS=1 --reporter=line`.

## Ground rules the files follow

- `test` and `expect` come only from `./guard`, which blocks the five email-capable GoTrue endpoints and counts `/api/budget/ai` calls. Users come from the `user` fixture: confirmed synthetic accounts, cookie sign-in, never a typed password, OTP or UI sign-up.
- Every file stubs `/api/budget/ai` through the guard's `ai` option. The option is a fixture function (`ai: async ({}, use) => use(stuAi(mode))`). A bare `(op) => …` function is read by Playwright as a fixture function whose first argument is not destructured, and it fails at load. **onb-5 uses the bare form** and needs the same change (not edited here).
- Each file has one module-level `AiMode`, reset in `beforeEach`. A test sets `ai.situation` and `ai.build` before it acts. An array is a sequence: the last item repeats.
  - situation: a canned reading per the contract (studio-graph section 7), or `fail` (500), `empty` (`{data:{}}`), `quota` (429), `hang` (20 s client timeout), `malformed` or `real`.
  - build: `unchanged` (`{data:{lines:[]}}`, so applyRefinement returns null and the engine draft is used), `malformed` (no `data`), `fail` (500), `hang` (30 s timeout, then engine fallback), `echo` (every unlinked line at its own amount, which forces the repair pass), `rent-25` (Rent lowered 25%, inside the AI band) or `real`.
- Two tests use the real model: O10 (situation) and R10 (build). Each sits in its own describe with `realAi: true` and has `@real-ai` in its title.
- Chat tests (E8, E9) fulfil `/api/buddgy/turn` themselves with SSE frames (`meta`, `calls: start_budget_setup`, `done`). The guard does not cover that route, so it never reaches the model. Frames were checked against `protocol.ts` and `executeCalls` (runTurn.ts:98-137): `start_budget_setup` is a FLOW_TOOL, so it takes the write path, makes a pending proposal and sets no `needsModel`. The card choice (pattern `plan`, pattern.ts:27, then PlanStartBody) is read from code, not seen at runtime.
- The two real-model describes set `retries: 0`, so a retry never doubles a model call.
- Defects confirmed by code are pinned as **today's behaviour**: a normal assertion plus `annotations.push({type:'known-bug'})` through `knownBug()`, never `test.fail`. When a defect is fixed, its assertion turns red; flip it then.
- Needs-runtime items only add an annotation (`needs-runtime`, `std-budget`, `stake-floor`, `finding`) and assert invariants.
- Seeds go through a service-role insert that returns ids only (`seedRows`), using the round3 p-planner column sets. Server checks select `id,status` or `id,amount` / `id,deleted_at`, filtered to the fixture user.
- `setMarket` patches `country` and `base_currency` the way onb-6 simulates a second device, then reloads. With it, EG, AE and SA personas use their own benchmark tables.

## The walker (`stu-helpers.ts`)

`walk(page, answers, opts)` reads the Studio draft from `buddget-ui-settings` and uses the app's own `nextQuestion` / `screenNodes` (relative import from `src/lib/budget/flow`, as l-lifecycle does). Each card is answered in the order the app reveals its fields.

- **Controls** are found by their base question text (`node.q`):
  - chips: radiogroup, or group plus buttons when there are more than 6 options;
  - multi: group with checkboxes or buttons;
  - toggle: Yes or No;
  - amount: textbox;
  - slider: Home, then ArrowRight;
  - stepper: Less or More (the stepper has no name, UI-03);
  - confirm cards: Right or Not right.
- **Persona values** are question ids mapped to values, or `'skip'` for "Not sure, let Buddgy estimate". Anything the persona leaves out gets a valid fallback.
- **Sync** waits for the heading of the card's first field (a sibling can come before the head, ScreenStep.tsx:55), then for the draft to change after Continue.
- **Options**:
  - `stopBefore`;
  - `buildNow` (tap "Good enough, build now");
  - `untilBuilding` (return on the Building screen).
- **Persona output**: every build logs `QA_STUDIO_PERSONA {json}` (persona, market, currency, `income` = the plan's incomeOverride else the live recurring income sources, `incomeEngine` = what the draft sent to the build was sized on when the spec passes its `ai`, `personaIncome` = the persona constant, intent, lines) from the local store, for the market comparison. The runner must not pass `--silent`.

Personas (`PERSONAS`, from discovery/market-*.md "Ten personas"):
- EG1, EG2, EG4, EG5, EG6 (stress variant: rent 13,000 on 12,000), EG8 (no income), EG9 (EG7 several debts is covered in spirit by AE7 / SA7)
- AE2, AEC (persona 2's income with company housing), AE5, AE7
- SA3, SA5, SA7, SA9, SA10

## Test index

| Id | Covers | Question ids / checks / intents | Defects |
|---|---|---|---|
| **stu-1-intents** | | | |
| I1 | save: income card first, housing right after income, hasDebts asked, debtExtra never; build unchanged gives the engine plan, one draft plan on the server | save; income, incomeType, incomeStability, jobSecurity, payFrequency, payday, housing, hasDebts | |
| I2 | save target "An amount I choose" reveals saveCustom on the same card; saveObstacle follows; build 500 falls back | save; saveTarget, saveCustom, saveObstacle | |
| I3 | goal: goalKind right after income; the preset skips hasGoal; goalTarget shares the goal card; malformed refinement falls back; draft cleared | goal; goalKind, goalTarget, goalSaved, goalTiming, goalMonths | |
| I4 | debt: debtKinds right after income; the preset skips hasDebts; debtExtra on the payoff card; 30 s build hang falls back; records debt fields cut by the stake floor | debt; debtKinds, card*, loan*, behind, debtStrategy, debtExtra | STU-01 (annotation), STU-08 guard (annotation) |
| I5 | starting another intent does not resume the first intent's draft | save, goal | |
| I6 | mixed via onboarding hand-off: confirmIncome first, income not asked, housing after income, no intent-only questions | mixed; confirmIncome | |
| **stu-2-opener** | | | |
| O1 | 0 and 11 chars disabled, 12 enabled, trimmed count, no call before Continue; 1001 by fill (recorded), typing past 1000 refused, "0 characters left", sent text at most 1000 | opener | |
| O2 | Arabic, emoji and newlines sent trimmed and as typed; currency sent; the "I picked up 5 things" rows (income, incomeType, commitment, utilities, gold holding note) | income, incomeType; commitments, utilities, holdings | |
| O3 | empty reading: message, text kept, "Continue without it" goes to income, opener done | opener | |
| O4 | partial reading: 2 rows, next card incomeStability, cursor 0 (a description moves no cursor) | income, incomeType, incomeStability | STU-02 (fixed, asserted) |
| O5 | not-applicable answer listed as "Not used for now"; unknown id ignored | income, household, schoolFees | |
| O6 | 500, then a malformed 200 (no `data`): failure message both times, text kept, "Try again", the third call reads (5 rows: the rent's defaulted frequency is listed) | income, incomeType, housing, rent, rentFreq | |
| O7 | 429 quota message, skip | opener | |
| O8 | hang: "Reading what you wrote", then failure after 20 s | opener | |
| O9 | offline: opener hidden; after reload online with an empty trail the opener returns and its reading overwrites the earlier income | income | STU-OFFLINE (studio-graph section 5, no STU id) |
| O10 @real-ai | real situation read of a Cairo sentence: income and housing rows | income, housing | |
| O11 | reading couple/shares: partnerSharePct still asked after the opener; Rent follows the 60% answer (added by gate G1-stu-a) | partnerRole, partnerSharePct | STU-16 |
| **stu-3-branching** | | | |
| B1 | housing card reveal and hide: rent amount, family contribution and its amount, company utilities, ownType; only visible fields saved | housing, rent, rentFreq, rentIncludesUtilities, familyContribution, familyContributionAmount, ownType | |
| B2 | What I know, then reopen housing rent to own (mortgage): rent pruned, mortgagePayment asked, Mortgage 4,000 planned, no Rent line | housing, ownType, mortgagePayment | STU-03 (fixed, asserted) |
| B3 | Back after a reopen restores the pre-card snapshot and undoes the reopen | housing, familyContribution | STU-09 |
| B4 | company housing asks utilities; "No" leaves no utilities line | housing, rentIncludesUtilities | STU-04 |
| B5 | seeded income and debt: confirm Right/Right, so income and hasDebts are not asked; moreDebts recorded | confirmIncome, confirmDebts | |
| B6 | confirm Not right/Not right: income asked next, hasDebts asked, knownDebtCount 0 | confirmIncome, confirmDebts, income, hasDebts | |
| B7 | What I know rows; reopen household solo to couple reveals partnerRole and the 50% slider; back on the same next card | household, partnerRole, partnerSharePct | |
| B8 | Build now appears with a question still pending and builds | readiness | |
| B9 | reload resumes at the next card, no opener, same answers, no Back and no Build now | resume | STU-09 |
| B10 | leave mid-build (hang): no plan 10 s after leaving; return builds once, one income record reused, 2 build calls | build cancel / resume | STU-11 (fixed, asserted) |
| B11 | opener reading in a later module (4 rows incl. rent frequency): income comes first and income, household and life are still asked; housing and hasDebts are not re-asked; Rent planned, one income record | income, household, transportMode | STU-02 (fixed, asserted) |
| B12 | save intent: financed car and personal loan; carOverlap asked, answered "listed": the loan is planned, the car payment is not a second debt | transportMode, carOwnership, carPayment, hasDebts, debtKinds, loanMin, carOverlap | STU-08 (fixed, asserted) |
| **stu-4-review** | | | |
| R1 | the seven segments, headline, Check N flagged, Everyday "n estimated", Rent at face value | review | |
| R2 | Check flagged, then Looks right on each segment, then Ready, then Activate: server status ready, profile active plan | review, activation | |
| R3 | double tap on Activate: one plan, one activation (local and server) | activation | UI-10 (guard) |
| R4 | over income: headline "Over income by", Activate disabled after the flags are cleared, plan stays draft | deficitPlan, cutFirst, housingChange (checks) | |
| R5 | no-income persona, income answered 0: income follow-ups skipped, Rent 5,000, "Ready to activate", Activate enabled, spend basis with an `incomeOverride`, no income record | income | ENG-21 (fixed, asserted) |
| R6 | edit Groceries in LineSheet (blur, then Save: `.sheet-cta` hides while the keyboard is up), delete line (confirm), soft-deleted on the server | review edit | |
| R7 | refinement lowers Rent 25%: not applied, Rent stays 7,500 | build rent-25 | ENG-01 (fixed, asserted) |
| R8 | freelancer: tax answers asked and in `facts.taxReservePct`; the repair pass keeps Tax reserve at 15% of the slow month (900) | lowMonth, taxSetAside, taxPct | ENG-02 (fixed, asserted) |
| R9 | goal intent (save never asks supportsOthers): "Family support" 2,000 bill and no everyday Family on top for a solo person | supportsOthers, supportAmount | ENG-03 (fixed, asserted) |
| R10 @real-ai | real build refinement: Rent stays within the 25% band | build | ENG-01 (observed) |
| **stu-5-entry** | | | |
| E1 | Template with no income: "Use my data" opens the builder, no need-income alert | template | ENG-21 (fixed, asserted) |
| E1b | Template with no income: Start empty shows 7 empty rows with Finish disabled | template | |
| E2 | Template "Use my data" with seeded income fills the plan, then Finish goes to review | template mine | |
| E3 | Template offers only Use my data / Start empty; Essentials, Debt crusher and Saver are absent | templates | finding (legacy flag) |
| E4 | Blank: add an Everyday line, skip Goals ("Skipped"), Finish; review flags the 5 empty, unskipped segments only | blank, skip segment | |
| E5 | closing an empty Blank draft deletes it (local and server) | blank cancel | |
| E6 | a draft with a line shows "Continue New budget" and reopens with its line | continue draft | |
| E7 | Copy a plan: two plans with the line, the copy opens as "New budget copy" | copy | |
| E8 | chat: start_budget_setup, then "Open the budget builder", then the Studio opener with intent null (mixed) | chat, mixed | |
| E9 | chat: "Build it here with me" puts the income card in the chat with progress, no opener | chat | |
| **stu-6-seeded** (round 5) | | | |
| S5 | bills confirm card "Not right": nothing re-asked, the bill stays a plan line | confirmBills | STU-05 (pinned) |
| S6 | declined tracked card: knownHighApr kept, goalVsSafety fires with ample savings, investing gated | confirmDebts, hasDebts, goalVsSafety, investing | STU-06 (pinned) |
| S7 | remembered couple (budgetProfile) then "Just me": known.partnerRole pruned, Rent 6,000 in full | household, partnerRole | STU-07 (fixed, asserted) |
| **stu-7-edge** (round 5) | | | |
| E1 | no income via onboarding: the income card starts at 0, asks nothing about how it is earned, Continue enabled | income | ENG-21 (fixed, asserted) |
| L-* (9) | leave as the build starts / 12 s into a hang / after the fallback, by Flow tab / browser back / navigation: 0 plans after started / hang (chooser on return), 1 draft after fallback, nothing activated | build cancel / resume | STU-11 (fixed, asserted; counts in `STU-11:` annotations) |
| T1-T6 | double tap Continue, Build now, Activate; reload with a half-filled card; two tabs; offline build | | |
| C-* (8) | save, goal, debt, mixed x all four confirm cards Right / Not right | confirmIncome, confirmBills, confirmDebts, confirmGoals | |
| N1, N2 | "Not sure" on every skippable question met (two runs) | 14 skippables | |
| B1 | Build now exactly at readiness 85% | readiness | |
| O1 | opener 1,000 sent exactly, 1,001 by fill | opener | |
| P-* (10) | Other+USD, Other+EGP, income types and frequencies, own mortgage / paid off / family, debts 40% and 60%, zakat-retirement-investing (opener), ledger history rent check | see README-round5.md | STU-10 (P-zakat) |

## Coverage reached by these browser specs (designed)

| Dimension | Reached | Not reached, and why |
|---|---|---|
| Intents | save (I1, I2, B*, R*), goal (I3), debt (I4), mixed (I6 onboarding, E8 chat) | Studio intent through the chat "build here" hand-over (not driven to "Review and save in the builder") |
| Entry points | chooser Save more / Plan a big goal / Get out of debt, onboarding "Build my budget", Template (mine, empty), Blank, Copy a plan, Continue draft, Buddgy chat (builder path, build-here start) | Templates essentials, debt and saver: only in ManualBuilder behind `NEXT_PUBLIC_LEGACY_BUDGET_BUILDER=1` |
| Questions (107) | Targeted by name: about 45, listed in the index. Every other question a persona meets is answered by the walker and recorded per card in `w.screens` | Std questions beyond the 4-per-run budget (`STD_BUDGET`); rentCheck, cashHeavy, savingsInTracked (need ledger history or tracked accounts); goal2*, goalAdjust, goalMonthsNew, goalTargetNew (not targeted) |
| Controls | confirm, chips (grid and roomy), multi (checkbox and roomy), amount, toggle, stepper (via walker), slider (B7 default value; walker sets by keyboard) | Slider set to a non-default value is used only when a persona gives one (none today) |
| Options | housing (all 4), ownType mortgage, familyContribution yes/no, saveTarget custom, partnerRole shares, household couple, confirm Right and Not right, "Not sure" (EG1 healthCost and annualTotal, EG6) | Most other options only through persona values |
| Checks (11) | housingChange (B11, R5, R4), deficitPlan and cutFirst (R4: fixed lines above income) | anotherGoal, goal2Target, goal2Months, extraIncome, goalAdjust, goalMonthsNew, goalTargetNew, goalVsSafety: may fire inside persona walks (fallback answers), not asserted |
| Opener outcomes | full, empty, partial, not-applicable and unknown ids, 500 + malformed + retry, 429, 20 s hang, offline, 1000 cap, Arabic / emoji / newline, real model | Conflict screen (covered by round3 p-planner P1) |
| Build outcomes | unchanged, 500, malformed, 30 s hang, echo (repair), rent-25, real, cancel mid-build | |
| Defects pinned (open) | STU-04, STU-05, STU-06, STU-09 (x2), STU-OFFLINE. Fixed and asserted as corrected (gate 2026-11-30): STU-02, STU-03, STU-07, STU-08, STU-11, STU-16, ENG-01, ENG-02, ENG-03, ENG-21 | ENG-04 onward (engine-unit level; see `engine.invariants.qa.test.ts`) |
| UI-05 browser back | not asserted (needs runtime) | |

## Findings made while writing (code reading, not runs)

- `useBudgetTakeover.ts:58-70` registers a back guard for studio, review and builder screens, which contradicts UI-05's "no back guard" grep. The guard serves the hardware-back registry only; browser back is still unverified.
- The Studio's `aiNote` (`setReview({id, aiNote})`) is never passed to PlanFlow, so "Built from your numbers without Buddgy notes." is never shown after a fallback build.
- With no income, `housingChange` fires first because `housingMonthly / (planIncome || 1)` divides by 1 (nodes.ts:138).
