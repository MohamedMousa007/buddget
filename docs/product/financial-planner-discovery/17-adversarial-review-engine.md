# 17. Adversarial review of the planning engine

Reviewer brief: independent review of document 08 and the prototype in `simulation/` before the product team builds it. The owner's settled items S1 to S9 are taken as given. The lead's proposals (D1 to D11) and hypotheses (H1 to H6) are challenged.

Material reviewed: `DECISIONS.md`, `08-planning-engine.md`, every file in `simulation/engine/`, `simulation/intake/resolve.js`, `simulation/data/`, `simulation/check.mjs` and `research/01-financial-planning.md`. `normalize.js` and `questions.js` changed during the review (11:22, adding a `missing_value` warning and a `debt.balance` question). Every probe below was run against that later version.

Reproduction: run `node simulation/review/probes.mjs`, `probes2.mjs`, `probes3.mjs` and `probes4.mjs` from the discovery folder. Probes are cited as P1 to P22 (first file), Q1 to Q11 (second file), P3b (third file) and P4a/P4b (fourth file). A finding marked "argued" rests on reading the code, on reasoning, or on the reviewer's recall, not on a run. Documents 04, 06, 07, 09, 10, 11 and 14 appeared in the folder during the review and were not read.

---

## Summary (one page)

**Overall verdict: build after the listed changes.** The architecture is right for this product: a pure deterministic function, integer money, original units kept, a priority waterfall that explains every number, and a dated ledger. Seven defects must be fixed before the spec is approved, because each one produces a plan that is wrong in money while the plan says it is fine. The spec's two strongest claims, "the waterfall is the exact solution" and "the backward and forward passes are exact", are true only of a narrower model than the one households face. The spec should state them that way.

**Five findings that most threaten financial correctness**

1. **Known costs never leave cash on their due date** (R-01). Yearly and dated costs are modelled as transfers to a pot, never as outflows. Probe P4a: salary of 40,000 on the 27th, opening cash 8,000, rent 6,000, school fees of 15,000 due on 20 December. The plan reports mode `ok`, the fees fully funded, `shortAtDue` 0, no gap and level `detailed`. In fact only 1,500 is in hand on the 20th, because no pay arrives before the 27th and the transfer is planned on the pay date.
2. **The shortfall order is harmful** (R-07). In shortfall the engine fully funds zakat (500) and family support (800), and gives the gam'eya 925 of 1,000, while a priority instalment (repossession risk), a bank loan and a card all get 0 (P17). In the base Youssef plan, the family of four's groceries are cut to 5,100 of 6,000 while the card is paid 480. Two priority debts are ordered by their id strings, so `a.car` gets 4,000 and `b.home` gets 1,000.
3. **Debt arithmetic understates cost** (R-08, R-09, R-10). The 24-month costly-debt pace ignores interest: a 36% card at that pace clears in 44 months, and a 40% card in 50 (P2). An 18% flat loan, about 30.6% effective, is classed as "not costly", and its projected interest is 24,058 against a contractual 54,008 (Q3). A loan whose payment does not cover its interest is reported as "never clears", yet 18,788 of free money stays unused, the mode is `ok` and the level is `detailed` (Q2).
4. **Money is counted twice** (R-12, R-13, R-14). Karim's household allowance covers groceries; if a groceries line is also entered, the engine funds both, which tips him into shortfall (P18). A goal's "already saved" money with no `heldIn` is also counted in full in the reserve: Nour's reserve doubles from 50,000 to 100,000. A gam'eya payout already collected in October still pays next September's school fees (Q8).
5. **Fixed monthly paces misreport goal feasibility** (R-15). In P14 an earliest-deadline schedule meets both goals, while the waterfall misses goal B. Nour's three goals all show "no date" (P15), although the 6,000-a-month insurance pace ends in February.

**Five findings that most threaten trust**

1. **"Detailed" can be reached with a plan that is materially wrong** (R-01, R-02, R-18, R-19). With the USD rate missing, Salma loses 38,087 of 44,087 income and is still `detailed` (P4). A NaN plan is `detailed` (P3). Income plus nine one-tap "none" answers and one confirmed 70 EGP line is `detailed` (P6). Every accepted card, including "about 40,000" (`certainty: approximate`), is stored as `confirmed`, so the `stated` class is 0 for every persona (P6).
2. **The intake overwrites records** (R-05). The match key for spending is the category, and for debts it is creditor plus kind (the natural key D2 proposes). "I give my sister 1,000" is proposed as an update to the 3,000 support to the mother. Accepting it replaces the mother's line; rejecting it loses the sister's. A second loan from the same bank becomes "Personal loan 40,000" carrying the car loan's 3,000 payment (P19, P4b). One record is lost either way, in the single source of truth (S1).
3. **The extraction guard is easy to bypass** (R-06). P19 found 12 bypasses and 4 false alarms. The regex `k\b` matches "bank" and "week", so 50 becomes 50,000 and 3 becomes 3,000 unflagged. "7 thousand" stored as 7 passes. The quote is never checked against what the user said. Only `amt` fields are checked; `remaining`, `apr`, purity, dates and currency are not (P19).
4. **The silent drops are on the input boundary** (R-03, R-04). A weekly line with no anchor counts 4,333 a month in the allocation but never leaves cash in the ledger. A one-off ("once") bill disappears. Annual, quarterly or semimonthly cadences missing a field crash the engine (P10). A negative debt payment adds 5,000 of spendable money (Q1).
5. **The input hash is not reproducible** (R-20, R-21). The same profile with records in another order gets a different `inputHash` (Q5); `check.mjs` compares only `.alloc`. A key holding `undefined` changes the hash. Goal indexing uses `**`, which the language standard lets each JavaScript engine round differently, so an iOS device and an Android device can disagree.

**Blockers:** R-01, R-02, R-03, R-04, R-05, R-06, R-07. The full defect table is at the end.

---

## A. Method: is the waterfall the exact solution?

**Verdict: holds for the single-period allocation as implemented, and that is close to circular. Wrong as a claim about the household's planning problem. "Compute alternatives as scenarios" is not implemented beyond one fixed reordering.**

