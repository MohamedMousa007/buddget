# [QA report] builder + onboarding suites on dev 05f3b829

Date: 2026-12-10. Cloud runner, Playwright `--project=mobile` (390x844, Africa/Cairo), workers 1, retries 0.

## Target
- `origin/dev` HEAD `05f3b829792b812d1fed6d5585cfc7751764f4a1`. dev.buddget.app served `dpl_Gc6p9nrAjnk5GQv9H8NVJvHMTnTQ`, the same deployment as the GitHub deployment for that SHA (`buddget-g5twpehue…vercel.app`). Supabase project in the bundle: `tzioppxwsljhlglyducm`.
- The work started on `b6c4b05d` (also matched). dev moved during the run, so every result below is from **one final run on `05f3b829`**; earlier runs are only cited where they add a fact.

## Setup and guardrails
- Users: `qa-e2e-bo-*@buddget-qa.test` only, made by the fixture, 1 at a time (workers 1); deleted by the fixture. End check: `cleanup.ts --check-mine` 0 left; SQL: 0 `qa-e2e-bo-%` users, 0 `qa-e2e-bo-%` staff rows.
- Sign-in: auth API session, `@supabase/ssr` cookies; no password typed into the page.
- Seeded-data guard: income and debt rows are seeded through the service role and a reload, and each spec waits for them on screen (for example the review's income figure, the rank sheet's two seeded payments).
- **Real flag path** (new, `QA_REAL_FLAGS=1`): the fixture no longer forces `planner_v3` and `onboarding_v2` through the flags route. Instead, each planner or tour user gets one `admin_staff` row (role `viewer`, rank 90, the lowest; status `active`), which is removed before the user is deleted. `/api/flags` turns on every enabled flag for staff whatever the rollout (`src/lib/flags/evaluate.ts`). A staff user therefore gets **both** `planner_v3` and `onboarding_v2`: the launch combination. Non-tour specs still switch `onboarding_v2` off through the route so the tour does not take the screen.
- Flags: `onboarding_v2` (`enabled`, rollout 0) existed before this run and was left in place. `planner_v3` existed at 07:38 UTC, then disappeared during the run at about 10:46 (not deleted by this session; most likely the parallel runner's own clean-up). This session inserted it at 10:48 (`enabled=true, rollout_pct=0`) and deleted that row at the end. Effect: two of my mid-run attempts (X5, X6 at about 10:47) got the old Studio. Those attempts were discarded, and the final run was made with the row in place.

## Results, final run on 05f3b829
Legend: PASS; FAIL (evidence); TEST BUG (spec was stale, fixed in this branch, then PASS); BUG-CASE (a `test.fail` case for an open defect, failing as expected).

### Budget Builder (`e2e/journeys/specs/planner/`)
| Spec / case | Result | Notes |
|---|---|---|
| q-flow Q1 ×3 (Save more, Plan a big goal, Get out of debt) | TEST BUG → PASS | The mic button is "Record a voice message" (`opener.mic`), not "Use the mic". |
| q-flow Q2 resume from Continue | PASS | |
| q-flow Q3 answer, Back, Skip, Back undoes skip | TEST BUG → PASS | The bar's Skip is named "Skip this question: the plan will say what it would change" (`q.skip_label`), so `exact: 'Skip'` never matched. |
| q-flow Q4 answers and What I know sheets | PASS | |
| q-flow Q5 leave asks first, draft kept | TEST BUG → PASS | After a Skip the bar shows Back (which undoes the skip), not Close. Close exists only on the first question. The spec now leaves from there: Close, Stay, Skip, Back, Close, Leave, then resume on the same question with no opener. The README's "skipped question still skipped after resume" is not covered by this rewrite. |
| q-flow Q6 Arabic | TEST BUG → PASS | Settings language is a toggle tile ("Language: English"), not a radio, and `goto()` waits for the English "Profile menu". |
| approve A1 first plan, cheer, Undo | TEST BUG → PASS | The store seed was replaced by the first pull ("No income is known yet"); it now seeds through the service role. The Undo is in the cheer ("Undo: not active yet"), not a toast. The tour assertion now applies only when a tour record exists, because tour writers are no-ops without one (`src/lib/onboarding/tour.ts`). |
| approve A2 replacing a plan in use → ActivateSheet | TEST BUG → PASS | With an active plan, /budget-setup is the Budget page. `/^Save more/` matched the plan row "Save more · December 2026, Active", so the spec now uses New plan first. |
| approve A3 money short, rank sheet writes nothing before Use this order | TEST BUG → PASS | It seeds two monthly instalments (2,500 and 2,000 against 3,000 income) and the Move up selector was corrected. The first run on `b6c4b05d` failed once at "plannerAnswers unchanged after Move up". That run did not capture the diff; three later runs (both SHAs) captured `before` = `after`. |
| approve A4 step sheet, line opens why | TEST BUG → PASS | With income only and every question skipped, the plan has 0 lines and one step (Left over), so it now seeds a monthly instalment. Planner v3 reads subscriptions, not `recurring_expenses`. |
| blank B0 **BO-01** (new) | BUG-CASE | See defect BO-01. |
| blank B1 no income asks for it | PASS | |
| blank B2 library line saved, survives reload | TEST BUG → PASS | It seeds income through the service role and waits for `/api/flags` before tapping Blank (BO-01). |
| blank B3 amount change, 0 refused, remove | TEST BUG → PASS | `^Food` matched both the library card "Food 4 kinds" and the group chip "Food". |
| blank B4 line of your own | **FAIL (intermittent)** | After `fill('Bus pass')`, the first tap on the Transport chip left `aria-pressed="false"` for 20 s, so no "Add this line" appeared. Results: 1 PASS (b6c4b05d), 2 FAIL (b6c4b05d first run, 05f3b829). A probe with 800 ms pauses between steps (2 users) selected and unselected the chip correctly every time. Cause not established. |
| blank B5 Use this plan → review → approve | TEST BUG → PASS | The review shows groups, not line names: Rent 7,000 is in "What you need to live". |
| chat-handoff H1, H2 | PASS | |
| extras X1 Blank then leave (new) | PASS | No new plan, no draft, no `blank-*` answer; after a reload the start cards show with no Continue. |
| extras X2 /budget-setup never stuck loading (new) | PASS | Start cards after 2.6 s, 5.6 s and 4.5 s on 3 loads. With flags delayed 6 s, Save more ends on the new builder. |
| extras X3 flags failing (503 on every call) (new) | PASS (with an observation) | No skeleton. After 30 s, Save more shows the **old Studio** ("Buddgy listens / Tell me about yourself"), not the new builder. |
| extras X4 D48 spare money, debt-heavy, EN (new) | PASS | See the D48 facts below. |
| extras X4 D48, AR (new) | PASS | The card is in Arabic with LTR-isolated figures. |
| extras X5 **BO-02** Undo on the tour (new) | BUG-CASE | See defect BO-02. |
| extras X6 tour finish after the first plan (new) | PASS | The plan stays active, `doneAt` is written, and the app lands on /flow. No cheer Undo is shown after the finish. |

Not run: `round3/p-planner-conflicts.spec.ts`. It covers the old Studio flow, is outside `planner/`, and runs with the flag off.

### Onboarding v5 tour
| Spec | Result | Notes |
|---|---|---|
| o-tour O1 explore, resume, skip, pause, back, finish | PASS | |
| o-tour-full O2 full happy path | PASS | 257 s. Soft findings below. |
| o-tour-none O3 none and skip branches | PASS | |
| o-tour-pause O4 pause matrix | PASS | `evidence/pause.log`: all 12 checks PASS. The README still describes this spec as "fails until the defects are fixed"; the defects it lists no longer reproduce. |
| o-tour-sweep EN (390x844 light) | PASS | Soft findings below. |
| o-tour-sweep AR (390x844 light) | PASS | Same soft findings. |

Soft findings (`findings.log`, from `lib/tourProbe.ts`), identical in EN and AR: the spotlight ring's bottom offset is **-4 px** against the 6 px rule (left, top and right are 6) on Flow, Accounts, Savings ("wealth") and Debts.

`a-onboarding.spec.ts` (the v1 journey, `onboarding_v1`) is outside the v5 scope. It ran once, on `b6c4b05d`: A4 PASS, A1 skipped (hosted: no password typed), A2 FAIL ("Starting point 1,400 EGP" not shown on "Where does your money live?"), A3 FAIL (no "QA A3 loan" row). It was not investigated and not rerun.

## Defects
**BO-01. Blank opens the old builder when tapped before `/api/flags` answers.**
`useFeatureFlag` keeps flags in memory only (`src/lib/flags/useFeatureFlag.ts`), so every page load starts at `null`. `onBlank` reads `plannerV3 = plannerFlag === true` and calls `openBuilder(...)` while the flag is `null` (`src/components/features/budget/BudgetPlanPage.tsx`, `onBlank` in `chooser`). The intent cards are guarded by `studio && plannerFlag === null → <SkeletonList/>`; Blank has no such guard.
Repro (B0): `/api/flags` delayed 8 s, then tap Blank. The old builder's "Finish and review" is shown (`toHaveCount(0)` received 1), and that plan is a legacy draft. On dev without the delay, B2 and B4 hit it on the first run (the "My own budget · December 2026" builder).

**BO-02. On the tour, the first plan's cheer Undo cannot be tapped.**
For a user whose tour waits at Budget, approving the first plan marks `tour.status.budget = 'done'`. The finish dialog "You're set up." then opens over the cheer "Your first plan is ready.". Playwright: `<div class="tour-full fixed inset-0 …"> subtree intercepts pointer events` on "Undo: not active yet" (8 s). After "Start using buddget" (finish, then the "Your Pro trial is on" card), the app goes to /flow with `doneAt` written and no Undo anywhere (X6: `cheer Undo shown: false`). A tour user has no Undo for the first activation. Users without a tour get the Undo, which works (A1 PASS).

## D48 facts (X4, EN and AR identical in numbers)
Seed: income 45,000 EGP monthly. Debts:
- card (`credit_card`) 24,000, `interest_rate` 32, no monthly payment
- bank loan (`loan`) 90,000, `interest_rate` 24, 4,000 monthly
- phone (`installment`) 12,000, 1,000 monthly

"Get out of debt", opener skipped, every question skipped, then the review's one blocker answered (`debt.payment` for the card: 2,000 a month, due on the 5th).

Review card, shown before `[data-steps]`: "36,923 EGP is left after everything. Buddgy suggests 29,900 EGP more to QA bank loan each month. It is your highest-cost debt. Accept · Not now. The rest, 7,023 EGP, stays left over. At least 7,000 EGP (1 month of needs and payments) stays free."

Accept sets `data-spare-accepted="yes"`. The instalment is not proposed. Only one row is proposed; the card gets no row.

For the oracle:
- The seeded `interest_rate` values are not read by the planner (`fromStore.ts` maps only `interestFree` to an APR).
- The loan is still labelled "your highest-cost debt", while the card's rate stays unknown to the plan.
- With the full-run cushion and rounding, 7,023 − 7,000 leaves 23 EGP, below the rounding step, so the card is not reached.

## Spec changes in this branch
- `e2e/journeys/lib/admin.ts`: `makeStaff` and `removeStaff` (synthetic emails only, lowest role); `QA_TAG_PREFIX` for `qa-e2e-<prefix>-*` names.
- `e2e/journeys/lib/fixtures.ts`: `QA_REAL_FLAGS=1` path (staff row in a try/finally around the test body, no flags forcing for `planner_v3` and `onboarding_v2`).
- `e2e/journeys/specs/planner/q-flow.spec.ts`, `approve.spec.ts` and `blank.spec.ts`: the fixes listed above, plus B0 (BO-01, `test.fail`).
- `e2e/journeys/specs/planner/extras.spec.ts` (new): X1–X6, including X5 (BO-02, `test.fail`).
- `e2e/README.md`: planner rows marked as run, an extras row, and the `QA_REAL_FLAGS` and `QA_TAG_PREFIX` note.

Run command used:
```bash
QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 QA_REAL_FLAGS=1 QA_TAG_PREFIX=bo npx playwright test -c e2e/journeys/playwright.config.ts planner/ --project=mobile --trace off
```
