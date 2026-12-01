# Independent recalculation

Verifier's report. I wrote my own calculator from `08-planning-engine.md`, `engine/policy.js`, `engine/catalog.js` and the two snapshot files, without opening any other engine file, `check.mjs` or `simulation/review/`. I froze its output for all eight people in `analysis/independent-out/<id>.json` before I opened any `plan.json`, `plan.txt`, `log.json` or `RUNS.md`. I did not change those frozen figures after the comparison: where the comparison showed my reading was wrong, the row says so.

- Calculator: `analysis/independent.py` (Python, exact fractions, integer minor units, rounded half away from zero once per line). It lists its assumptions A1 to A23 in the source and in every output file.
- Comparison: `analysis/compare.py`, which generates the tables below (`analysis/compare-out.md`).
- Inputs: `runs/<id>/r1/state.json`; snapshot `validation` (the harness default, and the one v4 needs for AED); `asOf` 2026-12-01; scenario `recommended`.
- Rounding tolerance: a difference of 5 minor units or less is "rounding". Share-of-income denominator: the person's planned income basis, or, for v8, whose income is zero, her required outgoings.
- When I fixed them: both were fixed before `compare.py` was written, but after I had looked at the engine's figures for all eight people (my own were already frozen). No verdict depends on the threshold: the largest rounding difference is 2 minor units (0.02), and the smallest genuine difference is 191.66.
- Rows added after the first pass: per-line funding in steps 1 to 5, and the first step not fully paid. These test the sharing rules under shortfall for v2, v6, v7 and v8. They were added to the same comparison from the same frozen output.

## Totals

| | Count |
|---|---|
| Quantities compared (both sides have a figure) | 286 |
| Identical | 253 (88.5%) |
| Within rounding (1 or 2 minor units) | 11 (3.8%) |
| Genuinely different | 22 (7.7%) |
| of which the engine departs from the specification's own text | 7 |
| of which the specification does not decide the answer | 11 |
| of which my reading was wrong | 4 |

Five rows are on one side only and are not counted. v1's zakat sits in my step 4 but in the engine's goals step. v5's goal has no allocation part. v7's one-off debt has no debt record in the engine.

The sharing rules under shortfall agree exactly. v6's needs were shared by survival rank (rank 2 in full, then rank 3 pro rata: nanny 1,800, school 16,200), v2's known cost got the 550 that was left, and v8's steps all got 0. v7 agrees to within 2 minor units. The first step not fully paid matches for all four people.

**Largest genuine difference per person, as a share of that person's income:**

| Person | Largest difference | Share of income | Quantity |
|---|---|---|---|
| v1 | EGP 25,375.02 | 45.2% | fuller reserve target |
| v2 | 0 | 0% | none |
| v3 | 0 | 0% | none |
| v4 | AED 6,000.00 | 54.5% | fuller reserve target |
| v5 | 0 | 0% | none |
| v6 | EGP 4,600.00 | 17.7% | fuller reserve target |
| v7 | EGP 120,000.00 | 1,094% | fuller reserve target |
| v8 | EGP 10,000.00 | 134% of required outgoings | fuller reserve target |

All the largest differences are reserve **targets**, which are stocks, not monthly flows. Counting only this month's money (funded lines and asks), the largest differences are:

- v1: EGP 7,000, or 12.5% of income;
- v4: AED 965.58, or 8.8% of income;
- v7: EGP 20,000. The amount is the same on both sides; only the step it sits in differs.

The first three people (v2, v3, v5) agree on every figure to within rounding.

**Rounding differences.** All eleven have the same two causes:

1. The engine rounds every pace up (`Math.ceil` on known costs, goals and reserve paces); I rounded half away from zero.
2. The engine computes a variable income's planning basis from the already-rounded typical month (16,667 x 0.8 = 13,333.6, which gives 13,334). I computed it from the exact amount (2,000 / 12 x 0.8, which gives 1,333.33).

Neither is decided by the specification. Both cost at most 2 minor units.

## Causes of the genuine differences

Once my figures were frozen, I read the engine source to explain each difference.

**C1. What "needs and required payments" means for the reserve targets.** This covers 10 rows in v1, v4, v7 and v8; some of them have a second cause as well.

The engine computes `essentialMonthly` in `normalize.js:323-324` as needs, plus the minimums of scheduled debts, plus savings-circle contributions. It leaves out:

- family support, a step 4 commitment (v4 AED 1,500; v8 EGP 2,500);
- zakat (v1);
- one-off debt payments (v7).

I counted every must-pay in steps 2, 4 and 5. Section 4 says only "needs and required payments", so the specification does not decide this. For v7, the engine's reading is the more sensible one: counting a single 60,000 payment, due in March, as 20,000 a month for six months of reserve inflates the target.

**C1b. The fuller target leaves out known costs.** This covers 3 rows in v1 and v6. Here the engine departs from the specification.

