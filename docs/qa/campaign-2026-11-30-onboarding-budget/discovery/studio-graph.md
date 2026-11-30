# W2 discovery: Studio question graph and Buddgy chat handover

Read-only discovery at HEAD `7e3fb65b` (2026-11-30). Nothing was run: no tests, tsc, builds, servers, network or DB. Every verdict below comes from reading the code, and each line reference is a file and line at HEAD. The draft test `src/lib/budget/flow/enumerate.qa.test.ts` turns the proved defects into `it.fails` cases and prints a `QA_COVERAGE` JSON line. The cloud runner executes it.

Files read: `src/lib/budget/flow/*` (nodes, flow, derive, known, conflicts, toFacts, profile, types, questionText and the four tests), `src/components/features/budget/studio/*`, `PlanFlow.tsx`, `src/lib/buddgy/plan/*`, `src/hooks/useBuddgyChat.ts` (plan part), `ai-chat/plan/PlanBlock.tsx`, `PlanQuestionCard.tsx`, `src/app/api/budget/ai/route.ts`, `budgetAiClient.ts`, `situationAi.ts`, `studioPreview.ts`, `studioEntities.ts` (income and savings part), `learnHooks.ts`, `engine.ts` (housing and utilities lines), `useBudgetTakeover.ts`, `budgetPlannerPresets.ts`.

## 0. Real counts vs the brief (snapshot `9f5fc945`, 351 commits back)

| Item | Brief | Code at HEAD | Source |
|---|---|---|---|
| Questions (nodes) | 107 | **107** | `nodes.ts:19-147` |
| Screens (groups) | 44 | **44** (33 named groups covering 96 nodes, plus 11 singletons) | `nodes.ts:149-183` |
| Modules | 10 | **10** | `types.ts:2` |
| Tiers core / std / follow | 13 / 17 / 77 | **13 / 17 / 77** (`jobSecurity` is a `follow()` overridden to std; 7 `n()` nodes set `tier: 'follow'`) | `nodes.ts` |
| Checks (`needs`) | 11 | **11**: anotherGoal, goal2Target, goal2Months, housingChange, deficitPlan, extraIncome, goalAdjust, goalMonthsNew, goalTargetNew, goalVsSafety, cutFirst | `nodes.ts:122-146` |
| Controls | (counts) | confirm 4, chips 33, multi 7, amount 38, stepper 10, toggle 13, slider 2 | `nodes.ts` |
| "Not sure" (skippable) | 14 | **14**: lowMonth, taxPct, mortgageYears, propertyCosts, schoolFees, childcare, healthCost, cardApr, loanApr, bnplLeft, debtExtra, goalSaved, bigSoonAmount, annualTotal | `nodes.ts` |
| Stake floor | 0/0.3/0.4/0.55 at <10/<14/<18/>=18 screens | **same** (counts distinct groups among answered and skipped ids, including presets and `commitments`/`utilities`/`holdings`) | `flow.ts:41-44` |
| Standard budget | n/a | `STD_BUDGET = 4` std questions per run. Group siblings bypass it, because `screenNodes` uses `pending`, not `stdAllowed`. | `flow.ts:22, 198` |
| Opener length | 12-400 chars | **12-1000** (`MIN_CHARS = 12`, `SITUATION_MAX_TEXT = 1000`; was 400) | `OpenerStep.tsx:16`, `situationAi.ts:7` |
| Opener commitments / holdings | n/a | max 8 commitments (was 5), 4 holdings, names cut to 40 chars | `situationAi.ts:9-10` |
| Opener read timeout | n/a | 20 s on the client; the server deadline is 52 s inside `maxDuration` 60 | `OpenerStep.tsx:18`, `route.ts:31,40` |
| Build timeout | 30 s | 30 s (`BUILD_TIMEOUT_MS`) | `StudioPage.tsx:45` |
| Answerable by description | n/a | 51 ids (`ANSWERABLE`) plus utilities, holdings, commitments, amountCurrency | `situationAi.ts:14-20` |

Drift: `nodes.ts` has not changed since `aa18723a` (2026-11-19), so the graph counts still hold. What changed since the snapshot is the opener and conflict layer: `conflicts.ts` (new), the `acceptDescribed` dropped list, `isFact`, utilities and holdings, the 400 to 1000 opener limit, and 5 to 8 commitments. `budgetPlannerPresets.ts` is unrelated to the flow. It only holds the planner's emoji category list, used by two tests. The "intent presets" are `createFlow` (`flow.ts:24-29`).

Stake floor exposure. Of the 66 follow-ups that are not checks, **61 can be cut**: 12 once 10 or more screens are answered, 19 more at 14, and 30 more at 18. Only 5 are never cut (ownType, rent, mortgagePayment, carPayment, saveCustom). Among the 17 std questions, 6 drop at 10 screens, 7 more at 14 and 4 more at 18.

## 1. Every question

"Suppressed by known": any non-confirm node is skipped when `known[id]` is set (`flow.ts:34`). "Store" means `knownFromStore` fills it from live data. "Remembered" means it comes back from `budgetProfile` (`STABLE_ANSWERS` minus `NOT_CARRIED`, `known.ts:6,15`). Confirm cards are never suppressed. "Stake floor drops it" applies to every non-core, non-check node, including follow-ups (see STU-01). A check (a node with `needs`) is never cut and never passed.

