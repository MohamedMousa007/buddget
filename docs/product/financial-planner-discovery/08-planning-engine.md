# 08. Planning engine specification

Status: proposal for owner approval, **revised after independent review (document 17), after validation (document 19), after the owner's adoption of the council verdicts (documents 20 and 21; decisions D22 to D33 in `DECISIONS.md`) and after the engine round (rulings K1 to K8; `simulation/CHANGES.md`)**. This document is the specification. The prototype in `simulation/` now implements it. Current totals (rerun on 2026-12-02): `node check.mjs` passes 40,326 checks (162 named tests, including a 300-profile seeded property test run in all three versions of the month); `node smoke.mjs` runs 26,170 renders with no crash, no broken value and no dead control. Rounds 6 to 12 of `simulation/CHANGES.md` (any currency, country packs, varying income D39, credit cards D40, several payments of one cost, the honest headline) are summarised in the new section 14; the engine is frozen after Round 12. Rows that CHANGES.md marks "partly" or "not done" are listed in section 12. Where the prototype and this document differ, this document governs, except in section 4.2, where the decisions recorded in CHANGES.md govern.

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

The validation (document 19) found the arithmetic of the core sound and every large error upstream of it: in matching what was said to what is held, in the schedule a cost was given, and in the shape of the profile. This version therefore specifies those steps as carefully as the arithmetic, and section 13 gives pseudocode for the risky ones.

## 1. What the engine is, and is not

The engine is a pure function:

```
plan = buildPlan(profile, snapshot, policy, asOf, scenario)
```

- `profile`: the user's own facts (document 06): confirmed, stated and estimated, plus observed money from transactions.
- `snapshot`: dated global market data, each value with its source, immutable (document 09).
- `policy`: every judgement number and every ordering rule, in one file, with its basis.
- `asOf`: the planning date. The engine never reads the clock.

No model call, no network, no randomness. The same inputs give the same plan whatever order the records arrive in, and the plan carries a hash of the canonical inputs, the engine version, the policy version and the snapshot id. The hash does not change with the order of the answered-question ids (B12).

Inputs are validated at the boundary. A record with an amount that is not a finite, non-negative number, a date that is not a real date, or a schedule missing a field it needs is **left out, reported, and turned into a question**; it never reaches the arithmetic.

The language model never appears in this document. Upstream it proposes facts the user confirms; downstream it explains a plan from the plan's own trace.

### 1.1 Three levels of information (D22)

| Level | What it is | Where it lives | How the engine uses it |
|---|---|---|---|
| Global | The same for everyone: exchange rates, gold, the inflation range, official tariffs | The snapshot | Converts and values; never asked from a user |
| Shared by people in similar conditions | A typical range for a cost by city group and household size | A verified, dated range (document 09, section 10), not part of the plan's inputs | Never enters a plan amount. Used only by the intake check "this looks low for a household like yours" and as context beside a figure, with source and date. **The table of ranges starts empty (K7): the rule stands, and nothing is shown until a range is verified.** The prototype holds one range from the market research, marked unverified, so no "looks low" question appears from it |
| Personal | The person's own amounts, bills, debts, rates | The profile | Always wins. Nothing at the other two levels replaces, lowers or caps it |

## 2. Method, and what is and is not claimed

### 2.1 The claims, stated as narrowly as the review showed they must be

1. **Monthly allocation.** Given a list of demands in priority order, each with an amount it asks for this month, and one pool of income, the priority fill is the exact lexicographic optimum. This is true and close to trivial: the hard decisions are in how each ask is set, and those are rules in the policy file, not optimisation.
2. **Dates.** Whether a goal is met by its deadline cannot be read from one month's allocation, because asks change as costs are paid off and instalments end. Dates therefore come from a **month-by-month roll-forward** of the same allocation over 36 months, not from dividing a balance by this month's funding. Within the goals step, money is given earliest deadline first, after protecting any higher-priority goal that would otherwise become unreachable. The review's counter-example (two goals a level pace cannot both meet, but a deadline-ordered schedule can) is a regression test.
3. **Timing.** With two classes of outflow, those that must be paid on a date and transfers that can wait, a backward pass (cash that must be held) and a forward pass (transfer only what is spare) is exact. Known costs are must-pays on their due date.
4. **No solver.** Nothing above needs one. A real optimisation sub-problem exists in early settlement of instalment plans with fees; it is out of scope and listed as a limit.

### 2.2 Candidate methods on the brief's ten criteria

Short cells; each judges the method for this engine, not in general. "Priority fill" is lexicographic goal programming solved by filling demands in order.

| Criterion | Fixed ratios | One weighted linear programme | Priority fill (lexicographic goal programming) | Mixed-integer programming | Constraint programming | Multi-period linear programming | Robust or stochastic optimisation | Scenario analysis |
|---|---|---|---|---|---|---|---|---|
| Financial correctness | Poor: ignores dues and debts | Good if weights are right; they cannot be | Good: respects order of consequence | Good | Good | Good | Good in theory; needs input distributions we lack | Good as a check on another method |
| Explainability | High but wrong | Low: a weight has no plain meaning | High: "this step ran out of money here" | Low | Low | Low | Low | High |
| Computational complexity | Trivial | Low | Linear in records and months | High in the worst case | High in the worst case | Moderate | High | Low (a few re-runs) |
| Predictability | Total, but ignores the case | Small input changes can move the answer abruptly | Total and monotone within a step | Can jump between optima | Can return any feasible plan | Can jump between optima | Depends on sampling | Total |
| Incomplete information | Ignores it | Needs every input | Missing input becomes a question; the step is left open | Needs every input | Needs every input | Needs every input | Needs distributions | Shows what changes if a value is assumed |
| Uncertain prices and income | Ignores it | Point estimates only | Planned on the low month; prices from an immutable snapshot | Point estimates | Point estimates | Point estimates | The method's purpose | Direct: low income, dearer gold, weaker currency |
| Ease of testing | Easy | Hard: many equal optima | Easy: exact expected values by hand | Hard | Hard | Hard | Hard: needs statistics | Easy |
| Different countries | Needs new ratios | New weights per country | New policy and tables only; code unchanged | New model per country | New model per country | New model per country | New distributions | Unchanged |
| User transparency | Opaque | Opaque | The user sees the order and can change it | Opaque | Opaque | Opaque | Opaque | The user sees results side by side |
| Maintainability | Easy, but wrong | Needs a solver library and tuning | A short function and a policy file | A solver and a modelling expert | A solver and a modelling expert | A solver library | A statistician | Easy |