### The model the code actually solves

Let J = (j1, ..., jm) be the ordered list of demands that `allocate()` builds. Each demand has a want w_j, set **before** allocation by rules in `normalize()` and `allocate()`: base, keep and rest shares; pace = ceil(remaining / months); the starter target over 6 months; the costly pace = ceil(balance / 24) - min. B is the income basis. The model is:

```
lexmax (x_j1, x_j2, ..., x_jm)
s.t.   sum_j x_j <= B,   0 <= x_j <= w_j
```

The one exception is the block of standard debts. There, if the block's wants exceed what is left, x_j = L * w_j / sum w (largest remainder). That is a tie rule picking one point from the degenerate optimum of "maximise the block total".

With a single resource constraint and one deviation variable per level, the greedy fill x_j = min(w_j, B - sum of earlier x) is the exact lexicographic optimum. So the claim is true, but only because every hard part sits in the wants, which are computed outside the model by level-payment rules. The optimisation is trivial; the modelling decisions carry the risk.

### Where the claim breaks inside the single period

- **Ties are chosen by id strings, which is the same defect the spec charges to LP solvers** (document 08, section 2, says "degenerate optima make results depend on the solver"). Essentials are ordered by rank, then id. Priority debts, gam'eya contributions and agreed family debts are ordered by id within their group. Probe P17: two priority debts of 4,000 each with 5,000 available gives `a.car` 4,000 and `b.home` 1,000. Renaming the records reverses the plan. The result does not depend on input order (the invariant tested), but it does depend on how records happen to be named.
- **Pro rata is weighted by the monthly minimum, not by the balance owed.** UK debt-advice practice shares among non-priority creditors by balance owed (the reviewer's recall; research 01 does not state the weighting). Weighting by minimum favours the creditor with the steepest schedule. Largest-remainder splitting is also not monotone in the total: P8 found 12 one-piastre decreases when the salary rose in 0.01 steps (phone 26,181 piastres becomes 26,180). The amount is trivial, but it falsifies invariant 9 as written.
- **Wants depend on income composition, so invariant 9 is false in substance** (P3b). Adding a 500 EGP variable side income raises the reserve target from 3 months to 5 (`reserveMonths()` adds 2 for "income varies"). The full-reserve pace doubles from 833 to 1,667, and the wedding goal falls from 4,167 to 3,733. The user earns more and is told to save less for the goal.
- **The costly step pools the wants of every costly debt into one target line.** That is defensible as "one debt at a time", but it is computed without interest (R-08).

### Where a solver, or simply a multi-period formulation, gives a different answer

1. **Several dated goals competing across months (reproduced).** P14: 5,500 a month is free. Goal A (priority 1) needs 60,000 in 12 months; goal B (priority 2) needs 4,000 in 2 months. The waterfall gives A its full 5,000 pace, so B gets 500 and is late. An earliest-deadline schedule pays B 2,000 for two months and A the rest: A reaches 62,000 and B 4,000, so both are met. The lexicographic optimum of the multi-period model meets A fully and B fully. The waterfall meets A fully and B partly, so it is **not** the exact solution of the lexicographic problem the household actually has.
2. **Known costs against goals (Nour, P15).** The car insurance pace (6,000) ends in February, the school-fee pace (20,000) could be back-loaded towards August, and the Umrah deadline is March. The outlook takes this month's funding as permanent, so all three goals show `date: null` (never). Argued, by hand from the plan's own figures: about 31,900 a month is left after essentials and protected lifestyle. That cannot reach the Umrah's 150,000 by March, but over eight and a half months it comes close to the insurance, servicing, holiday and school fees together (about 271,000 available against 277,000 due). "The holiday is nearly feasible" and "the holiday never happens" lead to different advice.
3. **Interest-bearing debt against saving (argued).** The engine pays a costly debt at its pace (balance / 24), then funds "rest of lifestyle", the reserve and goals. A cost-minimising formulation would send all surplus above the goal paces to the highest-rate debt, and would let a goal with a soft deadline slip when its implicit return is below the card rate. The waterfall can only express "this before that", never "this until the marginal cost equals that".
4. **Early settlement and either/or choices (argued).** Instalment plans are excluded from extra payments. There is no representation of early-settlement fees, Rule-of-78 rebates, or the choice of which of two plans to settle. These are genuine 0/1 choices.

### Are scenarios an adequate substitute?

Not as built. The three scenarios differ only in where `living_rest` sits, plus a swap of reserve and goals. None of them drops or delays a goal, pauses the reserve to clear a card, or settles an instalment early. The spec says MILP is unnecessary because "the engine instead computes each alternative as a scenario". That needs a scenario generator that enumerates the decisions the user actually faces. It is cheap: one rerun per goal for "drop", "delay to the earliest feasible date" and "fund first".

### Recommendation

Keep the waterfall for the monthly view; it is explainable and good enough there. Replace the fixed pace for dated items with the same backward-pass idea the ledger uses, applied to deadlines. For items ordered by due date, the minimum level monthly set-aside that meets every deadline is max over k of (cumulative remaining due by d_k) / (months to d_k). That is a closed form and needs no solver. It fixes P14 (checked by hand in the probe); its effect on Nour is argued, not run. Project the goal outlook over 12 to 24 months by re-running the allocation month by month as paces finish, instead of dividing by this month's funding. Reserve a solver only for the early-settlement sub-problem.

---

## B. Multi-period timing: are the two passes exact?

**Verdict: wrong as claimed; holds with conditions for the abstract model.** The recursion is correct for the abstract model. The model's split of outflows into "must pay on a date" and "transfer that can wait" is wrong for known costs, the window has a hard edge, and the ledger's result never reaches the plan's mode or level.

### What holds

Take periods starting at pay dates, with income I_k at the start, must-pay outflows O_k inside the period and transfers T_k at the start. The cash floor binds at the end of each period, because income only arrives at the start. R_k = O_k + max(0, R_{k+1} - I_{k+1}) is the minimum cash after pay k that leaves every later must-pay payable with no further transfers, by backward induction. The greedy rule T_k = min(backlog, cash - R_k) therefore maximises cumulative transfers at every k without making any later period infeasible. Over a full year the transfer totals reconcile exactly: planned equals 12 times the monthly transfers for Karim, Hassan, Layla and Nour (P12).

### Where it breaks

1. **Known costs belong to neither class** (P4a, P1, P11; blocker). A set-aside for a dated cost can wait only until its due date, then it is a must-pay. `cashflow.js` lists `sinking` under `TRANSFER_KINDS` and never emits the bill. So a cost due before the next transfer never appears, a transfer deferred past the due date is not noticed, and a known cost due today has "no outflow on due date" (P11). In P4a the plan is `ok` and `detailed` with 1,500 in hand against a 15,000 bill. Fix: emit each known cost as a dated outflow on its due date, paid from its pot first and from cash for any part not yet set aside.
2. **The first partial period.** The window starts at `asOf`, not at a pay date, so the first period lives on opening cash with income 0 and transfer 0 (P1, P4a: 1 to 27 December). Anything due in it is paid from opening cash alone. Known costs due in it are never paid (point 1), and an opening balance that is stale by a few days moves the gap date. It also assumes a bill dated on `asOf` itself is still unpaid.
3. **Horizon end.** R at the last period ignores everything after `horizonDays`. Q7, Hassan: the transfer in the period starting 2027-03-04 is 774 with a 95-day window and 617 with a 100-day window. The shorter window moved 157 that was needed later. Total transfers are not monotone in the window either (P12: 3,188 at 95 days, 3,031 at 100 days). Fix: extend the backward pass to at least one full cycle of every obligation beyond the shown window, or hold the next period's must-pays as a terminal condition.
4. **"Transfers in proportion to pay" hides lost money** (Q6). Each period plans `transfersMonthly × income / incomeBasis`. A yearly bonus enters `incomeBasis` as one twelfth a month (P21: basis 25,000 = 20,000 + 60,000/12), but there is no bonus event in the window. The ledger therefore plans 40,000 of transfers against a monthly plan worth 50,000, and reports **deferred 0**. The 10,000 is not deferred; it was never planned. The same mechanism applies to every income whose events do not land evenly in the window.
5. **Undated income is placed on day 1 and not flagged in the output** (P13). Salma's freelance dollars land on the 1st of every month, so the ledger finds no gap even with zero opening cash. The ledger is precise about something nobody knows. Fix: undated income should arrive at the latest plausible date (or not at all inside the period), and the period should be marked.
6. **Events that never happen** (P10). A weekly line with no `anchor` produces zero occurrences, so 4,333 a month of groceries is allocated but never leaves cash. A `once` or `irregular` spending cadence has a monthly factor of 0, so the line has a want of 0 and vanishes from both views. A debt with a `once` (balloon) cadence has a monthly minimum of 0. The 20,000 due on 15 January is not an obligation; the costly step instead plans it over 31 months.
7. **Debt cadence defaults.** A debt with no cadence is assumed to be monthly on the 1st (`normalize.js`). A wrong default due day either invents or hides a timing gap.
8. **Cash run to exactly zero** (Hassan, minimum 0 in every window). The spec acknowledges this. In practice a Thursday wage paid on Friday means a missed bill, so the cushion is not optional for weekly cash earners.
9. **Negative balances.** These are carried forward correctly, but only the first gap date is reported. Later, separate gaps are not.

### Can a plan that funds 100% of income be infeasible by date while the monthly view says it is fine?

Yes, reproduced (P13). With Hassan's opening cash at 0, the result is `mode: ok`, `free: 0`, a timing gap of 4,836 on 1 December, and **level `detailed`**. The ledger result appears only in `wellbeing.dayToDay`; it does not change the mode, the first missed payment or the level. The fix is to make a timing gap a first-class failure, with the date, the amount and the levers (move a due date, keep a cushion, split rent), and to block any "everything is covered" wording while it exists.

---

## C. Financial correctness: is the ladder defensible?

**Verdict: holds with conditions for the ordinary case, wrong in shortfall and in the debt arithmetic.** Each row has its own verdict.

| # | Case | Verdict | Evidence | Condition that should move it |
|---|---|---|---|---|
| C1 | Starter reserve before a 36-40% card | Holds with conditions | Research 01 S12 supports a small buffer. The engine's starter is 3 weeks of essentials plus payments: 22,133 for Karim (Q9). Holding 22,000 in a current account against a 36% card costs about 7,900 a year. Research 01 section C's own "stage 0" proposes **1 week** | Use 1 week when a debt above the threshold exists; grow to 3 weeks only after it is cleared or below the threshold. Show the yearly cost of the buffer in money |
| C2 | Extra on a card while a family creditor needs the money | Wrong as built | An unscheduled family debt sits in "goals", after the costly debt, the rest of lifestyle (in recommended) and the full reserve. Karim's brother expects repayment in 20 months; the plan funds 0, the outlook says 32 months (by rolling over the car instalment), the mode is `ok` and the level `detailed` (P16). Research 01 finding 25 says to rank by the stated expectation | A stated expected date makes the debt a dated obligation (step 2 or 3), not a goal. Flag "late against what you agreed" |
| C3 | Gam'eya contribution untouchable | Wrong in shortfall | Commitments are funded before priority debts: gam'eya 925, priority instalment 0 (P17). A circle where the payout has not been collected is forced saving; one where it has been collected is a debt to members. The engine treats both the same (Q8), keeps funding a circle that ended in October (P10), and counts a past payout towards a future cost (Q8) | Before the payout: a commitment that can be renegotiated (swap position). After the payout: a social-priority debt. Never ahead of a secured debt by default. Ignore past payouts |
| C4 | Protected lifestyle before any reserve | Holds with conditions | Behaviourally defensible ("a plan nobody keeps"). But the same step 4 puts the protected part of groceries and children's costs **below** standard debts, so in shortfall Youssef's groceries are cut to 5,100 of 6,000 while the card is paid 480 (P17) | In shortfall, every needed line is funded in full before non-priority debts get more than a token amount. Trimming only applies to wants |
| C5 | Pro rata between a bank loan and a phone instalment | Holds with conditions | The prototype shares by monthly minimum, not by balance. In Egypt, consumer instalment contracts are often backed by signed cheques or trust receipts (ايصال امانة), whose enforcement can be criminal rather than civil (argued from general knowledge of Egyptian practice; to verify with counsel). A UK-style "non-priority" default may then be the wrong way round | Egypt consequence mapping per debt type, asked of the user ("did you sign a cheque or a trust receipt?"). Share by balance after essentials |
| C6 | Reserve target built on self-reported essentials | Holds with conditions | `essentialMonthly` excludes essential known costs, such as Nour's 180,000 a year of school fees. It is in today's prices: Karim's full target is 159,850, and over the 24-month reserve horizon at 12.7% the same essentials need 203,030 (Q9). Lines the user forgot lower it silently | Include the after-catch-up pace of essential known costs; index the target over its own horizon; label it "based on what you told us" |
| C7 | Indexing goals by headline inflation | Wrong for most Egyptian goals | A laptop priced in dollars is converted at today's rate and never indexed. Umrah costs (riyals), cars (import prices) and gold-denominated wedding goals follow the exchange rate and commodity prices, not urban CPI. A riyal goal with no SAR rate stays listed with no target, no funding and no question, and the level stays `detailed` (P4) | Index by the goal's pricing currency: a foreign-priced goal stays in that currency with an exchange-rate sensitivity. Headline CPI only for domestic services |
| C8 | Reserve loses value at 12.7% inflation while safe products pay 18.75% | Not addressed; comparator wrong | The engine never models a return on reserves. The 18.75% `safeReturn` is an NBE 3-year fixed certificate: illiquid and, by the reviewer's understanding, penalised on early break, so it is the wrong yardstick for both an emergency reserve and the costly-debt threshold. A liquid account pays less, so the threshold is too high and too few debts count as costly | Two snapshot rates: a liquid saving rate (reserve and threshold) and a term rate (for goals more than a year away). Show real erosion on cash held |
| C9 | Flat versus reducing-balance interest | Wrong | 18% flat over 36 months is about 30.6% effective. The engine does not class it as costly (threshold 18.75), and its projected interest (24,058) is 55% below the contract (54,008) (Q3). The spec lists this as a known limit; it is a correctness defect | Store the rate type; convert to an effective rate before any comparison; project flat-rate loans on their contractual schedule |
| C10 | Minimum payment does not cover the interest | Wrong when the rate is below the threshold | 100,000 at 15% with a 1,000 payment never clears; the engine reports `never: true`, leaves 18,788 free, sets mode `ok` and level `detailed`, and asks no question (Q2). Above the threshold, the costly step happens to rescue it | Negative amortisation is a must-fix line: fund at least the interest plus a principal amount from free money, and ask whether the payment is right |
| C11 | Variable income at a slow month while bills assume a typical month | Holds | This direction is conservative. The risk is in the dates, not the amount (B5) | Not needed for the amount; flag undated income in the ledger |
| C12 | Zakat | Wrong | `giving.zakat` is a monthly fixed essential (rank 7), funded before every debt in shortfall (P17). Zakat is yearly on a lunar year (hawl), on net zakatable wealth above nisab. Many scholars deduct debts, so a household in shortfall usually owes none | A yearly dated cost on the lunar calendar, computed from (or confirmed against) wealth and debts; never ahead of debts by default; the user's choice governs |
| C13 | Irregular income with no dates | Wrong in the ledger | See B5 | Latest-date placement and a flag |
| C14 | Costly-debt pace | Wrong | `ceil(balance/24) - min` ignores interest: 36% clears in 44 months, 40% in 50 (P2) | An amortising payment: B·r / (1 - (1+r)^-n) |
| C15 | Card with unknown APR | Wrong | It is never costly, and the projection runs at 0% (card "clears in 50 months, interest 0", Q11). In Karim stage 1 the card with no payment gets nothing and the plan is `ok` (P16) | Plan an unknown card rate at a labelled high estimate, and treat a missing payment as blocking |
| C16 | Family support ahead of debts | Holds with conditions | It is a fixed essential at rank 4, funded ahead of priority debts in shortfall (P17). Culturally important, but it should be the user's explicit choice in shortfall | In shortfall, ask the user to rank support against each debt |
| C17 | Investing set to 0 | Holds with conditions | Nour's 5,000 a month of investing gets 0 because it is last (P15). This reads as "stop investing" without saying so | Say so explicitly, and ask whether the investing is contractual (pension, insurance-linked) and therefore an obligation |

---

## D. Invariants and tests

**Verdict: holds with conditions.** The 13 invariants are necessary but not sufficient. They are tested on six well-formed personas only, so most defects in this review pass `check.mjs`.**

Problems with the invariants as stated:

- Invariant 7 (order independence) is tested on `.alloc` only. The whole plan differs, in `meta.inputHash` (Q5).
- Invariant 8 is false as written: adding a confirmed goal with no date moves Karim from `detailed` to `usable`, and adding a confirmed debt with no payment moves him to `indicative` (P7). The behaviour is arguably right; the invariant should read "adding information never raises the level while opening a gap".
- Invariant 9 is false in substance (P3b) and at piastre level (P8).
- Invariant 2 fails for negative input (P3: `inv2: false`), and invariants 1 and 2 fail with NaN while the level is `detailed`.
- Invariant 13 is tested with one tampered number. P19 finds 12 bypasses and 4 false alarms.

Properties nobody tests, with probe results:

| Property | Probe | Result |
|---|---|---|
| Inputs are validated (finite, non-negative, known cadence fields) | P3, Q1, P10 | NaN gives a NaN plan with level `detailed`. A negative debt payment hands out 25,000 against 20,000 of income. A semimonthly cadence with no days, or an annual or quarterly one with no month or anchor, **crashes** |
| Nothing funded is missing from the ledger | P10 | A weekly line with no anchor is funded at 4,333 a month with zero ledger events |
| Nothing is dropped without lowering the level | P4, P5 | Salma with no USD rate: income 6,000 instead of 44,087, level `detailed`. A riyal goal stays listed with no target, no funding and no question, and the level stays `detailed` |
| Known costs are paid on the due date | P4a, P1, P11 | Never |
| Monotonicity in a bill | argued from `allocate.js` | Raising rent can raise the reserve line (higher target), which is acceptable but should be stated |
| Period transfers against the monthly plan over a full year | P12, Q6 | Exact for monthly and weekly pay; wrong when income is not monthly (a bonus) |
| Zero income | P22 | `needs_clarification`, one period, no crash. Holds |
| A single weekly pay | P22 | Correct occurrences from a future anchor. Holds |
| Leap day and month end (rent due on the 31st, plan dated 2028-02-29) | P11 | Dates clamp correctly (29 Feb, 31 Mar, 30 Apr). Holds |
| Invalid date | P11 | `2026-13-45` is accepted silently |
| A debt with 0 remaining | P10 | Dropped with a warning. Holds |
| Balance 0 with a payment, or payment above balance | P10 | 1,000 a month funded for a cleared debt; 3,000 a month funded for a 500 balance, every month |
| A goal whose deadline has passed | P11 | Months clamp to 1, so the whole 60,000 is asked this month. An overdue known cost pushes the plan into shortfall (30,000 asked in one month on 20,000 of income) |
| A gam'eya that has already ended | P10 | Still funded at 3,000 in the allocation; absent from the ledger. The two views disagree |
| Reproducible hash | P9, Q5 | Order-dependent; `undefined`-dependent |

Tests to add: input validation (each field type), "each funded dated line has at least one ledger event in a full cycle", "a warning that drops money caps the level at `indicative`", the known-cost due-date check, a full-year reconciliation for each income cadence, a whole-plan hash under reordering, and the extraction-guard cases in P19 as a table-driven test. Property-based fuzzing (random profiles, checking invariants 1, 2, 3 and 6 plus "no NaN anywhere") would have caught R-03 and R-04 in minutes.

---

## E. Determinism and reproducibility

**Verdict: holds with conditions.** The allocation itself is reproducible on one JavaScript engine. The hash is not, and neither are ports to other engines.

- **The input hash depends on order** (Q5). `stable()` sorts object keys but keeps array order, and the profile's arrays are hashed as given. The same profile in another order gives `68cfd1ec` against `df77f958`. "A figure shown today can be reproduced in a year" fails as soon as the store returns rows in another order. Fix: hash the normalised, id-sorted input.
- **`undefined` changes the hash** (P9). `{note: undefined}` hashes differently from `{}`, and a JSON round trip (any server sync) removes such keys. Fix: canonical JSON that drops undefined values, rejects NaN and Infinity, and normalises -0.
- **`**` is implementation-approximated** (argued). The language standard does not require `**` and `Math.pow` to be correctly rounded. `Math.round(today * (1 + r) ** (months/12))` can therefore differ by one piastre between JavaScriptCore (iOS WebView), V8 (Android, Node) and any server port, which changes the indexed goal target, its pace, and everything below it in the waterfall. `+ - * /` are correctly rounded IEEE operations and deterministic across JS engines, so the FX conversion `amt × perUnit × 100` is safe within JS. Fix: integer or decimal power with a specified rounding, or a precomputed index table in the snapshot.
- **Rounding semantics for ports.** `Math.round` rounds halves up (`Math.round(-2.5) = -2`, verified). Other runtimes round halves differently: Postgres `round(numeric)` away from zero, and some Swift and Kotlin decimal APIs half-even (the reviewer's recall). `toMinor(1.005) = 100` because of binary representation (P9). If the engine ever runs outside JS, or amounts are re-derived in SQL, results will differ. Fix: parse user amounts from strings into integer minor units, never through `major × 100`.
- **Inconsistent comparators** (argued). `freeing()` sorts with `(a, b) => (a.date < b.date ? -1 : 1)`, which returns 1 for equal dates in both directions. The standard leaves the result implementation-defined, so two events on the same date can come out in different orders on V8 and JavaScriptCore, and the plan output differs. `questions.js` has the same pattern on ids.
- **Duplicate ids** are not rejected. Sorting is stable (ES2019), so duplicates keep input order, which reintroduces order dependence. Nothing broke in P9, but it is a latent risk.
- `toLocaleString` is used only in `fmt` (display) and is outside the plan. Holds, as long as production never puts formatted strings into plan objects.
- `structuredClone` is used only in intake. That is a portability concern for older React Native and Hermes runtimes, not a determinism one.
- **Dates.** UTC string handling is sound. Invalid dates are not rejected (P11).

---

## F. Policy parameters

**Verdict: wrong as claimed.** `policy.js` says it holds every judgement number. It does not (see the list below), and one stated basis is mislabelled.

| Parameter | Stated basis | Honest? | Defensible for a lower-middle-income Egyptian household? | Failure if wrong |
|---|---|---|---|---|
| `flexNeedBase` 0.85 | "inherited" | No: it was changed from 0.70, so it is a product choice | Weak. With food at a large share of spending, the 15% above the line is not really trimmable | In shortfall the 15% of food pays creditors (P17) |
| `wantKeep` 0.5 | choice | Yes | Plausible | Low |
| `variableIncomeBasis` 0.8 | inherited | Yes, labelled | Too high for day labour and seasonal work (research 01 S21: income 25% off average five months a year) | Overcommitment in slow months |
| `starterWeeks` 3 | "evidence" (JPMC S09, S12) | **No.** JPMC's 2.6 to 2.8 weeks is **of take-home income**; the engine uses weeks of essentials plus payments, and research 01 section C proposes 1 week for stage 0 | Too high while costly debt exists | About 7,900 a year carried for Karim (C1) |
| `starterFundMonths` 6, `reserveHorizonMonths` 24, `costlyDebtMonths` 24 | choice | Yes, but `costlyDebtMonths` implies a clearing date the arithmetic does not deliver (P2) | Fine as paces | A false promise of a date |
| `costlyAprFallback` 20 | choice | Yes | Too low for Egyptian cards (unverified), and unused because the snapshot carries a rate | Cards never costly if the snapshot rate is missing |
| `informalHorizonMonths` 12 | choice | Yes | The user's stated expectation should replace it | See C2 |
| `horizonDays` 92 | not in the basis table | Missing | Too short for yearly costs; the edge effect (B2) | Hidden late transfers |
| Reserve months 3, +2, +1, +1, cap 9 | practice, in `reserveMonths()` | Honest label, but **not overridable through `opts.policy`**; it is code, not policy | A convention | Invariant 9 breaks (P3b) |
| Level thresholds 0.6 / 0.85 (`readiness.js`) | choice | Yes | They measure clicks, not truth (G) | Misleading level |
| `maxAgeDays` {fx 3, gold 3, estimates 365} | in the snapshot, not the policy | Hidden policy | 365 days for cost estimates under 12.7% inflation is long | Stale estimates shown as fresh |
| `safeReturn` 18.75 (3-year certificate) | "data" | The source is honest; the choice of product is wrong (C8) | No | Costly debts missed |

Hidden parameters outside `policy.js`, which contradicts its header "nothing else in the engine holds a ratio or threshold":

- **`questions.js`:** the `PRIOR` table (housing 0.25, food 0.3, and so on), stake factors 0.15 (net pay), 0.02 (APR), 0.1 (allowance covers), 0.05 (gam'eya), ×6 (payout), 0.08 (lifestyle), 0.3 (estimate), 0.4 (car items other than fuel), and stake 1 for car ownership, goal details, due day and goals. These decide the question order (H6). "Do you have a car?" has stake 1, so it is asked **after** subscriptions at stake 40,000 piastres (Q10), although a yes unlocks fuel, servicing, licence and insurance. The dependency unlocks H6 promises are not implemented.
- **`catalog.js`:** the survival ranks are policy. Zakat is a monthly fixed essential at rank 7. Family support is fixed at rank 4, ahead of every debt. Internet and mobile are fixed at rank 5, ahead of all debts. Tutoring is a flexible need at rank 5, and household help is a want.
- **Default priorities:** goals default to 2, non-essential known costs to 3, and relational debts to 1. These defaults decide the goals tier.
- **`normalize.js`:** `cutIdx` 999 for every category outside the cut order, which makes all needs "most valued" and leaves the user's own order applying only to wants; the debt cadence defaults to monthly on the 1st; consequence defaults to `standard`; known costs look 13 months ahead; `sixWeekMarker` is 6.
- **`cashflow.js`:** undated income is placed on day 1.
- **`plan.js` sensitivity:** 0.9, 0.8, gold 1.1 and FX 0.9.
- **`debts.js`:** `maxMonths` 360.

All of these should move to the policy file with a basis, because together they change plans more than the parameters that are listed.

---

## G. Readiness

**Verdict: wrong as a trust signal in its current form. "Confirmed" means "a card was accepted", not "true", and the level ignores what was dropped.**

- **Cheapest path to `detailed`** (P6): one fixed income, `housing: family`, `car: {owned: false}`, nine "none" answers (debts, subscriptions, savings, yearly costs, goals, lifestyle, family support, gam'eya, groceries) and one confirmed 70 EGP mobile line. Result: `detailed`, with 19,915 of 20,000 free each month. "Nothing" rows count the same as confirmed rows.
- **Confirmed is conflated with true.** `apply()` stamps every accepted proposal `status: 'confirmed'`, discarding `certainty` ("about 40,000" becomes confirmed; P6). The `stated` class is 0 for all six personas, so the split into confirmed, stated and estimated has one non-empty class in practice. The 85% threshold is met by anyone who taps "accept".
- **Dropped money does not lower the level** (P4). With no USD rate, Salma's plan loses 86% of her income and stays `detailed`. A goal in riyals with no rate has no target and raises no question.
- **Wrong arithmetic does not lower the level.** It stays `detailed` with NaN (P3), with a double count (P18, Karim in shortfall), and with a timing gap (P13). Stale safe-return or inflation data, two to three years old, are not checked (P20).
- **Naming.** "Detailed" will be read as "a good plan". Rename it to describe the data ("most of your money is in the picture"), and make any dropped value, any NaN, any timing gap, or any certainty other than explicit cap the level.
- **What would make the level honest:** keep `certainty` and source on every record; count "approximate" as stated; require the observed class (transactions) for the top level; cap the level on any `no_conversion`, `missing_value` or `debt_no_balance` warning; check every snapshot field's age, not just FX and gold.

---

## H. Extraction guard (`amountsInQuote`)

**Verdict: wrong as the only automated check. It catches the one tampering case in `check.mjs` and little else.**

Reproduced bypasses (P19):

| Attack or error | Example | Flagged? |
|---|---|---|
| `k\b` matches any word ending in k | "I pay 50 to **the bank**" with 50,000 | No |
| Same | "3 a **week**" with 3,000 | No |
| Scale dropped | "7 thousand" with 7 | No |
| Millions | "2.5 million" with 2,500,000 | Yes (false alarm); with 2.5: no |
| Wrong entity | "rent 7500 and internet 400" with rent 400 | No |
| A year read as an amount | "since 2019" with 2,019 | No |
| Currency | "1200 dollars" stored as EGP | No; currency is only flagged if the model volunteers `assumed: ['currency']` |
| Arabic number words | "عشرة آلاف" with 10,000 | Yes (false alarm). Voice transcripts in Egyptian Arabic often use words (ألفين, خمسمية, نص مليون), so the guard flags most voice input and users learn to ignore it |
| Arabic decimal separator | "٢٫٥ مليون" with 2 | No |
| Persian digits | "۷۵۰۰" with 7,500 | Yes (false alarm) |
| European thousands | "7.500" with 7,500 | Yes (false alarm) |
| `quote: null` | any amount | No: the check is skipped |
| Fields other than `amt` | payment and remaining swapped (18 and 4,200), APR 36 invented | No |
| Gold purity | "21 karat" stored as 999 | No |
| Amounts in `options` or `set` | `options[].data.balance` 80,000 | No |
| The quote itself | The model supplies both the quote and the data; the quote is never compared with the transcript | Not checked |

What the production guard should add:

1. The quote must be a verbatim, normalised substring of the stored utterance (`profile_utterances`, D1). Reject otherwise.
2. The model returns a character span for **each** value, and the guard parses that span alone.
3. A real numeral parser: Eastern Arabic, Persian and Latin digits; the Arabic decimal and thousands separators; Egyptian colloquial number words, duals and fractions (ألفين, تلت تلاف, ربع, نص); scale words (ألف, آلاف, مليون, k, m) bound to the number they modify. No regex over the whole quote.
4. Every numeric field is checked (`remaining`, `apr`, `day`, dates, `horizonMonths`, `mg`, purity against karat), and so are `options` and `set` payloads.
5. Currency is checked against currency words and symbols in the span (جنيه, دولار, ريال, $, USD). With none present, the card says the currency was assumed, whatever the model claims.
6. Cross-field sanity: payment ≤ balance, `remaining` is an integer, APR within 0 to 200, a date that parses and is in the future for deadlines.
7. Only the UI path may pass `quote: null`, set server-side, never by the model.
8. An ambiguity flag when the span holds more than one number and more than one entity is mentioned.

Record matching (also in `resolve.js`, P19) needs the same care. The keys `spend: cat` and `debts: creditor:kind` collapse distinct records. Require a label match plus a near-equal amount before proposing "update", and otherwise propose "create" with a "same as X?" clarify card.

---

## I. Missing from the specification

**Verdict: wrong by omission.** Items 1 to 3 and 13 change plan amounts for most Egyptian personas; the rest are needed before the plan is called detailed.

1. **Gross to net and social insurance.** Asked as "take-home", but stake 15% is a guess, and bonuses, profit share and Ramadan grants are not modelled as dated income (Q6).
2. **Seasonal and lunar costs.** Ramadan food, both Eids (clothes, the sacrifice), school start, summer. The Gregorian `annual` cadence drifts about 11 days a year against the lunar calendar, so an Eid cost entered once is wrong within three years.
3. **End dates inside the horizon.** Instalments that end (Karim's car in 18 months, Youssef's phone in 7) and gam'eya end dates appear only in `freeing`, never in goal or reserve projections. Ended commitments are still funded (P10).
4. **Inflation of recurring bills** over the reserve and goal horizons (Q9), and administered price steps (electricity bands, fuel) from the maintained tables in D9.
5. **Return on reserves and goals.** Money held for 12 to 24 months earns nothing in the model. At 12.7% inflation, the choice between a liquid account and a certificate is a material planning lever, and it is factual, not personalised investment advice.
6. **Gold as reserve.** Stores are excluded from the reserve entirely. For many Egyptian households gold is the reserve. Count it at a haircut (dealer spread, lost workmanship), labelled.
7. **Early-repayment penalties and rebates**, and Rule-of-78 or flat-rate settlement amounts.
8. **Arrears.** Research 01 says "arrears before extra payments"; the model has no arrears field.
9. **Joint finances.** Partner income is added in full (Nour). "Kept separate" is offered as an option but changes nothing. Shared and individual responsibility for bills is not modelled.
10. **Insurance and protection.** No health, life or income-protection layer. Out-of-pocket health spending is a main shock source in Egypt.
11. **Remittances and family support received**, and its capacity (research 01 finding 20: family is the main emergency source).
12. **Wedding and trousseau saving** (often in gold, often for children), a large Egyptian goal class.
13. **The cadence meaning of `value`.** For a semimonthly income, `value` is per pay. Nour's partner's "15,000" is planned as 30,000 a month. Either the profile stores a per-month amount, or the confirmation card must say "15,000 each pay, 30,000 a month".
14. **Minimum cash cushion**, already noted in the spec (section 12). Needed for weekly cash earners.

---

## Defect table

Severity: **blocker** (a plan wrong in money, or data loss, with no warning), **major** (wrong advice or a misleading signal in plausible cases), **minor** (edge cases, ports, hygiene).

| Id | Severity | Where | Reproduction | Suggested direction |
|---|---|---|---|---|
| R-01 | blocker | `cashflow.js` `TRANSFER_KINDS` includes `sinking` | P4a: mode `ok`, fees funded, `shortAtDue` 0, no gap, `detailed`, with 1,500 in hand against a 15,000 bill due 20 Dec. P1, P11: same mechanism | Emit known costs as dated outflows paid from their pot, with cash covering any part not set aside |
| R-02 | blocker | `normalize.js` `conv`; `readiness.js` | P4: no USD rate, income 6,000 instead of 44,087, still `detailed`; riyal goal listed with no target and no question | Any dropped value caps the level and raises a critical question; show the excluded amounts |
| R-03 | blocker | `schedule.js` `occurrences`; `normalize.js` `monthlyFactor` | P10: weekly with no anchor is funded but never in the ledger; `once` and `irregular` spending vanish; semimonthly, annual or quarterly with a missing field crash | Validate cadences against a schema; `once` goes to known costs; reject or ask on missing fields |
| R-04 | blocker | all of `normalize.js` | P3: NaN plan `detailed`; Q1: a negative debt payment hands out 25,000 of 20,000 | Schema validation: finite, non-negative integers from string parsing; reject at the boundary |
| R-05 | blocker | `resolve.js` `KEY` (D2 natural key) | P19, P4b: accepting replaces the mother's support with the sister's and turns the car loan into a 40,000 personal loan with the car loan's payment; rejecting loses the new fact | Match on label plus amount closeness; otherwise create with a "same as X?" card |
| R-06 | blocker | `resolve.js` `amountsInQuote` | P19: 12 bypasses (bank/week, scale, entity, currency, other fields, null quote, quote never checked against the utterance) and 4 false alarms | See H, items 1 to 8 |
| R-07 | blocker | `allocate.js` obligations order; `catalog.js` ranks | P17: zakat, support and gam'eya funded while the priority instalment, loan and card get 0; groceries cut to pay the card; `a.car` beats `b.home` by id | Shortfall order: needs in full, then secured or priority debts by consequence (asked), then the user's ranking of support, gam'eya and zakat, then non-priority pro rata by balance |
| R-08 | major | `allocate.js` `costlyWant` | P2: "24 months" clears in 44 (36%) or 50 (40%) months | An amortising payment at the effective rate |
| R-09 | major | `allocate.js` threshold; `debts.js` | Q3: 18% flat (30.6% effective) not costly; interest understated by 55% | Store the rate type; compare effective rates; contractual schedules for flat-rate loans |
| R-10 | major | `allocate.js`; `readiness.js` | Q2: payment below interest, `never`, 18,788 free unused, `detailed`, no question | A must-fund line for negative amortisation; a critical question |
| R-11 | major | `normalize.js` `aprEstimated`; `debts.js` | Q11, P16: unknown card rate projected at 0%; a card with no payment gets nothing and the mode is `ok` | A labelled high estimate; a missing payment blocks `ok` |
| R-12 | major | `allowanceCovers` read only in `questions.js` | P18: allowance plus groceries both funded; Karim in shortfall | Net covered categories out of other lines, or ask |
| R-13 | major | `normalize.js` earmarking | P18: goal `saved` with no `heldIn` doubles the reserve (50,000 to 100,000); `heldIn` a spending account is also opening cash | Every saved amount must name its account; subtract from that account's role |
| R-14 | major | `normalize.js` payouts | Q8: a payout dated before `asOf` still pays a future cost | Count only payouts on or after `asOf`; past payouts are balances |
| R-15 | major | `normalize.js` paces; `plan.js` outlooks | P14: EDF meets both goals, the waterfall misses B; P15: all of Nour's goals show "never" | Deadline-ordered minimum set-aside (closed form); month-by-month outlook |
| R-16 | major | `cashflow.js` `planned` | Q6: a bonus plan loses 10,000 of transfers in 92 days with deferred 0 | Plan transfers from actual events; report the monthly-to-ledger difference |
| R-17 | major | `cashflow.js` backward pass | Q7: a transfer of 774 against 617 depending on the window | A terminal condition covering one full obligation cycle past the window |
| R-18 | major | `resolve.js` `apply`; `readiness.js` | P6: "about 40,000" stored as confirmed; `stated` is 0 for all personas; `detailed` via nine "none" taps | Keep certainty; count approximate as stated; require observed data for the top level |
| R-19 | major | `readiness.js` | P13: timing gap of 4,836 with level `detailed`; P3: NaN `detailed`; P20: stale rates unchecked | A gap, NaN or stale field caps the level; rename the levels |
| R-20 | major | `plan.js` `inputHash`; `money.js` `stable` | Q5, P9: reordered input gives a different hash; `undefined` changes it | Hash the normalised, sorted, canonical input |
| R-21 | major | `normalize.js` goal indexing | Argued: `**` is implementation-approximated; FX-priced goals indexed by CPI or not at all | Index tables in the snapshot; index by pricing currency |
| R-22 | major | `allocate.js` goal tier for relational debts | P16: brother expects 20 months, plan funds 0, outlook 32 months, `ok`, `detailed` | A stated expectation makes it a dated obligation; flag late |
| R-23 | major | `normalize.js` gam'eya | P10: an ended circle is still funded; Q8: before and after payout treated the same | Respect `endsOn` in the allocation; distinguish the payout position |
| R-24 | major | `policy.js` `starterWeeks` basis | Q9; research 01 section C | Relabel as a choice; 1 week while costly debt exists |
| R-25 | major | `normalize.js` reserve targets | Q9: essential known costs excluded; 159,850 against 203,030 after 24 months of inflation | Include known-cost pace; index the target |
| R-26 | major | `snapshot.js` `safeReturn`; `readiness.js` freshness | P20; C8 | A liquid rate for the threshold; age checks on every snapshot field |
| R-27 | major | `policy.js` `reserveMonths` | P3b: 500 more income lowers the goal from 4,167 to 3,733 | Freeze the reserve composition rule, or fund the target change from the added income only |
| R-28 | major | `normalize.js` debts | P5: a payment with no balance is dropped from the allocation and ledger (now a critical question, level `indicative`, but the 5,000 is not reserved) | Reserve the known payment even without a balance |
| R-29 | major | `catalog.js` zakat; lunar costs | P17; argued | A lunar yearly cost from wealth; not ahead of debts |
| R-30 | major | debt consequence defaults (Egypt) | Argued (cheques and trust receipts on instalments; to verify) | Ask the consequence per debt type |
| R-31 | minor | `allocate.js` `prorata` | P8: 12 one-piastre decreases on 0.01 income steps; weighted by minimum not balance | Weight by balance; state invariant 9 net of rounding |
| R-32 | minor | invariant 8 wording | P7 | Restate |
| R-33 | minor | `questions.js` stakes and `PRIOR` | Q10: car at stake 1 asked after subscriptions | Move to policy; implement dependency unlocks (H6) |
| R-34 | minor | `schedule.js` dates | P11: invalid date accepted; past deadline asks the whole amount in one month; overdue known cost forces shortfall | Validate dates; past deadlines prompt "has it happened, or new date?" |
| R-35 | minor | `plan.js` `freeing`; `questions.js` sort | Argued: inconsistent comparator | Total order with an id tie-break |
| R-36 | minor | `normalize.js` / `debts.js` | P10: balance 0 with a payment, or payment above balance, funded every month | Cap the payment at the balance; drop cleared debts |
| R-37 | minor | `cashflow.js` | P13: undated income on day 1 with no flag; Hassan's balance at exactly 0 | Latest-date placement; minimum cushion (owner decision) |
| R-38 | minor | `money.js` `toMinor` | P9: `toMinor(1.005) = 100` | Parse decimal strings to integers |
| R-39 | minor | profile contract | Nour's partner: 15,000 semimonthly is planned as 30,000 a month | Show the per-month figure on the confirmation card |
| R-40 | minor | `policy.js` header | F: about 25 judgement numbers outside the policy file | Move them in, each with a basis |