| id | module | group | tier | stake | control | options / range | asked when (parent trigger) | Not sure | needs (check) | suppressed by known | stake floor drops it |
|---|---|---|---|---|---|---|---|---|---|---|---|
| confirmIncome | found | found | core | 1 | confirm |  | s.known.income !== undefined |  |  | no (confirm card) | never |
| income | income | incomeKind | core | 1 | amount |  |  |  |  | yes: store | never |
| incomeType | income | incomeKind | core | 0.6 | chips | salary/freelance/business/seasonal/mixed/benefits/allowance |  |  |  | yes: remembered answer | never |
| incomeStability | income | incomeKind | follow | 0.5 | chips | fixed/variable/mixed | is(s, 'incomeType', 'salary') |  |  | yes: store + remembered | yes at >=18 |
| jobSecurity | income | incomeKind | std | 0.3 | chips | secure/uncertain/expecting_change | is(s, 'incomeType', 'salary') |  |  | yes: remembered answer | yes at >=14 |
| lowMonth | income | varIncome | follow | 0.4 | amount |  | stability(s) !== 'fixed' | Y |  | yes: store | yes at >=18 |
| taxSetAside | income | varIncome | follow | 0.3 | chips | already/not_yet/not_needed | ['freelance', 'business', 'mixed', 'seasonal'].includes(String(get(s, 'incomeType'))) |  |  | yes: remembered answer | yes at >=14 |
| taxPct | income | varIncome | follow | 0.25 | stepper | min 5 max 40 | is(s, 'taxSetAside', 'not_yet') | Y |  | yes: remembered answer | yes at >=10 screens |
| payFrequency | income | paySchedule | follow | 0.2 | chips | monthly/biweekly/weekly | ['salary', 'benefits', 'allowance'].includes(String(get(s, 'incomeType'))) |  |  | only if known[id] set | yes at >=10 screens |
| payday | income | paySchedule | follow | 0.2 | stepper | min 1 max 31 | ['salary', 'benefits', 'allowance'].includes(String(get(s, 'incomeType'))) && !is(s, 'payFrequency', 'weekly') && !is(s, 'payFrequency', 'biweekly') |  |  | only if known[id] set | yes at >=10 screens |
| housing | housing | home | core | 0.8 | chips | rent/own/family/company |  |  |  | yes: store + remembered | never |
| ownType | housing | home | follow | 0.6 | chips | mortgage/paid_off | is(s, 'housing', 'own') |  |  | yes: remembered answer | never |
| rent | housing | home | follow | 0.7 | amount |  | rents |  |  | yes: store | never |
| rentFreq | housing | home | follow | 0.35 | chips | monthly/quarterly/yearly | rents(s) && num(s, 'rent') > 0 |  |  | yes: remembered answer | yes at >=14 |
| rentCheck | housing | home | follow | 0.4 | chips | stated/records | rents(s) && s.known.rentConflict === true |  |  | only if known[id] set | yes at >=18 |
| rentIncludesUtilities | housing | home | follow | 0.2 | toggle |  | (rents(s) && num(s, 'rent') > 0) \|\| is(s, 'housing', 'company') (wording variant) |  |  | yes: store + remembered | yes at >=10 screens |
| mortgagePayment | housing | mortgageCard | follow | 0.7 | amount |  | is(s, 'ownType', 'mortgage') |  |  | only if known[id] set | never |
| mortgageYears | housing | mortgageCard | follow | 0.1 | stepper | min 1 max 40 | is(s, 'ownType', 'mortgage') | Y |  | only if known[id] set | yes at >=10 screens |
| propertyCosts | housing | mortgageCard | follow | 0.3 | amount |  | is(s, 'housing', 'own') | Y |  | only if known[id] set | yes at >=14 |
| familyContribution | housing | home | follow | 0.4 | toggle |  | is(s, 'housing', 'family') |  |  | only if known[id] set | yes at >=18 |
| familyContributionAmount | housing | home | follow | 0.5 | amount |  | is(s, 'familyContribution', true) |  |  | only if known[id] set | yes at >=18 |
| household | household | household | core | 0.5 | chips | solo/couple/family |  |  |  | yes: store + remembered | never |
| dependents | household | kids | follow | 0.35 | stepper | min 1 max 10 | is(s, 'household', 'family') |  |  | yes: store + remembered | yes at >=14 |
| youngestChild | household | kids | follow | 0.3 | chips | under5/school/teen/adult | num(s, 'dependents') > 0 |  |  | yes: remembered answer | yes at >=14 |
| schoolFees | household | (schoolFees) | follow | 0.45 | amount |  | is(s, 'youngestChild', 'school') \|\| is(s, 'youngestChild', 'teen') | Y |  | yes: remembered answer | yes at >=18 |
| childcare | household | (childcare) | follow | 0.45 | amount |  | is(s, 'youngestChild', 'under5') | Y |  | yes: remembered answer | yes at >=18 |
| partnerRole | household | household | std | 0.4 | chips | shares/separate/no_income/no_partner | partnered |  |  | yes: remembered answer | yes at >=18 |
| partnerSharePct | household | household | follow | 0.35 | slider | min 10 max 100 | is(s, 'partnerRole', 'shares') |  |  | yes: remembered answer | yes at >=14 |
| supportsOthers | household | sendMoney | std | 0.42 | toggle |  |  |  |  | yes: store + remembered | yes at >=18 |
| supportAmount | household | sendMoney | follow | 0.45 | amount |  | is(s, 'supportsOthers', true) |  |  | yes: remembered answer | yes at >=18 |
| confirmBills | found | found | core | 0.5 | confirm |  | num(s, 'knownBillCount') > 0 |  |  | no (confirm card) | never |
| transportMode | life | car | std | 0.3 | chips | public/car/taxi/walk |  |  |  | yes: store + remembered | yes at >=14 |
| carOwnership | life | car | follow | 0.4 | chips | owned/financed/leased | car(s) && !has(s, 'debtKinds', 'loan') |  |  | yes: remembered answer | yes at >=18 |
| carOverlap | life | car | follow | 0.4 | chips | listed/separate/paid_off | car(s) && has(s, 'debtKinds', 'loan') |  |  | only if known[id] set | yes at >=18 |
| carPayment | life | car | follow | 0.6 | amount |  | is(s, 'carOwnership', 'financed') \|\| is(s, 'carOwnership', 'leased') \|\| is(s, 'carOverlap', 'separate') |  |  | only if known[id] set | never |
| foodFrequency | life | spending | std | 0.25 | chips | everyday/mostdays/sometimes/rarely |  |  |  | yes: store + remembered | yes at >=10 screens |
| lifestyle | life | spending | std | 0.35 | chips | minimal/balanced/comfortable |  |  |  | yes: store + remembered | yes at >=14 |
| healthCover | life | health | std | 0.3 | chips | full/partial/none |  |  |  | yes: remembered answer | yes at >=14 |
| healthCost | life | health | follow | 0.3 | amount |  | is(s, 'healthCover', 'partial') \|\| is(s, 'healthCover', 'none') | Y |  | yes: remembered answer | yes at >=14 |
| chronicMeds | life | health | follow | 0.2 | toggle |  | is(s, 'healthCover', 'partial') \|\| is(s, 'healthCover', 'none') |  |  | only if known[id] set | yes at >=10 screens |
| chronicAmount | life | health | follow | 0.3 | amount |  | is(s, 'chronicMeds', true) |  |  | only if known[id] set | yes at >=14 |
| cashHeavy | life | (cashHeavy) | std | 0.2 | toggle |  | s.known.hasHistory === true |  |  | yes: store + remembered | yes at >=10 screens |
| confirmDebts | found | found | core | 0.6 | confirm |  | num(s, 'knownDebtCount') > 0 |  |  | no (confirm card) | never |
| moreDebts | debts | (moreDebts) | std | 0.45 | toggle |  | num(s, 'knownDebtCount') > 0 |  |  | only if known[id] set | yes at >=18 |
| hasDebts | debts | (hasDebts) | core | 0.6 | toggle |  | num(s, 'knownDebtCount') === 0 && s.intent !== 'debt' (wording variant) |  |  | only if known[id] set | never |
| debtKinds | debts | (debtKinds) | follow | 0.5 | multi | card/loan/bnpl/family/student/tax | isDebtor (wording variant) |  |  | only if known[id] set | yes at >=18 |
| cardPayFull | debts | card | follow | 0.4 | toggle |  | kind(s, 'card') |  |  | only if known[id] set | yes at >=18 |
| cardBalance | debts | card | follow | 0.5 | amount |  | kind(s, 'card') && is(s, 'cardPayFull', false) |  |  | only if known[id] set | yes at >=18 |
| cardMin | debts | card | follow | 0.5 | amount |  | kind(s, 'card') && is(s, 'cardPayFull', false) |  |  | only if known[id] set | yes at >=18 |
| cardApr | debts | card | follow | 0.4 | chips | under15/15_25/over25/unknown | kind(s, 'card') && is(s, 'cardPayFull', false) | Y |  | only if known[id] set | yes at >=18 |
| loanBalance | debts | loan | follow | 0.5 | amount |  | kind(s, 'loan') |  |  | only if known[id] set | yes at >=18 |
| loanMin | debts | loan | follow | 0.5 | amount |  | kind(s, 'loan') |  |  | only if known[id] set | yes at >=18 |
| loanApr | debts | loan | follow | 0.35 | chips | under15/15_25/over25/unknown | kind(s, 'loan') | Y |  | only if known[id] set | yes at >=14 |
| bnplMonthly | debts | bnpl | follow | 0.45 | amount |  | kind(s, 'bnpl') |  |  | only if known[id] set | yes at >=18 |
| bnplLeft | debts | bnpl | follow | 0.2 | stepper | min 1 max 36 | kind(s, 'bnpl') | Y |  | only if known[id] set | yes at >=10 screens |
| familyOwed | debts | famDebt | follow | 0.4 | amount |  | kind(s, 'family') |  |  | only if known[id] set | yes at >=18 |
| familyMonthly | debts | famDebt | follow | 0.3 | amount |  | kind(s, 'family') |  |  | only if known[id] set | yes at >=14 |
| studentBalance | debts | student | follow | 0.3 | amount |  | kind(s, 'student') |  |  | only if known[id] set | yes at >=14 |
| studentMin | debts | student | follow | 0.3 | amount |  | kind(s, 'student') |  |  | only if known[id] set | yes at >=14 |
| taxOwed | debts | taxDebt | follow | 0.5 | amount |  | kind(s, 'tax') |  |  | only if known[id] set | yes at >=18 |
| taxPlan | debts | taxDebt | follow | 0.3 | chips | plan/lump_sum/none | kind(s, 'tax') |  |  | only if known[id] set | yes at >=14 |
| behind | debts | payoff | follow | 0.4 | toggle |  | isDebtor(s) && debtCount(s) > 0 |  |  | only if known[id] set | yes at >=18 |
| arrears | debts | payoff | follow | 0.5 | amount |  | is(s, 'behind', true) |  |  | only if known[id] set | yes at >=18 |
| debtStrategy | debts | payoff | follow | 0.4 | chips | avalanche/snowball/balanced | debtCount(s) >= 2 |  |  | only if known[id] set | yes at >=18 |
| debtExtra | debts | payoff | follow | 0.5 | amount |  | s.intent === 'debt' && debtCount(s) >= 1 | Y |  | only if known[id] set | yes at >=18 |
| saveTarget | security | saveGoal | core | 0.7 | chips | p10/p20/p30/custom/unsure | s.intent === 'save' |  |  | only if known[id] set | never |
| saveCustom | security | saveGoal | follow | 0.6 | amount |  | is(s, 'saveTarget', 'custom') |  |  | only if known[id] set | never |
| saveObstacle | security | (saveObstacle) | core | 0.5 | multi | dining/shopping/bills/irregular/debt/unplanned | s.intent === 'save' |  |  | only if known[id] set | never |
| savingsOnHand | security | savings | core | 0.5 | amount |  |  |  |  | yes: store | never |
| savingsInTracked | security | savings | follow | 0.5 | toggle |  | s.known.tracksAccounts === true && num(s, 'savingsOnHand') > 0 |  |  | only if known[id] set | yes at >=18 |
| emergencyMonths | security | savings | std | 0.25 | stepper | min 1 max 12 |  |  |  | only if known[id] set | yes at >=10 screens |
| lifeInsurance | security | cover | std | 0.45 | toggle |  | num(s, 'dependents') > 0 \|\| is(s, 'partnerRole', 'no_income') |  |  | yes: remembered answer | yes at >=18 |
| insurancePremium | security | cover | follow | 0.25 | amount |  | is(s, 'lifeInsurance', true) |  |  | yes: remembered answer | yes at >=10 screens |
| retirement | security | pension | std | 0.25 | chips | employer/self/none |  |  |  | yes: remembered answer | yes at >=10 screens |
| retirementAmount | security | pension | follow | 0.3 | amount |  | is(s, 'retirement', 'self') |  |  | yes: remembered answer | yes at >=14 |
| investing | security | invest | std | 0.2 | chips | already/want_to/not_now | !highAprDebt(s) && monthsHeld(s) >= 1 |  |  | only if known[id] set | yes at >=10 screens |
| investMonthly | security | invest | follow | 0.3 | amount |  | is(s, 'investing', 'already') |  |  | only if known[id] set | yes at >=14 |
| zakatMode | security | zakat | std | 0.2 | chips | yes_auto/yes_amount/no |  |  |  | yes: remembered answer | yes at >=10 screens |
| zakatAmount | security | zakat | follow | 0.35 | amount |  | is(s, 'zakatMode', 'yes_amount') |  |  | yes: remembered answer | yes at >=14 |
| confirmGoals | found | found | core | 0.4 | confirm |  | num(s, 'knownGoalCount') > 0 |  |  | no (confirm card) | never |
| hasGoal | goals | (hasGoal) | std | 0.3 | toggle |  | num(s, 'knownGoalCount') === 0 && s.intent !== 'goal' |  |  | only if known[id] set | yes at >=14 |
| goalKind | goals | goal | follow | 0.2 | chips | vacation/house/car/education/wedding/pilgrimage/business/other | wantsGoal |  |  | only if known[id] set | yes at >=10 screens |
| houseScope | goals | goal | follow | 0.3 | chips | full_price/down_payment | is(s, 'goalKind', 'house') |  |  | only if known[id] set | yes at >=14 |
| educationFor | goals | goal | follow | 0.2 | chips | me/child | is(s, 'goalKind', 'education') |  |  | only if known[id] set | yes at >=10 screens |
| goalTarget | goals | goal | follow | 0.5 | amount |  | wantsGoal (wording variant) |  |  | only if known[id] set | yes at >=18 |
| goalSaved | goals | goal | follow | 0.25 | amount |  | wantsGoal(s) && num(s, 'goalTarget') > 0 | Y |  | only if known[id] set | yes at >=10 screens |
| goalTiming | goals | goalWhen | follow | 0.3 | chips | by_date/by_amount | wantsGoal(s) && num(s, 'goalTarget') > 0 |  |  | only if known[id] set | yes at >=14 |
| goalMonths | goals | goalWhen | follow | 0.4 | stepper | min 1 max 120 | is(s, 'goalTiming', 'by_date') |  |  | only if known[id] set | yes at >=18 |
| goalMonthly | goals | goalWhen | follow | 0.4 | amount |  | is(s, 'goalTiming', 'by_amount') |  |  | only if known[id] set | yes at >=18 |
| anotherGoal | goals | goalTwo | follow | 0.2 | toggle |  | hasAnyGoal(s) && s.a.goalTarget !== undefined && goalMonthlyNeed(s) < Math.max(0, slack(s)) * 0.3 |  | income+housing+household+life+debts+goals | only if known[id] set | never |
| goal2Target | goals | goalTwo | follow | 0.25 | amount |  | is(s, 'anotherGoal', true) |  | goals | only if known[id] set | never |
| goal2Months | goals | goalTwo | follow | 0.25 | stepper | min 1 max 120 | is(s, 'anotherGoal', true) |  | goals | only if known[id] set | never |
| annualKinds | annual | yearly | std | 0.3 | multi | car_yearly/school_start/travel/festive/home_repairs/medical/renewals |  |  |  | yes: remembered answer | yes at >=14 |
| bigSoon | annual | soon | std | 0.35 | multi | baby/wedding/move/car/medical |  |  |  | only if known[id] set | yes at >=14 |
| bigSoonAmount | annual | soon | follow | 0.45 | amount |  | ((get(s, 'bigSoon') as string[] \| undefined)?.length ?? 0) > 0 | Y |  | only if known[id] set | yes at >=18 |
| bigSoonMonths | annual | soon | follow | 0.4 | stepper | min 1 max 24 | ((get(s, 'bigSoon') as string[] \| undefined)?.length ?? 0) > 0 |  |  | only if known[id] set | yes at >=18 |
| annualTotal | annual | yearly | follow | 0.35 | amount |  | ((get(s, 'annualKinds') as string[] \| undefined)?.length ?? 0) > 0 | Y |  | yes: remembered answer | yes at >=14 |
| priorities | priorities | aims | core | 0.3 | multi | safety/debt/goals/invest/enjoy/family |  |  |  | only if known[id] set | never |
| securityLean | priorities | aims | follow | 0.25 | slider | min 0 max 100 | slack(s) > planIncome(s) * 0.12 |  |  | only if known[id] set | yes at >=10 screens |
| housingChange | priorities | (housingChange) | follow | 0.3 | chips | stable/lease_end/can_reduce/will_rise | housingMonthly(s) / (planIncome(s) \|\| 1) > 0.4 |  | income+housing | only if known[id] set | never |
| deficitPlan | priorities | deficit | follow | 0.9 | multi | lower_rent/refinance/extra_income/pause_goals/family_help/none | planIncome(s) > 0 && slack(s) < planIncome(s) * 0.03 |  | income+housing+household+life+debts | only if known[id] set | never |
| extraIncome | priorities | deficit | follow | 0.5 | amount |  | has(s, 'deficitPlan', 'extra_income') |  | income | only if known[id] set | never |
| goalAdjust | goals | goalChange | follow | 0.8 | chips | extend/lower/keep | hasAnyGoal && !by_amount && goalMonthlyNeed > max(0,slack)*0.6 && need>0 |  | income+housing+household+life+debts+goals | only if known[id] set | never |
| goalMonthsNew | goals | goalChange | follow | 0.5 | stepper | min 1 max 240 | is(s, 'goalAdjust', 'extend') |  | goals | only if known[id] set | never |
| goalTargetNew | goals | goalChange | follow | 0.5 | amount |  | is(s, 'goalAdjust', 'lower') |  | goals | only if known[id] set | never |
| goalVsSafety | goals | (goalVsSafety) | follow | 0.6 | chips | goal_first/balanced/safety_first | hasAnyGoal(s) && (monthsHeld(s) < 1 \|\| highAprDebt(s)) |  | income+debts+security+goals | only if known[id] set | never |
| cutFirst | priorities | (cutFirst) | follow | 0.5 | multi | dining/fun/shopping/subscriptions/transport/groceries | planIncome(s) > 0 && slack(s) < planIncome(s) * 0.12 && essentialsEstimate(s) > 0 |  | income+housing+household+life+debts+security | only if known[id] set | never |

