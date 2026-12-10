# Council: budget builder ambiguities (2026-12-10)

Source: `docs/qa/prelaunch/builder-ambiguities.md` (PR #217 branch) and the oracle `docs/qa/prelaunch/builder-oracle.md` (`claude/buddget-financial-planning-arch-d0a0d2`). Owner rule: a council decides, a second council validates.

- **Council 1:** Architect (lead), Skeptic, Pragmatist, Critic. Each was given only the questions, the principles and the ambiguity file.
- **Council 2:** three fresh validators, each with one lens: arithmetic and invariants, the user reading the plan on a phone, and edge cases against the principles.

Principles held throughout:
- The model never originates a number, and estimates are labelled.
- The starter reserve comes before costly debt.
- A plan can be accepted in shortfall.
- No survey-average benchmarks.
- Never the word "loan".

Figures are EGP. Paces are rounded up to the piastre. D48 rows are rounded down to 50. Every plan keeps funded + free = income.

## Final rules

| Id | Rule | Worked number | Changes |
|---|---|---|---|
| 13 | `car.car_service` asks **"each month or each year?"**, the pattern the lifestyle rows already use. A monthly answer is a need (transport). A yearly answer is a known cost, paced to its next due date. | P1 answers 250 each month, so it is a need: needs 19,250, starter 1,088.47, fuller 3,340.39, free 36,643.99, as in the oracle. A yearly answer of 3,000 due 2027-12-20 would instead give needs 19,000, known costs 850, starter 1,078.85, fuller 3,342.79, free 36,651.21. The D48 rows are the same either way. | **Engine** (one cadence choice on an existing question). The oracle stands. |
| 15 | A support line adds the +1 dependant reserve month **only when the person answers yes** to one follow-up on that line: "If your income stopped, would they rely on this money?". The follow-up is non-critical. Unanswered or no means no extra month. When the month is added, the reserve row says why: "4 months: 3, plus 1 because family relies on you". The support amount is already in the monthly must, so this month is a deliberate second layer. Once the household questions arrive (B2), the household answer replaces this follow-up. | P2 answers no: 3 months, target 40,500, pace 229.17, D48 rows reserve 5,250 and laptop 7,900. A yes would give target 54,000, pace 791.67, free 26,108.33, spare 12,608.33, a reserve row of 12,600 and no laptop row. | **Engine** (new follow-up, English and Arabic copy). The oracle stands, with "no" added to the entry table. |
| 4 | A debt with an unknown rate gets **no D48 amount**. Its row reads "Add Card B's rate to size this", with no figure, no "interest saved" and no invented rate. Its share goes to the next target in the intent's order; with no next target, it stays in Left over. This is what D12 says literally. All D48 debt caps are clamped at 0 when the planned payments already cover the balance. | P1: Card A row 2,900 (cap 3,090 − 150 − 27.15 = 2,912.85). Card B shows the rate question. Left over: 36,643.99 − 2,900 = **33,743.99**. | **Engine**: Card B's 4,800 row goes. The **oracle** changes its P1 D48 table and copy. |
| 10 | Committed support is an owed minimum in the D48 cushion. The cushion line names what it covers. | P2 cushion 11,500 + 2,000 = 13,500 | Confirms the engine |
| 1 | One week = monthly × 12/52, the exact inverse of 08 §3. | P1 28,300 × 12/52 = 6,530.77, pace 1,088.47 | Confirms the engine |
| 2 | D39 holds. The plan is built on the usual month. The lean figure is the slow month, or else 80% of the usual month, labelled; with no slow month the status is `needs_info`. The lean figure is shown **beside** free, not hidden. DECISIONS.md marks D25 "Amended by D39". | P5b: free 11,312.50; "in a slow month (24,000, assumed): 5,312.50 free" | Engine (lean figure on screen) + doc |
| 8 | The plan stores piastres. Status and shortfall are computed from the stored values only. The screen shows whole pounds, rounded half up. Free on screen = income − the shown lines, so the column adds up. If stored free ≥ 0, shown free is never below 0: the pound comes off the largest lifestyle line. | P3: wedding 21,429 + reserve 579 + needs 11,300 + lifestyle 4,500 = 37,808, shown free 7,192 (stored 7,192.25) | **Engine** (display guard) |
| 14 | An open, non-critical `debt.apr` leaves the status `ok`. It is listed as "1 optional detail". D48 still proposes for the debts whose rates are known. | P1 status ok; Card A row 2,900 | Confirms the engine (depends on rule 4) |
| 16 | `debt.apr` is not asked for instalments, which never take extra. | P1: car and appliance have no rate question | Confirms the engine |
| 17 | Order within the same legal-risk tier: known costly rates, highest first; then debts treated as costly whose rate is unknown (cards, bank debts); then debts that never take extra (instalments, flat-rate, family). A tie goes to the smaller balance, then to entry order. | P1 review order: Card A, Card B, appliance (15,000), car (210,000) | **Engine** (order shown; no money moves in P1) |
| 18 | Questions keep the value-of-information order, and the order each profile meets is recorded. Readiness may not say "detailed" while the B2 (household) and B4 (`income.window`) questions are unasked. | No money effect | Confirms the engine; check the readiness cap |
| 19 | **The first pay-day move equals the regular amount; there is no catch-up from build day.** A dated goal's (or dated known cost's) pace = remaining ÷ the number of pay days from the first pay day up to and including the deadline. Pay days after the deadline do not count. The pace is shown per pay day, with its monthly equivalent (weekly × 52/12). If the pace is higher than a calendar-month pace would be (fewer pay days, late start), the line says why. A deadline with 0 pay days before it gets no pace: the goal is marked "date is before your next pay day" and the person can move the date or use savings. The status does not change, because a goal is not a must-pay. A pace the person entered is never replaced. | P3: pay days 28 Dec 2026 to 28 Jan 2028 = 14. 300,000 ÷ 14 = 21,428.58 (×14 = 300,000.12). First move 21,428.58 + 579.17 = **22,007.75**, not 28,993. The first month's free stays 7,192.25; with the catch-up it would have been about 207. | **Engine** |

