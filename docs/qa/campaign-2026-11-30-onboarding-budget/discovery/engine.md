# W3 Engine discovery (static, read-only)

HEAD `7e3fb65b`. I only read code: nothing was run, no tests, no tsc, no DB. Line numbers are from `cat -n` at this HEAD. The draft test is `src/lib/budget/engine.invariants.qa.test.ts`. It matches `src/**/*.test.ts`, so plain `npm test` also picks it up. The runner must not pass `--silent`, or the `QA_PERSONA` and `QA_COMPARE` JSON lines are lost.

Pipeline as shipped: `studioFacts` (studioPreview.ts:12) = `buildFactsFromStore(remembered:false)` → `planRecords` → `applyAnswers(remembered ∪ answers)` → `engineDraft` = `buildPlan` + `repairDraft` (studioPreview.ts:39-42) → `/api/budget/ai` op `build` → `applyRefinement` → `repairDraft` again → `relinkDraft` → saved as a draft plan (StudioPage.tsx:216-232). Templates use `templateDraft` = `buildPlan` + `repairDraft` (templates.ts:20-29).

## 1. Current formulas

### Income basis (engine.ts:86-91, 304-314)
| Case | Basis |
|---|---|
| `incomeStability === 'fixed'` | `round(monthlyIncome)` |
| `variable` or `mixed` | `round(min(floor, monthlyIncome))`, where `floor = incomeFloor` if it is > 0, else `0.8 × monthlyIncome` (`VARIABLE_INCOME_FALLBACK`, :37) |
| basis ≤ 0 (no income) | "spend basis": `income = round(1.1 × (fixedTotal + Σ everyday targets))` (:314, `SPEND_CUSHION`). Goals, zakat, tax, yearly costs, own retirement and the starter net are forced to 0 (:323, :328, :336, :342-344) |

Where the inputs come from:
- `incomeStability`: from `incomeType` (toFacts.ts:49). freelance, business and seasonal map to `variable`, mixed to `mixed`, salary to the answer or else `fixed`, benefits and allowance to `fixed`. Otherwise it comes from the coefficient of variation of the last 6 calendar months of confirmed income: above 0.2 is variable, above 0.08 is mixed, and fewer than 3 months counts as fixed (factsFromStore.ts:47-76).
- `incomeFloor`: the `lowMonth` answer (toFacts.ts:52), or the smallest non-empty month of history when the income is not fixed (factsFromStore.ts:180).
- No income: `settings.noIncomeDeclared` with no sources or events forces 0 (factsFromStore.ts:162-163).

### Fixed lines (engine.ts:93-197). They are never trimmed by the engine waterfall.
| Line | Formula / source |
|---|---|
| Rent / Mortgage | only when `housing ∈ {rent, own}` and `rent > 0`: `round(rent)` (:95-109). In toFacts.ts:61-71, rent = `rent / FREQ_DIV[rentFreq]` (monthly 1, quarterly 3, yearly 12) × partner share. Own with a mortgage = `mortgagePayment × share`. An outright owner, family or company housing gets no rent. `rentCheck='records'` uses `ledgerRent × share` (:75) |
| Partner share | `partnerRole==='shares'`: `clamp(partnerSharePct/100, 0.1, 1)`, default 50% (toFacts.ts:61). It applies to rent, mortgage, property costs, utilities, school and childcare. It does not apply to health, insurance, support, household contribution or commitments |
| Utilities | at most one line (:110-126), only when the person rents or owns, rent does not include utilities, and no tracked bill has category `Utilities`. Amount = stated `utilitiesMonthly`, else `benchmarkUtilities`: the absolute `utilitiesByHousehold`, or `0.06 × income` on ratio tables (benchmarks.ts:159-161). With family or company housing, a stated utilities figure becomes a commitment named `Utilities` (toFacts.ts:95) |
| Tracked bills | each active recurring expense that is not a subscription, not Debt/Savings/Subscription, not non-spend, and not Rent when `profile.monthlyRent > 0`. Converted to base currency (factsFromStore.ts:121-139). The line is `round(amount)` (:127-140) |
| Commitments | `extraCommitments`: Household contribution (family housing), Family support (`supportAmount`), described `commitments` "name\|amount", Utilities (family or company housing). Deduped by exact name only (toFacts.ts:77-97). Line `round(amount)`, essential (:141-145) |
| Stated household costs | Home upkeep = `propertyCosts×share`, School = `schoolFees×share` (school or teen), Childcare = `childcare×share` (under 5), Health costs = `healthCost + chronicAmount` (zero when cover is full), Insurance = `insurancePremium` (toFacts.ts:72, 104-109; engine.ts:146-153) |
| Subscriptions | one linked line `round(subscriptionsMonthly)` (:154-166) |
| Debt minimums | one linked line per debt, `round(minimum)` (:167-181). For answered debts the minimum is the stated one, else `ceil(balance/12)`, flagged `estimated` (toFacts.ts:158-184). BNPL balance = `monthly × left` (default 6). Car loan has balance 0 and minimum = payment. Tracked debts: card = `minimumPaymentAmount(balance, pct)`, others = `min(installment monthly, balance)`, which is **0 when there is no instalment** (liveLinks.ts:145-150) |
| Arrears | `ceil(arrears / 3)` (`ARREARS_MONTHS`), essential, never trimmed (:182-195). Only when `behind === true` (toFacts.ts:149) |