Helper predicates (`nodes.ts:11-16`):
- `isDebtor` = (intent debt and knownDebtCount 0) or hasDebts true or moreDebts true.
- `kind(k)` = isDebtor and debtKinds has k.
- `rents` = housing rent.
- `partnered` = household couple or family.
- `wantsGoal` = intent goal or hasGoal true.
- `car` = transportMode car.

Wording variants:
- `hasDebts`: mortgage or car.
- `debtKinds`: known.
- `rentIncludesUtilities`: company.
- `goalTarget`: down.

## 2. The 11 checks: when each fires, and inputs for both outcomes

A check fires at a module boundary once every module in `needs` is finished, and only while its `when` holds (`flow.ts:73`). It is exempt from the stake floor and from `passed`. The inputs below are what `enumerate.qa.test.ts` asserts with each predicate's own `when`. Unless the row says otherwise, the base is income 10000, salary and renting.

| Check | needs | Fires when | Fire input | Quiet input |
|---|---|---|---|---|
| housingChange | income, housing | housingMonthly / planIncome > 0.4 | rent 5000 | rent 3000 |
| deficitPlan | income..debts | planIncome > 0 and slack < 3% of income | rent 9000 (slack -1000) | rent 2000 |
| extraIncome | income | deficitPlan has extra_income | ['extra_income'] | ['none'] |
| cutFirst | income..security | slack < 12% and essentials > 0 | rent 7000 (slack 1000 < 1200) | rent 2000 |
| goalAdjust | income..goals | has a goal, not by_amount, need > 0 and need > 0.6 x slack | goal intent, rent 3000, target 400000 in 12 months | target 12000 in 12 months |
| goalMonthsNew | goals | goalAdjust extend | extend | keep |
| goalTargetNew | goals | goalAdjust lower | lower | keep |
| goalVsSafety | income, debts, security, goals | has a goal and (monthsHeld < 1 or high-APR debt) | goal intent, savings 0 | savings 100000, no debt |
| anotherGoal | income..goals | has a goal, goalTarget answered, need < 0.3 x slack | income 20000, rent 3000, 12000 in 12 months | 120000 in 12 months |
| goal2Target / goal2Months | goals | anotherGoal true | true | false |