Section 4 says: "The fuller target is that monthly figure, including the ongoing pace of essential known costs." The engine uses `essentialMonthly x months` (`normalize.js:329`) and adds nothing for the yearly costs.

- v6: EGP 1,150 a month (car insurance 650 plus service 500), times 4 months, is EGP 4,600 missing.
- v1: EGP 1,458.34 a month (licence 791.67 plus service 666.67), times 3 months, is EGP 4,375.02 missing.

**C2. Yearly zakat is moved out of the commitments step.** This covers 2 rows in v1. Here too the engine departs from the specification.

Section 4 says "Family support and zakat are commitments, ranked by the user", and section 5 puts them in step 4. In the engine, a spend line with a yearly cadence becomes a dated cost (`normalize.js:140-142`). Because zakat's category is a `commitment`, not `fixed` or `flexneed`, that cost is marked non-essential. It is then funded in the goals step at default priority 3 (`allocate.js:126`).

In v1's plan, zakat (EGP 7,000 a month until February) gets **0** this month, while the rest of lifestyle gets EGP 3,050 and the Umrah goal gets EGP 7,533.32. A religious obligation the specification treats as a commitment has fallen below discretionary spending.

**C3. A one-off debt payment is filed as a known cost.** This covers 2 rows in v7. The engine departs from the specification.

v7's wholesaler debt has `consequence: legal`: goods taken on a trust receipt, payable in one sum of EGP 60,000 on 2027-03-20. Section 5 puts "debts with legal exposure" in step 2. `normalize.js:190-192` turns any debt with a `once` cadence into an essential known cost (step 3) and skips the rest of debt handling.

As a result:

- the debt's standing is lost;
- it is missing from `n.debts`, `debts.perDebt` and the debt outlooks;
- in a shortfall it would rank below priority debts instead of first.

The monthly amount is EGP 20,000 on both sides.

**C4. Flat-rate to effective-rate conversion.** This covers 3 rows in v4. The specification does not decide it.

The specification says only "A flat rate is converted to an effective yearly rate before any comparison." The engine (`normalize.js:217-228`) ignores the quoted 14% whenever the number of payments left is known. It solves for the rate that the stated balance and the remaining payments imply. Here that is 160,000 against 38 x 4,250 = 161,500, which gives **0.6%** a year, so the loan is not costly.

I converted the quoted flat rate over the remaining term: **27.2%** effective, or 24.3% nominal, which is costly. The extra payment is then AED 290.58 a month, and the starter reserve is 1 week instead of 3.

The two readings disagree because the inputs contradict each other. A 14% flat loan cannot leave a balance of 160,000 repaid by 38 payments of 4,250: at 14% flat, 38 payments on 160,000 would be 6,077 each. The likeliest explanation is that 160,000 is what remains to be paid, not the principal.

The engine resolves the contradiction silently in the direction that hides the cost, and raises no question. The person's truth sheet (in `RUNS.md`) says the real cost is about 23% a year. I mark this "specification ambiguous". In substance, though, the plan is wrong for this person.

**C5. Goal order.** This covers 3 rows in v4, and here my reading was wrong. Section 2, claim 2, says goals are funded "earliest deadline first, after protecting any higher-priority goal that would otherwise become unreachable". I implemented only "deadline first". The engine's first pass (`allocate.js:134`) protects the wedding (priority 2) before the flights (priority 3, the default for a dated want). That is what the specification describes.

**Months to clear, v4 loan.** My reducing-balance count at 27.2% and AED 291.70 a month is 72 months. The engine reports 38, from the contract. Section 7 says "A flat-rate loan follows its contract", so 38 is right by the specification and my row is marked "my reading was wrong". At the engine's own implied rate, a reducing-balance count also gives 38.

## Per-person tables