### Benchmarks (benchmarks.ts)
`getBenchmark(country, currency)` (:133-137): the country goes through the alias table (:116-131, case- and dot-insensitive: ae/are/uae/emirates, eg/egy/egypt, sa/sau/ksa/saudi…). An unknown or null country gives `GENERIC` (ratios only). A known country whose currency differs from the base keeps its label and ratios but drops the absolute table.

| (local currency) | AE (AED) | EG (EGP) | SA (SAR) |
|---|---|---|---|
| groceries/person min/bal/comf | 650/900/1300 | 3500/5000/8000 | 600/900/1400 |
| dining/person | 150/500/1200 | 600/2000/5000 | 150/450/1100 |
| transport/household public/car/taxi/walk | 300/1100/900/100 | 1200/4500/3500/300 | 250/900/800/80 |
| health/person | 250 | 800 | 200 |
| shopping/person | 250/600/1500 | 500/1500/4000 | 300/700/1500 |
| fun/person | 150/450/1100 | 400/1200/3000 | 150/400/1000 |
| phone/adult (→ Other) | 150 | 300 | 130 |
| per dependent (→ Family) | 700 | 3000 | 500 |
| supporting others (→ Family) | 800 | 1500 | 400 |
| utilities solo/couple/family | 450/600/900 | 1500/2000/3000 | 350/500/800 |
| housingCap (risk only) | 0.35 | 0.30 | 0.33 |

Generic ratios of income (:41-55): groceries .12, dining .05, transport .08, health .03, shopping .04, fun .04, family .03, other .03, utilities .06. housingCap .33, essentialsShare .55 (Egypt .6). `essentialsShare` is never read by the engine.

**Other country**: onboarding `StepAbout.tsx:39` writes no `profile.country` for "Other". A new account therefore has `country = null`, and Other with EGP, AED or SAR runs on the generic ratio table, which ignores household, dependents and lifestyle. The rationale copy then reads "Typical General guidance …" (engine.ts:122, :261).

### Headcount and multipliers (benchmarks.ts:144-185)
- Adults: solo 1, couple 2, family 2 (single parents cannot be expressed: dependants are asked only for `family`, nodes.ts:47). People = adults + 0.6 × dependants (groceries and health).
- Dining = per person × lifestyle × adults × food frequency (everyday 1.5, mostdays 1.2, sometimes 0.8, rarely 0.4, unknown 1).
- Transport ×1.6 when adults > 1. The mode is `transportMode`, else car if `hasCar`, else public.
- Shopping and fun scale with adults. Family = dependants × perDependent + supportingOthers if `supportsOthers`. Other = phone × adults.