Not checks, but late gates worth testing:
- `securityLean`: slack > 12%.
- `investing`: no high-APR debt and monthsHeld >= 1.
- `savingsInTracked`: known.tracksAccounts and savings > 0.
- `rentCheck`: known.rentConflict.
- `cashHeavy`: known.hasHistory.

## 3. Intents, presets, focus, readiness

Module order (`flow.ts:6-11`):
- **save** and **mixed**: found, income, housing, household, life, debts, security, goals, annual, priorities.
- **goal**: found, income, **goals**, housing, household, life, debts, security, annual, priorities.
- **debt**: found, income, **debts**, housing, household, life, security, goals, annual, priorities.

Where intents come from:
- `CreateIntent` is only save, goal or debt (`templates.ts:71`).
- **mixed** comes from `intent === null`: the Buddgy chat, a tool or onboarding (`StudioPage.tsx:78`, `useBudgetTakeover.ts:39`).

Presets (`flow.ts:24-29`):
- debt: `a.hasDebts = true`, so hasDebts is never asked and debtKinds opens at once.
- goal: `a.hasGoal = true`, so hasGoal is never asked and goalKind and goalTarget open.
- save: no preset. `saveTarget` and `saveObstacle` are core with `when intent === 'save'`; `saveCustom` follows `custom`.
- In `applyAnswers`, the intent also adds an implied priority: debt, goals or safety (`toFacts.ts:135`).
- Presets count toward the stake floor's screen count.