## Which rules change what

- **Engine behaviour changes:** 13 (cadence choice), 15 (dependant follow-up and reason line), 4 (no amount for an unknown-rate debt, cap clamp), 8 (display guard), 17 (order and tie-break), 19 (no catch-up, pay-day pacing, 0-pay-day guard). Rule 2 adds the lean figure on screen, if it is not shown already.
- **Oracle-only changes:**
  - Rule 4: P1's D48 table and copy. Card B gets no amount, and left over is 33,743.99.
  - Rule 15: P2's entry table gains the answer "no".
  - Rule 19: P3's first move is 22,007.75.
- **Doc-only change:** DECISIONS.md marks D25 as amended by D39 (rule 2).
- **Confirmed with no change:** 10, 1, 14, 16, 18 (the readiness cap needs a check).

## Votes and dissent

| Id | Council 1 | Council 2 | Final |
|---|---|---|---|
| 13 | Architect, Pragmatist, Critic: yearly. Skeptic: ask. | User and edge lenses: ask. Arithmetic lens: uphold yearly. | Ask. Overturned: a monthly payer's own figure would otherwise be forced into a yearly one. |
| 15 | All: keep +1 for any support, but state the reason | User lens: overturn. Edge lens: ask yes/no (200 a month of support adding a whole month is out of proportion). Arithmetic lens: state the double counting. | Ask yes/no |
| 4 | 3 of 4: row with no interest counted. Critic: no row. | All three: no amount (D12, and a 0% promotional card case) | No amount |
| 19 | All: no catch-up | All uphold, with guards | No catch-up, with guards |

**Strongest dissent not adopted:**
- **Rule 2:** the edge lens wanted goal paces sized on the lean month whenever the lean month cannot carry them. Rejected because it reverses council 4's D39. It is logged for when the testers' real varying incomes are measured.
- **Rule 19:** two validators wanted the status `timing_gap` or `shortfall` when a goal has 0 pay days before its deadline. Rejected because a goal is not a must-pay, so the status order would misreport the plan.

**Other figures:**
- The arithmetic lens found one stale figure in council 1's draft. Card B's fill with the yearly service was 4,838.36, not 4,831.14. The row would still have shown 4,800, and rule 4 removes the row anyway.
- Rule 15's household follow-up is temporary. When B2 ships and the person answers "no dependants", the target is recomputed and the change is said, never dropped silently.