### Everyday sizing (engine.ts:220-270)
- `trim = 0.85 + securityLean/100 × 0.2` (0.85 to 1.05).
- `evidence = min(1, averageCycles/3)`; `weight = evidence × (cashHeavy ? 0.5 : 1)`.
- `personalScale` = median of avg/typical over the keys with history, clamped to 0.5–2, and only used with at least 2 keys (:211-218). It applies to keys without history, faded: `1 + (scale−1) × weight`.
- Affordability: `scale = min(1, 0.6 × max(0, capacity − fixedTotal) / Σ benchmark of keys needing one)` (:240). Capacity is the income basis, or ∞ on the spend basis.
- `blended`: no history → typical × scale; with history → `weight×avg + (1−weight)×typical×scale` (just avg when typical is 0).
- `target = round(blended × learnedMultiplier × trim)`. learnedMultiplier = `1 + (mult−1) × min(1, n/3)` with mult clamped to 0.6–1.6 (learned.ts:67-72). Groceries, health and transport have a floor of `round(blended × 0.7)`; every other key's floor is 0.
- History: the last 3 cycles with at least 3 rows; median for 3 cycles, mean for 1–2. Categories map Groceries, Food→dining, Transport/Fuel, Health, Shopping, Enjoyment→fun, Education/Remittance→family, Other (factsFromStore.ts:30-41, 85-119).
- `learned.safety` is written (learnHooks.ts:22) but never read by the engine.