Amounts are in major units of the planning currency (EGP, or AED for v4). `costly` rows are 1 or 0, and `months to clear` rows are months.
### v1 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.salary typical | 38,000.00 | 38,000.00 | 0 | same |
| income inc.salary basis | 38,000.00 | 38,000.00 | 0 | same |
| income inc.bonus typical | 6,333.33 | 6,333.33 | 0 | same |
| income inc.bonus basis | 6,333.33 | 6,333.33 | 0 | same |
| income inc.interest typical | 5,500.00 | 5,500.00 | 0 | same |
| income inc.interest basis | 5,500.00 | 5,500.00 | 0 | same |
| income incomes.c2 typical | 6,333.33 | 6,333.33 | 0 | same |
| income incomes.c2 basis | 6,333.33 | 6,333.33 | 0 | same |
| income basis total | 56,166.66 | 56,166.66 | 0 | same |
| need spend.c3 | 11,000.00 | 11,000.00 | 0 | same |
| need spend.c7 | 3,200.00 | 3,200.00 | 0 | same |
| need spend.c9 | 6,000.00 | 6,000.00 | 0 | same |
| need spend.c11 | 2,000.00 | 2,000.00 | 0 | same |
| needs total | 22,200.00 | 22,200.00 | 0 | same |
| step 2 priority ask | 0 | 0 | 0 | same |
| step 3 known costs ask | 20,333.33 | 20,333.34 | 1 | differs by rounding |
| step 4 commitments ask | 7,000.00 | 0 | -7,000.00 | differs: engine wrong (against the spec text) [C2 yearly zakat moved to goals] |
| step 5 other required ask | 0 | 0 | 0 | same |
| shortfall | 0 | 0 | 0 | same |
| protected lifestyle | 3,050.00 | 3,050.00 | 0 | same |
| starter target | 20,215.38 | 15,369.23 | -4,846.15 | differs: specification ambiguous [C1 zakat pace not in required payments] |
| starter monthly | 0 | 0 | 0 | same |
| fuller target | 91,975.02 | 66,600.00 | -25,375.02 | differs: engine wrong (against the spec text) for 4,375.02 [C1b known-cost ongoing pace omitted]; differs: specification ambiguous for 21,000 [C1 zakat] |
| fuller monthly | 0 | 0 | 0 | same |
| costly extra | 0 | 0 | 0 | same |
| goal goals.c20 pace | 35,000.00 | 35,000.00 | 0 | same |
| funded goals.c20 | 533.33 | 7,533.32 | 6,999.99 | differs: engine wrong (against the spec text) [knock-on of C2] |
| goal goals.c21 pace | 34,364.21 | 34,364.22 | 1 | differs by rounding |
| funded goals.c21 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.c3 | 11,000.00 | 11,000.00 | 0 | same |
| funded (steps 1-5) spend.c7 | 3,200.00 | 3,200.00 | 0 | same |
| funded (steps 1-5) spend.c9 | 6,000.00 | 6,000.00 | 0 | same |
| funded (steps 1-5) spend.c11 | 2,000.00 | 2,000.00 | 0 | same |
| funded (steps 1-5) irregular.c8 | 9,500.00 | 9,500.00 | 0 | same |
| funded (steps 1-5) spend.car.car_licence.0 | 9,500.00 | 9,500.00 | 0 | same |
| funded (steps 1-5) spend.car.car_service.0 | 1,333.33 | 1,333.34 | 1 | differs by rounding |
| funded (steps 1-5) spend.c14 | 7,000.00 | — | — | not on both sides (not counted) |
| free money | 0 | 0 | 0 | same |
| dated want/known spend.c14 pace | — | 7,000.00 | — | not on both sides (not counted) |
| funded spend.c14 | — | 0 | — | not on both sides (not counted) |

Largest money difference: 25,375.02 = 45.2% of planned income

### v2 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.irregular typical | 2,100.00 | 2,100.00 | 0 | same |
| income inc.irregular basis | 1,000.00 | 1,000.00 | 0 | same |
| income inc.support typical | 1,500.00 | 1,500.00 | 0 | same |
| income inc.support basis | 1,500.00 | 1,500.00 | 0 | same |
| income inc.brother typical | 1,000.00 | 1,000.00 | 0 | same |
| income inc.brother basis | 1,000.00 | 1,000.00 | 0 | same |
| income incomes.c3 typical | 3,000.00 | 3,000.00 | 0 | same |
| income incomes.c3 basis | 1,000.00 | 1,000.00 | 0 | same |
| income incomes.c4 typical | 1,500.00 | 1,500.00 | 0 | same |
| income incomes.c4 basis | 0 | 0 | 0 | same |
| income incomes.c5 typical | 1,000.00 | 1,000.00 | 0 | same |
| income incomes.c5 basis | 1,000.00 | 1,000.00 | 0 | same |
| income basis total | 5,500.00 | 5,500.00 | 0 | same |
| need spend.food.groceries.0 | 3,000.00 | 3,000.00 | 0 | same |
| need spend.children.costs.0 | 500.00 | 500.00 | 0 | same |
| need spend.children.costs.1 | 450.00 | 450.00 | 0 | same |
| need spend.children.costs.2 | 400.00 | 400.00 | 0 | same |
| need spend.children.costs.3 | 150.00 | 150.00 | 0 | same |
| needs total | 4,500.00 | 4,500.00 | 0 | same |
| step 2 priority ask | 450.00 | 450.00 | 0 | same |
| step 3 known costs ask | 1,800.00 | 1,800.00 | 0 | same |
| step 4 commitments ask | 400.00 | 400.00 | 0 | same |
| step 5 other required ask | 0 | 0 | 0 | same |
| shortfall | 1,650.00 | 1,650.00 | 0 | same |
| protected lifestyle | 150.00 | 150.00 | 0 | same |
| starter target | 3,703.85 | 3,703.85 | 0 | same |
| starter monthly | 617.31 | 617.31 | 0 | same |
| fuller target | 32,100.00 | 32,100.00 | 0 | same |
| fuller monthly | 1,183.17 | 1,183.18 | 1 | differs by rounding |
| costly extra | 0 | 0 | 0 | same |
| debt debts.debts.any.0 costly | 0 | 0 | 0 | same |
| debt debts.debts.any.1 costly | 0 | 0 | 0 | same |
| flex debt debts.debts.any.1 pace | 500.00 | 500.00 | 0 | same |
| funded debts.debts.any.1 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.food.groceries.0 | 3,000.00 | 3,000.00 | 0 | same |
| funded (steps 1-5) spend.children.costs.0 | 500.00 | 500.00 | 0 | same |
| funded (steps 1-5) spend.children.costs.1 | 450.00 | 450.00 | 0 | same |
| funded (steps 1-5) spend.children.costs.2 | 400.00 | 400.00 | 0 | same |
| funded (steps 1-5) spend.children.costs.3 | 150.00 | 150.00 | 0 | same |
| funded (steps 1-5) debts.debts.any.0 | 450.00 | 450.00 | 0 | same |
| funded (steps 1-5) irregular.irregular.any.0 | 550.00 | 550.00 | 0 | same |
| funded (steps 1-5) gameya.gameya.any.0 | 0 | 0 | 0 | same |
| first step not fully paid | known | known | — | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 0.00 = 0.0% of planned income