**Conclusion.** The priority fill is used for the monthly allocation, with a month-by-month roll-forward for dates and a dated ledger for timing, because it is the only candidate that is exact where the claim is made, explains each number in words, and can be tested by hand. Fixed ratios are rejected by owner decision S4. A weighted programme is rejected because weights between unlike things (rent against a holiday) mean nothing a user can check. Mixed-integer choices are computed as named options the user picks. Robust and stochastic optimisation is replaced by named what-if runs of the same engine (scenario analysis), which is the part of that family a user can follow. A solver is added only if a stated constraint cannot be met by the fill.

## 3. Money

- All arithmetic is in integer minor units of the planning currency. User amounts are parsed from decimal strings, never through `amount x 100`.
- Every converted value keeps its original: `{ minor, orig, via: { kind, rate or price, asOf, src } }`.
- Gold is stored in milligrams with purity in parts per thousand relative to the quoted 24 karat price (21 karat is 875). Changing the gold price changes the value and nothing else.
- A value with no rate in the snapshot is left out, reported, raises a critical question and **caps the readiness level**. It is never added at face value.
- Shares that must add up use the largest-remainder method.
- Recurring amounts become monthly with exact yearly counts (weekly x 52/12, every two weeks x 26/12, twice a month x 2).
- No floating-point power function is used (results can differ between JavaScript engines); compound growth is a loop.

### 3.1 Snapshot, feed guards and daily cut (D30, D31, D32)

The snapshot is built outside the engine and passed in (document 09, sections 4 and 5). The engine's part is small and strict.

- **A plan keeps its snapshot id.** It is never recalculated silently. On next open, when a value the plan used has changed materially, the plan shows "Prices updated on [date]" and the effect on the user's own numbers (for example, a goal priced in dollars), and the user may make a new version with one tap.
- **Guards.** A fetched exchange rate or gold price enters a snapshot only if it passes the four checks in section 13.10. Otherwise the last good value is kept and labelled stale, and the engine's market-data age field says so.
- **Gold** is the local 21-karat price for the side the person pays. Bank buy and sell rates are held beside the mid-market rate; a plan names the rate it used.
- **Cut.** A snapshot is cut daily or on an approved change, not on every feed tick.
- **Slow values** (tables of tariffs, policy rates) change only by approval, never by an unattended write.
- **Inflation** is a range (low, base, high). A re-plan prompt appears when actual inflation leaves the range.

## 4. Step 1: normalise

| Input | Becomes | Rules |
|---|---|---|
| Income source | `typical` and `basis` per month, pay dates | **Fixed:** basis = typical. **Varying (D25):** basis = the lowest month seen in transactions; else the slow month the user gave; with neither, `variableIncomeFallback` (80%) of typical, labelled "an assumption", and the plan's status is `needs_info`. **Seasonal (B11, K8):** the income may hold an amount per month. It is planned on the year's average month, not its lowest, because the season is known and not unpredictable; the dated ledger pays each month its own amount, so the slow months show as dates, and the review names the low months. **Pay day in a window (B11):** an income may carry a window of days instead of one day; the ledger places it on the first day of the window and says so. Undated income is placed on the last day of the month and flagged. Weekend and holiday pay dates follow the same function as the Paydays page (ruling in document 18, part 3) |
| Spending line | A need, a commitment, or lifestyle | A need is funded in full and never trimmed by the engine. **Lifestyle is funded in full (D24)**; the engine trims nothing by itself. Family support and zakat are commitments, ranked by the user |
| Cost with a schedule word | Cadence | **A cost with no schedule in the user's words is taken as monthly and shown as "each month" on its card for the user to correct (B5, K5).** The schedule is asked before the cost is planned only when its category is commonly yearly or termly (school fees, courses, car insurance and licence, health insurance, travel, property fees, zakat), or its amount is above a quarter of monthly income, or the words named another schedule. A schedule word in the quote ("a year", "a month", "a week", and the Arabic equivalents) must agree with the stored schedule or the card is flagged (intake rule, document 10). A dated one-off cost needs no schedule check: its date is its schedule. Debt and circle payments with no schedule words keep the monthly assumption and the due day is asked |
| Yearly, quarterly or one-off bill | A known cost with a due date | Pace = (amount - saved - payout on its way) / months to the due date. The plan shows the catch-up pace and the pace afterwards. A yearly or one-off **commitment to people** (zakat, support) stays a commitment (B2); it is not demoted to a goal or to a known cost |
| Debt | balance, required payment, standing, effective rate | "X a month, N left" gives a balance of X x N, computed here. **A flat rate is converted from the quoted rate and term to an effective yearly rate (B4, D27); the rate is never derived from the balance and the payments left.** If the stated balance and payment do not fit the quoted rate, the quoted rate is used and the balance is asked (CHANGES.md, 13). Standing: `legal` (signed cheques or a trust receipt), `priority` (loss of home, transport or a service), `standard`, `relational` (family and friends). **A one-off debt payment keeps its standing and stays in the debt list (B3).** A relational debt with an agreed schedule is a required payment; one with only an expected date is funded ahead of goals and flagged if late. A payment with no balance is still reserved. A required payment is capped at the balance. A credit card may carry a balance and a limit entered at setup (B11) |
| Savings circle | A commitment and a dated payout | Before the payout is collected it is a commitment; after, it is a debt to the members. Only payouts on or after today count. An ended circle is not funded |
| Goal | target, saved, months | Projected with the snapshot's inflation **range** (D28) only when the user asks and the goal is priced in the planning currency; the plan shows the low, base and high dates, never one precise figure. A deadline in the past raises a question |
| Accounts | opening cash, reserve | Spending and cash accounts open the ledger. Savings accounts are the reserve. Money already set aside for a goal or a cost is taken out of whichever account holds it; with no account named it comes out of the reserve and a question is raised |
| Locked saving | A dated release | **A saving that cannot be reached before a date (a certificate) is not counted as reserve until that date (B8).** It enters the ledger as an inflow on its maturity date (B11 gives the profile the date) and is listed under money that frees up later |

### 4.1 Reserve targets

The starter is `starterWeeksWithCostlyDebt` (1) week of needs and required payments while any costly debt exists and `starterWeeks` (3) otherwise. The fuller target is the monthly figure of needs and required payments, **including the ongoing pace of essential known costs (B1)**, times a number of months built from stated reasons, or the user's own figure. The review shows it as a convention. "Needs and required payments" is defined in section 4.2.