Focus (`flow.ts:14-19`): save ranks security and life, goal ranks goals and security, debt ranks debts and security, mixed ranks none. A std question's stake is multiplied by 1.6 when its module is in focus. Only the top `4 - answered std` pending std questions are allowed (`flow.ts:53-62`).
- Group siblings bypass this: jobSecurity, partnerRole, foodFrequency and emergencyMonths ride on their group's screen.
- They still count against the 4.
- In practice `hasGoal`, `zakatMode`, `investing`, `annualKinds` and `retirement` are rarely asked unless the higher-stake std answers are already known.

Readiness (`flow.ts:142-149`):
- percent = 1 - (pending stake + 0.5 x skipped stake) / total stake, over `flowItems`. Checks and std questions that are not allowed are excluded.
- canBuild = income > 0 and housing defined. enough = canBuild and percent >= 85.
- "Build now" shows when `enough && next && trail.length > 0` (`StudioPage.tsx:448`).
- In chat it shows when `canBuildEarly`: screens > 0, enough, and a next question remaining (`chatPlan.ts:57`).
- A **finished** flow builds without checking canBuild (`StudioPage.tsx:194`; see STU-02).

## 4. Reachability

Method: `enumerate.qa.test.ts` runs 4 intents x 7 profiles x N random walks, then replays every option from the first state where each node appeared.