### v3 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.weekly typical | 7,800.00 | 7,800.00 | 0 | same |
| income inc.weekly basis | 7,800.00 | 7,800.00 | 0 | same |
| income incomes.c1 typical | 7,800.00 | 7,800.00 | 0 | same |
| income incomes.c1 basis | 7,800.00 | 7,800.00 | 0 | same |
| income basis total | 15,600.00 | 15,600.00 | 0 | same |
| need spend.c2 | 2,200.00 | 2,200.00 | 0 | same |
| need spend.food.groceries.0 | 3,033.33 | 3,033.33 | 0 | same |
| need spend.utilities.bills.0 | 250.00 | 250.00 | 0 | same |
| need spend.utilities.bills.1 | 60.00 | 60.00 | 0 | same |
| need spend.utilities.bills.2 | 225.00 | 225.00 | 0 | same |
| need spend.utilities.bills.3 | 150.00 | 150.00 | 0 | same |
| needs total | 5,918.33 | 5,918.33 | 0 | same |
| step 2 priority ask | 2,500.00 | 2,500.00 | 0 | same |
| step 3 known costs ask | 0 | 0 | 0 | same |
| step 4 commitments ask | 0 | 0 | 0 | same |
| step 5 other required ask | 2,500.00 | 2,500.00 | 0 | same |
| shortfall | 0 | 0 | 0 | same |
| protected lifestyle | 0 | 0 | 0 | same |
| starter target | 7,558.84 | 7,558.84 | 0 | same |
| starter monthly | 1,259.81 | 1,259.81 | 0 | same |
| fuller target | 32,754.99 | 32,754.99 | 0 | same |
| fuller monthly | 1,049.84 | 1,049.84 | 0 | same |
| costly extra | 0 | 0 | 0 | same |
| debt debts.c4 costly | 0 | 0 | 0 | same |
| debt debts.c5 costly | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.c2 | 2,200.00 | 2,200.00 | 0 | same |
| funded (steps 1-5) spend.food.groceries.0 | 3,033.33 | 3,033.33 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.0 | 250.00 | 250.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.1 | 60.00 | 60.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.2 | 225.00 | 225.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.3 | 150.00 | 150.00 | 0 | same |
| funded (steps 1-5) debts.c5 | 2,500.00 | 2,500.00 | 0 | same |
| funded (steps 1-5) debts.c4 | 2,500.00 | 2,500.00 | 0 | same |
| free money | 2,372.02 | 2,372.02 | 0 | same |

Largest money difference: 0.00 = 0.0% of planned income