### 4.2 Places the specification left undecided (B13)

The specification was silent on nineteen points. The independent recalculation (`validation/results/RECALC.md`) showed that eleven differing quantities came from two of them (which must-pays the reserve counts; how a flat rate is converted). **These points were decided during implementation and are listed in `simulation/CHANGES.md`; where this table and that file differ, the file governs.** The numbers below are that file's own numbers D1 to D19, not the numbers in `DECISIONS.md`. The owner may change any of them.

| CHANGES.md # | Point | Decision | Why |
|---|---|---|---|
| D1 | The same fact held twice | Before any write, a record of the same kind with labels at least 80% alike, amounts within 10%, or overlapping slow-to-typical ranges raises "same as this one?" (update, keep, add). Bills and known costs are one pool; a card balance is checked against debts | K4. The overlap rule catches a day worker's best 3,000 and slow 1,000 against a tapped 2,100 |
| D2 | Default version and where lifestyle sits | Default is "with the trims you chose". Lifestyle sits right after what must be paid in all three versions; the versions differ only by trims | A3, K1 |
| D3 | Spending with no schedule | Taken as each month and shown for correction, unless commonly yearly or termly, above a quarter of monthly income, or contradicted by the words: then held and asked | K5 |
| D4 | Income with cadence `irregular` | A typical month; its schedule must be in the words or a tap, and month words ("in a slow month") agree with it | B5 |
| D5 | `low` on a yearly income | In the income's own cadence, then divided by twelve | Consistent with the stated amount |
| D6 | Months to a due date | Calendar months, less one if the day has not come, at least one | Shared by both calculators |
| D7 | A yearly commitment such as zakat | In the owed list at its steady pace (amount times its frequency); what the date needs on top is a catch-up after lifestyle | B2, B6 |
| D8 | Which must-pays the reserve counts | Needs, scheduled debt payments, circle contributions and monthly commitments to people; not one-off payments. The fuller target adds the ongoing pace of essential yearly costs | A one-off is not an ongoing cost; support and zakat continue in a shock |
| D9 | Fuller gap and the starter | Target less the larger of the reserve and the starter, over the horizon | The starter is built first on its own pace, so it is not counted twice |
| D10 | A debt paid in one sum | A debt with its standing, in the owed list at its amount over at least twelve months; the rest is a catch-up; the ledger pays it whole on its date | B3, B6 |
| D11 | A goal with no deadline | Gets money only after dated goals, and its date is asked | An undated wish cannot outrank a dated one |
| D12 | A card with no known rate | Costly; no rate invented; no extra sized until the rate is known; the rate is asked | An extra cannot be sized without a rate |
| D13 | Flat to effective rate | From the quoted flat rate over the payments left (the original term when given). If the stated balance and payment do not fit the rate, the quoted rate is used and the balance is asked | B4 |
| D14 | Yearly to monthly rate, and what is compared | Nominal yearly rate on the reducing balance (monthly rate times twelve) against the saving rate as quoted, both nominal | Both are quoted that way in Egypt |
| D15 | Goal order | Pass 1 by priority protects what each goal must get now; pass 2 by deadline | Follows section 2, claim 2 |
| D16 | Rounding of paces | Up, to the minor unit | Never a piastre short on the date |
| D17 | Variable basis from the rounded or exact month | From the rounded typical month | At most one minor unit |
| D18 | Which debts take extra | Costly reducing-balance debts only. Instalment plans and flat-rate loans follow their contracts; family debts are never costly | Early-settlement terms are not modelled |
| D19 | Provenance per record or per field | Per record: the latest source wins and the first words the user said are kept | Full per-field provenance is a stage-B schema change |

**Other choices made while implementing** (CHANGES.md, "Other choices"; the first and second are now rulings K8 and K5):

1. Seasonal income is planned on its average month (K8).
2. Debt and circle payments with no schedule words keep the monthly assumption with the due day asked; a dated one-off cost is exempt from the schedule check (K5).
3. A tapped answer to a question that names its period ("in a month") carries that schedule, so it is not held.
4. K2's "whatever the missing answer turns out to be" is computed as an upside: a held-out income, or an income on an open "same as" card, is taken at its amount every week; the gap between a fallback and a typical month is added; so is any line an open answer could remove. A shortfall larger than that upside is `shortfall`; otherwise `needs_info`.
5. An owed list of one item needs no ranking. A partial ranking pays the ranked items in order and holds the rest.
6. "Same as this one?" has three answers: update it, keep what I have, add it. A choice that creates a record is checked again; a question about one record can remove it ("already counted").
7. Gold: a 21-karat value uses the local 21-karat price; the dealer's two sides were not found, so one price is used and labelled. Exchange: income at the bank buy rate and payments at the sell rate, when the planning currency is the pound.

## 5. Step 2: the ladder

Fixed order. Every sharing rule is by amount or balance, never by record name. Lifestyle is funded in full and the engine chooses no order among everything owed after needs and essential known costs (K3).

| Step | Funds | When short |
|---|---|---|
| 1 Needs | Home, utilities, food and the household allowance, medication and medical, children and school, transport, basic communications: in full | By survival rank; lines of equal rank share in proportion |
| 2 Essential known costs | The pace of each essential dated cost (school fees, licence, insurance) | Earliest due first |
| 3 Everything else that is owed (K3) | **One list:** debts of every standing, a savings circle already collected, savings-circle contributions, committed support, zakat | **See "When money is short" below.** When income covers steps 1 to 3 they are all funded in full and their order does not matter |
| 4 Lifestyle | **All of it, in full (D24)** | Nothing below this step is funded |

Then, in the order the pace chosen sets:

| Step | Funds | Pace |
|---|---|---|
| Starter reserve | Gap to the starter target | Over `starterFundMonths` |
| Costly debt | Extra on debts that are costly (section 5.4), on any debt whose payment does not cover its interest, and on a card whose rate is unknown | An amortising payment that clears it in `costlyDebtMonths`, less the minimum; one debt at a time |
| Fuller reserve | Gap to the fuller target | Over the user's horizon |
| Goals and flexible debts | Family and friend debts with no agreed schedule come first here, at the pace of the date the user said they are expected, and are flagged late if the plan cannot keep it. Then goals: section 2, claim 2 | By deadline, protecting priority |
| Long term | What the user already puts into investing or retirement | As stated |

The engine recommends no investing amount. A "no interest" preference (ruling in document 18, part 3) removes rate-based comparisons and interest wording; the owed list is then ordered only by the user's own ranking.

