# Audit 02: Budget Builder, question graph, engine, AI layer (code audit, read-only)

Date 2026-12-01. Method: static reading of the worktree only. Nothing was run (no tests, no type-check, no server). "Confirmed" below means confirmed by reading code, not by execution. Paths are relative to `src/` unless they start with `docs/` or `supabase/`.

Notes on inputs: `audit/00-findings-from-brief.md` appeared mid-audit and is used for the B-row mapping (section 14). The owner's testing report is still absent (DECISIONS O1). `CLAUDE_CONTEXT.md` "Budget v2" is partly stale: it documents `stressTest.stressPlan` and `StressTestSheet`, which were deleted 2026-11-13 (`docs/ARCHIVED_FEATURES.md:12`); no file under `src/` matches "stress". A separate `ReviewPage` does not exist: review is `PlanFlow` with `mode="review"` (`components/features/budget/PlanFlow.tsx`).

## 1. Entry, modes, screens

| Piece | File | What it does |
|---|---|---|
| Page shell | `components/features/budget/BudgetPlanPage.tsx:53` | Takeover order: `building` (PlanFlow build, or legacy `ManualBuilder` only when `NEXT_PUBLIC_LEGACY_BUDGET_BUILDER=1`, :112) > `studio` (StudioPage, :128) > `review` (PlanFlow review, :142) > `creating` (CreateChooser, :178) > plan view. With no plan the chooser is the page (:181). |
| Takeover state | `components/features/budget/useBudgetTakeover.ts:24` | All screens are React state, not routes. Hardware back is a `registerBackGuard` (:58-70): from builder it exits; from studio it closes the studio and returns to the chooser (`setStudio(null); setCreating(true)`); from review it closes review. It never steps back one question. |
| Chooser | `builder/CreateChooser.tsx:37` | Three intents (`save`, `goal`, `debt`, `lib/budget/templates.ts:71`), plus Blank, Template, Copy, "continue draft". Badge "using N months of data" from `averageCycles` (:43). Intent seeds priorities (`INTENT_PRIORITIES`, templates.ts:76, note: not wired in studio, the flow only uses `intent` through `applyAnswers` `implied`, toFacts.ts:137). |
| Studio (AI/guided mode) | `studio/StudioPage.tsx:74` | Opener, conflicts, "what I understood", question cards, build. See sections 2, 3, 7. |
| Manual mode | `PlanFlow.tsx:51` mode `build` | Start screen "Use my data" (`templateDraft(buildFactsFromStore, 'mine')`, :87-93) or blank; then seven segments (blocks); per-block "Skip"/"Done"; `AddLineSheet` with block icon sets and no benchmarks or suggestions (`suggestions={[]}`, :127). Legacy stepper `ManualBuilder.tsx`/`BuilderBlockStep.tsx` only behind the env flag (not audited further). Templates (`templates.ts:12`): `mine`, `essentials`, `debt`, `saver` = the same engine with nudged `securityLean`/priorities. |
| Review | `PlanFlow.tsx` mode `review` | Headline from `reviewSummary` (reviewState.ts:45): "N segments to check" / "ready" / "over income by X", one debt-free-month fact, segment list, per-segment "Looks right", Activate blocked while any segment has an `estimated` line unchecked or the plan exceeds income (`canActivate`, reviewState.ts:56). "Ask Buddgy" opens `AdjustSheet`. |
| Line sheet | `sheets/LineSheet.tsx:160-180` | Edit amount, currency, due day, essential, lock; shows history sizing note or the line `rationale` plus "high/estimated" confidence. |
| Adjust | `sheets/AdjustSheet.tsx` | Text request -> `/api/budget/ai op adjust` -> ops -> preview diff -> apply with Undo; up to 2 memory proposals with switches. |
| Activate | `sheets/ActivateSheet.tsx`, `hooks/usePlanActions` | Confirm replacing the active plan from the current cycle (`budget_plan_activations`). |
| Chat-driven builder | `lib/buddgy/plan/chatPlan.ts` | Same flow reducer inside a Buddgy chat; skips the opener (`initialFlow`, :34-37); hands the flow to StudioPage via `budgetStudioHandover`. |

## 2. Free-text opener ("describe your situation")

- Not mandatory. `OpenerStep` (`studio/OpenerStep.tsx`) offers a Skip button only after a failure or an empty read (:115-119); there is no skip on first view. It is not shown at all when offline (`showOpener` requires `isOnline()`, StudioPage.tsx:353), when resuming a draft (`state.opener`), or in the chat path. So: effectively "mandatory while online on a fresh run, skippable only after one failed attempt".
- Minimum 12 characters (`MIN_CHARS`, OpenerStep.tsx:16), max 1000 (`SITUATION_MAX_TEXT`, situationAi.ts:7), 20 s client timeout (:18). Text is stored in `useSettingsStore.budgetOpenerText` (device-local, persisted, cleared by `setText('')` on a successful read, OpenerStep.tsx:64, and on logout, useSettingsStore.ts:411). The original text is NOT kept after success and is never synced or shown again. On failure it stays so the user can retry.
- Model call: `POST /api/budget/ai {op:'situation'}` (route.ts:152), Gemini `TIER_MODELS.smart`, temperature 0.3, thinking budget 0, JSON schema `SITUATION_SCHEMA` (situationAi.ts:38). Prompt `SYSTEM` (:65-77): extract only what is explicitly stated, monthly amounts, totals for balances/holdings/goals, holdings, commitments; the text is data, not instructions. Reserved against quota feature `budget` and rate-capped by `ai_budget_per_hour`.
- Extractable fields (exhaustive): the 50 ids in `ANSWERABLE` (situationAi.ts:14-20): income, incomeType, incomeStability, lowMonth, payFrequency, payday, housing, ownType, rent, rentFreq, rentIncludesUtilities, mortgagePayment, propertyCosts, household, dependents, youngestChild, schoolFees, childcare, partnerRole, supportsOthers, supportAmount, transportMode, carOwnership, carPayment, lifestyle, foodFrequency, healthCover, hasDebts, debtKinds, cardPayFull, cardBalance, cardMin, loanBalance, loanMin, bnplMonthly, familyOwed, studentBalance, studentMin, taxOwed, behind, arrears, savingsOnHand, emergencyMonths, retirement, investing, investMonthly, hasGoal, goalKind, goalTarget, goalSaved, goalMonths. Plus `amountCurrency` (ISO), `utilities` (number), `holdings[{kind: gold|stocks|crypto|property, value}]` (max 4), `commitments[{name, amount}]` (max 8, name 40 chars).
- Outside the schema: Gemini structured output cannot return other keys; any key not in `ANSWERABLE` is ignored by `parseSituation` (:137-139). Enum values outside a node's `opts` are dropped (`valid`, :95-113). Consequences: no subscriptions, no second debt of the same kind, no per-debt interest, no gold grams, no partner income, no city, no car sub-costs, no household allowance. Gold/stocks/crypto/property become `holdings` strings "kind|value" and set `investing='already'` (:192-195); they appear in the "understood" screen with a note (`ui.opener.holdingNote`, StudioPage.tsx:370) and are NOT used by `applyAnswers` and NOT written to any record (grep: no consumer of `a.holdings` outside StudioPage display/edit). `commitments` become `extraCommitments` bill lines (toFacts.ts:84-87), not records.
- Post-processing: implied gates (a rent implies renting, a card balance implies a card debt, `goalMonths` implies `goalTiming='by_date'`), zeros dropped for income/savings, "owes nothing" drops all debt fields (:153-176). Amounts in another currency are converted with live store rates; with no rate every amount is dropped and reported (`toBaseCurrency`, :221-249). Only a fiat currency is understood; no gold unit.
- Visible and editable? Yes, partly. After the read, the "understood" screen (`UnderstoodStep`, StudioPage.tsx:364-410) lists each picked-up answer with an Edit action (opens the normal question or the `CommitmentSheet` for commitments/holdings/utilities), notes dropped answers and unconverted currency. Conflicts with what the app holds go to `ConflictStep` first, one choice at a time ("app" or "typed"; unchosen defaults to the app value). There is no "reject all", no per-row delete for normal answers (only for commitments/holdings), no display of the original sentence, and nothing is saved before this screen except `saveToProfile(after.a)` which runs in `land()` before the user confirms (StudioPage.tsx:121). So "nothing saved before confirmation" is false today: housing, household, dependents, incomeStability, hasCar, priorities, etc. are written to `profiles.financial_profile` and `profile` at `land()`.
- Voice: `lib/voice/transcribeAudio.ts` posts base64 audio to `POST /api/voice/transcribe` (Groq `whisper-large-v3`, Egypt-first vocabulary prompt, language auto-detected, 3.3 MB cap, 12 s timeout, quota feature `voice`, phantom-transcript filter). It is offered in: bottom-nav voice expense (`useVoiceExpense`, `classifyVoiceIntent` routes to quick-add or the full brain), Buddgy chat mic (`useChatVoice`), pending-captures chip, QuickAdd FAB. It is NOT offered in the builder opener (no mic in `OpenerStep.tsx`), nor in onboarding free text in this scope.