Static results:
- **No cycles.** Every answer or skip marks its node done (`flow.ts:32`), and the cursor only grows.
- **No dead ends in the reducer.**
  - Every screen contains its head (`flow.ts:198`).
  - Every control has a valid default or choice.
  - `debtKinds` must be non-empty and `income` at least 1 (`ScreenStep.tsx:34-39`).
  - Toggles, chips and confirms need a value. Multi, stepper and slider are always valid.
- **Reachable only in a narrow setting:**
  - `saveTarget`, `saveObstacle`, `saveCustom`: save only.
  - `debtExtra`: debt only.
  - `hasGoal`: never in goal. `hasDebts`: never in debt.
  - `confirm*`, `moreDebts`, `rentCheck`, `cashHeavy`, `savingsInTracked`: only with known data.
  - `carOverlap`: debt intent only, because life comes before debts in save, mixed and goal. Its parent `debtKinds` is answered after the life module is passed, so the double-count guard never runs there (**STU-08**).
- **Never asked again after a module is passed.** `passed()` drops every non-check node whose module index is below `cursor` (`flow.ts:36`). Three paths move the cursor past questions that were never asked:
  1. **Opener description** (`acceptDescribed` calls `answer`, which advances the cursor, `flow.ts:80,173`). Describing anything in a later module skips every earlier unasked question, including core ones (**STU-02**).
  2. **Reopening an earlier answer** with the KnownSheet or the "understood" edit (`applyScreen(..., true)`). It reveals follow-ups only within the same group (`flow.ts:198`). Cross-group follow-ups in a passed module are never asked: rent to own loses `mortgagePayment` (group mortgageCard), solo to family loses `dependents`/`youngestChild` (group kids), a new hasDebts true loses `debtKinds` and its kinds (**STU-03**).
  3. **Out-of-order modules.** See `carOverlap` above.
- **Dropped unexpectedly by the stake floor** (**STU-01**). See section 0.
  - Debt details all fall below 0.55: cardPayFull 0.4, cardBalance, cardMin, loanBalance, loanMin, taxOwed and arrears 0.5, debtKinds 0.5, behind and debtStrategy 0.4, studentBalance, studentMin, familyMonthly and taxPlan 0.3, bnplLeft 0.2.
  - Goal intent puts debts at module 7. With kids, a mortgage and several debt kinds, 18 screens are reached inside the debts module.
  - A cut `cardPayFull` silently removes the card. `cardBalance` and `cardMin` wait on it, and `answeredDebts` needs a balance, so the debt and its minimum vanish from the plan (`toFacts.ts:169`).
  - `flow.test.ts:163` excuses reads of cut questions, so existing tests cannot see this.
- **Answer pruning when a parent changes.** `pruneInapplicable` (`flow.ts:216-224`) runs only for reopened screens. It removes `a` and `skipped` entries whose `when` is now false, for up to 6 passes. The test asserts the household, debts and goals chains. Gaps:
  - It never touches `known`. Remembered answers keep their dependants alive (**STU-07**).
  - Back (`goBack`, `StudioPage.tsx:272`) restores the snapshot taken before the last forward screen. Any reopen edits made after that snapshot are undone without notice (**STU-09**).

## 5. Suspect verdicts