### 5.1 Suggested trims (D24)

"Recommended" trims nothing by itself. For each step of the second table that is not fully funded or reached late, the plan shows what it still needs. It then offers **named trims**: a reduction of one lifestyle line by a stated amount, with the effect computed by re-running the roll-forward ("trim eating out by 600 and the starter reserve is reached in March"). The user accepts a trim one at a time; an accepted trim is stored as the user's own planned amount for that line and the plan re-runs. A declined trim is remembered for the plan and not offered again. The engine never lowers a need, and never lowers a user's actual bill (S8).

**The three versions of the month (K1)** are: **as you live now** (no trims); **with the trims you chose** (the trims the user has accepted); and **if you accepted every suggested trim**. A suggested trim is computed from what a step still needs, largest effect first, and each says what it buys and by when. They replace "as you live now, recommended, ambitious" (D5, amended).

### 5.2 When money is short (D26)

1. Needs are funded first, by survival rank, then essential known costs, earliest due first (K3).
2. Everything else that is owed (debts of every standing, savings-circle contributions, committed support, zakat) is **one list**. The engine **chooses no order within it**. The money left is shown **undistributed** until the user ranks that list. Items with legal risk (standing `legal`: signed cheques or a trust receipt) are flagged and **shown first as a suggestion, never applied without the user**.
3. Once the user has ranked the list, the money left is applied down their ranking, and the plan names the first payment not met in full. The plan stays a `shortfall` plan throughout (section 5.3); it lists the unranked list as something missing.
4. When the money covers everything on the list, order does not matter and no ranking is asked.
5. **A dated payment that carries legal risk (K6).** Its whole set-aside is in the owed list, so it is funded before lifestyle and has no catch-up after lifestyle. If the owed list cannot fund it, the status is `shortfall`; the plan does not fund lifestyle while a legal-risk dated payment falls short. (Any other dated cost keeps its steady pace in the owed list and its catch-up after lifestyle, section 5.3.)
6. The wording, the flag and the ranking screen must be reviewed by someone with Egyptian debt expertise before they ship (O7). Until then they are for testers only.

### 5.3 Status

A plan has one status, chosen in this order (K2): `shortfall` (what must be paid is more than the income, whatever a missing answer turns out to be), then `needs_info` (the plan may or may not be covered until an answer is given, including the varying-income fallback of section 4), then `timing_gap` (the month adds up but cash runs out on a date), then `ok`. A shortfall plan still lists what is missing, including an unranked list in section 5.2. Only `ok` may be described as "everything is covered".

**The month is judged on what the month must pay (B6).** A known cost that falls due once does not make the month a shortfall by itself: the catch-up part of its pace is not counted in the month's shortfall test. The bill is judged in the dated ledger, where the result is "cash runs short on [date]" and the status is `timing_gap`.

### 5.4 Is a debt costly? (D27)

A debt is costly when its effective yearly rate is above the **comparison rate**, in this order of preference:

1. the rate the user says their own savings earn;
2. else a verified liquid saving rate in the snapshot (none is verified yet);
3. else the term rate (a three-year certificate), and the plan says so on screen.

A flat rate is converted to an effective yearly rate from the quoted rate and term before any comparison (B4). The unknown-rate card rule and the rule for a payment that does not cover its interest are unchanged.

### 5.5 The owed list in shortfall

See section 5.2. Nothing on the owed list is ranked by the engine.

## 6. Step 3: the dated ledger

Runs over `horizonDays` plus a look-ahead so that bills just past the window are still provided for.

- Income on its pay dates. Must-pays on their due dates: dated bills, required debt payments, commitments, and known costs. Everyday spending spread per day. A due day nobody gave is assumed to be the 1st, flagged, and asked.
- **Required items are paid in full in the ledger whether or not the plan could fund them (B7).** A plan with no income therefore shows the date the money runs out.
- Transfers (reserve, goals, extra debt) are planned in proportion to time and made only from cash that is not needed.

1. **Backward pass.** `required[i] = must-pays and daily spending in period i + max(0, required[i+1] - income[i+1])`.
2. **Forward pass.** After each pay, transfer only what is above `required[i]`; defer the rest and report it.
3. If cash goes below zero the ledger names the date, the status becomes `timing_gap` (or `shortfall` where the month itself does not add up), and the readiness level is capped.

Locked savings enter on their release date (section 4). Output per period: income, what is due and when, the daily amount, what to move to savings and goals, what was deferred, how much to hold for bills after the next pay.

## 7. Step 4: outlooks

All dates come from the roll-forward (section 2, claim 2).

| Outlook | Content |
|---|---|
| Debts | Month each debt clears and interest paid, for the chosen order, for minimums only, and for both orders. A flat-rate loan follows its contract. A debt whose payment does not cover its interest is said to never clear. A card with no known rate says interest is not included |
| Goals | Date reached, with the inflation range (low, base, high); on time or late. For a late or unfunded goal: the earliest date on this plan, and the date if it were put first, with which other goals slip |
| Reserve | Weeks covered now; date the starter and the fuller target are reached |
| Known costs | Whether the money will be there on the due date; how much of the pace is first-year catch-up |
| Freed money | When an instalment plan, a savings circle or a locked saving ends or matures, and what that releases |
| Sensitivity | The engine re-run with income lower, gold dearer, a foreign income currency weaker, inflation at the top of its range |

## 8. Step 5: readiness

No accuracy score.

- **Checklist** per part of the picture: confirmed, estimated, a question left, needed, nothing here.
- **Money by evidence**, four classes: **observed** (matched to real transactions over several cycles), **confirmed** (the user accepted an explicit figure), **stated** (approximate, implied, or carried from before), **estimated** (a calculator or table). "Confirmed" means the user said so; it does not mean true. People underestimate their own variable spending (research 02).
- **Estimates** with source, date and calculation. **Market data** with the age of every field used, and the snapshot id.
- **Exposure**: income in another currency; anything owed in gold.
- **Feasibility** in four parts (day to day, absorbing a shock, goals, room to choose), reported apart.
- **Level**, named for what it is:

| Level | Label | Needs |
|---|---|---|
| `needs_clarification` | Not enough yet | No income |
| `indicative` | A first sketch | Income known |
| `usable` | Most of your money is in the picture | No critical question; no dropped value; no timing gap; core parts closed; at least `usableShare` of outgoings confirmed; planned outgoings at least `unexplainedShare` of income |
| `detailed` | Checked against your real spending | All of the above, every part closed, no estimate, no unknown card or loan rate, no assumed due day, no stale market value, **and observed data** |