## 3. Question graph

Files: `lib/budget/flow/{nodes,flow,derive,known,toFacts,conflicts,profile,types,questionText}.ts`. 91 nodes (count of `n(`/`follow(` calls in nodes.ts:19-147) in 10 modules: found, income, housing, household, life, debts, security, goals, annual, priorities. Tiers: `core` always asked when applicable; `std` shares a budget of 4 per run (`STD_BUDGET`, flow.ts:22) ranked by `stake` (x1.6 for the intent's focus modules, `FOCUS`, :14-19) and an escalating stake floor by number of screens asked (0 / 0.3 / 0.4 / 0.55 at <10, <14, <18, more screens, :42-45); `follow` unlocked by a parent, never cut by budget (but `worthAsking` applies only to std, :46). Checks with `needs` fire at module boundaries (`nextQuestion`, :66-78). Default `stake` 0.2 for `n`, 0.3 for `follow`. Control types: confirm, chips, multi, amount, stepper, toggle, slider.

Module order by intent (flow.ts:6-11): save/mixed: found, income, housing, household, life, debts, security, goals, annual, priorities; goal moves goals after income; debt moves debts after income. `createFlow` presets `hasDebts=true` for debt and `hasGoal=true` for goal (:26-27).

| id | module | control | condition (summary) | tier | stake |
|---|---|---|---|---|---|
| confirmIncome | found | confirm | known income | core | 1 |
| income | income | amount | always | core | 1 |
| incomeType | income | chips (7) | income unset or > 0 | core | 0.6 |
| incomeStability | income | chips | type salary | follow | 0.5 |
| jobSecurity | income | chips | type salary | std | 0.3 |
| lowMonth | income | amount (skippable) | stability not fixed | follow | 0.4 |
| taxSetAside | income | chips | freelance/business/mixed/seasonal | follow | 0.3 |
| taxPct | income | stepper 5-40 (skip) | taxSetAside not_yet | follow | 0.25 |
| payFrequency | income | chips | salary/benefits/allowance | follow | 0.2 |
| payday | income | stepper 1-31 | those, and monthly | follow | 0.2 |
| housing | housing | chips (rent/own/family/company) | always | core | 0.8 |
| ownType | housing | chips mortgage/paid_off | housing own | follow | 0.6 |
| rent | housing | amount | renting | follow | 0.7 |
| rentFreq | housing | chips | rent > 0 | follow | 0.35 |
| rentCheck | housing | chips stated/records | renting and `known.rentConflict` | follow | 0.4 |
| rentIncludesUtilities | housing | toggle | rent > 0 or company | follow | 0.2 |
| mortgagePayment | housing | amount | mortgage | follow | 0.7 |
| mortgageYears | housing | stepper (skip) | mortgage | follow | 0.1 |
| propertyCosts | housing | amount (skip) | own | follow | 0.3 |
| familyContribution | housing | toggle | family | follow | 0.4 |
| familyContributionAmount | housing | amount | contributes | follow | 0.5 |
| household | household | chips solo/couple/family | always | core | 0.5 |
| dependents | household | stepper 1-10 | family | follow | 0.35 |
| youngestChild | household | chips | dependents > 0 | follow | 0.3 |
| schoolFees | household | amount (skip) | school/teen | follow | 0.45 |
| childcare | household | amount (skip) | under5 | follow | 0.45 |
| partnerRole | household | chips shares/separate/no_income/no_partner | couple or family | std | 0.4 |
| partnerSharePct | household | slider 10-100 | shares | follow | 0.35 |
| supportsOthers | household | toggle | always | std | 0.42 |
| supportAmount | household | amount | supports | follow | 0.45 |
| confirmBills | found | confirm | known bills > 0 | core | 0.5 |
| transportMode | life | chips | always | std | 0.3 |
| carOwnership | life | chips | car, no loan kind | follow | 0.4 |
| carOverlap | life | chips | car and loan kind | follow (needs life,debts) | 0.4 |
| carPayment | life | amount | car payment is own debt | follow | 0.6 |
| foodFrequency | life | chips | always | std | 0.25 |
| lifestyle | life | chips | always | std | 0.35 |
| healthCover | life | chips | always | std | 0.3 |
| healthCost | life | amount (skip) | partial/none | follow | 0.3 |
| chronicMeds | life | toggle | partial/none | follow | 0.2 |
| chronicAmount | life | amount | meds | follow | 0.3 |
| cashHeavy | life | toggle | has history | std | 0.2 |
| confirmDebts | found | confirm | known debts > 0 | core | 0.6 |
| moreDebts | debts | toggle | known debts > 0 | std | 0.45 |
| hasDebts | debts | toggle | no known debts, intent not debt | core | 0.6 |
| debtKinds | debts | multi (card, loan, bnpl, family, student, tax) | is debtor | follow | 0.5 |
| cardPayFull / cardBalance / cardMin / cardApr | debts | toggle / amount / amount / chips (under15,15_25,over25,unknown) | card kind | follow | 0.4 / 0.5 / 0.5 / 0.4 |
| loanBalance / loanMin / loanApr | debts | amount / amount / chips | loan kind | follow | 0.5 / 0.5 / 0.35 |
| bnplMonthly / bnplLeft | debts | amount / stepper 1-36 | bnpl | follow | 0.45 / 0.2 |
| familyOwed / familyMonthly | debts | amount / amount | family kind | follow | 0.4 / 0.3 |
| studentBalance / studentMin | debts | amount / amount | student | follow | 0.3 / 0.3 |
| taxOwed / taxPlan | debts | amount / chips | tax | follow | 0.5 / 0.3 |
| behind / arrears | debts | toggle / amount | debtor with debts / behind | follow | 0.4 / 0.5 |
| debtStrategy | debts | chips avalanche/snowball/balanced | 2+ debts | follow | 0.4 |
| debtExtra | debts | amount (skip) | intent debt, 1+ debt | follow | 0.5 |
| saveTarget | security | chips p10/p20/p30/custom/unsure | intent save | core | 0.7 |
| saveCustom | security | amount | custom | follow | 0.6 |
| saveObstacle | security | multi | intent save | core | 0.5 |
| savingsOnHand | security | amount | always | core | 0.5 |
| savingsInTracked | security | toggle | tracked accounts and savings > 0 | follow | 0.5 |
| emergencyMonths | security | stepper 1-12 | always | std | 0.25 |
| lifeInsurance / insurancePremium | security | toggle / amount | dependents or partner no_income / yes | std / follow | 0.45 / 0.25 |
| retirement / retirementAmount | security | chips employer/self/none / amount | always / self | std / follow | 0.25 / 0.3 |
| investing / investMonthly | security | chips already/want_to/not_now / amount | no high-APR debt and >= 1 month held / already | std / follow | 0.2 / 0.3 |
| zakatMode / zakatAmount | security | chips yes_auto/yes_amount/no / amount | always / yes_amount | std / follow | 0.2 / 0.35 |
| confirmGoals | found | confirm | known goals > 0 | core | 0.4 |
| hasGoal | goals | toggle | no known goals, intent not goal | std | 0.3 |
| goalKind | goals | chips (8) | wants goal | follow | 0.2 |
| houseScope / educationFor | goals | chips | kind house / education | follow | 0.3 / 0.2 |
| goalTarget / goalSaved | goals | amount | wants goal / target > 0 | follow | 0.5 / 0.25 |
| goalTiming / goalMonths / goalMonthly | goals | chips / stepper 1-120 / amount | by_date / by_amount | follow | 0.3 / 0.4 / 0.4 |
| anotherGoal / goal2Target / goal2Months | goals | toggle / amount / stepper | first goal under 30% of slack | follow (needs all) | 0.2 / 0.25 / 0.25 |
| annualKinds / annualTotal | annual | multi (7) / amount | always / any kind | std / follow | 0.3 / 0.35 |
| bigSoon / bigSoonAmount / bigSoonMonths | annual | multi / amount / stepper 1-24 | always / any | std / follow | 0.35 / 0.45 / 0.4 |
| priorities | priorities | multi max 3 | always | core | 0.3 |
| securityLean | priorities | slider 0-100 | slack > 12% of income | follow | 0.25 |
| housingChange | priorities | chips | housing > 40% of income | follow (needs) | 0.3 |
| deficitPlan / extraIncome | priorities | multi / amount | slack < 3% / extra_income chosen | follow (needs) | 0.9 / 0.5 |
| goalAdjust / goalMonthsNew / goalTargetNew | goals | chips / stepper / amount | goal need > 60% of slack, not by_amount | follow (needs) | 0.8 / 0.5 / 0.5 |
| goalVsSafety | goals | chips | goal and (under 1 month held or high-APR debt) | follow (needs) | 0.6 |
| cutFirst | priorities | multi | slack < 12% | follow (needs) | 0.5 |

Grouping into screens: `GROUPS` (nodes.ts:149-183) puts related fields on one card; `screenNodes` (flow.ts:203) reveals children as the parent gets a value.

How "known" facts skip questions: `knownFromStore` (known.ts:13-50) builds `FlowState.known` from live data and the remembered `budgetProfile`; `isKnown` (flow.ts:34) skips any non-confirm node whose id is in `known`; confirm cards (confirmIncome/Bills/Debts/Goals) show counts and "That's not right" deletes the known value (`answer`, flow.ts:80-95). Live data overrides remembered answers (income, housing, rent, household, dependents, supportsOthers, lifestyle, transport, food, cash, savings, debts, goals counts). Per-plan decisions never carried into `known`: priorities, securityLean, cutFirst, saveTarget, saveCustom, debtStrategy (`NOT_CARRIED`, known.ts:6), but see finding E-8.

Back / persistence:
- In-studio Back uses `trail`, an in-memory stack of prior `FlowState`s (StudioPage.tsx:86, 293-299). It is NOT persisted: after leaving and resuming, Back is gone. The "Known" sheet (list icon) lets the user reopen any earlier answer (`focusId`, `applyScreen(..., reopened=true)` then `pruneInapplicable`, flow.ts:228-256). Going back to the free text is not possible once `opener:'done'`.
- Persistence: every committed screen saves `StudioDraft` (v3) in `useSettingsStore.budgetStudioDraft`, device-local, 7-day expiry (`studioDraft.ts:13`), resumed only when the same `intent` reopens. Answers that belong on the profile are written as they land (`saveToProfile`, `PROFILE_ANSWERS`, profile.ts:8-33): household, monthlyRent (only when `a.housing==='rent'`), rentIncludesUtilities, lifestyleTier, foodFrequency, transportMode, emergencyFundConfig.targetMonths, financial: housing, dependents, supportsOthers, incomeStability, hasCar, priorities, securityLean, investInterest, cashHeavy. Everything else (income, debts, goals, savings) becomes records only at build time (section 7).
- Device back: exits the studio to the chooser, keeping the draft (:62-64); it does not warn or go back a question. In `ConflictStep` there is an on-screen back but hardware back still exits.
- Readiness: `flowReadiness` (flow.ts:144-152) = share of stake-weighted items answered; "Build now" appears when `canBuild` (income and housing answered) and percent >= 85 (:151). Skipped ("estimate") items count half.

## 4. Engine (deterministic)

Files: `lib/budget/engine.ts` (`ENGINE_VERSION='v2'`, :6), `facts.ts`, `factsFromStore.ts`, `benchmarks.ts`, `validate.ts`, `debtPayoff.ts`, `bufferAbsorb.ts`, `learned.ts`, `flow/toFacts.ts`. There is no `stressTest` (deleted).

### 4.1 Every constant, ratio, cap, floor, rule

| Constant / rule | Value | Where | Notes |
|---|---|---|---|
| SPEND_CUSHION | 1.1 | engine.ts:21, 333 | No-income plan: income := 1.1 x (fixed + everyday targets) |
| FULL_EVIDENCE_CYCLES | 3 | :22 | Fewer cycles blend history with benchmark |
| CASH_HEAVY_TRUST | 0.5 | :24 | History weight halved |
| PERSONAL_SCALE_MIN / MAX / KEYS / VISIBLE | 0.5 / 2 / 2 / 0.1 | :26-29 | Median ratio of own spend to benchmark, needs 2 categories with history |
| ESSENTIAL_KEYS | groceries, health, transport | :30 | |
| CUT_ORDER | fun, shopping, dining, other, family, transport, health, groceries | :32 | User `cutFirst` goes first (:328) |
| ESSENTIAL_FLOOR | 0.7 | :33 | Essential everyday lines never trimmed below 70% of their blended figure |
| STARTER_MONTHS_TO_FUND | 6 | :34 | Starter safety = (essentials - savings)/6, capped at 10% of income (:341-344) |
| SAFETY_FAST_MONTHS | 2 | :35 | Thin net (< 1 month held) fills in about 2 months |
| FULL_NET_MONTHS_TO_FUND | 12 | :36 | Horizon = 6 months (or 3 if goalVsSafety safety_first) once >= 1 month held (:417) |
| VARIABLE_INCOME_FALLBACK | 0.8 | :37 | Basis = min(floor, income); floor missing or 0 -> 80% of income (:86-93) |
| DEBT_SHARE_WARN / HARD | 0.36 / 0.5 | :39-40 | Warnings only, on debt minimums / income |
| NEEDS_SHARE_WARN | 0.6 | :42 | Warning only |
| COSTLY_APR | 15 | :44 | Debt at or above is "costly" and outranks saving |
| ASSUMED_APR | credit_card 25, personal 12, loan 12, installment 0 | :46 | Used when `apr` null. Real store debts never carry an APR (no field on `Debt`), so this is always the rate for tracked debts |
| ARREARS_MONTHS | 3 | :48 | Overdue cleared over 3 months |
| RETIREMENT_TARGET | 0.05 | :49 | Starter retirement line max 5% of income, only if `retirement==='none'`, no costly debt, >= 1 month held, takes 25% of slack |
| GOALS_SHARE_CAP | 0.35 | :51 | Goals scaled proportionally to <= 35% of income |
| TAX_RESERVE_MAX | 0.4 | :52 | Reserve = income x clamp(taxReservePct, 0, 0.4); never trimmed |
| Lifestyle trim | 0.85 + lean/100 x 0.2 (0.85 to 1.05) | :232 | Multiplies every everyday target |
| Low-income scale | min(1, 0.6 x (income - fixed) / benchmark sum) | :254 | Benchmarks shrink so everyday <= 60% of what fixed costs leave |
| Payoff pace | 24 months (priority debt or costly target), else 36 | :19-20, 403 | Extra payoff = min(pace cap, slack share) |
| Payoff slack share | 0.7 (costly target), 0.6 (user wants debt), 0.4 otherwise | :405 | `debtExtra` stated replaces pace (:401-402) |
| Safety share of slack | thin: 1; else min(0.8, 0.35 + (1 - lean/100) x 0.35 + 0.1 if priority safety) | :419 | |
| Thin-net surplus rule | if slack > 30% of income, push extra to the net keeping 30% flexible | :423-427 | |
| Safety target months | max(user target, 6 if variable/dependents/job uncertain, 9 if self-employed with dependents), cap 12 | :409-412 | Default user target 3 (`DEFAULT_TARGET_MONTHS`, factsFromStore.ts:50) |
| Invest | needs `investInterest`, no card or costly debt, >= 1 month held; takes 60% of slack if priority invest else 35%; capped at stated `investMonthly` | :429-430 | |
| Safety-first goals | goals x 0.5 while savings < 1 month of essentials | :367 | |
| Save-target shave | `saveTargetPct` (10/20/30% or custom up to 60%) pulled from everyday above floors | :547-554, toFacts.ts:11,144 | A fixed percentage the user picks |
| Zakat | auto = 2.5% of liquid savings / 12 | toFacts.ts:12,131 | Fixed rate |
| Default tax reserve | 15% when freelance/business with no answer | toFacts.ts:10,57 | |
| Unstated debt payment | balance / 12 | toFacts.ts:161-165 | |
| Debt APR chips | under15 = 10, 15_25 = 20, over25 = 30; student 5; tax 20; bnpl, family 0 | toFacts.ts:6,182-184 | |
| Benchmark ratios (no absolute table) | groceries 12%, dining 5%, transport 8%, health 3%, shopping 4%, fun 4%, family 3%, other 3% of income; utilities 6%; housingCap 33% (UAE 35%, EG 30%, SA 33%); housingHardCap 50%; essentialsShare 55% (EG 60%) | benchmarks.ts:49-64, 72, 91, 110 | housing caps are warnings only |
| Headcount | adults 1/2/2 (solo/couple/family) + dependents x 0.6 | benchmarks.ts:163-168 | |
| Food frequency factor | everyday 1.5, mostdays 1.2, sometimes 0.8, rarely 0.4 | benchmarks.ts:156-161 | dining only |
| Transport | per household by mode; x1.6 if more than one adult | benchmarks.ts:190 | |
| Income history | variable if CV > 0.2, mixed if > 0.08, needs >= 3 months of 6 | factsFromStore.ts:47-49,70-76 | |
| Evidence cycle | >= 3 rows to count a cycle; median of 3 cycles else mean | factsFromStore.ts:79,107-111 | |
| Validator | line cap 10 x income; trim order grow (keep 0), everyday (keep 70%), unlinked goals (0), safety (0); tolerance max(1, 0.2% income); remainder to Buffer | validate.ts:41-49,67 | |
| Learning | multiplier clamp 0.6 to 1.6, base rate 0.5/sqrt(n), full trust at 3 signals, rebuild window 14 days; month-close ignores 0.9 to 1.1 | learned.ts:20-26,56 | Applied to everyday targets and safety |
| Debt-free date | snowball only (smallest first), no interest, 600 month cap | debtPayoff.ts:8-54 | Ignores the engine's avalanche choice and APR |

### 4.2 Allocation order (buildPlan, engine.ts:320-649)

1. Income basis (:86): fixed income as stated; variable/mixed = min(slow month, income), default 80%. No income: spend-based plan with 10% cushion.
2. Fixed lines (:95-199), never trimmed, in this order: rent/mortgage (only if housing rent or own and rent > 0), one Utilities line (tracked bill > stated > benchmark, only when rent excludes utilities), tracked recurring bills, described commitments, Home upkeep, School, Childcare, Health costs, Insurance, Subscriptions (live total), each debt's minimum (balance/12 if unstated), arrears / 3.
3. Everyday targets (:224-289) per category from benchmark (country x lifestyle x household), blended with 3-cycle history by evidence weight, scaled to 60% of leftover capacity, learned multiplier, lifestyle trim.
4. Wants before shaving: goals (scaled to 35% cap), starter safety net, zakat (stated), yearly costs, own retirement, tax reserve.
5. Deficit handling (:370-383): shave everyday in cut order to floors; then goals from lowest priority; then safety; then yearly. Debts, bills, tax, retirement, zakat are not trimmed, so a deficit remains as negative `free` and a risk string.
6. Slack waterfall (:385-432): extra debt payoff (if priority debt, a card, or costly debt) -> full safety net -> investing -> starter retirement -> save-target shave -> remainder to Buffer.
7. Risks (:593-635): English strings for no income, variable income, over income, housing share, under 1 month held, debt share 36%/50%, arrears, needs 60%, missing tax reserve. These are stored on the plan (`rationale.risks`) but never rendered (finding E-2).

Percent rules in effect: 10% starter cap; 35% goals cap; 60% of leftover for everyday benchmarks; 70% essential floor; 70/60/40% slack shares to extra payoff; 35-80% safety share; 60/35% invest; 25%/5% retirement; 0.85-1.05 lifestyle trim; save target 10/20/30%; zakat 2.5%; tax 15% default; benchmark ratios when no absolute table. These are heuristics, not a standard allocation like 50/30/20, except that the needs warning cites it (:632).

### 4.3 How it handles specific situations

| Situation | Behaviour |
|---|---|
| Several income sources | `projectedIncomeForMonth(sources, base, rates, ...)` sums projected income into ONE `monthlyIncome` (factsFromStore.ts:163). The engine sees one number; no per-source timing or reliability, except the stability inference from 6 months of events. A second (secondary) income conflicts with the studio's single `income` question. |
| Pay frequency | Not in the engine. Weekly/biweekly only affect the created income source (amount per paycheck, `paydaysPerMonth`, studioEntities.ts:84-87). The plan is monthly only. |
| Currencies | Single `baseCurrency`. Every stored amount is converted to base via `convertCurrency` with live rates in `factsFromStore`. Studio amounts are in base. Benchmarks apply only when the country's currency equals base (`getBenchmark`, benchmarks.ts:145-149), else ratios. A plan line can carry its own currency (`BudgetPlanCategory.currency`), converted by `effectivePlanCategoryAmountInBase` (unconvertible rows count 0, budgetPlans.ts:40-49), so a plan can silently under-add. AdjustSheet sends base amounts (QA #11). |
| Deficits | See 4.2 step 5; essentials keep a "minimum" (lifestyle 'minimal' benchmark) only for keys with no history (:239,262). Cliff at fixed = income-1 (QA P2). |
| Actual bill vs benchmark | Tracked bills and stated amounts are used as given; benchmark appears only where nothing was stated (utilities, everyday). Exceptions: described Health vs everyday Health double count when history exists (QA #12, engine.ts:241); rent-record conflict is a user choice. |
| Debts in other currencies | Converted to base at the current rate (`debtToBase`, liveLinks.ts:133). Interest is never modelled. |
| Non-currency units (gold) | Gold debts: `isGold` or currency XAU; balance = grams x gold price x karat purity (calculateDebtRemainingInBaseCurrency, calculations.ts:969-982). If the gold price is unavailable the balance is 0 and `liveDebts` drops the debt (liveLinks.ts:144): the plan silently loses it. Savings in gold: `savingsAccountBalanceInBase` returns null when unpriced, counted 0 (liveLinks.ts:286). The studio cannot create gold debts (`isGold:false`, studioEntities.ts:115). |
| Debt minimums | Card: balance x `minimumPaymentPercent` (default 5%, computeCreditCardBalance.ts:261-267). Other: scheduled instalment (any frequency to monthly), else 0 (liveLinks.ts:145-150): a loan without a schedule adds NO line and no minimum. |
| Debt kind in store | `debtKind` only returns credit_card, installment, personal (liveLinks.ts:127-131); `loan` exists only for studio answers. So tracked loans get 12% assumed APR when "personal" and BNPL 0%. |

### 4.4 Benchmarks and where numbers come from (benchmarks.ts)

- File comment (:8): "Absolute monthly figures in the country's own currency. Heuristic v1: tune freely, nothing depends on exact values." No version, no per-number date, no city granularity: `country` only (`profile.country`, aliases :128-143). City is not used.
- Countries: EG (EGP), AE (AED), SA (SAR); anything else, or base currency different from the country's, uses share-of-income ratios (`GENERIC`).
- Sourced: EG utilities solo 700 / couple 1,000 / family 1,900 (comment :102-103 cites Ahram Online 2026-08-01 and Enterprise Egypt tariffs, "medium confidence: water and piped gas unsourced"); SA `perDependent` 700 (:121, derived from "market-sa S3"); housing hard cap 50% (comment :43-47 cites `docs/qa/campaign-2026-11-30-onboarding-budget/discovery/market-comparison.md` §5). Everything else (groceries, dining, transport, health, shopping, fun, phone, perDependent for EG/AE, supportingOthers, AE/SA utilities) has no source recorded in code. EG groceries per person 3,500 / 5,000 / 8,000 EGP (minimal/balanced/comfortable); transport per household public 1,200, car 4,500, taxi 3,500, walk 300; health 800 per person; perDependent 3,000; supporting others 1,500; phone 300 per adult.
- Hard-coded vs live: all benchmark numbers are hard-coded and unversioned. Rates and gold are live (below).

### 4.5 FX and market data

| Item | Mechanism | Freshness / fallback |
|---|---|---|
| FX | `GET /api/rates` (app/api/rates/route.ts): open.er-api.com, then Frankfurter v2, then v1; `plausibleRates` bands (`utils/rateBands.ts`: AED 3.6-3.75, EGP 10-300, ...); missing rates filed in the admin crash queue. Client `fetchExchangeRates` stores `exchangeRates` and per-pair stamps; TTL 4 h (`RATES_TTL_MS`, marketData.ts:5); `hasLiveRate` window 24 h (rateFreshness.ts:6) | `tryConvertCurrency` falls back to hard-coded `DEFAULT_RATES` (USD_AED 3.6725, EGP_AED 0.0731, EUR_AED 4.02, GBP_AED 4.65, SAR_AED 0.98, currency.ts:11-17) silently; EGP_AED 0.0731 is about 13.7 EGP/AED, which can be stale. `convertCurrency` returns the original amount when no path exists (:136-141), the unsafe variant. |
| `lineAmountInBase` | `lib/budget/lineEdit.ts` (used by LineSheet.tsx:93): converts a typed line amount from its chosen currency into base | not re-read in detail; uses the same store rates |
| Gold spot | `GET /api/gold` (providers gold-api.com, metals.live variants, Frankfurter XAU; ounce sanity 500-50000 USD; USD->AED guarded 3-4, default 3.6725); client TTL 15 min (`GOLD_TTL_MS`); store `goldPricePerGram` in base, `goldPriceAvailable` | when unavailable the app treats gold as 0, not as an estimate |
| Server price cache | `asset_prices` (migration 0099, public read 0103): symbols XAU, XAU_G, XAU_24K/21K/18K (EGP via consensus "Sagha dollar", `prices/egyptGold.ts`, `resolveEgyptSagha`), AED/SAR karats (GoldAPI.io, goldpricez), crypto (CoinGecko), held stocks (Finnhub), OFFICIAL_USD, SAGHA_USD; written by `runPriceRefresh` (cron and `/api/prices/refresh`); `confidence` and `source` columns; staleness windows gold/crypto 6 h, fx 12 h, stock 48 h, stale treated as unavailable (`prices/freshness.ts`) | live |
| `live_market_data` | Table kept (3 rows, migration 0218) with no reader in `src/` except generated types | effectively dead |
| Egyptian prices of goods | none; no live source for rent, food, tariffs | all benchmarks static |

## 5. AI in the builder (what the model can and cannot do)

Routes: `app/api/budget/ai/route.ts` (ops `build`, `adjust`, `situation`), prompts and schemas in `lib/budget/budgetAi.ts` and `situationAi.ts`, client in `budgetAiClient.ts`. `lib/ai/budgetPlannerAi.ts` only serialises plan rows for prompts (legacy). Model `TIER_MODELS.smart`, temperature 0.3, max 4096 tokens, 52 s deadline, per-user hourly cap and quota reserve/settle.

- `build` (budgetAi.ts:71-150): the model receives a reduced fact sheet (country, currency, income, stability, household, dependents, housing, lifestyle, priorities, lean, debt balances only, goal count) and the engine draft lines (key, amount, linked, essential). It returns reasons (exactly 3), risks (up to 3), and per line `{key, amount, rationale, confidence}`. `applyRefinement`: unknown keys ignored; only `isFlexible` lines (everyday, and grow/goals/safety savings except Tax reserve) take anything; amount accepted only if the line is unlinked, amount > 0, within +/-25% (`AMOUNT_BAND`, :8) and not below `floor`; rationale and confidence replaced; if the response gives 3 reasons they replace the engine's; `risks` are REPLACED by the model's list even if empty (:147), discarding the engine's risk strings. The client then runs `repairDraft`, which rebalances to income (absorbing a model nudge into Buffer or trimming).
- `adjust` (:152-243): model returns `reply`, up to 12 ops (`set`, `add`, `remove`, `move`, `rename`, `lock` true only) addressed by line id, and up to 2 `memoryProposals`. `applyOps` (ops.ts:133) rejects locked, linked, unknown, invalid, duplicate lines; `maxAmount` = 10 x income. A `set` can change any unlocked unlinked line, including a stated bill (rent, school, a tracked recurring bill is linkType none), so a user bill can be lowered by the model. The user previews the diff and applies with Undo; nothing is written by the model.
- `situation`: extraction only, see section 2; validated by `parseSituation`.

Provenance of every number in a final plan:

| Number | Produced by | Model influence |
|---|---|---|
| Income basis, fixed lines (rent, bills, subscriptions total, debt minimums, arrears, school, health, insurance) | Deterministic code (engine, from store/answers) | None in `build`; `adjust` may `set` unlinked ones after user approval |
| Everyday line targets, floors | Deterministic (benchmark x history x learned x lifestyle) | `build`: within +/-25% and above floor, then repair rebalances |
| Safety net, starter amount, payoff extra, investing, retirement, tax, yearly, zakat | Deterministic | `build`: flexible savings lines only (not Tax reserve) within 25%; `adjust` unlinked ones |
| Goal lines | Deterministic (goal draw, 35% cap) | Linked: none; cannot exceed live draw (`repairDraft`) |
| Buffer | Deterministic remainder / repair | Indirect: absorbs model nudges |
| Plan `reasons` (3 sentences) and `risks` | Engine strings; replaced by model text when `build` succeeds | Model writes free text; numbers inside are not validated |
| Line `rationale`, `confidence` | Engine strings | Model rewrites for flexible lines (cites user numbers, unchecked) |
| Extracted answers (income, rent, debts, balances) | Model reading the sentence, schema-constrained | Model decides values; no confirmation of a number's scale beyond `MAX_AMOUNT`; the user can edit afterwards |
| Debt-free month, headline status, "over income" | Deterministic (`debtFreeMonth`, `planSplit`) | None |
| Month-close raise/lower proposals | Deterministic (`monthClose.buildClose`) | None |
| Learned multipliers | Deterministic (`learned.ts`) | None |

## 6. Entities: what becomes a record, and when

`commitFlowEntities` (`lib/budget/studioEntities.ts:75-137`) runs in StudioPage's build effect BEFORE the plan is created (StudioPage.tsx:219-230), i.e. at "Build my budget", not at activation. A discarded draft plan therefore leaves records behind (the v5 prototype's open decision 4 is still true).

| Answer | Record | Condition | Loss |
|---|---|---|---|
| income (+ payday, payFrequency, incomeType) | `addIncomeSource`, monthly or per-paycheck, day default 25, type map (freelance/business/seasonal -> side_hustle) | `income > 0`, not done, and `incomeSources.length === 0` | A corrected income is never stored when a source exists (QA #7); lowMonth, taxes, stability not on the source |
| savingsOnHand | savings pocket (`isEmergencyCover`) or a held earmark inside the roomiest tracked account | no real pockets; tracked rules (:92-109) | gold/other holdings not recorded |
| debts (card, loan, bnpl, family, student, tax, car) | `addDebt` as `installment` type, `isGold:false`, `interestFree` if APR 0, `installmentCount = ceil(balance/payment)` | `store.debts.length === 0` and balance > 0 | APR lost (no field), kind lost (all instalment), balance-0 debts not created (QA P2), only one per kind, cleared-debt cases |
| goals (goal 1, "coming soon", goal 2) | `addGoal` fixed funding, `targetDate = now + ceil(target/monthly)` months | `store.goals.length === 0`, target > 0 | `goalSaved` not stored, date ignores saved (QA #8, line :126-127) |
| rent, utilities, school, childcare, health, insurance, family support, commitments, annual, big-soon spending, zakat, retirement amount, investMonthly | no record; become plan lines (`extraCommitments`, stated lines) only | n/a | never a bill, subscription, recurring expense or account |
| subscriptions | none; no question exists (dead `subsAmount` read in derive.ts:57) | | |
| holdings (gold, stocks, crypto, property) | none | | |
| household, housing, dependents, lifestyle, transport, priorities, etc. | profile fields (`saveToProfile`) as they are answered | | |
| stable answers snapshot | `financial_profile.budgetProfile` at plan build (`recordBuild`, learnHooks.ts:41) | | includes per-plan decisions (E-8) |

## 7. Review per line

Per line: name, amount (base), block, `rationale` and `confidence` (`high`/`estimated`) from the engine or model, shown only after opening the line (`LineSheet`) or, if the line has enough history, a "sized on N months" note instead of the rationale. Segment list shows count of estimated lines (LedgerRow.tsx:80). There is no source label (benchmark / your history / your answer) as a field; it exists only inside the rationale sentence (English). Actions: edit, lock, delete, sync to live value, add line, "Looks right" per segment, Ask Buddgy (adjust), Activate, compare plans, duplicate, history. Plan-level reasons/risks are persisted and invisible. There is no accuracy score, no confirmed/estimated/missing split beyond the estimated-line flag, no scenario or what-if.

## 8. Categories

- Ledger taxonomy: closed union `ExpenseCategory` (store/types.ts:23-47), 22 values: Rent, Transport, Food, Enjoyment, Savings, Debt, Remittance, Instapay, Other, Groceries, Fuel, Health, Shopping, Education, Utilities, Subscription, and non-spend ATM Cash Withdrawal, Transfer, Currency Exchange, CC Payoff, Top up, Installment. Non-spend set in `lib/constants/categoryMeta.ts:22`. Display grid, icons and hard-coded accent hex in `lib/constants/categoryGrid.ts`. No subcategories in the ledger. `merchant_categories` (migration 0105) maps merchant keys to the enum (source ai/user/seed). Legacy aliases `CATEGORY_BUDGET_ALIASES` (categoryMeta.ts:62) roll Groceries into Food, Fuel into Transport, Shopping+Subscription into Enjoyment, Utilities into Rent, Health+Education into Other for old plans.
- Budget lines are separate: `BudgetPlanCategory` (store/types.ts:446) with 7 blocks (blocks.ts:11), a free `name`, `icon`, optional `expenseCategories` mapping to the enum, optional `subcategories` (amount-only rows, `BudgetPlanSubcategory`; the studio never creates them and `ops` rejects `set` on a line with subcategories). Engine line names are English literals with Arabic mapped via the dictionary only for some (QA L2-1: Dining out, Fun, Safety net, Buffer stay English).
- Everyday mapping (engine.ts:54-63): groceries->Groceries, dining->Food, transport->Transport+Fuel, health->Health, shopping->Shopping, fun->Enjoyment, family->Education (Remittance feeds the "family" average only via `EVERYDAY_KEY_OF`, but the line maps Education, QA P2), other->Other.
- Custom line: `AddLineSheet` takes a free name, one icon from a short per-block list (e.g. everyday 10 icons), due day, essential switch; `expenseCategories` is set only for the subscriptions and debts blocks (`BLOCK_EXPENSE_CATEGORIES`, blocks.ts), so a custom everyday line is matched by name against the enum (lineSpend.ts:98-104) and in practice collects no transactions. There is no category/subcategory library, no internet/mobile/electricity/gas/water split in the plan (the engine has one Utilities line and one Transport line).
- Arabic names: UI copy in `lib/i18n/budgetPage/*` (en/ar); engine line names and rationale are English strings.

## 9. Debts model (store)

`Debt` (store/types.ts:857): `debtType` personal | installment | general | credit_card; `currency` fiat, `XAU` or `EGP`; `isGold` + `goldKarat` + `receivedVia`; `direction` i_owe | they_owe; `person`/`personName`/`relationship` (family and friends are `personal`/`general`); installment fields (`installmentCount`, `installmentFrequency`, `installmentAmount`, `startDate`, `interestFree`, `creditor`, `installmentProvider` coarse enum credit_card|tabby|tamara|other plus free `installmentProviderName`, item type); card fields (`creditLimit`, `paymentDueDay`, `gracePeriodDays`, `minimumPaymentPercent`, `linkedPaymentMethodId`); `goal`; principal leg (`principalPaymentMethodId/Amount/Currency/At`, migration 0348). No interest rate, no APR, no per-debt amortisation. BNPL = installment debt whose linked payment method is `bnpl` (`lib/debt/bnpl.ts:14`); card plans (`isCardPlan`) are owed once inside the card. `debtFamily` UI groups: borrow, credit_card, installment (`lib/debts/debtFamily.ts`; "loan" label deliberately avoided). Engine `FactDebt.kind` has `loan` that only studio answers produce.

## 10. Buddgy memory and context

- Tables/types: `buddgy_memories` (migration 0121:67-77, plus `plan_id` 0181): id, user_id, `text` 1-280 chars, `kind` fact|preference|constraint, `source` budget|chat|settings, `status` proposed|active, timestamps, soft delete; RLS own rows. Synced into `buddgyMemories` in the finance store (cap 40, dedupe, `MEMORY_CAP`, `MEMORY_MAX_CHARS`). Learning switch `buddgyLearning`.
- Memory is free-text sentences only; no typed fact store, no provenance, no confidence.
- What the new gateway context contains (`lib/buddgy/client/context.ts:39-52`): date, name, language, currency, month income/spent/left/safe-per-day/pace, route/sheet, counts of debts/subscriptions/goals/methods, top insight id, and up to 5 relevant memory texts. It does NOT include the builder's answers or `budgetProfile`. `budgetMemoryLines(fp)` (memoryLines.ts:15) renders builder answers (housing, income type, partner share, dependants, debt strategy, no health insurance, no retirement, lean, priorities, learned multipliers; max 12) but is called only by `buildMemoryBlock` (`lib/ai/buddgyMemory.ts:54`), used only by `runAiCommand`, which only the voice-expense hook calls. So in the chat, Buddgy cannot read most of what the builder learned unless it uses a tool: `get_profile` returns name, country, city, household, lifestyle, eating out, transport, rent, rent-includes-utilities; `get_budget` and `list_budget_plans` return plans; records (income, debts, goals) via list tools. Amounts like rent come back through the profile; mortgage, school fees, family support, commitments, holdings, answers like partnerRole do not.
- Tool names (`lib/buddgy/tools/specs/*`; read = executes immediately, write = propose then apply card, nav = navigation): budget: get_budget (read), list_budget_plans (read), adjust_budget (write), activate_budget_plan (write), delete_budget_plan (write). debts: list_debts, get_debt (read); add_debt, add_installment_plan, add_credit_card, record_debt_payment, update_debt, clear_debt, delete_debt, delete_debt_payment (write). expenses: add_expense, update_expense, delete_expense (write). goals: list_goals (read); add_goal, update_goal, add_to_goal, achieve_goal, delete_goal (write). income: list_income (read); add_income, update_income, delete_income, mark_payday_received (write). memory: get_memories (read); remember, forget_memory (write, risk approve). navigation: open_screen, open_setting, open_sheet, start_budget_setup (nav). payments: list_payment_methods (read); add/update/delete_payment_method (write). profile: get_profile (read); update_profile (write). reports: get_summary, get_insights, search_expenses, spend_breakdown (read). savings: list_savings, get_net_worth (read); add_savings_account, deposit_to_savings, withdraw_from_savings, transfer_between_pockets, correct_savings_balance, delete_savings_account, add_investment_holding, update_investment_holding, delete_investment_holding (write). settings: get_settings (read); change_setting (write). subscriptions: list_subscriptions (read); add/update/resume/cancel/mark_paid/adopt_price/delete (write).
- Propose-then-apply pattern (reusable for confirming extracted facts): `WriteImpl.propose(args, ctx)` returns `makeProposal({tool, args, risk, summary, preview})` (`tools/writeKit.ts`, `tools/proposal.ts`); `Proposal {id, tool, args, risk, createdAt, preview, summary}`; `PreviewModel {domain, tone, title, rows[{label, value, before?, key?}], fields[EditableField{key,label,kind text|amount|date|select,value,options,currency}], effect, pattern, entity, missing[], guessed[], items[BatchItem{key, proposal}]}`; nine card patterns (record, batch, create, change, move, remove, status, go, plan); `missing` asks inside the card, `guessed` marks values the model chose; `apply(proposal, ctx)` re-runs `propose` to re-validate then writes and returns `undo`. A `batch` card carries several proposals. `defineTools` (`tools/define.ts`) pairs spec and executor and applies `amountArgsError`. Refs are 6-char (`refs.ts`), never fuzzy names.

## 11. `profiles.financial_profile` (jsonb, migration 0121:40) sub-keys

Type `FinancialProfile` (store/types.ts:544). Mapped whole by `profileMapper.ts:65,98` (full object replaced, last write wins per profile row; each writer spreads the current object first).

| Key | Shape | Writers |
|---|---|---|
| housing, dependents, supportsOthers, incomeStability, hasCar, priorities, securityLean, investInterest, cashHeavy | scalars/arrays | StudioPage `saveToProfile` via `profilePatch` (profile.ts:23-32); onboarding `StepIncome` (incomeStability), `StepGoals` (priorities) |
| budgetProfile | `Record<string, string|number|boolean|string[]>`, the `STABLE_ANSWERS` list (toFacts.ts:26-31) | `recordBuild` at plan build (learnHooks.ts:45); read by `knownFromStore` (minus NOT_CARRIED), `buildFactsFromStore` (applied over facts), `rememberedFor`, `budgetMemoryLines` |
| learned | `Learned {v:1, everyday{key:{mult,n}}, safety, rebuilds, lastBuiltAt}` | `learnFromLineEdit`, `learnFromClose`, `recordBuild` (`learnBuild`) |
| closeMemory | per line key `{kind, cycle, outcome}` | month close finish (BudgetPlanPage.tsx:297-302) |
| closedCycles | `string[]` of cycle keys | same |
| onboarding | `OnboardingRecord {v, step, startedAt, goals, incomeSourceId, push, pushLaterAt, doneAt, skippedAt}` | onboarding journey (`useOnboarding`, `PushPrePromptSheet`); read by `NativeBootstrap` |

## 12. 2026-11-15 v5 prototype: open decisions and engine findings

Source `docs/mockups/budget-builder-v5/README.md`, `js/lab.js` `renderDec` (:258). Status then: awaiting owner review; council verdicts (kept graph, AI never sets amounts, remove 25% nudge) are not binding (DECISIONS "Reopened").

Eleven open decisions (substance): (1) extend, do not rebuild graph and engine; (2) replace six-step onboarding with 3-screen setup, accounts and SMS after first budget; (3) remove the AI 25% amount nudge; (4) create records only at activation, not while answering; (5) what-if scenarios (stress test archived): keep nine, three (income drop, job loss, new goal), or none; (6) activation with a shortfall: allow a "stabilising" plan tracking the gap, or block; (7) drafts follow the account (sync, needs schema change) instead of one device for 7 days; (8) shelf life on facts only for income and housing cost, 12 months; (9) "Buddgy builds it" asking only income and housing and estimating the rest; (10) who sources and maintains benchmarks; (11) fix the four engine issues now or separately.

Engine findings, re-verified against today's code (reading only):

| # | v5 finding | Today |
|---|---|---|
| 1 | A rent answered without housing is dropped (`applyAnswers` housing block) | Still true in `toFacts.ts:62-76` (rent only read inside `if (housing)`). Mitigated: `profilePatch` writes `monthlyRent` only if `a.housing==='rent'` (profile.ts:17), so a renter known only from `fp.housing` with no `monthlyRent` who answers `rent` still loses it unless `budgetProfile` holds `housing`. The typed-description path is fixed (`conflicts.ts:108-117` adds housing and frequency; test conflicts.test.ts:201). Partially fixed. |
| 2 | Utilities counted twice with tracked bills | Fixed for tracked recurring bills: `trackedUtilities` check (engine.ts:112-114), test conflicts.test.ts:169. A utilities spend that is only in the ledger (not a recurring bill) still gets the estimated line. Partial. |
| 3 | Low income floor crushes essentials | Still true: everyday benchmark scaled to 60% of leftover (engine.ts:254). |
| 4 | Everyday lines vanish in a deficit | Mostly fixed: ENG-23 `minimum` keeps essential lines when capacity <= fixed (engine.ts:239,262, `engineShaveFloor.test.ts`), with a cliff at fixed = income-1 (QA P2). Non-essential lines still vanish. |
| 5 | Reasons and risks English only | Still true (all literals, engine.ts:593-678); plus never rendered. |
| 6 | Benchmarks have no source, version, date | Improved only for EG utilities, SA dependants and the housing caps (comments); no version, date or city. |
| 7 | Onboarding first-sync issues | Out of scope (onboarding audit). |

## 13. Structural findings (engine, flow, AI, data)

| Id | Finding | Evidence |
|---|---|---|
| E-1 | The model can change amounts: +/-25% in `build` on flexible lines; any unlocked unlinked line, including a stated bill, in `adjust` (user previews). Not "AI only explains". | budgetAi.ts:8,135; ops.ts:56-59 |
| E-2 | Plan-level `reasons`/`risks` are generated and stored but no component renders them; the engine's deficit, housing share, debt share, goals-reduced, save-target-unmet and arrears warnings never reach the user. When the model refinement succeeds, its `risks` replace the engine's (possibly empty). | engine.ts:593-635; budgetAi.ts:146-147; grep: only StudioPage.tsx:244,249 reference `rationale.reasons/risks` |
| E-3 | Records are created at build, from the studio answers, with lossy mapping (APR lost, every debt `installment`, goal saved and date wrong, income correction dropped), and only when the user has none of that kind. Discarded drafts leave records. | studioEntities.ts:81,111,122,126-127; StudioPage.tsx:219-230 |
| E-4 | Single income number, single currency, monthly only; pay frequency, several sources, FX and gold units are not engine inputs. | factsFromStore.ts:163; facts.ts:7-13 |
| E-5 | Debt realism: no interest on tracked debts (assumed 25%/12%/0%), loans without a schedule give minimum 0, gold debts vanish when the gold price is missing, debt-free date is snowball-only without interest. | liveLinks.ts:145-150; calculations.ts:977-979; debtPayoff.ts:11-14 |
| E-6 | Benchmarks are unversioned, undated, mostly unsourced, country-only; fall back to fixed share-of-income ratios; "estimated" is a per-line flag but no source/date shown. | benchmarks.ts:8,49-64 |
| E-7 | Opener information loss: only 50 ids plus 3 extras; gold/stock/crypto/property holdings extracted then ignored; text not retained; profile fields written before the user confirms the "understood" screen. | situationAi.ts:14-20; StudioPage.tsx:121 |
| E-8 | Per-plan decisions (`saveTarget`, `debtStrategy`, `cutFirst`, `priorities`, `securityLean`) are saved to `budgetProfile` by `stableSnapshot` and re-applied silently by `rememberedFor` even though the graph "asks them again" and may not (std budget cut, `securityLean` slack gate). Matches QA P2 "earlier plan decisions". | toFacts.ts:30; studioPreview.ts:28; known.ts:6 |
| E-9 | Benchmarks and engine strings are English; Arabic UI shows English line names/rationales. | engine.ts:54-63,593+; QA L2-1 |
| E-10 | Silent currency fallbacks: `DEFAULT_RATES` and `convertCurrency` returning the raw amount; plan rows with no rate count 0. | currency.ts:11-17,136-141; budgetPlans.ts:48 |
| E-11 | Buddgy chat cannot read most builder answers: `budgetMemoryLines` feeds only the voice path. | buddgyMemory.ts:54; context.ts |
| E-12 | Stale docs: CLAUDE_CONTEXT lists a stress test that was deleted; `INTENT_PRIORITIES` appears unused. | docs/ARCHIVED_FEATURES.md:12 |
| E-13 | Custom/AI-added lines have no ledger mapping unless in subscriptions/debts blocks; category set is closed and flat. | AddLineSheet.tsx:92; lineSpend.ts:98-104 |
| E-14 | `buildReasons` third sentence says "smallest balance to clear first" even for avalanche or costly-APR targets. | engine.ts:676 |

## 14. B-row mapping (scope: B01, B09-B18, B21-B30)

Status: confirmed / not reproduced / partial (by code reading).

| Id | Status | Root cause and evidence | Components and data |
|---|---|---|---|
| B01 salary asked twice | Partial | The studio skips `income` when `known.income` exists and shows `confirmIncome` (nodes.ts:21, flow.ts:34). It is asked again when no income source exists (e.g. onboarding "no income", income stored only as `incomeStability`, or `incomeBlocked`), and `confirmIncome` is a second prompt for a known value. A user who changes income in the studio is not stored (QA #7). | `known.ts:19`, `factsFromStore.ts:162`, `studioEntities.ts:81`; income sources |
| B09 free text reduced to a few answers; others discarded | Confirmed | `ANSWERABLE` 50 ids + utilities/holdings/commitments; no subscriptions, per-debt rows, car costs, partner income; holdings kept but unused. | situationAi.ts:14-63; toFacts.ts (no `holdings`) |
| B10 user cannot see/edit/reject; original text disappears | Partial | Edit screen exists (`UnderstoodStep`), conflicts shown; text cleared on success, no reject-all, profile written before confirm. | OpenerStep.tsx:64; StudioPage.tsx:121,364-410 |
| B11 voice not first class | Confirmed | No mic in `OpenerStep`; voice exists elsewhere (expense capture, chat). | OpenerStep.tsx; useChatVoice, useVoiceExpense |
| B12 own home leads to irrelevant mortgage question | Not reproduced in the studio | Owner gets `ownType` "Do you still pay a mortgage?" with mortgage/paid_off, mortgage fields only if mortgage (nodes.ts:34,39-41). May refer to another surface (onboarding or old stepper). Note `hasDebts` has a mortgage wording variant (nodes.ts:73). | nodes.ts |
| B13 partner / allowance / family support | Partial | `partnerRole` has `no_income` and `shares` (nodes.ts:51-52), `supportsOthers`+`supportAmount` exist; but `no_income`/`separate` do not change sizing (only `shares` is read, toFacts.ts:61; no_income only triggers the insurance question, nodes.ts:102). No household allowance (masroof) concept. | nodes.ts:51-54; toFacts.ts:61 |
| B14 car costs | Confirmed | Car: ownership, overlap with loan, payment only; fuel, servicing, insurance, licence are one benchmark Transport figure; yearly costs via `annualKinds` `car_yearly` plus one total. | nodes.ts:58-61,127; benchmarks.ts:190 |
| B15 several debts, family, gold debts | Confirmed | One balance/payment per kind (`answered-card`, `-loan`, ...); family debt single total; no gold unit in studio; records created with APR lost. Store supports gold and multiple debts, studio does not. | toFacts.ts:167-189; studioEntities.ts:111-119 |
| B16 subscriptions left out | Confirmed | No subscription question; `subsAmount` dead read; only `confirmBills` count. Opener "gym" becomes a bill line, not a subscription record. | derive.ts:57; nodes.ts:57 |
| B17 mentioned goal does not become a record | Partial | Becomes a record if `goals.length === 0` and target > 0 (studioEntities.ts:122-135), but with `saved` dropped and later date (QA #8); never when goals already exist; "hasGoal=false" vs tracked goals goes to conflict; other goals mentioned are not extracted. | studioEntities.ts:122-135; conflicts.ts:51-52 |
| B18 arbitrary savings percentage | Confirmed for intent `save`; absent for others | `saveTarget` core question with p10/p20/p30/custom/unsure (nodes.ts:96); `saveTargetPct` shaves everyday (engine.ts:547-554). Also fixed heuristics (10% starter cap, 35% safety share etc.). With no savings the engine routes slack by fixed shares. | nodes.ts:96-98; toFacts.ts:11,142-144 |
| B21 review gives numbers with no explanation | Partial | Per-line rationale and confidence exist but only inside the line sheet; plan reasons/risks never rendered; no source field; English only. | PlanFlow.tsx; LineSheet.tsx:172-178; E-2 |
| B22 plan lower than an actual bill | Not reproduced for tracked/stated bills in the engine (`fixedLines` uses the bill amount, `isFlexible` blocks model edits). Reproducible via: `adjust` `set` on unlinked bills (ops.ts:57); loans without schedule contributing 0; gold debt dropped without price; "records" choice in `rentCheck`; AI-created lines in other currency; Health double budgeting (QA #12). | engine.ts:129-142; validate.ts:37; liveLinks.ts:145-150 | Bills, debts |
| B23 no real category/subcategory breakdown | Confirmed | One Utilities line, one Transport; flat enum; plan subcategories never created by the engine or studio. | engine.ts:114-128,54-63; types.ts:446-455 |
| B24 next action after review unclear | Partial | Sticky CTA flips between "check flagged (N)" and "Activate", disabled when over income with the over-income headline; no discuss/alternative scenario beyond Ask Buddgy; stress/what-if removed. | PlanFlow.tsx:245-259; reviewState.ts:56 |
| B25 category creation is name + icon, no library | Confirmed | `AddLineSheet`: free name, small per-block icon list, `suggestions=[]`. | AddLineSheet.tsx:38-49; PlanFlow.tsx:127 |
| B26 manual mode gives no guidance | Confirmed | Build mode offers "Use my data" or blank; no benchmarks or suggestions in segments (legacy stepper had suggestions, behind flag); feasibility only via the final over-income headline and running total. | PlanFlow.tsx:136-153,203-209 |
| B27 builder answers not available to Buddgy later | Confirmed (mostly) | See E-11; only `get_profile` subset and records. | context.ts; buddgyMemory.ts |
| B28 amounts produced/altered by the model | Confirmed (bounded) | +/-25% in `build`; arbitrary `set` in `adjust`; extraction values from the model. The documented calculation is the engine; the model nudges are not documented in the UI. | budgetAi.ts:8,135; ops.ts |
| B29 estimates without source/date/label; not localised by city/household/lifestyle | Partial | `confidence` 'estimated' label exists (LineSheet; segment counts) and household/lifestyle/transport/food frequency are inputs; no source/date shown; no city; country-level only. | benchmarks.ts; LineSheet.tsx:177 |
| B30 plan quality not reported honestly | Confirmed | Only the per-line estimated flag and a progress percent during questions (`flowReadiness`, stake-weighted, a pseudo-score); no confirmed/estimated/missing split, no price freshness. | flow.ts:144-152 |

## 15. Builder findings already in the QA campaign report (not re-verified)

Source `../qa-test-suite-45min-2cd48d/docs/qa/campaign-2026-12-01-45min/REPORT.md` (rows referenced by section and position; ids ENG-09/21/23 are as named there). P1: #5 "It varies" dropped when Salary picked (toFacts.ts:49); #7 corrected income never stored (studioEntities.ts:81); #8 goal loses saved and gets later date (studioEntities.ts:126); #9 Studio skips plan limit (BudgetPlanPage.tsx:163); #10 plan-limit trigger blocks any edit above limit (migration 0298:283); #11 adjust writes base amounts into other-currency lines (AdjustSheet.tsx:68); #12 ENG-09 Health budgeted twice with history (engine.ts:241). P2: hand-built no-income plan can never be activated (PlanFlow.tsx:149, ENG-21); debt intent "Anything else you owe? No" still asks (flow.ts:26); goal target change from Known sheet ignored after lower/extend (toFacts.ts:193); earlier plan decisions applied to a new plan (studioPreview.ts:28); ENG-23 cliff (engine.ts:239); partner share not applied to benchmark utilities (engine.ts:121); two-device activation parked (activations.ts:66); balance-0 debt planned never created (studioEntities.ts:112); remittance never reaches Family line (engine.ts:61); studio debts/goals no row in some states (studioEntities.ts:111); month close for a cycle the plan never governed (useMonthClose.ts:56); days-left off by one (monthSummary.ts:29); Buddgy hand-off dropped when Studio open (BudgetPlanPage.tsx:130); "Ask Buddgy" edits the active plan not the selected (BudgetPlanPage.tsx:317); focus drops after Continue (StudioPage.tsx:460). Also L2-1 Arabic line names English; open question 7 (leaving Studio after "Build my budget" shows the generic chooser).

## 16. Not covered / caveats

`BuilderBlockStep.tsx`, `ManualBuilder.tsx` (legacy, flag only), `ComparePlansSheet`, `MonthClose*`, `lineEdit.ts` internals, `/api/rates` tail, and `prices/*` provider details were skimmed or not read. Nothing was executed; "confirmed" findings are from reading code and existing test names.