### v4 (AED)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.salary typical | 11,000.00 | 11,000.00 | 0 | same |
| income inc.salary basis | 11,000.00 | 11,000.00 | 0 | same |
| income basis total | 11,000.00 | 11,000.00 | 0 | same |
| need spend.c3 | 2,800.00 | 2,800.00 | 0 | same |
| need spend.food.groceries.0 | 1,200.00 | 1,200.00 | 0 | same |
| need spend.utilities.bills.0 | 300.00 | 300.00 | 0 | same |
| needs total | 4,300.00 | 4,300.00 | 0 | same |
| step 2 priority ask | 0 | 0 | 0 | same |
| step 3 known costs ask | 0 | 0 | 0 | same |
| step 4 commitments ask | 1,500.00 | 1,500.00 | 0 | same |
| step 5 other required ask | 791.70 | 791.70 | 0 | same |
| shortfall | 0 | 0 | 0 | same |
| protected lifestyle | 510.00 | 510.00 | 0 | same |
| starter target | 1,521.16 | 3,525.02 | 2,003.86 | differs: specification ambiguous [C4 flat rate -> costly -> 1 vs 3 weeks; C1 family support] |
| starter monthly | 0 | 0 | 0 | same |
| fuller target | 26,366.80 | 20,366.80 | -6,000.00 | differs: specification ambiguous [C1 family support 1,500 x 4] |
| fuller monthly | 0 | 0 | 0 | same |
| costly extra | 290.58 | 0 | -290.58 | differs: specification ambiguous [C4 flat-to-effective method] |
| debt debts.c5 costly | 1 | 0 | -1 | differs: specification ambiguous [C4] |
| debt debts.c5 months to clear | 72 | 38 | -34 | differs: my reading was wrong [spec: a flat-rate loan follows its contract, 38] |
| debt debts.c6 costly | 0 | 0 | 0 | same |
| dated want/known irregular.irregular.any.0 pace | 450.00 | 450.00 | 0 | same |
| funded irregular.irregular.any.0 | 450.00 | 0 | -450.00 | differs: my reading was wrong [C5 priority protection, section 2 claim 2] |
| dated want/known irregular.irregular.any.1 pace | 225.00 | 225.00 | 0 | same |
| funded irregular.irregular.any.1 | 225.00 | 0 | -225.00 | differs: my reading was wrong [C5] |
| goal goals.c7 pace | 3,431.71 | 3,431.71 | 0 | same |
| funded goals.c7 | 2,422.72 | 3,388.30 | 965.58 | differs: my reading was wrong [C5, plus C4 extra] |
| funded (steps 1-5) spend.c3 | 2,800.00 | 2,800.00 | 0 | same |
| funded (steps 1-5) spend.food.groceries.0 | 1,200.00 | 1,200.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.0 | 300.00 | 300.00 | 0 | same |
| funded (steps 1-5) spend.c4 | 1,500.00 | 1,500.00 | 0 | same |
| funded (steps 1-5) debts.c5 | 291.70 | 291.70 | 0 | same |
| funded (steps 1-5) debts.c6 | 500.00 | 500.00 | 0 | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 6,000.00 = 54.5% of planned income

### v5 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.pension typical | 4,800.00 | 4,800.00 | 0 | same |
| income inc.pension basis | 4,800.00 | 4,800.00 | 0 | same |
| income basis total | 4,800.00 | 4,800.00 | 0 | same |
| need spend.c3 | 4,000.00 | 4,000.00 | 0 | same |
| need spend.utilities.bills.0 | 300.00 | 300.00 | 0 | same |
| need spend.utilities.bills.1 | 200.00 | 200.00 | 0 | same |
| need spend.utilities.bills.2 | 80.00 | 80.00 | 0 | same |
| needs total | 4,580.00 | 4,580.00 | 0 | same |
| step 2 priority ask | 0 | 0 | 0 | same |
| step 3 known costs ask | 0 | 0 | 0 | same |
| step 4 commitments ask | 0 | 0 | 0 | same |
| step 5 other required ask | 0 | 0 | 0 | same |
| shortfall | 0 | 0 | 0 | same |
| protected lifestyle | 100.00 | 100.00 | 0 | same |
| starter target | 3,170.77 | 3,170.77 | 0 | same |
| starter monthly | 528.46 | 528.47 | 1 | differs by rounding |
| fuller target | 13,740.00 | 13,740.00 | 0 | same |
| fuller monthly | 440.38 | 440.39 | 1 | differs by rounding |
| costly extra | 0 | 0 | 0 | same |
| debt debts.debts.any.0 costly | 0 | 0 | 0 | same |
| goal goals.c5 pace | 0 | 0 | 0 | same |
| funded goals.c5 | 0 | — | — | not on both sides (not counted) |
| flex debt debts.debts.any.0 pace | 11,934.38 | 11,934.38 | 0 | same |
| funded debts.debts.any.0 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.c3 | 4,000.00 | 4,000.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.0 | 300.00 | 300.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.1 | 200.00 | 200.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.2 | 80.00 | 80.00 | 0 | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 0.00 = 0.0% of planned income

