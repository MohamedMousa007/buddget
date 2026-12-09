# 26. Production build plan: the Budget Builder (engine v3)

Status: 2026-12-09, written for the lead. Sources: the prototype in `simulation/` (engine, intake, adapter, screens, `PLAN_SHAPE.md`, `UI_NOTES.md`, `CHANGES.md` to Round 15), `DECISIONS.md` D36 to D47, documents 13, 24 and 25, QA reports qa1 to qa4. App code read on `origin/main` at `4f874c6a` and on `origin/claude/onboarding-tour-p7` (top of the stack #141 to #146 and #153). Supersedes document 13 where they differ: section 3 and the test totals there (101 tests, 29,360 checks) are stale. Current totals: `node check.mjs` 199 named tests, 40,656 checks.

Out of scope here, built in their own PRs: D43 (#139), D45 and D46 (#140), D47 (#151); the model extraction route (`/api/intake/extract`: v1 has no model, the describe box is read deterministically by `reread`, D36); savings circles (M2); market tables (M4); `profile_facts` (M1, deferred by D41).

## 1. Base branch

**Decision: one linear stack on top of `claude/onboarding-tour-p7`, everything behind `planner_v3`.**

| Reason | Evidence |
|---|---|
| The screens import onboarding code that is not on main | `TourBubble`, `BrandedPopup`, `TourStopStatus`, `IncomeVaries`, `OnboardingRecord.tour` exist only on the stack |
| Main would conflict on shared files | #146 and #153 edit `builder/CreateChooser.tsx`, `lib/i18n/budgetPage/builderCopy.ts`, `lib/store/types.ts`, `useFinanceStore.ts` (`activateBudgetPlan` now writes the tour's Budget status) |
| Approval already marks Budget done on the stack | `activateBudgetPlan` calls `profileWithTourStatus(profile, 'budget', 'done')` for every route; the builder calls nothing extra (qa4 row 53) |
| The engine and data slices do not depend on it | S1 to S3 import nothing from the stack (S3 edits `types.ts` only in the `Debt` block). If the owner wants them first, they rebase onto main with no conflict and the rest of the stack follows |

Drift today: p7 is 21 commits ahead of main and 12 behind. The stack does not edit p7. When the onboarding PRs merge, GitHub retargets the next PR to main.

## 2. The port: engine to `src/lib/planner/` (TypeScript, deterministic)

### 2.1 Module map

| Prototype | Production | Notes |
|---|---|---|
| `engine/money, schedule, keys, reference, policy, catalog` | `planner/money.ts`, `schedule.ts`, `keys.ts`, `reference.ts`, `policy.ts`, `catalog.ts` | Integer minor units, ISO decimals (0, 2 or 3), UTC date strings, no `Date.now()` (the caller passes `asOf`), no `Math.random`, stable sorts, no locale |
| `engine/normalize, allocate, cashflow, debts, cards, project, readiness, questions, fields, options, explain, plan` | `planner/engine/*.ts` | `buildPlan(profile, snapshot, opts): Plan`; the types in `planner/types.ts` follow `PLAN_SHAPE.md` one to one |
| `intake/answers, resolve, reread, numbers, typed` | `planner/intake/*.ts` | `answerFromFields`, `answerChecked`, the deterministic re-read (Arabic-Indic digits, QA7-R1) |
| `adapter/fromApp.js` | `planner/profile/fromStore.ts` | Reads store types (section 3.1), not the prototype's flattened records |
| `market/guard, packs`, `data/snapshot, held-rates, countries` | `planner/market/*.ts`, `planner/market/heldRates.json` | Snapshot cut on the device (section 3.4) |
| `copy.js`, `copy.ar.js` (builder strings) | `lib/i18n/planner/plannerCopy.ts` (en, ar) | Engine strings stay keyed (D37); held Arabic keys stay marked |

### 2.2 Acceptance of the port: golden plans from the frozen JS engine

A new script `simulation/export-golden.mjs` runs the frozen prototype and writes `src/lib/planner/__fixtures__/golden.json`: per case, `meta.inputHash`, `status`, `verdict`, every `alloc.lines[].{id, tier, want, funded}`, `cashflow.firstGapDate`, debt and goal dates, `quality.level`, `knownPercent`, and `hash(stable(plan))`. Cases: 8 personas x 3 stages x 4 intents (96), the builder people of `data/app-records.js` and `demo-people.js` x 4 intents x 2 states (as qa1 ran them), and the four starts A to D. The TypeScript engine must reproduce every hash. Acceptance figures pinned by name: free to spend EGP 29,199, Dahab EGP 2,143 a month, next payday 24 Dec 2026, Mohamed 50% known.

### 2.3 Vitest suites (Cairo by default, New York via `TZ=America/New_York npm test`)

| Vitest file (`src/lib/planner/__tests__/`) | Ported from | Named tests |
|---|---|---|
| `invariants.test.ts` | `check.mjs` part 1: invariants over 8 personas x 3 stages x 3 scenarios (INV) | the INV tests (4), each looping the 8 personas |
| `regressions.test.ts` | part 2: R (35), A (10), B (14), K (4), D (6), QA (20), N (7), and the single ids (INTENT, EST, FIELDS, ADAPT, SUPPORT, STANDING, QSUMMARY, PAYDAY, ONCE, MATERIAL and the rest) | the rest of `check.mjs`'s 138 |
| `deviations.test.ts` | part 3, DEV | 7 |
| `validation.replay.test.ts` | part 4, VAL, and `replay.mjs` (8 people, saved inputs and truth answers) | 6 + 8 |
| `property.test.ts` | part 5, 300 seeded profiles, `edgeStates`, no null or raw key in any string | split into 6 tests of 50 seeds, each under the 15 s `testTimeout` |
| `n2.test.ts`, `n4.test.ts`, `n5.test.ts`, `n6.test.ts` | `check-n2` to `check-n6` | 22, 11, 8, 4 |
| `world.test.ts` | `check-world.mjs` (currencies, countries, typed numbers, keys, explanations, transcript edits) | 16 |
| `golden.test.ts` | section 2.2 | one per case |
| `determinism.test.ts` | `harness.mjs determinism` | 200 runs and 50 shuffled answer orders on v8 and v11 give one hash |
| `fromStore.test.ts` | four starts A to D, rules 1 to 6 of document 24, QA4-30 (`incomeVaries`), QA1-7 to 9 | about 12 |
| `toBudgetPlan.test.ts` | new (section 3.3) | about 10 |

Fixtures in `src/lib/planner/__fixtures__/`, typed as store types (`Debt`, `PaymentMethod`, `IncomeSource`, `Goal`, `Subscription`, `SavingsAccount`, `InvestmentHolding`), so a store change fails `tsc`: `personas.ts` (from `data/personas.js`), `appRecords.ts` (from `data/app-records.js` and `demo-people.js`), `snapshot.ts` and `snapshotValidation.ts`, and for the replay only `validation/people/v1..v8/{base.json, say.md}` and `validation/runs/v1..v8/n1/{candidates.json, answers-*.json, log.json}` (about 270 KB). No `plan.json`, no `truth.md`, nothing else of the 11 MB folder.

Not ported, and what replaces it: `smoke.mjs` and the `view.js` page check (R-39) render the prototype's HTML; production uses targeted render tests on risky components (section 6) and screenshots. `review/probes*.mjs`: their findings are already R-tests. Validation harness runs stay in `simulation/validation/` as the release gate (D33), run by the cloud QA runner on the owner's word. `src/lib/planner/**` is added to the coverage `include` list in S1.

## 3. Data

### 3.1 What the planner reads, against the live types

| Planner input | Live source today | Decision |
|---|---|---|
| Income, cadence, next payday | `IncomeSource` (`amount`, `recurringFrequency`, `dayOfMonth`, `paydayDays`, `irregular`, `paymentMethodId`); next payday from the income engine (`incomeOccurrences`) | Read; no change |
| Varying income, usual month | `onboarding.incomeVaries {kind, average?}` (p7) | Read (QA4-30 fixed in the prototype) |
| Slow month, seasonal months (D39) | none | Builder answer (`planner_answers`) |
| Account free to spend | `computeBalances()` minus pockets with `heldInPaymentMethodId` | Read |
| Pockets, maturity | `SavingsAccount.currentBalance`, `maturityDate` | Read |
| Holdings | `InvestmentHolding.quantity`, `karat`, price and date from the app's price table | Read |
| Debt balance | `calculateDebtRemaining()` | Read |
| Debt kind bank vs person | `debtType` `general` vs `personal` (enum exists; `AddDebtSheet` always writes `personal`) | Form variant (section 4), no migration |
| Debt `apr`, `rateType` (`reducing`, `flat`) | `debts.interest_rate` exists but `debtToRow` writes `0` on every save, on every shipped build; no rate type | New `debts.apr`, `debts.rate_type` (0381) |
| Debt `consequence` (`legal`, `priority`, `standard`, `relational`); cheques or a trust receipt are answered as `legal` (`intake/answers.js`) | none | New `debts.standing` with the engine's four values (0381) |
| Family debt `agreed` (a repayment schedule was agreed) | none | New `debts.repayment_agreed` (0381) |
| Debt `payment`, `cadence.day`, `remaining` | `installment_amount`, `payment_due_day`, `installment_count` (round-tripped by every build) | Reuse; the borrow form gains payment and due day (section 4) |
| Debt `expectedBy` (money lent, or a family debt expected back) | `debts.due_date` exists but `debtToRow` writes `null` on every save | New `debts.expected_by` (0381) |
| Debt `horizonMonths`, `paidFrom` (paid out of money sent to family), `priority` | none | An answer row `record:<id>` in `planner_answers` |
| Card `limit`, balance, `dueDay` | credit-card debt row: `creditLimit`, balance, `paymentDueDay` | Read |
| Card `paysInFull` (`yes`, `no`, `not_sure`), `payment`, `apr`, `statementDay` | none | New `debts.pays_in_full`, `card_payment`, `statement_day`, and `apr` on the card's debt row (0381) |
| Card `advances` (D46) | #140 | Read once #140 lands |
| Spending line `paidBy` (a card) | planner spending lines live only in the answers | In the answer |
| Account `overdraftLimit`, `overdraftApr` | none | An answer row `record:<id>` |
| Goals `target`, `deadline`, `monthly`, `saved`, `priority` | `Goal.targetAmount`, `targetDate`, `monthlyContribution`, `manualCurrentAmount`, `priority` | Read |
| Goal `price` (full price beside the saving), `indexed` (grows with prices) | none | An answer row `record:<id>` |
| Subscriptions | `billingCycle`, `billingDay`, `nextBillingDate`, `status` (paused left out) | Read |
| Country, plan currency | `profiles.country`, `base_currency` | Read |
| Tour status | `onboarding.tour.status` (p7) | Read |
| Housing, household, everyday, yearly costs, support, events, debt order, trims | `budgetProfile` is a flat `Record<string, primitive>` and lives inside `financial_profile` | New table `planner_answers` (0383) |
| The approved plan's provenance | `budget_plans.engine_version`, `rationale` | New `budget_plans.planner` (0382) |

Why a table and not `budgetProfile`: `profileMapper` writes `financial_profile` whole, so any settings write from another device (tour status, `closeMemory`, `learned`) can drop answers without a trace, and the answer log is the engine's input that `inputHash` must reproduce. `budgetProfile` stays as it is for v2 readers (Buddgy, `learnHooks`) and is retired with v2 (M7).

Rule for a record fact with no column: a column when the fact describes the record and the app can show it (rate, standing, card mode and payment, expected date); an answer row `record:<id>` when only the plan uses it.

Why new debt columns and not `interest_rate` and `due_date`: an edit on any installed build (iOS 160 and 161, Android vc15) would reset them to 0 and null, and 0 cannot mean "not known". Sync writes with PostgREST `upsert` (`sync.ts` line 149), which updates only the columns in the payload, so columns an old build does not send survive. `interest_rate` stays, unused (noted, not dropped).

### 3.2 Migrations (0377 to 0380 are claimed by #131, #139, #140, #151)

Order for each: write the file, `SELECT` row counts, apply with `execute_sql` (owner's word, section 7), regenerate `database.types.ts`, `get_advisors`, then code. All additive, nullable, safe to re-run (`if not exists`), no backfill (null is the truth: not known). `fetchLive` selects `*`; the delta pull goes through `sync_changed_since` (0301) and `sync_pull_v2` -> `sync_pull`: check at build time that `sync_pull` emits whole rows; if it lists columns, 0381 and 0382 also replace it.

**0381_debts_planner_fields.sql** on `public.debts` (values are the engine's literals)

| Column | Type and check |
|---|---|
| `apr` | `numeric(7,3) null`, `check (apr is null or (apr >= 0 and apr <= 200))` (the engine's bound) |
| `rate_type` | `text null`, `check (rate_type in ('reducing','flat'))` |
| `standing` | `text null`, `check (standing in ('legal','priority','standard','relational'))` |
| `repayment_agreed` | `boolean null` |
| `expected_by` | `date null` |
| `pays_in_full` | `text null`, `check (pays_in_full in ('yes','no','not_sure'))` |
| `card_payment` | `numeric(16,2) null`, `check (card_payment is null or (card_payment >= 0 and card_payment < 1e16))` |
| `statement_day` | `smallint null`, `check (statement_day between 1 and 31)` |

RLS and grants unchanged (existing policies cover new columns). No index: nothing filters on them. Pre-check: `select count(*) from debts`.

**0382_budget_plans_planner.sql** on `public.budget_plans`: `planner jsonb null`, `check (planner is null or pg_column_size(planner) <= 32768)`. Holds `{ v, engine, policy, snapshot: { id, asOf, rates used }, inputHash, asOf, scenario, intent, status, missing, lines: { [categoryId]: { lineIds, tiers, want, key, params } } }`. No index (never filtered). The `intent` and `origin` checks from 0121 stay; v3 plans use existing values (section 3.3).

**0383_planner_answers.sql**: new synced table, **one row per answer** (an append-only log), the `budget_plans` conventions. One row per answer, not one per user, so two devices answering different questions both survive newest-edit-wins; a changed answer tombstones its row and inserts a new one.

| Column | Type |
|---|---|
| `id` | `uuid primary key` (made on the device) |
| `user_id` | `uuid not null references auth.users(id) on delete cascade` |
| `q` | `text not null` (the question id, or `record:<id>` for a planner-only record fact, or `prefs`) |
| `body` | `jsonb not null` (`{ values?, facts?, estimate?, remove?, leaveout? }`, as `applyAnswers` reads them), `check (pg_column_size(body) <= 4096)` |
| `answered_at` | `timestamptz not null` (replay order: `answered_at`, then `id`) |
| `v` | `smallint not null default 1` |
| `created_at`, `updated_at`, `edited_at` | `timestamptz not null default now()` |
| `deleted_at` | `timestamptz null` |

In the same migration: the two triggers of 0241 (`a0_stamp_insert`, `a0_reject_stale_write`, on `private.stamp_insert` and `private.reject_stale_write`) created on the new table, since 0241 cannot be edited; `sync_changed_since` and `sync_pull` replaced from their latest definitions with the table added, keeping their grants (`revoke all from public, anon`, `grant execute to authenticated`, 0315); the table added to the 90-day tombstone purge in `housekeeping()` (0251). Index: `planner_answers_user_live on (user_id, id) where deleted_at is null` (the `fetchLive` keyset). RLS on; policies `select`, `insert`, `update` with `user_id = (select auth.uid())`. Grants: `select, insert, update` to `authenticated`; nothing to `anon` (0316); no delete (tombstones). `EXPLAIN` the `fetchLive` query (`user_id = $1 and deleted_at is null order by id limit n`) and the `sync_pull` branch on live before shipping: index scans expected. Rows stay a few hundred per user. Code: mapper, `delta.ts`, `sync.ts` (`fetchLive`, upsert, tombstone), `snapshot.ts`, link tier after `profiles`, store slice; account deletion cascades through the FK.

### 3.3 The v3 plan to the stored `BudgetPlan` (`planner/toBudgetPlan.ts`)

A v3 plan is stored as an ordinary `BudgetPlan` with `budget_categories`, so the Budget page, Flow, month close, `planView`, `LineSheet` and `ActivateSheet` read it with no change. No new plan table: the stored plan is the contract every screen already reads; `planner` carries what is v3-only.

| v3 line (`kind`, `tier`) | `block` | `linkType`, `linkIds` | Other fields |
|---|---|---|---|
| `spend`, needs, dated or catalog treatment `fixed` (rent, utilities, school) | `bills` | `none` | `dueDay` from the cadence, `essential: true` |
| `spend`, needs, the rest (food, transport) | `everyday` | `none` | `essential: true` |
| `spend`, `subscriptions.item` (every subscription) | `subscriptions` | `subscriptions` | All subscriptions become one category, because `liveAmountOf` returns the whole subscriptions total for each such line |
| `spend`, living | `everyday` | `none` | `essential: false` |
| `known` (dated costs set aside) | `bills` | `none` | `dueDay` from the due date, `essential` from the catalog |
| `commitment` (money sent to family) | `bills` | `none` | `essential: true` |
| `debt_min` and `debt_flex` on a debt or card record | `debts` | `debts`, `[debtId]` | the card payment links the card's debt row |
| `debt_min` on a debt known only from answers, `debt_min#catchup` | `debts` | `none` | |
| `debt_extra` (costly) | `debts` | `none` | as v2 stores extra payoff |
| `reserve` (starter and full) | `safety` | `emergency` | one category, `isSavings: true` |
| `goal` on a goal record | `goals` | `goal`, `[goalId]` | `isSavings: true` |
| `known#want` (a dated cost that is not essential) | `bills` | `none` | `essential: false` |
| `longterm` | `grow` | `none` | `isSavings: true` |

Rules: `amount = funded / 10^decimals(plan.cur)`, exact (0, 2 or 3 decimals fit `numeric`); `currency = plan.cur`; a line with `want > 0` is stored even when `funded` is 0 (a shortfall shows what is not covered); `name` is the line's label rendered in the person's language, its key and parameters kept in `planner.lines`; `confidence` is `high` for confirmed or stated, `estimated` for Buddgy's estimate; `expenseCategories` from `planner/catalog`'s library-to-ledger map; `rationale` null (explanations are rendered from keys). Plan fields: `status: 'draft'`, `origin: 'ai'`, `intent` save to `saver`, debt to `debt_crusher`, goal to `balanced`, blank to `custom` (the v3 intent is in `planner.intent`); `engineVersion: 'v3:' + meta.engine`; `incomeOverride` = `alloc.income` in major units, always: the app projects income from paydays in the cycle (a weekly earner has 4 or 5), while the plan is built on the usual month (D39), and `planView` computes free money as income minus lines, so only a pinned income makes the stored plan show the engine's free money; a later income change appears in the re-open diff, never silently. Free money is not a line. A plan with `undistributed > 0` cannot be approved until the ranking is done (`rankNeeded`). A line is linked (`debts` or `goal`) only when its `funded` equals what `planView` reads live for that record (the debt's `minimum` from `liveDebts`, the goal's `monthlyContribution`), in the plan currency; otherwise it is stored as `none` with the record id in `planner.lines`, so no line shows `linkedDrift` the day it is approved. The planner never writes to goal or debt records on approval. After approval, an edit through `LineSheet`, month close or Buddgy changes the category as today and sets `planner.edited: true`; the planner then never re-derives that plan and offers a new build instead.

Tests (`toBudgetPlan.test.ts`): the sum of stored amounts in minor units equals the sum of `funded`; `income = funded + free + undistributed`; over every golden case with `undistributed` 0, `planView(toBudgetPlan(plan)).free` equals `alloc.free` and no line has drift; EGP, KWD (3 decimals) and JPY (0) round-trip exactly; every block and link type of the table; one subscriptions category; a re-opened plan with the same answers and snapshot gives the same `inputHash` and no "what changed".

### 3.4 Market snapshot (no new table in v1)

`planner/market/snapshot.ts` cuts the snapshot on the device from the rates and gold price the app already holds, plus the bundled pack (inflation range, safe return, tariffs, reference ranges, held FX as fallback). The guard (`market/guard`) falls back to the held value, labelled, when an app rate is stale or jumps. The plan stores the id and the rates it used in `budget_plans.planner.snapshot`, so a figure is reproducible and never recalculated silently ("Prices updated" diffs a new cut against it, D35).

## 4. UI: screen by screen

Route: `/budget-setup` renders `PlannerPage` when `planner_v3` is on and `StudioPage` otherwise. All new parts live in `src/components/features/budget/planner/`. Every "new" below is an alert under the reuse rule, with its reason; none reshapes an existing component.

| Screen | Real components reused | Additive variants (default unchanged) | New, and why |
|---|---|---|---|
| Entry | `builder/CreateChooser.tsx` as on p7 (drafts, data badge, X, `data-tour-target="budget-intents"`) | none; copy only: "Pay off cards and debts in the smartest order" (D44), both languages | none. Template and Copy call the real `onTemplate`/`onCopy` |
| Start (describe once) | `ui/Textarea`, `ui/IconButton`, `hooks/useChatVoice` (recording, transcribing, error line), `ui/button` | `tour/TourBubble.tsx`: `mode?: 'tour' \| 'inline'` (default `'tour'`); with `inline`, `hole`, `sheetTop`, `vh` are optional and the bubble sits in the page | `DescribeBox`: `AIChatComposer` is a chat bar (required `onSend`, `usageKey`, quota wheel, no tall box); the box is a composition of the three parts |
| Question card | `ui/SelectableCard`, `ui/OptionChip`, `ui/AmountHero`, `ui/AmountField`, `ui/PickerRow`, `ui/PillButton`, `ui/DayOfMonthSheet`, `ui/DatePickerField look="pill"`, `UnifiedDatePicker monthOnly`, `ui/OptionSheet`, `ui/CountrySelect`, `ui/CurrencySheet`, `features/payments/ProviderPickerSheet` | `studio/StudioHeading.tsx`: `mark?: boolean` (true), `actions?: ReactNode`. `ui/NumberPickerSheet.tsx`: `min?: number` (1), for 0 dependants. `ui/CurrencyList.tsx`, `CurrencySheet.tsx`: `note?: (code) => string \| undefined` (the "no rate held" label). `expenses/CategoryPickerSheet.tsx`: `options?: readonly {id, label}[]`, `showLeft?: boolean` (true) | `QuestionBar` (Back, topic segments, Skip, % known, list-checks; the StudioPage bar is inline JSX of a retired file). `PlanQuestionField`: maps the eight v3 field kinds to the parts at left; `QuestionControl` speaks v2 controls only. Pickers behave as the app does (tap applies, popup date picker); the prototype's own stepper, grid, country sheet and bank list are dropped |
| Record answers | `modals/AddDebtSheet`, `debts/redesign/AddDebtOptionSheet`, `AddBorrowForm`, `AddInstallmentForm`, `modals/AddCreditCardSheet` (`PaymentMethodSetupSheet`), `goals/new/NewGoalFlow`, `subscriptions/AddSubscriptionSheet`, `savings-v3/AddHoldingSheet`, `PocketFormSheet`, `accounts/AddAccountSheet`, `modals/IncomeSheetForm` via `openNewPayday(prefill)`, `income/IncomeVariesSheet` (p7) | Debt forms and the card sheet: `planFields?: boolean` (false) renders a "For your plan" group saved in the same write as the record: for a debt, rate and how it is quoted, standing (cheques or a trust receipt are `legal`), agreed schedule, monthly payment, due day, expected by; for a card, pays in full, monthly payment, statement day, rate. `AddBorrowForm`: `lenderRow?: boolean` (false), "From: a person / a bank or company", writes `personal` or `general`. `useNewGoalForm` `FlowSeed` gains `name?`, `targetAmount?`, `targetDate?`. `AddSubscriptionSheet`: `seed?: {name, amount, cycle}`. `AddCreditCardSheet`: title through the dictionary (a bug fix, same look) | `DebtPlanFields` (the group, one component for four forms). `lib/budget/recordSheets.ts`: `openRecordSheet(kind, {preset, editingId})` and a store watcher that returns the saved id (the tour's technique), so no sheet needs a new callback |
| What I know, Check my answers | `modals/ModalShell`, `savings-v3/V3SheetHeader`, `ProviderPickerSheet` then `AddAccountSheet`, `CountrySelect`, `CurrencySheet` | `budget/LedgerRow.tsx`: extract a presentational `LedgerRowBase`; `LedgerRow` composes it, `LedgerRow.render.test` unchanged | `PlanKnownSheet` (replaces `KnownSheet`, which only lists rows to a question), `AnswersSheet` (no app sheet lists answers with Change) |
| Leave | `ui/dialog/DialogProvider` `useConfirm` | none | none. Position kept locally in a new settings key `budgetPlannerDraft` (current question, intent); answers are already saved |
| Enough, end | the inline bubble, `ui/button`, `LedgerRowBase` | none | none |
| Plan review | `features/hero/HeroBand.tsx` (three cells), `LedgerList` look, `ui/card`, `ui/badge` | `budget/BudgetHero.tsx`: export `SplitBarView({parts})`, `SplitBar` composes it. `builder/FreeCapsule.tsx`: presentational extraction, `move?: {was, now}`, `onToBuffer?` optional. `budget/LearningNote.tsx`: `children?`, `why?` (default text unchanged). `ui/PromptBanner.tsx`: tone `'positive'`, `confirmLabel` and `onConfirm` optional in inline mode | `PlanReview`: `PlanFlow` review renders the seven segments of a stored plan; the v3 review shows tiers, moves and folds and reaches `PlanFlow` only through `toBudgetPlan` |
| A line, a step | `LineTile`, `TintedTile`, Buddgy-note pattern of `LineSheet`, `Card` | none | `LineExplainSheet` (read-only; `LineSheet` edits a stored line), `StepSheet` (composition; `SegmentPage` is a page) |
| Ranking what you owe | `LedgerRowBase`, `IconButton` up and down, the `SplitSavingsSheet` reorder | none | `OwedRankSheet` (no app screen ranks debts); proposed order pre-filled as Buddgy's suggestion, applied on confirm (D44) |
| Suggested trims, pay dates, prices updated, what-if | `Card`, `Button`, `Badge`, `PickerRow` rows, `LearningNote`, `PromptBanner` | none | compositions in `planner/` (no app equivalent) |
| Ask Buddgy | the topics sheet answers from the plan deterministically; its last row opens the real chat (`useBuddgyChat`) with the plan digest | none | `AskTopicsSheet` (composition) |
| Approve | `budget/sheets/ActivateSheet.tsx`, `BudgetPlanPage.onActivate`, store `activateBudgetPlan` | none | none. First plan: direct activation as the app does (the prototype's sheet with dashes is dropped); replacing a plan: the real sheet, fed by the mapped plan |
| First-plan cheer | `tour/BrandedPopup.tsx` | back guard closes the popup when `ghost` is absent (bug fix, same look, with a test) | none |
| Build it yourself (Blank) | `FreeCapsule`, `sheets/AddLineSheet`, `AmountField`, `LedgerRowBase` | none | `BlankBuilder` page on engine v3 (S9). Until S9 ships, Blank opens today's `PlanFlow` build |
| States | `ui/EmptyState`, `ui/SkeletonList`, `ui/OfflineBanner` | none | none |

Direction: production follows the app (`useLocale().dir`); the prototype's `dir="rtl"` frame is not carried over (qa4 row 55).

### 4.1 The 22 major mismatches of qa4

| Rows | Status |
|---|---|
| 30 (irregular income source) | Fixed in the prototype (QA4-30); ported in S2 |
| 45, 54 (plan mapping, answers store) | Decided: section 3.2 and 3.3 |
| 31 to 34, 39 (debt kinds, missing debt, card and borrow fields) | Decided: 0381 columns, `planFields`, `lenderRow`, `DebtPlanFields` |
| 48 (first plan and ActivateSheet) | Decided: the app's behaviour wins (direct activation, then the cheer) |
| 2 (inline bubble) | Decided: `TourBubble mode='inline'` |
| 3, 7, 12, 46 (describe box, question field, known sheet, line sheet) | Decided: new components above |
| 13, 41, 42 (LedgerRow, SplitBar, FreeCapsule bound to `PlanView`) | Decided: presentational extractions |
| 21, 25, 26 (number, category, provider pickers) | Decided: real pickers, two small variants; invented lists dropped |
| 4, 52 (old describe step, Blank) | Decided: Studio retired after one release cycle (S10); Blank rebuilt in S9 |

### 4.2 Existing builder code

Kept: `PlanFlow` (stored plans; Blank until S9), `LineSheet`, `ActivateSheet`, `AddLineSheet`, `CreateChooser`, `lib/budget/engine.ts` (v2: existing plans, `templates.ts` exports `CreateIntent`), `useBlocksCopy`.
Retired behind the flag, deleted one release cycle after 100%: `studio/StudioPage`, `OpenerStep`, `ScreenStep`, `QuestionControl`, `UnderstoodStep`, `ConflictStep`, `CommitmentSheet`, `KnownSheet`, `optionIcons`; `lib/budget/flow/*`; `studioDraft`, `studioEntities`, `studioPreview`, `situationAi`, the `build` refinement in `budgetAiClient` and `/api/budget/ai`, `benchmarks.ts`; `builder/ManualBuilder`, `BuilderBlockStep`; `useStudioCopy`, `flowCopy`, `studioCopy`; tests `flow.test`, `StudioPage.leave.test`, `OpenerStep.render.test`, `ScreenStep.clear.test`. The Studio cannot go before the Buddgy chat stops handing a `FlowState` to `StudioPage` (`ai-chat/plan/PlanBlock`, `PlanQuestionCard`, `hooks/useBuddgyChat`, `lib/buddgy/plan/chatPlan`, `parseTyped`, `planSummary`, `planTurns`, `sheets/AdjustSheet`, `factsFromStore`, `learnHooks`): S10. E2e specs on the Studio, rewritten in S10: `round4/stu-1-intents`, `stu-5-entry`, `onb-5-budget-handoff`, `onb-7-arabic`, `ios-1-scroll-prefill`, `round3/p-planner-conflicts`, `round2/r1-core`, `a-onboarding`, `n-navigation`.

## 5. Flag and rollout

Flag `planner_v3`, a `feature_flags` row made on the admin Flags page (a missing row reads as off; no migration). Read with `useFeatureFlag('planner_v3')` in `budget-setup/page`, `BudgetPlanPage` and `useBudgetTakeover`.

1. Off by default; `enabled` with `rollout_pct` 0 reaches staff only (`/api/flags` passes `isStaff`).
2. QA on dev.buddget.app: synthetic `qa-e2e-*` users are not staff; the journeys force the flag the way the tour specs force `onboarding_v2` (`forceFlags` in `e2e/journeys/lib/fixtures.ts` on p7), through a new fixture option `planner: true`. No app code or environment variable is added for it.
3. Shadow run (document 13, rollout step 0): a `__planner` QA hook runs the engine over the signed-in store and returns invariant results and counts only. Run on seeded users by the cloud runner; over real testers only with the owner's word (section 7).
4. Both native apps rebuilt (owner's word) and the minimum version raised before `rollout_pct` goes above 0 for testers, so no old build writes a debt while the planner relies on its new fields.
5. 100%, then retire section 4.2 after one release cycle. Rollback is the flag; the migrations stay.

## 6. Slices (stacked PRs, base `claude/onboarding-tour-p7`)

Each slice: written, type-checked, diff-audited, PR opened. Its tests are written in the slice; they run, with `npm run verify`, only on the owner's word. At most two slices are built at a time; each uses its own worktree with the symlinked `node_modules`.

| Slice | Needs | Scope and files | Risk tier | Tests written | Model |
|---|---|---|---|---|---|
| S1 Engine | p7 | `src/lib/planner/{money,schedule,keys,reference,policy,catalog,types}.ts`, `engine/*`, `market/*`, `heldRates.json`; `simulation/export-golden.mjs`; fixtures; coverage include | Deep (financial calculations) | `invariants`, `regressions`, `deviations`, `property`, `n2` to `n6`, `world`, `golden`, `determinism` | Opus |
| S2 Intake and adapter | S1 | `planner/intake/*`, `planner/profile/fromStore.ts` (store selectors, four starts) | Deep | `validation.replay`, intake parts of `regressions` and `world`, `fromStore` | Opus |
| S3 Data | p7 | migrations 0381 to 0383; `database.types.ts`; `Debt` type and `debtMapper` (new fields, null kept); `planner_answers` mapper, sync registration, store slice, `planner/profile/confirmAnswer.ts` (the one write path for answers) | Deep (migrations, RLS, sync) | mapper round trip; an old-build payload upsert keeps the new columns; sync tier order; two devices answering different questions both replay; RLS on `planner_answers` as a `test:pg` spec (the local QA database stops at migration 0130, so this spec runs only after it is brought up to date, or is checked by a live `EXPLAIN` and a policy read) | Sonnet |
| S4 Plan mapping | S2 + S3 | `planner/toBudgetPlan.ts`, `planner/savePlan.ts` (draft plan, categories, `planner` jsonb), re-open diff ("what changed"), `planner/market/snapshot.ts` wiring, `__planner` QA hook | Deep (financial, persistence) | `toBudgetPlan`, re-open and snapshot diff | Sonnet; Opus reviews the mapping before the PR |
| S5 Shared variants | p7 | `TourBubble`, `BrandedPopup`, `StudioHeading`, `NumberPickerSheet`, `CurrencyList`/`CurrencySheet`, `CategoryPickerSheet`, `LedgerRowBase`, `SplitBarView`, `FreeCapsule`, `LearningNote`, `PromptBanner` | Shared component (behaviour on several screens) | existing render tests unchanged; one render test per new prop; `BrandedPopup` back without ghost; `TourBubble` inline has no fixed position | Sonnet |
| S6 Record sheets | S3 + S5 | `DebtPlanFields`, `planFields`, `lenderRow`, `FlowSeed`, subscription `seed`, card title, `lib/budget/recordSheets.ts` | Complex UI with data writes | each form saves its new fields in one write; defaults render unchanged; watcher returns the saved id | Sonnet |
| S7 Question flow | S4 + S6 | `PlannerPage`, `QuestionBar`, `PlanQuestionField`, `DescribeBox`, `AnswersSheet`, `PlanKnownSheet`, enough and end, leave, `budgetPlannerDraft`, `plannerCopy` (en, ar), flag gate on `/budget-setup` | Complex UI (multi-step, back and history, iOS swipe-back, keyboard, state across routes) | Playwright `e2e/journeys/specs/planner/q-flow.spec.ts` (four starts, back, skip, leave and resume, Arabic), listed in `e2e/README.md` | Sonnet |
| S8 Review and approval | S7 | `PlanReview`, `LineExplainSheet`, `StepSheet`, `OwedRankSheet`, trims, pay dates, prices updated, what-if, `AskTopicsSheet`, approval and cheer, `CreateChooser` intents routed under the flag | Complex UI plus financial state (ranking, activation, tour status) | unit for moves and summaries; Playwright `planner/approve.spec.ts` (first plan direct, replace via ActivateSheet, ranking, Budget stop done, Undo restores it) | Sonnet |
| S9 Blank on v3 | S8 | `BlankBuilder`, Blank routed under the flag | Complex UI | Playwright `planner/blank.spec.ts` | Sonnet |
| S10 Chat re-point and retirement prep | S8 | Buddgy chat hands an intent to `PlannerPage` under the flag; Studio e2e specs flag-aware | Shared behaviour | `useBuddgyChat` plan hand-off test; the nine specs of 4.2 pass in both flag states | Sonnet |
| S11 Retirement | S10, one release cycle after 100% | delete section 4.2's retired code and tests | Deep (deletion across many importers) | `tsc`, the suites above | Sonnet |

PR order (one base each, linear): p7 <- S1 <- S2 <- S3 <- S4 <- S5 <- S6 <- S7 <- S8 <- S9 <- S10 <- S11. The Base column says what a slice needs. Build waves (at most two at once, separate worktrees): 1. S1 and S3. 2. S2 and S5. 3. S4 and S6. 4. S7. 5. S8. 6. S9 and S10. Later: S11. The second slice of a wave is rebased onto its place in the order before its PR opens; S3 and S5 touch no file of S1 and S2, so the rebase is clean. UI slices follow the approved prototype as their mockup; a screen that differs from it goes back to the owner first (UI rule). After S8, the stack goes to `dev` for the owner's test.

## 7. Questions for the owner

1. **Merge order.** The stack sits on the onboarding PRs (#141 to #146, #153). Merge onboarding first (recommended), or rebase S1 to S3 onto main to merge earlier? Cross-PR dependencies: #139 (D43, migration 0378) makes money owed to you a receivable and repayments money in; the planner's "owed to you" reads it. #140 (D45, D46, 0379) and #151 (D47, 0380, stacked on #140) decide what a card owes; the planner's card balances and the "charged to cards, not paid yet" line are only right once they land. 0381 to 0383 assume 0377 to 0380 keep their numbers.
2. **Live migrations.** Apply 0381 (eight nullable columns on `debts`), 0382 (one nullable column on `budget_plans`) and 0383 (new table `planner_answers`) on `tzioppxwsljhlglyducm` before S3 merges? All additive, no backfill.
3. **Shadow run over real testers' records.** It reads every tester's money records on the device and reports counts and invariant results only. Allowed before stage 4 of the rollout?

Owner actions (not questions): create the `planner_v3` row; the native rebuild and minimum version before testers get the flag.