| # | Suspect | Verdict | Evidence |
|---|---|---|---|
| STU-01 | Follow-ups cut by the stake floor although comments say "never cut" (debt details especially) | **confirmed-by-code** | `types.ts:58` and `flow.ts:21` say follow-ups are never cut; `flow.ts:45` exempts only core and checks. 61/66 non-check follow-ups can be cut; see section 4 |
| STU-02 | (new) An opener description moves the cursor past unasked questions, so income, rent, household and the confirm cards are never asked. The finished flow then builds with no income. | **confirmed-by-code** | `flow.ts:36,80,173`; `StudioPage.tsx:117-122,194` builds when `next` is undefined without `canBuild`. The example chip "I work for a company, rent a flat, no debts" would most likely produce housing and hasDebts, which puts the cursor at debts (save index 5). That would mean rent, income and household are never asked (needs-runtime with the real model) |
| STU-03 | Housing change not pruning mortgage answers | **refuted** for pruning in `a`. **Confirmed** for the reverse: rent to own never asks `mortgagePayment`, so there is no Mortgage line (`toFacts.ts:69` needs it) | prune works (`screen.test.ts:40`); cross-group reveal fails at `flow.ts:36,198` |
| STU-07 | (same family) Stale remembered values survive a parent change | **confirmed-by-code** | `pruneInapplicable` filters `a` only. `partnerShare` reads `known.partnerRole` (`derive.ts:31`). `studioFacts` merges all of `budgetProfile` under the answers (`studioPreview.ts:14`). `recordBuild` merges and never forgets (`learnHooks.ts:43`). A former couple now solo still has rent multiplied by the old share, and a stale `known.ownType` keeps `mortgagePayment` and the hasDebts "mortgage" wording for a renter |
| STU-04 | Company housing says utilities are added, but the engine never allocates them | **confirmed-by-code** | `nodes.ts:38` asks for company ("If not, we add them as a bill"). `engine.ts:95,112` adds utilities only for rent or own. `toFacts.ts:91-96` adds stated utilities as a commitment only when the opener typed a figure |
| — | Mandatory opener (12-1000 chars, no skip) blocks people who won't describe themselves | **confirmed-by-code** (product risk) | `OpenerStep.tsx:112-119`: Skip renders only after a failed, quota or empty read. The person must type at least 12 characters and spend one AI call to see Skip. There is no Back |
| — | Offline opener skip | **confirmed-by-code**, minor | `StudioPage.tsx:332`: offline hides the opener but never sets `opener: 'done'`. A draft resumed online with an empty trail shows the opener again over existing answers. `acceptDescribed` then **overwrites** answers already in `a`: it checks `isKnown`, not `id in s.a` (`flow.ts:168`), and `detectConflicts` skips `id in s.a` (`conflicts.ts:43`). needs-runtime for the UX |
| — | AI build 30 s timeout, engine fallback, no duplicate when leaving mid-build | **confirmed OK** | Timeout aborts the request; `call` never throws and returns `ok:false` (`budgetAiClient.ts:20`), so `folded = null`, the engine draft is used and `aiNote` is true (`StudioPage.tsx:219-234`). Unmount sets `cancelled` and the plan is skipped (`:220,243`). Entities are committed **before** the await (`:205-215`) and reused through `created.current` and the draft, guarded by `incomeSources.length === 0` and similar (`studioEntities.ts:81,98`). Risk (needs-runtime): leaving mid-build keeps the created records, and a new run under another intent drops the draft (`studioDraft.ts:17`) and starts with `entities = {}` |
| STU-09 | Resume or Back after reopening a known answer | **confirmed-by-code** | Reopen submits do not push `trail` (`StudioPage.tsx:187`). Back restores the state before the last forward screen and undoes later reopen edits. `trail` is component state, so after a resume there is no Back and no Build now until one screen is answered (`:84,448`). Reopening a store-known value does not prefill it: `ScreenStep.tsx:45` seeds from `state.a` only |
| STU-05 | Confirm card decline (bills) re-asks with no stale data | **confirmed defect** | `confirmBills=false` only sets `known.knownBillCount = 0` (`flow.ts:91`). No question follows, and `planRecords` keeps `f.bills` (`studioPreview.ts:22-28`), so the "wrong" bills stay in the plan as lines (`engine.ts:127`) |
| STU-06 | Confirm card decline (debts) | **confirmed defect** | `confirmDebts=false` zeroes count, minimum and balance but not `knownHighApr` (`flow.ts:85-89`). `highAprDebt` stays true (`derive.ts:71`): investing is never offered, goalVsSafety fires, and the outcome reads as a debt plan. Tracked debts do leave the plan (`studioPreview.ts:25`) |
| — | Confirm card decline (income, goals) | **refuted** | `confirmIncome=false` deletes `known.income`; income is asked next (income module follows found). `confirmGoals=false` sets the goal count to 0 and `planRecords` drops goals |
| STU-08 | (new) Car loan double-counted outside debt intent | **confirmed-by-code** | Order at `flow.ts:7-10`; `carOverlap.when` at `nodes.ts:60`; `debtMinimums` adds both `carPayment` and `loanMin` (`derive.ts:50,54`); `answeredDebts` makes both answered-loan and answered-car (`toFacts.ts:171,181`) |
| STU-10 | (new) Description stepper clamps | needs-runtime | `parseSituation` clamps steppers to `[min,max]` (`situationAi.ts:104-107`), so "dependents: 0" becomes 1 when the model emits it with household family |

## 6. Buddgy chat path

Turns: `useBuddgyChat.ts:293-352` and `src/lib/buddgy/plan/*`.

1. **Start.** "Build it here" calls `startPlan(initialFlow(store))`. That is `createFlow('mixed', knownFromStore(...))` with `opener: 'done'` (`chatPlan.ts:34-37`). An existing plan that was not handed over resumes as "asking".
2. **Question card.** `PlanBlock` renders `PlanQuestionCard`, which is the builder's own `ScreenStep` in compact form with `reopen=false`. The card answers the whole group, with "Not sure" chips. `submitScreen` calls `answerScreen` and adds the question and answer bubbles.
3. **Typed reply.** While a question waits, `routesToPlan` sends the composer text to `typedAnswer`. That calls `parseTyped(head)` for the **head only**, with no model call. An unreadable reply sets `missed` and asks again.
4. **Back.** `takeBack` drops the last screen and its two bubbles. State is replayed with `planState = screens.reduce(applyScreen)`, never reopened, so there is no pruning and none is needed.
5. **Build early, pause, ready, hand over.** `setPhase` handles the phase. `handOverPlan` runs once: `handoverState` goes to `requestBudgetStudio`, the app routes to `/budget-setup`, and `useBudgetTakeover` opens the Studio with `{intent: null, handover}`. `StudioPage` sets `buildNow` and writes the profile once (`:178-180`), then builds at once.

Mapping: chat answers **are** Studio answer ids. The same `NODES`, `applyScreen`, `nextQuestion` and `questionText` are used, so there is no separate mapping table to drift. Gaps:
- **Intent is always mixed** (`chatPlan.ts:36`). saveTarget, saveObstacle, saveCustom and debtExtra are unreachable from chat. The debt and goal presets and their module orders never apply. The focus is empty.
- **Typed replies:**
  - There is no "not sure" or skip parse, so a skippable question needs the chip.
  - Multi splits on `, + & and و`.
  - A typed 0 is refused for income only.
  - `parseTyped` does not apply `ScreenStep.isValid`: a typed empty `debtKinds` is refused only because every part must match an option.
  - Typed replies answer only the head. Group siblings become later screens, which is fine because they are pending.