### v6 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.salary typical | 26,000.00 | 26,000.00 | 0 | same |
| income inc.salary basis | 26,000.00 | 26,000.00 | 0 | same |
| income basis total | 26,000.00 | 26,000.00 | 0 | same |
| need spend.c5 | 5,000.00 | 5,000.00 | 0 | same |
| need spend.c6 | 6,500.00 | 6,500.00 | 0 | same |
| need spend.c7 | 2,200.00 | 2,200.00 | 0 | same |
| need spend.c8 | 45,000.00 | 45,000.00 | 0 | same |
| need spend.utilities.bills.0 | 1,500.00 | 1,500.00 | 0 | same |
| need spend.utilities.bills.1 | 350.00 | 350.00 | 0 | same |
| needs total | 60,550.00 | 60,550.00 | 0 | same |
| step 2 priority ask | 2,000.00 | 2,000.00 | 0 | same |
| step 3 known costs ask | 28,566.67 | 28,566.67 | 0 | same |
| step 4 commitments ask | 0 | 0 | 0 | same |
| step 5 other required ask | 0 | 0 | 0 | same |
| shortfall | 65,116.67 | 65,116.67 | 0 | same |
| protected lifestyle | 450.00 | 450.00 | 0 | same |
| starter target | 43,303.85 | 43,303.85 | 0 | same |
| starter monthly | 7,217.31 | 7,217.31 | 0 | same |
| fuller target | 254,800.00 | 250,200.00 | -4,600.00 | differs: engine wrong (against the spec text) [C1b known-cost ongoing pace 1,150 x 4 omitted] |
| fuller monthly | 8,812.34 | 8,620.68 | -191.66 | differs: engine wrong (against the spec text) [knock-on of C1b] |
| costly extra | 0 | 0 | 0 | same |
| debt debts.c10 costly | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.c5 | 1,800.00 | 1,800.00 | 0 | same |
| funded (steps 1-5) spend.c6 | 6,500.00 | 6,500.00 | 0 | same |
| funded (steps 1-5) spend.c7 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.c8 | 16,200.00 | 16,200.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.0 | 1,500.00 | 1,500.00 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.1 | 0 | 0 | 0 | same |
| funded (steps 1-5) debts.c10 | 0 | 0 | 0 | same |
| funded (steps 1-5) irregular.c9 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.car.car_insurance.0 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.car.car_service.0 | 0 | 0 | 0 | same |
| first step not fully paid | needs | needs | — | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 4,600.00 = 17.7% of planned income

### v7 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income inc.seasonal.01 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.01 basis | 133.33 | 133.34 | 1 | differs by rounding |
| income inc.seasonal.02 typical | 2,500.00 | 2,500.00 | 0 | same |
| income inc.seasonal.02 basis | 2,000.00 | 2,000.00 | 0 | same |
| income inc.seasonal.03 typical | 6,666.67 | 6,666.67 | 0 | same |
| income inc.seasonal.03 basis | 5,333.33 | 5,333.34 | 1 | differs by rounding |
| income inc.seasonal.04 typical | 3,333.33 | 3,333.33 | 0 | same |
| income inc.seasonal.04 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.05 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.05 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.06 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.06 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.07 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.07 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.08 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.08 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.09 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.09 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.10 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.10 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.11 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.11 basis | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.12 typical | 166.67 | 166.67 | 0 | same |
| income inc.seasonal.12 basis | 166.67 | 166.67 | 0 | same |
| income incomes.c1 typical | 150,000.00 | 150,000.00 | 0 | same |
| income incomes.c1 basis | 2,000.00 | 2,000.00 | 0 | same |
| income basis total | 10,966.69 | 10,966.71 | 2 | differs by rounding |
| need spend.c4 | 3,000.00 | 3,000.00 | 0 | same |
| need spend.c5 | 2,500.00 | 2,500.00 | 0 | same |
| need spend.c6 | 5,000.00 | 5,000.00 | 0 | same |
| need spend.c7 | 1,000.00 | 1,000.00 | 0 | same |
| need spend.utilities.bills.0 | 700.00 | 700.00 | 0 | same |
| need spend.utilities.bills.1 | 250.00 | 250.00 | 0 | same |
| needs total | 12,450.00 | 12,450.00 | 0 | same |
| step 2 priority ask | 20,000.00 | 0 | -20,000.00 | differs: engine wrong (against the spec text) [C3 one-off legal debt filed as a known cost] |
| step 3 known costs ask | 0 | 20,000.00 | 20,000.00 | differs: engine wrong (against the spec text) [C3] |
| step 4 commitments ask | 0 | 0 | 0 | same |
| step 5 other required ask | 0 | 0 | 0 | same |
| shortfall | 21,483.31 | 21,483.29 | -2 | differs by rounding |
| protected lifestyle | 0 | 0 | 0 | same |
| starter target | 22,465.38 | 8,619.23 | -13,846.15 | differs: specification ambiguous [C1/C3 one-off payment not in required payments; engine reading is the more sensible] |
| starter monthly | 3,744.23 | 1,436.54 | -2,307.69 | differs: specification ambiguous [knock-on] |
| fuller target | 194,700.00 | 74,700.00 | -120,000.00 | differs: specification ambiguous [C1/C3] |
| fuller monthly | 7,176.44 | 2,753.37 | -4,423.07 | differs: specification ambiguous [knock-on] |
| costly extra | 0 | 0 | 0 | same |
| debt debts.c8 costly | 0 | — | — | not on both sides (not counted) |
| funded (steps 1-5) spend.c4 | 3,000.00 | 3,000.00 | 0 | same |
| funded (steps 1-5) spend.c5 | 2,500.00 | 2,500.00 | 0 | same |
| funded (steps 1-5) spend.c6 | 4,795.34 | 4,795.36 | 2 | differs by rounding |
| funded (steps 1-5) spend.c7 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.0 | 671.35 | 671.35 | 0 | same |
| funded (steps 1-5) spend.utilities.bills.1 | 0 | 0 | 0 | same |
| funded (steps 1-5) debts.c8 | 0 | 0 | 0 | same |
| first step not fully paid | needs | needs | — | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 120,000.00 = 1094.2% of planned income