The top level cannot be reached without transaction history, and a plan that leaves most of the income unexplained stays a first sketch and says why. A first sketch that shows money left over to a household that is short can still mislead (document 19 section 8); the status line, not only the level, carries that.

## 9. Step 6: what to ask next

A question exists only while its answer is missing and its condition holds (document 07). Order: gaps the plan cannot be right without; then the money the answer could move, where a question that unlocks others carries their weight; then id. Ordering weights are in the policy file and never shown. After a description, the engine still asks about any ordinary cost nobody mentioned (transport, personal spending, small bills) (B10).

## 10. Policy

Everything below is in `simulation/engine/policy.js` with its basis.

| Parameter | Default | Basis | User can change |
|---|---|---|---|
| Ladder order and sharing rules | Section 5 | Practice (UK money advice), adapted; Egyptian practice unverified | Order of commitments to people; the ranking of their own debts |
| Survival ranks | Home and utilities, food and medication, children, transport, the rest | Product choice | No |
| `variableIncomeBasis` | 80% of typical, used only when neither transactions nor the user give a slow month; labelled; sets the plan to `needs_info` | Inherited from engine v2; owner decision D25 | By giving a slow month |
| `ladder` | needs, known, owed; lifestyle follows in full less accepted trims, then catch-up, starter, costly debt, full reserve, goals, long term | Practice; D24, K3 | The ranking of the owed list |
| `legalStandings` | `legal` only: flagged and suggested first when ranking, never applied | Practice, to verify with counsel (O7) | No |
| `suggestedTrimShare` | A suggested trim takes at most 25% of one lifestyle line; nothing is trimmed unless accepted | Product choice (D24) | The user accepts or declines each |
| `yearlyCategories` | School fees, courses, car insurance, car licence, health insurance, travel, property fees, zakat: schedule asked before planning | Product choice (K5) | No |
| `scheduleAskShare` | A quarter of monthly income: a cost above it with no schedule in the words is asked before it is planned | Product choice (K5) | No |
| `oneOffSpreadMonths` | 12: a one-off cost is judged against at least this many months of income; its date is judged in the ledger | Product choice (B6) | No |
| `heldIncomeMonthlyFactor` | 52/12: the most an income held out for its schedule could bring in a month, per stated amount (the upside in K2) | Product choice (K2) | No |
| `sameAmountBand`, `sameLabelLikeness` | 10% of the larger amount; labels at least 80% alike (a label wholly contained in the other counts as alike) | Product choices (K4) | No |
| `flatMismatchShare` | 5%: beyond this the stated payment and the quoted flat rate disagree and the balance is asked | Product choice (D13 in CHANGES.md) | No |
| `materialChange` | The notice appears when one of the user's own figures moves by at least 1% of the income the plan is built on, or the status changes (`DECISIONS.md` D35); the prototype applies the same rule | Product choice | No |
| `starterWeeks`, `starterWeeksWithCostlyDebt` | 3, 1 | Product choice informed by research 01 (a small buffer first; the cited figures are weeks of income in US data) | Yes |
| `starterFundMonths`, `reserveHorizonMonths`, `costlyDebtMonths` | 6, 24, 24 | Product choice (paces) | Yes |
| Reserve months | 3 plus stated reasons, cap 9 | Convention; no primary source found | Yes |
| Costly comparison rate | Order in section 5.4 | Owner decision D27 | By stating their own saving rate |
| `informalHorizonMonths` | 12 | Asked per debt | Yes |
| `levelShares`, `unexplainedShare` | `usable` 60% and `detailed` 85% of outgoings confirmed or observed; planned outgoings at least 50% of income | Product choice | No |
| `maxAgeDays` | Exchange rates and gold 1 day (K4, replacing 3 days); term and liquid saving rates 92; inflation 62 | Product choice | No |
| `feed` (K4) | Two sources within 1.5%; a move of more than 5% from the last snapshot is held; identical to the last digit over six fetches (`frozenRepeats`) is frozen; maximum age 24 hours for exchange rates and gold | Product choices | No |
| Inflation range | Low, base and high from the snapshot | D28 | No |
| Question-ordering weights | In the file | Product choice; ordering only | No |

The share of a need treated as essential (85% in the first version) is gone: needs are funded in full, and lifestyle is funded in full (D24). Engine v2's thirty-odd shares and caps are all removed. The policy file carries a basis for every number (R-40); each number added by the engine round is a product choice.

## 11. Invariants and tests

1. Funded lines plus free money equal income, exactly.
2. No line is funded above its ask or below zero.
3. In shortfall, nothing below required payments is funded and free money is zero; money left for debts is undistributed until the user ranks them.
4. A need is never cut unless income cannot cover the needs.
5. Money set aside for a purpose is never also counted as reserve or as spendable cash.
6. The ledger never moves more to savings than planned, and never from cash that is needed.
7. A second run, and a run with records in another order, or with answered-question ids in another order, give an identical plan and an identical hash.
8. As answers close the open questions, the level does not fall, unless the answer reveals a problem (a shortfall, a gap, a double count).
9. More of the same income never lowers a funded line by more than rounding, except among goals with competing dates, where money is given by deadline and one goal's share can fall as another becomes reachable. (The prototype's author found this cannot be stated more strongly; the test is scoped to profiles without competing dated goals.)
10. A gold debt keeps its grams and purity; its value follows the price exactly.
11. A value that cannot be converted is left out, reported, and caps the level.
12. A payout on its way is counted toward its purpose once, and only if it is still to come.
13. An extracted amount that is not readable in the user's own words is flagged, and a quote that is not in what the user said is rejected.
14. A tracked bill and an estimate for the same line never both count.
15. Every funded dated line has an event in the ledger within one cycle.
16. No value in a plan is `NaN`, infinite or negative where it cannot be.

Added by the validation (document 19) and the owner's adoption; each is also an acceptance test in `14-traceability-matrix.md`:

17. Something said twice is counted once: a wage entered at setup and mentioned again in a description is one income (A2, D23).
18. A cost with no schedule is never planned as monthly; a schedule word in the quote that disagrees with the stored schedule flags the card (B5).
19. A known cost due soon never turns a month that adds up into a shortfall by itself; it appears as a cash gap on its date (B6).
20. A plan with no income shows the date the money runs out (B7).
21. A saving locked until a date is not in the reserve before that date (B8).
22. A flat-rate loan's effective rate comes from the quoted rate and term (B4).
23. A one-off debt payment keeps its standing and stays in the debt list (B3); a yearly commitment stays a commitment (B2).
24. The reserve target includes the ongoing pace of essential yearly costs (B1).
25. The engine funds no lifestyle line below its amount and trims nothing without the user's acceptance (D24).
26. The engine chooses no order among everything owed after needs and essential known costs when money is short (D26, K3).
27. A feed value enters a snapshot only through the guards; an immutable snapshot is never edited; a plan keeps its snapshot id (D30, D31).
28. The set-aside for a dated payment that carries legal risk is funded before lifestyle; if it cannot be, the status is `shortfall` (K6).
29. A cost with no schedule in the user's words is shown as "each month" for correction, and is held and asked first only in the three cases of section 4 (K5).

Plus a regression test for every finding of the review and of the validation, and a seeded property test over random profiles. Independent acceptance, written by someone other than the engine's author, is the release gate (D33).

## 12. Known limits

