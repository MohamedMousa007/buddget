# 08. Planning engine specification

Status: proposal for owner approval. A working prototype of everything below is in `simulation/engine/` and is exercised by `simulation/check.mjs` (1,362 assertions over six synthetic people, three stages and three scenarios).

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

## 1. What the engine is, and is not

The engine is a pure function:

```
plan = buildPlan(profile, snapshot, policy, asOf, scenario)
```

- `profile`: the user's confirmed and estimated facts (document 06).
- `snapshot`: dated market data (exchange rates, gold price, safe saving rate, inflation), each value with its source (document 09).
- `policy`: every judgement number, in one file, with its basis (`simulation/engine/policy.js`).
- `asOf`: the planning date. The engine never reads the clock.

No model call, no network, no randomness. The same five inputs always give the same plan, whatever order the records arrive in, and the plan carries a hash of its inputs, the engine version, the policy version and the snapshot id. A figure shown to the user today can be reproduced in a year.

The language model never appears in this document. Its only contact with the engine is upstream (it proposes facts the user confirms) and downstream (it explains a plan from the plan's own trace).

## 2. Why a waterfall and not a solver

The brief asked for a real comparison. The lead's assessment, to be challenged by the independent review (document 17):

| Method | Fit | Verdict |
|---|---|---|
| Fixed ratios (50/30/20, engine v2's slack shares) | Ignores the household's actual obligations; cannot explain a number except "the rule says so" | Rejected (owner S4) |
| Linear programming, one period | Needs a single objective; weights on unlike things (rent against a holiday) have no meaning a user can check; degenerate optima make results depend on the solver | Rejected for the core |
| Lexicographic goal programming (priorities in strict order, each filled to its target before the next) | Matches how counsellors reason: this first, then this. Each number has one reason. With one pool of money per month the exact solution is a greedy fill | **Chosen.** The waterfall is the closed-form solution of this model, not an approximation of it |
| Mixed-integer programming | Needed only for either/or choices (which of two goals to drop). The engine instead computes each alternative as a scenario and lets the user choose | Not needed |
| Multi-period LP for timing | Timing has two classes: money that must be paid on a date, and transfers that can wait. For that structure a backward pass (cash that must be held) and a forward pass (transfer only what is spare) is exact | Not needed |
| Robust or stochastic optimisation | Would need probability distributions the app does not have and could not explain | Replaced by named what-if runs of the same engine |
| Constraint programming | Useful for checking, not for explaining | Used only as invariants in tests |

A solver would add a dependency, lose order-independence on ties, and produce numbers nobody can trace, in exchange for optimality on a problem whose structure is already solved by the fill. If a future feature needs a true trade-off between dated goals with interest (for example choosing between two loans with early-settlement fees), that sub-problem can call a solver behind the same interface.

## 3. Money

- All arithmetic is in integer minor units of the planning currency (piastres). No floats are summed.
- Every converted value keeps its original: `{ minor, orig: { amt, cur } | { mg, purity }, via: { kind, rate or price, asOf, src } }`.
- Gold is stored in milligrams with purity in parts per thousand (875 is 21 karat). Its pound value is `grams x purity x price of 24 karat` at the snapshot. Changing the gold price changes the value and nothing else (checked: doubling the price exactly doubles a gold debt and leaves the 50 g untouched).
- A value with no rate in the snapshot is **left out and reported**, never added at face value. (The live app today falls back to hard-coded rates or the raw amount: audit 02 E-10.)
- Splits that must add up (a shortage shared between creditors) use the largest-remainder method, so the parts sum exactly.
- Recurring amounts become monthly with exact yearly counts: weekly x 52/12, every two weeks x 26/12, twice a month x 2, quarterly / 3, yearly / 12.

## 4. Step 1: normalise

`normalize(profile, snapshot, policy, asOf)` produces planning-currency records. Nothing is estimated here.

| Input | Becomes | Rules |
|---|---|---|
| Income source | `typical` and `basis` per month, pay dates | Fixed income: basis = typical. Variable: basis = the slow month the user gave, else typical x `variableIncomeBasis` and a question is raised. The plan is built on `basis`; the difference is named as extra |
| Spending line | `base`, `keep`, `rest` | A fixed bill is all base. A flexible need (groceries, fuel) is `flexNeedBase` base and the remainder protected. A lifestyle line has no base, `wantKeep` protected, the remainder trimmable |
| Yearly or quarterly bill | A known cost with a due date | Pace = (amount - already set aside - payout on its way) / months to the due date, not a flat twelfth. The plan shows both the catch-up pace and the pace afterwards |
| Debt | balance, required payment, standing | Balance of an instalment plan stated as "X a month, N left" is X x N, computed here, never by the model. Standing is `priority` (loss of home, transport or service), `standard`, or `relational` (family and friends). A relational debt is a required payment only when a schedule was agreed |
| Savings circle (gam'eya) | A dated commitment and a dated payout | The payout is linked to the goal or cost it is for and counted toward it once |
| Goal | target, saved, pace | Pace = remaining / months to the date. An indexed goal grows by the snapshot's inflation rate; both figures are shown and the second is labelled an estimate |
| Accounts | opening cash, reserve | Spending and cash accounts open the cash model. Savings accounts are the reserve, less anything already set aside for a goal or a known cost. Gold and other stores of value are listed apart and not counted as reserve |

Reserve targets: the starter is `starterWeeks` weeks of essentials plus required payments. The full target is that monthly figure times a number of months built from stated reasons (steady single income 3, varying income +2, dependants +1, one income for several adults +1, capped at 9, or the user's own figure). Research 01 found no primary evidence for "3 to 6 months", so the review shows it as a convention with the reasons and lets the user set it.

## 5. Step 2: the ladder

Income basis is handed down the ladder. Each demand takes what it asks or what is left. Nothing is funded above its ask; the total handed out never exceeds income; what remains is shown as free money, not hidden in a buffer line.

Fixed order (never changes):

| Step | Funds | When short |
|---|---|---|
| 1 Essentials | The base part of every spending line | In rank order: home and utilities, food and medication, children, transport, the rest |
| 2 Required payments | Savings-circle contributions and priority debts; then standard debts; then agreed family debts | Standard debts share what is left in proportion to what each is owed this month |
| 3 Known costs | The pace of each essential yearly or dated cost | Earliest due date first |
| 4 Protected lifestyle | The kept part of flexible needs and lifestyle lines | Most valued first (the reverse of the user's cut order) |

Scenario order (the only thing a scenario changes is where "rest of lifestyle" sits):

| Step | Funds | Pace |
|---|---|---|
| Starter reserve | Gap to the starter target | Over `starterFundMonths` |
| Costly debt | Extra on debts whose rate is above what a safe saving product pays in the snapshot | Clear in `costlyDebtMonths`; the extra goes to one debt at a time, highest rate first or smallest balance first as the user chose |
| Rest of lifestyle | The trimmable part of lifestyle lines | In full |
| Full reserve | Gap to the full target | Over the user's horizon |
| Goals and flexible debts | Each goal's pace; family debts with no schedule over an agreed horizon; non-essential dated costs | By the user's priority |
| Long term | What the user already puts into investing or retirement | As stated |

| Scenario | Order after step 4 |
|---|---|
| As you live now | rest of lifestyle, starter, costly debt, reserve, goals, long term |
| Recommended | starter, costly debt, rest of lifestyle, reserve, goals, long term |
| Ambitious | starter, costly debt, reserve, goals, rest of lifestyle, long term |

The user may put goals before the full reserve. They may not put anything before the starter reserve except by choosing "as you live now", and the review says what that costs.

The engine does not recommend an investing amount. It reports whether the conditions planners look for are met (starter reserve held, no costly debt) and funds only what the user already does.

**Shortfall mode.** If steps 1 to 3 cannot be funded, the plan says so: mode `shortfall`, the amount, the first payment that cannot be met in full, and every lower step at zero. The review then shows levers computed by the same engine (document 12), never a balanced-looking plan.

## 6. Step 3: the dated ledger

A month can balance and still run dry before payday. The ledger walks real dates over `horizonDays`.

- Income events on their pay dates (weekly and two-weekly from an anchor date; monthly on a day; twice-monthly on two days; undated income on the first of the month and flagged).
- Dated outflows on their due dates. Undated everyday spending spread evenly per day with cumulative rounding.
- Transfers (reserve, goals, extra debt, set-asides) are planned on pay dates in proportion to each pay.

Each period starts at a pay date.

1. **Backward pass.** `required[i] = due and daily spending in period i + max(0, required[i+1] - income[i+1])`. The second term is cash this pay must hold because the next pay cannot cover what falls due before the one after.
2. **Forward pass.** After each pay, transfers are made only from cash above `required[i]`. What cannot be moved is deferred to a later pay and reported.
3. If cash still goes below zero, the ledger names the date.

Output per period: income, what is due and when, the daily amount for everyday spending, what to move to savings and goals, what was deferred, and how much to hold for bills that fall after the next pay. This replaces today's "balance divided by days to payday", which ignores bills (audit 01, 3.4).

## 7. Step 4: outlooks

Each is a deterministic projection from the funded amounts.

| Outlook | Content |
|---|---|
| Debts | Month each debt clears and interest paid, for the chosen order, for minimums only, and for both orders side by side, so the cost of choosing "smallest first" is shown in money. A debt whose payment does not cover its interest is reported as never clearing. Reducing-balance interest per month |
| Goals | Funded amount against needed pace, projected date, on time or late, short by how much |
| Reserve | Weeks covered now, months to the starter and to the full target at the funded pace |
| Known costs | Whether the set-aside will be there on the due date; how much of the pace is first-year catch-up that savings could cover instead |
| Freed money | Dated events that release money later (an instalment plan ending, a savings circle finishing) |
| Sensitivity | The engine re-run with income 10% and 20% lower, gold 10% dearer if anything is owed in gold, each foreign income currency 10% weaker. Reports which steps lose funding first |

## 8. Step 5: readiness

No accuracy score. The engine reports:

- **Checklist**: one row per part of the picture that applies (income, home, household, food, bills, transport, children, debts, subscriptions, savings, yearly costs, lifestyle, goals), each `confirmed`, `estimated`, `a question left`, `needed`, or `nothing here`.
- **Money by evidence**: planned outgoings split into confirmed, stated and estimated; same for income. A fourth class, observed (matched to real transactions), is zero until transaction history exists and is the only class that shows the plan matches what actually happens.
- **Estimates**: each with source, date and how it was calculated.
- **Market data**: date and age of the exchange rates, gold price and cost tables actually used; `stale` beyond a stated age.
- **Exposure**: share of income in another currency; anything owed in gold.
- **Feasibility**, reported on its own in the four parts of financial well-being (CFPB): day to day (covered or short, any date the cash runs out), absorbing a shock (weeks of reserve), goals (funded of total), room to choose (free money, lifestyle kept).
- **Level**: `needs clarification` (no income), `indicative`, `usable`, `detailed`. A level needs the unasked parts closed as well: income, home, food and debts must each be a record, an estimate or an explicit "none" for `usable`; every row must be confirmed or "nothing here", with no estimate and no stale data, for `detailed`. The thresholds (60% and 85% of outgoings confirmed) are product choices, stated as such.

## 9. Step 6: what to ask next

A question exists only while its answer is missing and its condition holds (document 07). Order: gaps that block planning first, then the money the answer could move in the plan, then id. For an amount that is unknown, a prior share of income is used for ordering only; it is never shown and never becomes a plan amount.

## 10. Policy: every judgement number

| Parameter | Default | Basis | User can change |
|---|---|---|---|
| `flexNeedBase` | 85% of a flexible need is essential | Inherited (engine v2 used 70%); owner choice | Per line |
| `wantKeep` | 50% of a lifestyle line is protected in "recommended" | Product choice, shown as a trade-off | Per line ("protect this") |
| `variableIncomeBasis` | 80% of a typical month when no slow month is known | Inherited; replaced by the lowest of six months once history exists | By giving a slow month |
| `starterWeeks` | 3 | Research 01 S09, S12 (US data; top of a 1 to 3 week range) | Yes |
| `starterFundMonths` | 6 | Product choice (pace) | Yes |
| `reserveHorizonMonths` | 24 | Product choice (pace) | Yes |
| Reserve months | 3 plus stated reasons, cap 9 | Convention; no primary source found (research 01 S28) | Yes |
| `costlyDebtMonths` | 24 | Product choice (pace) | Yes |
| Costly threshold | The snapshot's safe saving rate | Reasoning: a debt costing more than saving earns | No (data) |
| `informalHorizonMonths` | 12 | Asked from the user per debt | Yes |
| Level thresholds | 60%, 85% | Product choice | No |

None of these is a share of income. Engine v2 has more than thirty fixed shares and caps (audit 02, 4.1); all are removed.

## 11. Invariants (tested)

1. Funded lines plus free money equal income, exactly.
2. No line is funded above its ask or below zero.
3. In shortfall, nothing below step 3 is funded and free money is zero.
4. A confirmed fixed bill is never cut unless the plan is in shortfall.
5. The reserve never includes money already set aside for a goal or a known cost.
6. The ledger never moves more to savings than planned, and never from cash that is needed.
7. A second run, and a run with records in another order, give an identical plan.
8. Adding confirmed information never lowers the readiness level.
9. More income never lowers any funded line.
10. A gold debt keeps its grams and purity; its value follows the price exactly.
11. With no exchange rate, the foreign income is left out and reported.
12. A payout on its way is counted toward its purpose once.
13. An extracted amount that is not in the quoted words is flagged.

## 12. Known limits of the prototype

- Interest is reducing-balance monthly. Egyptian consumer loans are often quoted as a flat rate; the production engine needs both and must ask which.
- Gross-to-net pay is not calculated. The research has the 2026 tax brackets and insurance rate from a secondary source only; until verified the engine asks for take-home pay.
- The ledger can run cash to exactly zero. A minimum cash cushion is a one-line addition and an owner decision.
- Prior shares for question ordering are flat; they should come from a verified survey table by household type.
- No Arabic output yet: every line and reason is produced from a code and parameters, so translation is a copy table, not engine work.
- The debt projection holds prices and rates flat. That is stated on screen.