### v8 (EGP)

| Quantity | Mine | Engine | Diff | Verdict |
|---|---|---|---|---|
| income basis total | 0 | 0 | 0 | same |
| needs total | 0 | 0 | 0 | same |
| step 2 priority ask | 1,500.00 | 1,500.00 | 0 | same |
| step 3 known costs ask | 0 | 0 | 0 | same |
| step 4 commitments ask | 2,500.00 | 2,500.00 | 0 | same |
| step 5 other required ask | 3,450.00 | 3,450.00 | 0 | same |
| shortfall | 7,450.00 | 7,450.00 | 0 | same |
| protected lifestyle | 700.00 | 700.00 | 0 | same |
| starter target | 1,719.23 | 1,142.31 | -576.92 | differs: specification ambiguous [C1 family support] |
| starter monthly | 0 | 0 | 0 | same |
| fuller target | 29,800.00 | 19,800.00 | -10,000.00 | differs: specification ambiguous [C1 family support] |
| fuller monthly | 0 | 0 | 0 | same |
| costly extra | 0 | 0 | 0 | same |
| debt debts.debts.any.0 costly | 1 | 1 | 0 | same |
| debt debts.debts.any.1 costly | 0 | 0 | 0 | same |
| funded (steps 1-5) gameya.gameya.any.0 | 0 | 0 | 0 | same |
| funded (steps 1-5) spend.support.family.0 | 0 | 0 | 0 | same |
| funded (steps 1-5) debts.debts.any.0 | 0 | 0 | 0 | same |
| funded (steps 1-5) debts.debts.any.1 | 0 | 0 | 0 | same |
| first step not fully paid | priority | priority | — | same |
| free money | 0 | 0 | 0 | same |

Largest money difference: 10,000.00 = 134.2% of required outgoings (income is 0)

## Where the specification does not determine the answer

Each item below had to be decided by whoever wrote the code, whichever side turned out to match. `[same]` means the engine and I chose the same way by chance, and `[differs]` means we chose differently.

1. **Records that state the same fact twice** `[same, but material]`.

   Several states hold one fact under two ids:

   | Person | Fact held twice | Effect |
   |---|---|---|
   | v1 | Bonus | +EGP 6,333.33 a month of income |
   | v2 | Alimony and the brother's money | |
   | v3 | Weekly pay | |
   | v7 | A "Seasonal trading income" of 150,000 with cadence `irregular`, on top of the twelve monthly seasonal records | Typical income EGP 164,000 a month instead of 14,000 |
   | v1, v6 | Accounts | |

   The engine deduplicates only spending lines, by category and label (`normalize.js:156-169`), and the specification gives no rule for incomes or accounts.

   Consequences, verified with the engine:

   - **v3** has a planned income of 7,800 without the duplicate, which gives a **shortfall of EGP 3,118.33**. With the duplicate the plan shows no shortfall and EGP 2,372.02 free.
   - **v7** with the duplicate removed has a shortfall of EGP 23,483.29 instead of 21,483.29.
