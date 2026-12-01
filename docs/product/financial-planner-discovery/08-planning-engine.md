# 08. Planning engine specification

Status: proposal for owner approval, **revised after independent review**. The prototype passes 10,148 checks, including a regression test for each review finding it fixes. The first version of this document and prototype was challenged by an Opus review (`17-adversarial-review-engine.md`), which returned "build after the listed changes" with seven blockers. This version incorporates the lead's ruling on each finding; `simulation/CHANGES.md` records what the prototype now does for every finding, and `18-review-and-rulings.md` part 2 the disposition.

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

## 1. What the engine is, and is not

The engine is a pure function:

```
plan = buildPlan(profile, snapshot, policy, asOf, scenario)
```

- `profile`: the user's confirmed, stated and estimated facts (document 06).
- `snapshot`: dated market data, each value with its source (document 09).
- `policy`: every judgement number and every ordering rule, in one file, with its basis.
- `asOf`: the planning date. The engine never reads the clock.

No model call, no network, no randomness. The same inputs give the same plan whatever order the records arrive in, and the plan carries a hash of the canonical inputs, the engine version, the policy version and the snapshot id.

Inputs are validated at the boundary. A record with an amount that is not a finite, non-negative number, a date that is not a real date, or a schedule missing a field it needs is **left out, reported, and turned into a question**; it never reaches the arithmetic. The first prototype did not do this and could rate a plan containing `NaN` as complete (review R-03, R-04).

The language model never appears in this document. Upstream it proposes facts the user confirms; downstream it explains a plan from the plan's own trace.

## 2. Method, and what is and is not claimed