- **No opener** in chat, so STU-02 does not occur there. STU-01 and STU-08 still apply (the order is mixed).
- `planProgress.of` counts pending groups. Checks that fire late make it "about".
- Stale chats are dropped after 7 days or on a version change (`chatPlan.ts:76-79`).

## 7. Opener AI contract

Request:
- `POST /api/budget/ai` with `{op:'situation', text, currency}`.
- `validateSituationInput` (`situationAi.ts:89-93`): text is trimmed and stripped of `<>`, must be non-empty and at most 1000 characters. Currency must be exactly 3 characters. Otherwise the route returns 400 and no AI call is made.
- Gates, in order:
  - outdated client gate;
  - auth (401);
  - `GEMINI_API_KEY` (503);
  - body at most 60000 (413);
  - JSON object (400);
  - hourly rate (`api_rate_hit`, 429; an RPC error also returns 429);
  - quota reservation (`quotaDeniedResponse`: 503, 403 or 429).

Model:
- Gemini smart tier, temperature 0.3, JSON schema `SITUATION_SCHEMA` (every field optional), thinking 0, max 4096 tokens.
- One 52 s deadline shared with the retry.

Response:
- `{data: parseSituation(raw)}`.
- 502 when the model gives non-JSON, an empty reply or a non-200.
- An empty object `{}` is a valid 200.

Validation (`parseSituation`, `situationAi.ts:134-212`):
- Only the 51 `ANSWERABLE` ids are kept. Unknown ids are dropped silently.
- chips: an enum member. multi: filtered to members. toggle: a boolean. stepper: rounded and clamped. amount: 0 to 1e9, at 2 decimals.
- A 0 is dropped for `income` and `savingsOnHand`.
- Housing is inferred from rent or a mortgage payment. Rent and mortgage fields that conflict with the housing are dropped.
- Debt kinds are inferred from their fields. `hasDebts:false` drops every debt field. A kind-less `hasDebts:true` is dropped.
- A balance means `cardPayFull=false`. `arrears` needs `behind`.
- A goal needs a target. `goalMonths` implies `by_date`.
- `supportAmount` needs supportsOthers, and supportsOthers needs an amount.
- `investMonthly` needs `investing:'already'`, and holdings imply already.
- utilities: money above 0, and it implies `rentIncludesUtilities=false`.
- holdings: at most 4, of known kinds.
- commitments: at most 8, names stripped of `"<>|` and cut to 40 characters. A utility-named commitment is dropped when utilities are stated.
- `amountCurrency`: 3 letters.

Client (`budgetAiClient.ts`, `OpenerStep.tsx`, `StudioPage.tsx:128-141`):
- Status mapping: 429 is quota; 503 and 401 are unavailable, shown as "failed"; any other non-OK, a thrown error or an abort (20 s) is failed. Missing `data` is failed. `{}` is ok.
- `toBaseCurrency`: if the currency differs and no rate is known, **all** money is dropped and reported as `unconverted`.
- `pendingFor` lists conflicts with known data: amounts more than 10% apart, rent compared monthly, debt and goal counts. The person chooses on `ConflictStep`; the pending description is saved in the draft.
- `resolveDescription` then `acceptDescribed`. Answers whose `when` fails are reported as dropped, except `investing:'already'`.
- Outcomes by response:
  - **Empty** or nothing usable: `finishOpener` returns false, "empty" shows, and Skip appears.
  - **Partial**: only the found ids land, and the rest are asked. The rest is lost when a later module was described (STU-02).
  - **Invalid** values: dropped one by one in `parseSituation`.
  - **Timeout**: "failed", then Retry or Skip. The server still settles the quota for a reply that arrives after the client gave up.
- A late answer after the person left is ignored (`gone` ref, `OpenerStep.tsx:42-59`).

## 8. Draft test

`src/lib/budget/flow/enumerate.qa.test.ts`. It is pure Vitest in the style of `flow.test.ts`, and it falls inside `vitest.config.ts` `include` (`src/**/*.test.ts`), so `npm test` runs it.

What it does:
- **(a)** It walks 4 intents x 7 starting profiles x `QA_N` (default 20) seeded walks through `nextQuestion`, `screenNodes` and `applyScreen`. Answers are drawn from equivalence classes:
  - amounts at 0, 5%, 30%, 80% or 300% of income;
  - steppers and sliders at min, mid or max;
  - every chip;
  - multi as none, one or many;
  - "Not sure" with probability 0.15.
  It records the questions reached per intent and the classes seen.
- **(b)** It asserts:
  - every walk terminates with no repeats and can build;
  - all 107 questions and all 77 follow-ups are reachable;
  - intent-only questions stay in their intent;
  - every option, toggle side, amount class and "Not sure" lands and still finishes, replayed from the state where each question first appeared;
  - all 11 checks fire in some walk and stay quiet in another;
  - each check predicate fires and stays quiet on fixed inputs;
  - a check fires through the walk;
  - module orders and presets;
  - readiness;
  - pruning chains.
- **(c)** It prints `QA_COVERAGE {json}` (one line): never-reached ids, per-intent missing ids, classes, options never seen, check counts, skips used, follow-ups that applied but were never asked at the end, stake-floor cuts at 10, 14 and 18 screens, screen and group percentiles, and the opener-cursor walk.

Defects are written as Vitest `it.fails` (the brief's `test.fail` is Playwright's name). Each one passes while its defect exists: STU-01 through STU-08 except STU-09 and STU-10, which are UI-level or runtime-only.

Risks for the runner:
- The reachability and "fires" assertions depend on sampling. If a low-stake std node is missed, raise `QA_N` before treating it as a bug. The `lowStd` and `carOwner` profiles exist to seed those nodes.
- Timeouts are set to 300 s for the pool tests.