### Waterfall and over-budget trim (engine.ts:316-364)
- Essentials = `essentialsMonthly` (profile) ?? Σ essential fixed lines + groceries/health/transport targets. `monthsHeld = liquidSavings / essentials`.
- Starter net = `min(ceil((essentials − liquid)/6), round(0.1 × income))` when liquid < essentials (not on the spend basis).
- Goals: priority ascending. Each wants `round(monthly)`. The cap is `round(0.35 × income)`: above it every goal is scaled by `floor(g × cap/wanted)` with a risk (:327-335). With `safety_first` and under a month held, goals are halved (:348).
- Tax = `round(income × clamp(taxReservePct, 0, 0.4))`. It is reserved first and never trimmed by the engine.
- Planned = fixed + tax + everyday + goals + starter + yearly + own retirement + zakat.
- If that exceeds income: (1) shave everyday in cut order (the person's `cutFirst`, then fun, shopping, dining, other, family, transport, health, groceries) down to the floors; (2) goals, lowest priority first, down to 0; (3) starter net; (4) yearly costs. Tax, zakat, own retirement and fixed lines are not cut. A remaining deficit leaves `free < 0` with the risk "…exceed your income…" (:585-589).

### Slack distribution (engine.ts:366-413), in order. `takeSlack(share, cap) = min(round(slack×share), cap)`
1. **Extra debt payoff**. Applies only when debt is a priority, or there is card debt, or a costly (APR ≥ 15) non-instalment debt. Target (`pickPayoffTarget` :290-299): snowball → smallest balance; avalanche, or any known APR → highest APR (ties: smaller balance); else the smallest card, else the smallest debt. Instalments are never targeted. Assumed APR: card 25, personal/loan 12, instalment 0 (:46). The cap is `debtExtra`, limited to the balance, else `ceil(balance/24)` when debt is a priority or the target is costly, else `/36`. Share 0.7 if costly, 0.6 if debt is a priority, else 0.4.
2. **Safety net**. Target months = `min(12, max(emergencyTargetMonths [default 3], 6 if income not fixed or dependants ≥1 or job uncertain, 9 if self-employed and dependants ≥1))`. Gap = months × essentials − liquid. Horizon: 2 when thin (under a month held), 3 for safety_first, else 6. Cap = `ceil(gap/horizon) − starter`. Share 1 when thin, else `min(0.8, 0.35 + (1−lean/100)×0.35 + 0.1 if safety is a priority)`. When thin and slack > 30% of income, extra goes to the net down to 30% slack (:404-408).
3. **Investing**. Requires `investInterest`, no card debt, no costly debt, and monthsHeld ≥ 1. Share 0.6 with the invest priority, else 0.35. Capped at `investMonthly` when stated (:410-411).
4. **Retirement start**. Requires `retirement==='none'`, no costly debt, and monthsHeld ≥ 1: `takeSlack(0.25, round(0.05×income))`. Own retirement is a pre-slack line (:344, :413).
5. **Saving target** (:528-535). Shortfall = `round(income×saveTargetPct) − (savings lines except tax + unallocated)`, shaved from everyday to the floors. The freed money lands in the Buffer.
6. **Buffer** = `income − Σ lines` when > 0 (:555-568). Zero-amount unlinked lines are dropped (:570). `free = income − Σ` (0 or negative).

### Debt-share warnings (engine.ts:598-606)
Σ debt minimums / income > 0.36 adds a warning risk; > 0.5 adds a "budget alone cannot fix" risk. **Text only**: no allocation changes (the 0.36 copy says "extra saving waits", but saving is not held back). Arrears are excluded from the sum.

### Zakat and tax (toFacts.ts:53-58, 128-131)
- Zakat: `yes_auto` = `round(liquidSavings × 0.025 / 12)` with no nisab check; `yes_amount` = the figure; `no` = 0. The store never sets zakat (factsFromStore.ts:212).
- Tax: freelance, business, mixed or seasonal. `not_yet` uses `taxPct` (default 15%); `already` or `not_needed` give 0. Freelance or business with no answer defaults to 15%, whatever the country.

## 2. AI "build" refinement (budgetAi.ts:119-147; route.ts:129-139; StudioPage.tsx:219-222)
- **Band**: a line's amount is taken only when `linkType==='none'`, the engine amount is > 0, `|new−old| ≤ 0.25×old` and `new ≥ 0` (:132). Out-of-band values are **ignored, not clamped**: the line keeps the engine amount. The rationale and confidence are still taken.
- **No block or essential guard**. Rent, Mortgage, Utilities, bills, School, Insurance, Tax reserve, Catch up overdue, Zakat and Buffer can all move ±25%. Linked lines (subscriptions, debt minimums, goals, safety net [`emergency`]) cannot.
- **Unknown keys** are ignored. If no key matches, the result is `null` and the engine draft is used. A response key that appears twice: the last one wins (Map). Two draft lines with the same key would get the same change. The model cannot add or remove lines.
- **Reasons** are replaced only by exactly 3. **Risks are always replaced** by the model's list (up to 3, possibly empty), so engine warnings can vanish (ENG-04).
- **Repair to balance**: the client runs `repairDraft` on the folded draft. A sum below income pads the Buffer; above income trims grow savings, then everyday, then unlinked goals, then safety (see §3).
- **Can AI bypass validation?** Not for linked lines, line count or the total (repair rebalances). **Yes for fixed obligations**: a −25% rent is kept and the difference becomes Buffer (ENG-01). A +25% everyday line forces repair to trim the Tax reserve first (ENG-02). The server only checks that the response is usable against a reduced copy of the draft (`validateBuildInput` rebuilds lines with `linkIds: []`). The fold that counts happens on the client.

## 3. validate.ts
- `noIncome` (blocking): returned with the input untouched when `income ≤ 0` (:61-63). Engine drafts on the spend basis have an income > 0, so this happens only with no income and nothing to plan from.
- Per line (:67-106): non-finite or negative amounts are clamped to 0; anything above `10 × income` is capped. Subscriptions are set to the live total. A debt line is set to the live minimum, or **dropped** when its id is unknown. A goal line is dropped when unknown, capped at the live monthly draw, and below it raises `goalShortfall` (non-blocking). Duplicate names (case-insensitive) are renamed "X 2", and so on.
- Balancing (:108-139), with tolerance `max(1, 0.2% of income)`. A surplus goes to the Buffer. An excess is trimmed in this order: `grow` savings (Buffer, **Tax reserve**, Yearly costs, Retirement, Investing) to 0; then everyday to **70% of its current amount** (engine floors are already at 70% of blended, so the result can be 49%); then goals with `linkType none` (engine goals are linked, so none); then safety to 0. Bills, subscriptions, debts and zakat are never trimmed. If the plan is still over, `overAssigned` (blocking) is raised.
- **Activation gating**: none of the three callers read `ok` or `issues`; they use `.draft` only (studioPreview.ts:41, templates.ts:23, StudioPage.tsx:222). Activating a draft goes through the review or builder flow, where `canActivate` = no flagged blocks and not `overIncome` (reviewState.ts:56-58, PlanFlow.tsx:100). Ready plans activate through the switcher confirm (BudgetPlanPage.tsx:328, :273) or the Buddgy tool, which allows live plans only (budget.ts:310). Neither path nor the store's `activateBudgetPlan` (useFinanceStore.ts:1568) checks over-income.
- **Which income the saved plan is checked against**: the studio never sets `incomeOverride` (StudioPage.tsx:223-229). So the plan page measures the plan against `planIncome = incomeOverride ?? projectedIncome` (blocks.ts:95-96), where projected income comes from the income sources (usePlanView.ts:99). That is not the `draft.income` the engine and the repair balanced against. The studio creates an income source from the answer only when none exists (studioEntities.ts:81).

## 4. Defects

Severity: P0 core journey blocked, P1 wrong money or lost obligation, P2 functional, P3 polish. "Test" names the `it.fails` in the draft test.

| ID | Sev | Finding (proved by code) | Evidence | Test |
|---|---|---|---|---|
| ENG-01 | P1 | The AI refinement can lower or raise any unlinked fixed obligation (Rent, Mortgage, bills, School, Insurance, Tax reserve, Catch up overdue) by 25%. Repair then moves the difference into the Buffer, so the plan under-budgets a bill the person must pay in full | budgetAi.ts:132 (no block/essential guard); validate.ts:111-116 | ENG-01 |
| ENG-02 | P1 | `repairDraft` trims `grow` savings first, and that includes the Tax reserve, which the engine reserves "first and never trimmed". A freelancer whose rent plus tax exceeds income gets a balanced, `ok: true` plan with the tax silently cut (2000 to 807 in the test). The same happens when the AI raises lines | engine.ts:341-342; validate.ts:34, 119-128 | ENG-02 |
| ENG-03 | P1 | Family support is counted twice. `supportsOthers` adds the benchmark `supportingOthers` (EG 1500, AE 800, SA 400) inside everyday Family, and `supportAmount` adds a "Family support" bill. With history, Remittance spend also feeds the Family average (factsFromStore.ts:39), so it doubles either way | benchmarks.ts:182; toFacts.ts:82, 102 | ENG-03 |
| ENG-04 | P2 | The model's risks replace the engine's. An empty or partial list drops "exceeds your income", "debt payments take 52%", arrears and housing warnings | budgetAi.ts:144 | ENG-04 |
| ENG-05 | P2 | No income + Other (or any unknown) country + no history: the ratio table times income 0 gives zero everyday lines and zero utilities, so the "spend basis" plan is rent and bills plus 10% | benchmarks.ts:160, 166-169; engine.ts:249 | ENG-05 (control: EG passes) |
| ENG-06 | P2 | On the spend basis, the 10% cushion is treated as real slack: Extra payoff, Safety net and even Investing or Retirement are planned for someone with no income | engine.ts:314, 366-413 (no `spendBased` guard) | ENG-06 |
| ENG-07 | P2 | Automatic zakat is 2.5% of all liquid savings with no nisab threshold, so savings far below nisab still get a zakat line | toFacts.ts:129 | ENG-07 |
| ENG-08 | P3 | The third reason always says "the smallest balance to clear first", even when the avalanche picked the highest rate | engine.ts:651-653 | ENG-08 |
| ENG-09 | P2 | Stated out-of-pocket health costs ("Health costs" bill) are added on top of the everyday Health benchmark or Health history. A full cover zeroes the bill but keeps the everyday Health benchmark | toFacts.ts:108; engine.ts:152; benchmarks.ts:179 | ENG-09 |
| ENG-10 | P3 | The "Self-employed income has no tax reserve yet" risk fires after the person answered "already" or "not needed" | toFacts.ts:56; engine.ts:612 | ENG-10 |
| ENG-11 | P2 | Company or family housing: utilities described in the opener become a "Utilities" commitment even when a tracked Utilities bill exists, which double-counts them. For rent or own housing, the tracked bill correctly wins. The commitment also carries no `expenseCategories`, so Utilities spend never tracks against it | toFacts.ts:91-96; engine.ts:111, 141-144 | ENG-11 (control passes) |
| ENG-12 | P2 | Validation results are dead: `ok` and `issues` (`overAssigned`, `goalShortfall`) are never read by any caller. Proved: the store action and the switcher confirm have no over-income check. Hypothesis: a ready plan that is over income (for example after an income change) can be activated from the switcher or by Buddgy | validate.ts:143; callers listed in §3 | none (grep) |
| ENG-21 | P0 candidate (no-income journey) | A spend-basis plan (no income) is saved without `incomeOverride`. The plan page measures it against projected income 0, so `free = −total`, `overIncome` is true, and `canActivate` is false: the studio's no-income plan can never be activated through review. Severity depends on whether the no-income path counts as a core journey (lead to decide; W1/W2 to confirm on dev) | StudioPage.tsx:223-229; blocks.ts:95-96; ledger.ts:152; reviewState.ts:57 | none (needs store/UI) |
| ENG-22 | P2 | A variable-income plan sized on the slow month is measured against projected (expected) income, so the gap shows as unassigned "free" money and the plan reads as not balanced, although the engine meant it as surplus | engine.ts:86-91; blocks.ts:95-96; planView.ts:201-244 | none |
| ENG-13 | P2 | `repairDraft` applies its 70% everyday floor to amounts the engine already floored, so over-income plans can take groceries, health and transport to 49% of the estimate | validate.ts:35 vs engine.ts:248 | none |
| ENG-14 | P2 | A tracked non-card debt with no instalment gets minimum 0, so the plan line is 0 with no "estimated" note, while an answered debt gets balance/12 | liveLinks.ts:145-150; factsFromStore.ts:195-197 | none (store) |
| ENG-15 | P2 | A single parent is counted as 2 adults: dependants exist only for `family`, and `ADULTS.family = 2` doubles dining, shopping, fun and phone and puts transport ×1.6 | benchmarks.ts:151; nodes.ts:47 | none |
| ENG-16 | P3 | The goals-cap risk text states the funded total before the later safety-first halving and deficit trims | engine.ts:334 vs :348-357 | none |
| ENG-17 | P3 | The 36% debt-share copy says "extra saving waits", but the code does not hold saving back on debt share | engine.ts:604 | none |
| ENG-18 | P3 | `learned.safety` is recorded on edits but never applied | learnHooks.ts:22; engine.ts (no read) | none |
| ENG-19 | P3 | The saving target counts "Yearly costs" (spending set aside) as saving | engine.ts:529 | none |
| ENG-20 | P3 | The "Other" rationale copy reads "Typical General guidance utilities/…" | engine.ts:122, 261 | none |

Classification notes:
- **Code defects**: ENG-01, 02, 03, 04, 08, 10, 11, 12, 13, 14, 16, 17, 18 and 21.
- **Behaviour proved, but "wrong" is a product or domain call**: ENG-05, 06, 07, 09, 15, 19 and 22.
- **ENG-05 overlaps a pinned test**: engine.test.ts:143 expects an empty plan for no income with `country: null`, but with no rent and no housing. My case adds a rent, so the decision is whether Other with no income should use a currency-matched table.
- **Not pinned**: no existing test pins the behaviours behind ENG-03, 07, 08, 09 or 10 (grep of `src/lib/budget/**/*.test.ts`).

Checks the brief asked for:
- **Company housing utilities**: no benchmark utilities (correct when utilities are included). Stated utilities become a commitment, which double-counts with a tracked bill (ENG-11). There is no utilities question node; utilities come only from the described extras (flow.ts:155), and a remembered `rentIncludesUtilities: true` drops a typed figure (toFacts.ts:91).
- **Other + EGP**: ratio table (ENG-05, ENG-20). See the `QA_COMPARE` line for EG and Other side by side.
- **Variable income**: the basis is the slow month, or 80%, with no upper buffer logic. The surplus is called "unallocated" in a risk only.
- **Debt > 36% / > 50%**: warnings only (ENG-17). Minimums are always kept. When they exceed income, `free < 0` and repair reports `overAssigned`, which nothing reads (ENG-12).
- **Zero income**: spend basis (ENG-05, ENG-06).
- **Goals unaffordable**: 35% cap, proportional scaling, then lowest-priority-first cuts. Shortfall versus the live draw is a non-blocking `goalShortfall` that nothing reads.

No negative allocations, non-determinism or currency-conversion mistakes were found in the engine. Every engine amount is an integer, the engine uses no clock or randomness, and amounts are converted at fact-building time (factsFromStore.ts:65, 133).

### Hypotheses (not proved; need the flow or runtime)
- H-1 (P1?): a salaried user whose first tracked month was partial gets that month as the min-of-history `incomeFloor`. That month can also push the CV over 0.2, making the income variable, so the plan would be sized on the partial month (factsFromStore.ts:59-76, 180).
- H-2 (P1?): a tracked mortgage debt plus a `mortgagePayment` answer gives both a Mortgage bill and a debt line. Likewise a tracked card plus an answered card, unless the graph's `confirmDebts`/`moreDebts` conflicts stop it (toFacts.ts:152; W2 to confirm).
- H-3 (P2): School and childcare lines overlap the benchmark perDependent (EG 3000 per child) and Education history, both of which feed everyday Family (benchmarks.ts:182; factsFromStore.ts:38).
- H-4 (P2): the default 15% tax reserve for freelancers ignores the country (UAE and KSA have no personal income tax). It is only reachable when `taxSetAside` is unanswered (chat handover or partial runs). Tax is also sized on the slow-month basis, not on actual income.
- H-5 (P2): `ceil(balance/12)` for an unstated loan minimum hugely overstates long loans (EGP 600k → 50k/month), which pushes the plan over income.
- H-6 (P2): `mixed` income is floored as a whole, though part of it is fixed.
- H-8 (P1?): when an income source already exists, the studio sizes the plan on the answered `income` (toFacts.ts:44) but creates no new source (studioEntities.ts:81). If the answer differs from the sources, the saved plan shows over or under income on the plan page. The graph's `confirmIncome` may reconcile this (W2).
- `relinkDraft` (studioEntities.ts:57-67) runs after the last repair. It only swaps `answered-*` link ids for created ids, or unlinks a line when no record was made. Amounts and names are untouched.
- H-7 (P3): a bill named "Phone" plus the benchmark phone in "Other" double-counts.

## 5. Draft test (`src/lib/budget/engine.invariants.qa.test.ts`)
- **Personas**: 32 = 10 per country (EG, AE, SA) plus 2 Other (EGP, AED). Each is a typed `BudgetFacts` base plus `applyAnswers(base, answers, intent)`, using only answer keys `toFacts.ts` reads. Figures are labelled `placeholder pending market research`.
- **Per persona**: logs a `QA_PERSONA` JSON line (every line's key, label, amount and block), then checks:
  - deterministic rerun, including a JSON-cloned rerun;
  - no negative or non-finite line;
  - engine `free ≤ 0` (negative only with the risk);
  - Buffer = income − the other lines;
  - fixed costs and debt minimums at face value before and after repair;
  - no duplicate keys or links;
  - the income-basis formula;
  - "at activation": balanced within tolerance, or a blocking `overAssigned`;
  - a ±30% mocked AI response is ignored line by line.
- **`it.fails`**: ENG-01 to ENG-11, each a hand-computed scenario. Each assertion is expected to fail on current code. If one passes on the runner, the defect is gone or my arithmetic was wrong: check the scenario before you flip it to `it`.
- Typed against the current exports: `buildPlan`, `applyAnswers`, `repairDraft`, `ValidationContext`, `ValidationResult`, `applyRefinement`, `lineKey`. It uses `it.fails`, Vitest's API. The test was never compiled or run.