2. **Default scenario, and where "rest of lifestyle" sits in each scenario** `[same]`. The engine order is in `allocate.js:21-25`.
3. **Spending with no cadence** `[same: monthly]`. In v6, "School is 45,000 a year" was extracted without its period and planned at **45,000 a month** (needs 60,550). That alone produces most of the shortfall of EGP 65,116.67. With the period kept (runs r4 and r5), the shortfall is 25,450.01.
4. **Income with cadence `irregular`** `[same: a monthly figure]`.
5. **What `low` means on a yearly income** `[same: in the income's own cadence, low / 12]`.
6. **How months to a due date are counted** `[same]`. The engine counts the difference in calendar months, minus one if the due day falls before today's day, with a minimum of 1 (`schedule.js:26-29`).
7. **A yearly commitment such as zakat** `[step: the text decides (step 4) and the engine departs from it, C2; pace: the text is silent, and the engine and I both use the amount spread over the months to the due date]`.
8. **Which must-pays the reserve targets count** `[differs, C1]`.
9. **The fuller-reserve gap and the starter** `[same: target - max(reserve, starter target), spread over 24 months]`.
10. **A debt paid in one sum** `[step: the text decides that legal exposure is step 2, and the engine departs from it, C3; pace: the text is silent, and both sides spread the amount over the months to the date, 20,000]`.
11. **A goal with no deadline** `[same: no pace; it gets what is left, which is 0 for v5]`. The specification does not say whether such a goal should get anything.
12. **A credit card with no known rate** `[same: amortised at 0%, so no extra]`. The card is flagged costly but receives nothing in the costly-debt step. Section 5 implies it should get an extra payment and gives no way to size one.
13. **Flat to effective rate: which term, and whether to use the quoted rate or the rate the balance implies** `[differs, C4]`. Neither the specification nor the engine flags a quoted rate that contradicts the balance and payments.
14. **Yearly to monthly rate.** The engine uses APR / 12, and compares `effApr` (nominal, rounded to 0.1) with a certificate rate. The specification says "effective yearly rate" but does not say whether the comparison is between nominal or effective rates.
15. **How goals are ordered** `[differs, C5; the specification does describe it in section 2 and I missed it]`. The two-pass algorithm itself is defined only in code.
16. **Rounding direction for paces** `[differs by 1 minor unit]`. The engine rounds up; the specification names largest-remainder for shares only.
17. **Variable basis from the rounded or the exact typical month** `[differs by 1 minor unit]`.
18. **Which debts can take extra.** The engine excludes instalment plans and flat-rate loans from extra payments (`extraOk`, `normalize.js:240`). Section 5 says "extra on debts whose effective rate is above the snapshot's saving rate" and gives no exclusion. Family debts are also never costly (`normalize.js:233`), which the specification does not state.
19. **Provenance is kept per record, not per field.**

    When a guided answer updates a record, the record's `prov` is replaced (`resolve.js:231`). v7's 150,000 "irregular" income was created by extraction. Its `low` was then answered, and it now reads `source: question`, with no quote.

    The specification's evidence classes (section 8) cannot be computed truthfully from this.

## Three pieces of arithmetic checked by hand

All three were computed in exact decimal (50 significant digits), independently of both calculators.

**1. Amortising payment for a costly debt.** Under my reading this is the v4 bank loan: B = EGP 160,000, monthly rate r = 0.0202544213 (from check 2), n = 24.

- Payment = B x r / (1 - (1 + r)^-24).
- (1 + r)^24 = 1.6180936, so (1 + r)^-24 = 0.6180112, and 1 - 0.6180112 = 0.3819888.
- B x r = 3,240.7074.
- Payment = 3,240.7074 / 0.3819888 = **EGP 8,483.78**, or AED 582.28 at 14.57.
- Extra above the minimum of 4,250 = **EGP 4,233.78**, which is **AED 290.58**. My calculator gives 29,058 minor units.

I also called the engine's `amortising()` (`money.js:37`) with the same inputs. It returns 58,228 AED minor units and 848,378 EGP minor units, equal to my figures; it rounds up, and the payment is exact to the minor unit. No test person exercises this formula at a non-zero rate. The only costly debt the engine found is v8's card, which has no rate.

The engine's own costly debt is v8's card. With no rate, the payment is 31,000 / 24 = 1,291.67, which is below the minimum of 1,550, so the extra is **0**. The engine and I agree on that.

**2. Converting the v4 flat rate (14% flat, 38 payments left).**

- (a) **From the quoted flat rate.** Payment per pound borrowed = (1 + 0.14 x 38/12) / 38 = 1.443333 / 38 = 0.0379825. The annuity factor must therefore be 1 / 0.0379825 = 26.32794. Solving (1 - (1 + r)^-38) / r = 26.32794 by bisection gives r = 0.0202544 a month. That is a nominal APR of 24.31%, and an effective rate of (1.0202544)^12 - 1 = **27.20%**. Check: 160,000 x 0.0202544 / (1 - 1.0202544^-38) = 6,077.19 = 160,000 x 0.0379825.
- (b) **The engine's method** (rate implied by the balance and payments). Solving 160,000 = 4,250 x (1 - (1 + r)^-38) / r gives r = 0.00047935 a month, which is **0.575%** nominal a year. On the engine's AED minor units (1,098,147 against 29,170 x 38) it gives r = 0.00048018, or 0.576%. That matches the plan's `effApr` of 0.6 and `r` of 0.000480182294.

**3. Gold valuation (v5's debt to Gamal: 15,000 mg at 875 per mille, 24 karat at EGP 6,365 a gram).**

- Fine gold = 15 g x 0.875 = 13.125 g.
- 13.125 x 6,365 = **EGP 83,540.625**, which rounds half up to 8,354,063 minor units.

The engine's balance is 8,354,063, which matches. Over the 7 months to 2027-07-01 the pace is 83,540.625 / 7 = 11,934.375, which rounds up to 1,193,438 minor units. That also matches.

As a cross-check, v1's gold pounds (40,000 mg at 875) come to 35 g x 6,365 = EGP 222,775, and v7's gold (16,000 mg) to EGP 89,110.