| Method | Verdict |
|---|---|
| Fixed ratios (50/30/20, engine v2's shares of slack) | Rejected (owner S4) |
| Linear programming with one weighted objective | Rejected: weights between unlike things mean nothing a user can check |
| **Lexicographic goal programming, solved by a priority fill** | **Chosen for the monthly allocation** |
| Mixed-integer programming | Not used. Either/or choices are computed as named options the user picks |
| Robust or stochastic optimisation | Replaced by named what-if runs of the same engine |

The claims, stated as narrowly as the review showed they must be:

1. **Monthly allocation.** Given a list of demands in priority order, each with an amount it asks for this month, and one pool of income, the priority fill is the exact lexicographic optimum. This is true and close to trivial: the hard decisions are in how each ask is set, and those are rules in the policy file, not optimisation.
2. **Dates.** Whether a goal is met by its deadline cannot be read from one month's allocation, because asks change as costs are paid off and instalments end. Dates therefore come from a **month-by-month roll-forward** of the same allocation over 36 months, not from dividing a balance by this month's funding. Within the goals step, money is given earliest deadline first, after protecting any higher-priority goal that would otherwise become unreachable. The review's counter-example (two goals a level pace cannot both meet, but a deadline-ordered schedule can) is a regression test.
3. **Timing.** With two classes of outflow, those that must be paid on a date and transfers that can wait, a backward pass (cash that must be held) and a forward pass (transfer only what is spare) is exact. The first prototype put known yearly costs in neither class, so a bill due before the next pay never appeared. They are now must-pays on their due date.
4. **No solver.** Nothing above needs one. A real optimisation sub-problem exists in early settlement of instalment plans with fees; it is out of scope and listed as a limit.

## 3. Money

- All arithmetic is in integer minor units of the planning currency. User amounts are parsed from decimal strings, never through `amount x 100`.
- Every converted value keeps its original: `{ minor, orig, via: { kind, rate or price, asOf, src } }`.
- Gold is stored in milligrams with purity in parts per thousand relative to the quoted 24 karat price (21 karat is 875). Changing the gold price changes the value and nothing else.
- A value with no rate in the snapshot is left out, reported, raises a critical question and **caps the readiness level**. It is never added at face value.
- Shares that must add up use the largest-remainder method.
- Recurring amounts become monthly with exact yearly counts (weekly x 52/12, every two weeks x 26/12, twice a month x 2).
- No floating-point power function is used (results can differ between JavaScript engines); compound growth is a loop.

## 4. Step 1: normalise

| Input | Becomes | Rules |
|---|---|---|
| Income source | `typical` and `basis` per month, pay dates | Fixed: basis = typical. Varying: basis = the slow month the user gave, else typical x `variableIncomeBasis` and a question. Undated income is placed on the last day of the month and flagged |
| Spending line | A need, a commitment, or lifestyle | A need is funded in full and never trimmed by the engine. Lifestyle has a protected part (`wantKeep`) and a part a scenario may offer as a trim. Family support and zakat are commitments, ranked by the user |
| Yearly, quarterly or one-off bill | A known cost with a due date | Pace = (amount - saved - payout on its way) / months to the due date. The plan shows the catch-up pace and the pace afterwards |
| Debt | balance, required payment, standing, effective rate | "X a month, N left" gives a balance of X x N, computed here. A flat rate is converted to an effective yearly rate before any comparison. Standing: `legal` (signed cheques or a trust receipt), `priority` (loss of home, transport or a service), `standard`, `relational` (family and friends). A relational debt with an agreed schedule is a required payment; one with only an expected date is funded ahead of goals and flagged if late. A payment with no balance is still reserved. A required payment is capped at the balance |
| Savings circle | A commitment and a dated payout | Before the payout is collected it is a commitment; after, it is a debt to the members. Only payouts on or after today count. An ended circle is not funded |
| Goal | target, saved, months | Indexed by the snapshot's inflation rate only when the user asks and the goal is priced in the planning currency. A deadline in the past raises a question |
| Accounts | opening cash, reserve | Spending and cash accounts open the ledger. Savings accounts are the reserve. Money already set aside for a goal or a cost is taken out of whichever account holds it; with no account named it comes out of the reserve and a question is raised |

Reserve targets: the starter is `starterWeeksWithCostlyDebt` (1) week of needs and required payments while any costly debt exists and `starterWeeks` (3) otherwise. The fuller target is that monthly figure, including the ongoing pace of essential known costs, times a number of months built from stated reasons, or the user's own figure. The review shows it as a convention.

## 5. Step 2: the ladder

Fixed order. Every sharing rule is by amount or balance, never by record name.

| Step | Funds | When short |
|---|---|---|
| 1 Needs | Home, utilities, food and the household allowance, medication and medical, children and school, transport, basic communications: in full | By survival rank; lines of equal rank share in proportion |
| 2 Priority payments | Debts with legal exposure, then debts whose non-payment loses the home, transport or a service; a savings circle already collected | Shared in proportion to the payment due, within each standing |
| 3 Known costs | The pace of each essential dated cost | Earliest due first |
| 4 Commitments to people | Savings-circle contribution not yet collected; committed family support; zakat | In the user's order |
| 5 Other required payments | Contract debts (bank, card, shop), then family and friend debts with an agreed schedule | Contract debts first, shared in proportion to **balance owed**; agreed family debts share what is then left |
| 6 Protected lifestyle | The kept part of lifestyle lines | Most valued first |

Then, in the order the scenario sets:

| Step | Funds | Pace |
|---|---|---|
| Starter reserve | Gap to the starter target | Over `starterFundMonths` |
| Costly debt | Extra on debts whose effective rate is above the snapshot's saving rate, on any debt whose payment does not cover its interest, and on a card whose rate is unknown | An amortising payment that clears it in `costlyDebtMonths`, less the minimum; one debt at a time |
| Rest of lifestyle | The trimmable part | In full |
| Fuller reserve | Gap to the fuller target | Over the user's horizon |
| Goals and flexible debts | Family and friend debts with no agreed schedule come first here, at the pace of the date the user said they are expected, and are flagged late if the plan cannot keep it. Then goals: see section 2, claim 2 | By deadline, protecting priority |
| Long term | What the user already puts into investing or retirement | As stated |

Scenarios (as you live now, recommended, ambitious) differ only in where "rest of lifestyle" sits. The engine recommends no investing amount.

**Status.** A plan has one status: `needs_info` (something the plan cannot be right without is missing), `shortfall` (steps 1 to 5 cannot all be funded), `timing_gap` (the month adds up but cash runs out on a date), or `ok`. Only `ok` may be described as "everything is covered".

**Shortfall.** The plan states the gap, the first payment not met, and each lower step at zero. It then offers options computed by the same engine. The sharing rule between lenders is how the plan divides what there is; it is not an instruction to pay lenders that way, and the wording must be reviewed by someone who knows Egyptian debt practice before it ships (council condition).

## 6. Step 3: the dated ledger

Runs over `horizonDays` plus a look-ahead so that bills just past the window are still provided for.

- Income on its pay dates. Must-pays on their due dates: dated bills, required debt payments, commitments, **and known costs**. Everyday spending spread per day. A due day nobody gave is assumed to be the 1st, flagged, and asked.
- Transfers (reserve, goals, extra debt) are planned in proportion to time and made only from cash that is not needed.

1. **Backward pass.** `required[i] = must-pays and daily spending in period i + max(0, required[i+1] - income[i+1])`.
2. **Forward pass.** After each pay, transfer only what is above `required[i]`; defer the rest and report it.
3. If cash goes below zero the ledger names the date, the status becomes `timing_gap`, and the readiness level is capped.

Output per period: income, what is due and when, the daily amount, what to move to savings and goals, what was deferred, how much to hold for bills after the next pay.

## 7. Step 4: outlooks

All dates come from the roll-forward (section 2, claim 2).

| Outlook | Content |
|---|---|
| Debts | Month each debt clears and interest paid, for the chosen order, for minimums only, and for both orders. A flat-rate loan follows its contract. A debt whose payment does not cover its interest is said to never clear. A card with no known rate says interest is not included |
| Goals | Date reached; on time or late. For a late or unfunded goal: the earliest date on this plan, and the date if it were put first, with which other goals slip |
| Reserve | Weeks covered now; date the starter and the fuller target are reached |
| Known costs | Whether the money will be there on the due date; how much of the pace is first-year catch-up |
| Freed money | When an instalment plan or a savings circle ends, and what that releases |
| Sensitivity | The engine re-run with income lower, gold dearer, a foreign income currency weaker |

## 8. Step 5: readiness

No accuracy score.

- **Checklist** per part of the picture: confirmed, estimated, a question left, needed, nothing here.
- **Money by evidence**, four classes: **observed** (matched to real transactions over several cycles), **confirmed** (the user accepted an explicit figure), **stated** (approximate, implied, or carried from before), **estimated** (a calculator or table). "Confirmed" means the user said so; it does not mean true. People underestimate their own variable spending (research 02).
- **Estimates** with source, date and calculation. **Market data** with the age of every field used.
- **Exposure**: income in another currency; anything owed in gold.
- **Feasibility** in four parts (day to day, absorbing a shock, goals, room to choose), reported apart.
- **Level**, named for what it is:

| Level | Label | Needs |
|---|---|---|
| `needs_clarification` | Not enough yet | No income |
| `indicative` | A first sketch | Income known |
| `usable` | Most of your money is in the picture | No critical question; no dropped value; no timing gap; core parts closed; at least `usableShare` of outgoings confirmed; planned outgoings at least `unexplainedShare` of income |
| `detailed` | Checked against your real spending | All of the above, every part closed, no estimate, no unknown card or loan rate, no assumed due day, no stale market value, **and observed data** |

The first prototype let income plus nine "none" answers reach the top level (review, section G). Now the top level cannot be reached without transaction history, and a plan that leaves most of the income unexplained stays a first sketch and says why.

## 9. Step 6: what to ask next

A question exists only while its answer is missing and its condition holds (document 07). Order: gaps the plan cannot be right without; then the money the answer could move, where a question that unlocks others carries their weight; then id. Ordering weights are in the policy file and never shown.

## 10. Policy

Everything below is in `simulation/engine/policy.js` with its basis.

| Parameter | Default | Basis | User can change |
|---|---|---|---|
| Ladder order and sharing rules | Section 5 | Practice (UK money advice), adapted; Egyptian practice unverified | Order of commitments to people |
| Survival ranks | Home and utilities, food and medication, children, transport, the rest | Product choice | No |
| `wantKeep` | 50% of a lifestyle line is protected in "recommended" | Product choice, shown as a trade-off (open item O2) | Per line |
| `variableIncomeBasis` | 80% when no slow month is given | Inherited from engine v2; a question is raised | By giving a slow month |
| `starterWeeks`, `starterWeeksWithCostlyDebt` | 3, 1 | Product choice informed by research 01 (a small buffer first; the cited figures are weeks of income in US data) | Yes |
| `starterFundMonths`, `reserveHorizonMonths`, `costlyDebtMonths` | 6, 24, 24 | Product choice (paces) | Yes |
| Reserve months | 3 plus stated reasons, cap 9 | Convention; no primary source found | Yes |
| Costly threshold | The snapshot's liquid saving rate; until one is verified, the term rate, and the plan says so | Reasoning | No |
| `informalHorizonMonths` | 12 | Asked per debt | Yes |
| `usableShare`, `unexplainedShare` | 60%, 50% | Product choice | No |
| Snapshot maximum ages | Rates and gold 3 days; others by their review date | Product choice | No |
| Question-ordering weights | In the file | Product choice; ordering only | No |

The share of a need treated as essential (85% in the first version) is gone: needs are funded in full. Engine v2's thirty-odd shares and caps are all removed.

## 11. Invariants and tests

1. Funded lines plus free money equal income, exactly.
2. No line is funded above its ask or below zero.
3. In shortfall, nothing below step 5 is funded and free money is zero.
4. A need is never cut unless income cannot cover the needs.
5. Money set aside for a purpose is never also counted as reserve or as spendable cash.
6. The ledger never moves more to savings than planned, and never from cash that is needed.
7. A second run, and a run with records in another order, give an identical plan and an identical hash.
8. Adding confirmed information never lowers the readiness level, unless it reveals a problem (a shortfall, a gap, a double count).
9. More of the same income never lowers a funded line by more than rounding, except among goals with competing dates, where money is given by deadline and one goal's share can fall as another becomes reachable.
10. A gold debt keeps its grams and purity; its value follows the price exactly.
11. A value that cannot be converted is left out, reported, and caps the level.
12. A payout on its way is counted toward its purpose once, and only if it is still to come.
13. An extracted amount that is not readable in the user's own words is flagged, and a quote that is not in what the user said is rejected.
14. A tracked bill and an estimate for the same line never both count.
15. Every funded dated line has an event in the ledger within one cycle.
16. No value in a plan is `NaN`, infinite or negative where it cannot be.

Plus a regression test for every finding of the review, and a seeded property test over random profiles.

## 12. Known limits

- **Egyptian debt practice is unverified.** Standing, the legal weight of cheques and trust receipts, hardship arrangements, flat-rate quoting and early-settlement pricing all need local expertise before the shortfall mode ships.
- **No verified liquid saving rate** in the snapshot; the costly-debt comparison uses a three-year certificate rate and says so. That understates how many debts are costly.
- Gross-to-net pay is not calculated; take-home pay is asked.
- Recurring bills are not inflated over the reserve and goal horizons; reserves earn nothing in the model. Both are stated on screen.
- Lunar-calendar costs (Ramadan, the two Eids, zakat's year) are entered as dates; they drift about eleven days a year against the calendar and the app must re-date them.
- A partner's share of a shared cost is a per-line field the prototype does not have.
- No minimum cash cushion: a weekly earner's plan can run cash to zero the day before pay. An owner decision; one parameter.
- Early settlement of instalment plans with fees is not modelled.
- Arabic output is a copy table to be written, not engine work.