- **Egyptian debt practice is unverified.** Standing, the legal weight of cheques and trust receipts, hardship arrangements, flat-rate quoting and early-settlement pricing all need local expertise before the shortfall mode ships (DECISIONS O7).
- **No verified liquid saving rate** in the snapshot; unless the user states their own saving rate, the costly-debt comparison uses the term rate and says so. That understates how many debts are costly.
- Gross-to-net pay is not calculated; take-home pay is asked.
- Recurring bills are not inflated over the reserve and goal horizons; reserves earn nothing in the model. Both are stated on screen.
- Lunar-calendar costs (Ramadan, the two Eids, zakat's year) are entered as dates; they drift about eleven days a year against the calendar and the app must re-date them.
- A partner's share of a shared cost is a per-line field the prototype does not have.
- No minimum cash cushion: a weekly earner's plan can run cash to zero the day before pay. An owner decision; one parameter.
- Early settlement of instalment plans with fees is not modelled.
- Arabic output is a copy table, not engine work: a draft exists for the interface and questions; legal-risk, consent and disclaimer texts are held for review (D37, O5, O7; section 14.8).
- Two things the review found that are not addressed: inflating the reserve target over its own horizon; the reserve target rising when a small varying income is added (`simulation/CHANGES.md`).
- O8 was checked at source on 2026-12-01 (DECISIONS O8; `09`): the IMF monthly series is readable; the local gold price is the app's one price, with no buy and sell and a daily job against a six-hour staleness rule. The approver and the Arabic writer are still to be named.
- **Rows the prototype marks as not finished** (`simulation/CHANGES.md`): A2 is partly done (two records split from one sentence in the same message are not caught when the amount arrives later in an answer: a targeted answer is not rechecked); A11 is partly done (the snapshot cut takes approvals with old value, source and link, but there is no approval queue); A12 and A13 are outside the engine (the release gate and the lawyer); B10 does not cover one-off events nobody mentions (a birth, a medical test).
- **The shared-range table is empty (K7).** The prototype holds one unverified range, so the "looks low" question never appears until a range is verified.
- **The schedule rule is safe but asks a lot.** After K5, seven of eight saved validation runs still end at `needs_info`, stopped by "same as this one?" cards and large or yearly costs. A single "are these all monthly?" card for the held lines would ask less (CHANGES.md); it is not built.

## 13. Pseudocode

Language-neutral. `money` values are integer minor units. `round_up(x)` rounds up to the next minor unit. A name followed by `?` is a yes-or-no test. Loops, never a power function.

### 13.1 Normalise

```
function normalise(profile, snapshot, policy, asOf):
    out = empty plan input
    for each record r in profile (sorted by id, so order never matters):
        problem = validate(r)                    # finite, non-negative, real date, schedule complete
        if problem:
            out.excluded.add(r, problem)
            out.questions.add(question_for(problem, r), critical = true)
            continue
        if r.currency != planning currency:
            rate = snapshot.rate(r.currency)
            if rate is missing:
                out.excluded.add(r, "no rate"); out.cap_level = true; continue
            r = convert(r, rate)                 # keep orig and via beside the converted value
        if r is income:        out.income.add(income_basis(r))
        else if r is spend:    out.spend.add(classify(r))              # need | commitment | lifestyle
        else if r is debt:     out.debts.add(debt_record(r))           # 13.5
        else if r is dated_cost: out.known_costs.add(known_cost(r))    # 13.4
        else if r is account:  out.accounts.add(account(r))            # 13.3
        else if r is goal:     out.goals.add(goal(r))
    return out

function income_basis(src):
    if src.stability == fixed:        return src.typical
    if src.stability == seasonal:     return average over the twelve months of src.month_amount   # K8; the ledger pays each month its own amount
    low = lowest month seen in transactions for src
    if low exists:                    return low
    if src.slow_month exists:         return src.slow_month
    out.status_needs_info = true
    return round_once(src.typical * policy.variable_income_fallback)   # labelled "assumption"

function cadence_of(cost):
    if cost.schedule is missing:                                         # K5
        if cost.category in policy.yearly_categories or cost.amount > policy.schedule_ask_share * monthly_income:
            ask schedule; return unknown                                 # held until answered
        flag "each month" for the user to correct; return monthly
    if cost.quote has a schedule word and word != cost.schedule: flag card
    return cost.schedule
```

### 13.2 Matching a new fact to existing records (D23)

```
function match(new_fact, held_records):
    candidates = []
    for each h in held_records where h.kind == new_fact.kind:
        label_similar  = label_likeness(h.label, new_fact.label) >= 0.80     # normalised text, either language (K4)
        amount_similar = h.amount != null and new_fact.amount != null
                         and abs(h.amount - new_fact.amount) <= 0.10 * h.amount   # K4
        if label_similar or amount_similar:
            candidates.add(h)
    if new_fact.answers_a_question_about(record R):  return UPDATE(R)       # guided answer
    if candidates is empty:                          return NEW(new_fact)
    if user already said "same one" for (new_fact, h): return UPDATE(h)
    return CARD("same as this one?", options = candidates + ["a different one"])   # never write silently
```

Nothing is written until the user decides. The 80% label likeness and the 10% amount tolerance are policy values (K4), tested on the validation set; the rule's purpose is that the same wage entered twice can never be counted twice. Duplicate-free writing is stage B's exit gate.

### 13.3 The ladder fill

```
function ladder(n, income_pool, scenario):
    pool = income_pool
    for step in [needs, essential_known_costs, owed_list, lifestyle]:   # lifestyle in full (D24); owed_list is one list (K3)
        ask = sum of asks in step
        if pool >= ask:  fund every line in full; pool -= ask
        else if step in [needs, essential_known_costs]:
            share_by_survival_rank_or_earliest_due(pool, step.lines); pool = 0; mark shortfall
        else:                                                           # owed list short (5.2)
            mark shortfall                                              # status stays shortfall (K2)
            flag legal-risk items and suggest them first (never applied)
            if user_ranking(step.lines) is missing:
                leave pool undistributed; add "unranked list" to what is missing
            else apply pool down the ranking; name the first payment not met
            pool = 0
    for step in [starter_reserve, costly_debt, fuller_reserve, goals_and_flexible, long_term]:
        give = min(pool, step.ask()); fund; pool -= give           # the versions differ only by accepted trims (K1)
    free = pool
    return funded lines, free
```

Invariant: funded lines plus free money equal income.

### 13.4 Suggested trims and pacing

```
function pace_dated_cost(cost, asOf):
    months = max(1, whole months from asOf to cost.due)
    need   = cost.amount - cost.saved - cost.payout_on_its_way          # never below 0
    catch_up = round_up(need / months)
    steady   = round_up(cost.amount / cost.months_in_cycle)
    if cost.legal_risk: steady = catch_up    # K6: the whole set-aside is a must-pay before lifestyle
    return { catch_up, steady }          # the plan shows both; only `steady` counts in the month's shortfall test

function pace_goal(goal, asOf, inflation_range):
    for each rate in [low, base, high] (only if the user asked for indexing):
        target = grow(goal.target, rate, months_to(goal.deadline))      # loop, not power
    need = target - goal.saved
    return round_up(need / months_to(goal.deadline))                    # one pace per rate

function suggest_trims(plan):
    out = []
    for each step S in plan.unmet_or_late_steps:
        shortage = S.ask - S.funded
        for each lifestyle line L:
            amount = min(L.planned, shortage)
            effect = roll_forward(plan with L reduced by amount)        # re-run, compare dates
            if effect improves S: out.add({ line: L, by: amount, effect, buys: S, by_date: effect.date })
    sort out by size of effect, largest first (K1)
    return out            # offered one by one; the engine applies none itself

function three_versions(plan):                                           # K1
    return [ plan as it is (no trims),
             roll_forward(plan with the user's accepted trims),
             roll_forward(plan with every suggested trim accepted) ]
```

### 13.5 Debt handling, including the flat-rate conversion and the shortfall case

```
function debt_record(d):
    rec = { balance, payment, standing = d.standing, rate = effective_rate(d), cadence = d.cadence }
    if d.cadence == once: rec.must_pay_on = d.due_date              # keeps standing and stays in the list (B3)
    if d.says_payments_left: rec.balance = d.payment * d.payments_left     # computed here, not by the model
    rec.payment = min(rec.payment, rec.balance)
    return rec

function effective_rate(d):
    if d.rate_type == flat:
        n = d.term_months
        pay = (d.principal + d.principal * d.flat_rate * n / 12) / n        # quoted rate and term (B4)
        i = solve_monthly_rate(principal = d.principal, payment = pay, n = n)   # bisection on a loop
        return yearly_from_monthly(i)                                   # product of twelve factors
    if d.rate_type == reducing: return d.rate
    return unknown                                                      # asked; card unknown = costly

function contradicts(d):        # quoted flat rate, balance and payments left cannot all hold
    return abs(expected_payment_from(d.balance, d.flat_rate, d.term) - d.payment) > tolerance
    # when true, ask; never pick silently

function is_costly(d, snapshot, profile):
    compare = profile.own_saving_rate ?? snapshot.liquid_rate ?? snapshot.term_rate   # D27
    if d.rate == unknown and d.kind == card: return true
    if d.payment <= monthly_interest(d):     return true
    return d.rate > compare

function owed_when_short(pool, owed_list, user_rank):                    # K3: debts, circle contributions, support, zakat
    flagged_first = items with standing legal, listed first as a suggestion only
    if user_rank is missing: return { undistributed: pool, suggestion: flagged_first, status: shortfall, missing: "ranking" }
    for d in user_rank order: pay = min(pool, d.payment); pool -= pay
    return { first_unmet: first d not paid in full, status: shortfall }
```

### 13.6 The dated ledger: backward and forward passes

```
function ledger(periods, must_pays, daily, transfers, opening_cash):
    # required items are paid in full whether or not the plan funded them (B7)
    for i from last period down to first:
        required[i] = must_pays[i] + daily[i] + max(0, required[i+1] - income[i+1])
    cash = opening_cash
    for i from first period to last:
        cash += income[i] + releases[i]                                 # releases: locked savings, payouts
        cash -= must_pays[i] + daily[i]
        if cash < 0 and first_gap is unset: first_gap = date of i      # "cash runs short on [date]"
        spare = max(0, cash - required_after[i])
        move = min(transfers[i], spare); cash -= move
        deferred[i] = transfers[i] - move
    return { first_gap, deferred, hold_for_bills = required }
```

### 13.7 Month-by-month roll-forward

```
function roll_forward(plan, months = 36):
    state = starting balances (debts, reserve, goals, known costs, locked savings)
    for m in 1..months:
        apply scheduled changes to asks: instalment ends, circle pays out, locked saving matures
        funded = ladder(state.asks, income_for_month(m), plan.scenario)       # same fill as 13.3
        update balances; record the month each goal, debt, reserve target and cost is reached
        if an ask changed because something ended: re-order goals by deadline,
            protecting any higher-priority goal that would otherwise become unreachable
    return dates, interest paid, "never clears" flags
```

### 13.8 Readiness level

```
function readiness(plan):
    if no income:                                       return needs_clarification
    level = indicative
    if no critical question and no dropped value and plan.status != timing_gap
       and core parts closed and confirmed_share >= usable_share
       and planned_outgoings >= unexplained_share * income:   level = usable
    if level == usable and every part closed and no estimate and no unknown rate
       and no assumed due day and no stale market value and has_observed_data:  level = detailed
    if plan.cap_level: level = min(level, policy.cap_level)       # a dropped value or a timing gap caps the level
    return level
```

### 13.9 Input hash

```
function input_hash(inputs):
    canonical = sort every list by id; sort answered-question ids; fixed key order; integers only
    return hash(canonical + engine_version + policy_version + snapshot_id)
```

### 13.10 Snapshot guard and daily cut

```
function admit(feed, last_snapshot, now, policy):
    a, b = value from source A, value from source B
    if abs(a - b) > 0.015 * a:                                return KEEP_LAST("disagree")   # K4: 1.5%
    if abs(a - last_snapshot[feed]) > 0.05 * last_snapshot[feed]: return KEEP_LAST("jump")   # K4: 5%
    if identical_to_last_digit over 6 fetches:                return KEEP_LAST("frozen")     # K4: six
    if now - fetched_at(a) > 24 hours:                        return KEEP_LAST("old")        # K4: rates and gold
    return ACCEPT(a)
# KEEP_LAST keeps the last good value with its true date, labels it stale, and raises an alert.

function cut_snapshot(today, accepted_values, approved_changes, last):
    if approved_changes or today != last.cut_date:    write a new immutable snapshot with a new id
    else:                                             return last
    # a snapshot is never edited; a plan keeps its snapshot id (D31)
```

## 14. Added after the engine rounds 6 to 12 (D36 to D40)

Short statements of what the specification now includes; the field shapes are in `simulation/PLAN_SHAPE.md` and the round-by-round record, with the test that failed first, is in `simulation/CHANGES.md`. Where this section and CHANGES.md differ, CHANGES.md governs.

### 14.1 Any plan currency, per-currency decimals

The plan currency is any currency the snapshot holds a two-source rate for (141 are held, `09`); money already in the plan currency needs no rate, and money in a currency with no held rate is left out and reported (warning `no_conversion`), never added at face value. Minor units follow ISO 4217 (2 for most, 0 for JPY-like, 3 for KWD, BHD, OMR, JOD, TND); no money constant is absolute any more. Display digits are a separate, fixed-at-ingest choice: the currency's own decimals when one unit is worth at least half a US dollar at the held rate, else whole units; the plan's own figures are never rounded. Rates are kept to 6 decimals. Tests: CUR-1, CUR-NORATE, CUR-SAME, CUR-DEC, DISPLAY, LIST-CUR.

### 14.2 Country packs and "no local prices held" (D38)

Residence country and plan currency are separate inputs. A pack (`data/countries.js`) holds each value with source, date and status; only approved values are used. Egypt is approved. Saudi Arabia is approved for inflation (low 1.7, base 1.8, high 1.9 percent, August to October 2026) and the Friday and Saturday weekend, and its saving rates and gold are `not_held`; the plan says which items are held (`n.market.items[]`). Every other country runs as "no local prices held" (warning `no_local_prices`): the person's own numbers and held exchange rates only, no inflation range, no saving-rate comparison (the costly-debt threshold has basis `none` unless the person gives their own rate), no local gold price and no cheque or trust-receipt wording. Egyptian defaults (transport and yearly-cost examples, cheque questions, zakat as commonly yearly, the savings-circle question, the 21-karat price) now come from the pack. The weekend is held but moves no date. Tests: CTRY-LEAK, CUR-RESIDENTS, DATA-SA, RATES-HELD.

### 14.3 Varying income: the usual month and the lean month (D39)

The plan and any shortfall are sized on the usual month (typical figure; a seasonal income at its year's average). The lean month is a second figure: the lowest household month when every varying income has month figures; otherwise one question, "Do your slow months usually come at the same time?" (yes or not sure, and until asked: all slow at once; no: the usual month less the single biggest drop). The plan may say "covered" only when needs and essential known costs are also paid in the lean month; otherwise it is `timing_gap`, "covered in a usual month; in a slow month you would be short by Y on what you need", with a hold-back amount only when the usual month has room (`policy.leanHoldBackMonths`, six). With no slow figure the labelled 80% fallback stays and the status is `needs_info`. This replaces section 4's "lowest month seen" basis for varying income. Tests: D39-1 to D39-7.

### 14.4 Credit cards as a way to pay (D40)

A card is a way to pay as well as a balance owed. A cost with `paidBy` stays spending in its category for the month but is not cash on its own day; it lowers the available limit (limit minus balance) and raises what is owed. A person who pays in full pays last statement's spending on the due day, with no interest; a person who carries a balance pays the stated payment and the projection adds new card spending and interest; "not sure" is treated as carrying and keeps `card.inFull` a critical question. A card with no due day is paid on the 28th and marked assumed. Nothing is counted twice: a year's cash out equals spending plus interest minus the change in balance, an invariant over every person and random profile. Removing a card clears `paidBy` on its costs (warning `paid_by_cleared`) and asks what happens to what it carried; a debt naming a missing card is kept as a plain debt (warning `card_missing`). Questions: `card.inFull`, `card.costs`, `card.due`, `card:removed`; topics `card:<id>`, `paidby:<lineId>`. Tests: D40-4 to D40-9, N5-1.

### 14.5 Several dated payments of one cost

A known cost may hold several dated payments a year (`irregular[].payments`); each is planned and set aside for by its own date and the year is their sum. The question `payments:<id>` asks whether an amount is the whole year or one payment of several, with the count and months; "another payment of ..." adds a dated payment to the one record, not a second record. Test: N4-4 (and N6-1 for the option's category).

### 14.6 The honest headline

`verdict.covered` means what must be paid is covered (null while a critical question is open). `verdict.fits` answers "does this month fit as the person lives": false when the shortfall, the slow-month short or `livingShort` is above zero, null while a needed answer is open and nothing is short, else true. `verdict.lean` carries the slow-month sentence. `verdict.livingShort` is the lifestyle as lived that the "as you live now" month cannot fund, with `livingText` shown when the plan is not a shortfall. Test: N6-3.

### 14.7 Re-reading edited words (D36)

No model is called from the page. After an edit, `reread` checks every card against the new words and reports it as unchanged, amount changed (offer to update, never applied) or words gone (keep, change or remove). A number in a new sentence becomes a card with no category that the person names; a category is suggested only when its name is in the sentence; a sentence with no number is listed as not read. Nothing saved changes without a tap. Test: REREAD.

### 14.8 Explanations from the plan

`explain(plan, profile, topic)` builds each paragraph from the plan's own trace and lists every figure with the plan path it was read from (a number guard). Every engine string has a key and parameters; the engine takes no locale and the plan is identical in both languages (D37). No sentence shows null, undefined, NaN or a raw category key (tests EXPLAIN, KEYS, NULLTEXT, `rawKeys`). Answers that match no open question are kept in `plan.notApplied` and shown, not dropped (N5-2).
