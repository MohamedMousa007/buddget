# Budget builder: open decisions from the oracle check

> **Decided 2026-12-10** by a double council: `docs/qa/prelaunch/council-builder-ambiguities.md`. The engine follows its final rules (13, 15, 4, 8, 17, 19 and the lean figure of 2; 10, 1, 14, 16 and 18 confirmed). The options below are kept as the record of what was weighed.

Written 2026-12-10. Source: the five oracle profiles (`docs/qa/prelaunch/builder-oracle.md` on `claude/buddget-financial-planning-arch-d0a0d2`) run through the app's own entry (`buildPlannerPlan`, the PlannerPage path) in `src/lib/planner/__tests__/oracle.profiles.test.ts`, on `claude/planner-spare` plus the fixes in this branch. Each item below is a place where the written rules are silent or disagree with each other. The engine's current behaviour is asserted in the test, with the item's id, and is left as it is until a council decides.

Ids `AMBIGUOUS-n` are the oracle's own numbers. `AMBIGUOUS-17` and `-18` are new.

| Id | Money effect in the five profiles |
|---|---|
| 13 | P1: 250 a month moves from needs to known costs, so the reserve figures change by a few pounds |
| 15 | P2: reserve pace 791.67 instead of 229.17; spare proposal 12,600 to the reserve and nothing for the laptop, instead of 5,250 and 7,900 |
| 4 | P1: Card B row is 4,800 in both readings; only the wording and the cap differ |
| 10 | P2: the engine matches the oracle's main reading |
| 1, 2, 8, 14, 16 | The engine matches the reading the oracle took (stated below so the choice is on record) |
| 17, 18 | No money effect |

---

## AMBIGUOUS-13. A car service cost: a monthly need or a yearly known cost?

**Question.** When someone pays about 250 a month to service the car, is that a monthly need (transport) or a yearly known cost saved for by its date?

**Engine today.** The builder asks `car.car_service` as "What does the car cost you for servicing and repairs in a year?", with an amount for the year and a next due date. The cost is therefore always a yearly known cost: 3,000 a year, paced at 250 a month in the known-costs step. The person has no way to say "each month".

**Oracle.** It took service as a need at 250 a month (07 §3.1 lists `car.car_service` with fuel, but does not give its cadence).

**Options.**
1. Keep it yearly (engine today). Servicing comes in lumps, and the reserve's "monthly must" leaves it out, as it leaves out other known costs.
2. Ask "each month or each year?", as the lifestyle rows already do. A monthly answer becomes a need.
3. Make it a monthly need always.

**Recommendation: option 1.** For an Egyptian car owner, servicing is an occasional lump of a few thousand pounds, often near the licence renewal. That is exactly what a known cost is for. The difference in P1 is 250 a month between two steps, with the same total.

## AMBIGUOUS-15. Does supporting parents count as a dependant in the reserve?

**Question.** 03 §4 adds one reserve month for dependants. Does a person who sends money to their parents every month have dependants?

**Engine today.** Yes (`policy.ts:223`): any `family.support` line adds one month. In P2 (2,000 a month to parents, no children) the fuller reserve is 4 months: target 54,000, gap 19,000, pace 791.67. Under D48, the reserve then takes all 12,600 of the spare, and the laptop gets no row.

**Oracle.** It entered "dependants 0" and expected 3 months (pace 229.17, D48 rows 5,250 and 7,900). It listed the engine's reading as the alternative.

**Rules.** 04 A10 ("Other dependants") gives "support-to-relatives spend line" as a source for the fact, which supports the engine. No question in 07 asks it directly.

**Options.**
1. Keep it (engine today): any regular support adds a month.
2. Add a month only when the support is a large share of the person's needs (for example 25% or more of the monthly must).
3. Ask "Does anyone else depend on your income?" (04 A10) and use only the answer.

**Recommendation: option 1 for launch; option 3 when the household questions arrive (see ENGINE BUG B2).** In Egypt, money sent to parents usually continues if the sender loses income, so the household needs a longer cushion. Over-saving by one month is the safer mistake.

## AMBIGUOUS-4. A card whose rate is unknown: what goes into its spare-money cap, and what does the row say?

**Question.** D48 caps a debt row at its balance plus one month's interest, less the payments already planned. For a card with an unknown rate, which rate is used?

**Engine today.** None. The cap has no interest month (P1 Card B: 8,000 − 400 = 7,600). The row says "Its rate is not known yet, so this amount is estimated, with no interest counted." The card is still costly (08 §5), and it comes after cards with a known rate (D44).

**Oracle.** It expected "estimated at a typical card rate of {policy rate}%". No document gives that rate.

**Options.**
1. Keep it (engine today): no interest, and the wording says so.
2. Add a policy "typical card rate" for Egypt (for example the central bank's published card rate range) and use it in the cap and the wording.

**Recommendation: option 1.** The interest month changes the cap by at most a few percent, and it can only matter when the spare is larger than the whole balance. An invented "typical rate" would be a number the person never gave and could not check. Asking the rate (the open `debt.apr` question) is the better path.

## AMBIGUOUS-10. Is committed family support an "owed minimum" in the D48 cushion?

**Engine today.** Yes. The cushion is the whole owed list (K3 puts committed support on it): P2's cushion is 13,500, the oracle's main reading. **Recommendation: keep it.** Missing a month to parents is not an option most Egyptian households would take; the cushion should cover it.

## AMBIGUOUS-1. One week from a month

**Engine today.** monthly × 12/52 (the inverse of 08 §3's weekly-to-monthly factor). P1 starter target 6,473.08 on a monthly must of 28,050. **Recommendation: keep it.** It is the exact inverse of the rule already used, so a weekly and a monthly figure round-trip.

## AMBIGUOUS-2. The basis of a varying income

**Engine today.** D39: the plan is built on the usual month; the slow month is the lean figure. With no slow month, 80% of the usual month is the labelled lean figure and the status is `needs_info` (P5b: free 11,312.50, lean 24,000). **Recommendation: keep it, and mark D25 as amended by D39 in DECISIONS.md** so the two rows stop disagreeing.

## AMBIGUOUS-8. Display rounding

**Engine today.** The plan keeps piastres (P3 wedding 21,428.58); the review shows whole pounds ("7,192 EGP is left over"). **Recommendation: keep it.**

## AMBIGUOUS-14. Status with an open, non-critical rate question

**Engine today.** `ok` (P1 with Card B's rate unknown), so D48 still proposes. **Recommendation: keep it.** Most Egyptian card holders do not know their rate; blocking the plan on it would block most debt users.

## AMBIGUOUS-16. Is the rate asked for an instalment?

**Engine today.** No (`debt.apr` is asked for cards and bank debts, not instalments; instalments never take extra under 08 §4.2 D18). **Recommendation: keep it.**

## AMBIGUOUS-17 (new). The order of debts whose rates are all unknown

**Question.** D44 orders debts by legal risk, then highest effective rate. Where do debts with no rate go relative to each other?

**Engine today.** P1's proposed order is Card A (36%), the appliance instalment, the car instalment, Card B (rate unknown). The instalments have no rate either, but come before Card B. No money moves on this order in P1 (only Card A takes extra), but it is the order the review shows.

**Options.** 1. Keep it. 2. Put a card with an unknown rate before instalments with no rate, since a card's unknown rate is treated as costly (08 §4.2 D12) and an instalment's is not. 3. Order the unknowns by balance (smallest first).

**Recommendation: option 2.** An unknown card rate in Egypt is almost always well above the certificate rate; an instalment plan's cost is already inside its fixed payments. Showing Card B second matches what the person should pay down next.

## AMBIGUOUS-18 (new). The question order

**Engine today.** The questions come in the engine's value-of-information order, then grouped by topic in the flow (`flow/queue.ts`). The test records the order each profile met. **Recommendation:** no change; this is the oracle's AMBIGUOUS-9, recorded so a council can see the order a real user meets.

---

## Not ambiguous: engine bugs found by the check (for the record)

| Id | What | Status |
|---|---|---|
| B1 | A yearly car cost's "When it is next due" lost its year: 20 Dec 2027 was read as 20 Dec 2026, so the whole year's licence and insurance were funded this month | Fixed |
| B2 | The builder never asks how many adults or children live in the household (04 A6, A9; 24 §5 item 5), so the partner, allowance and children questions, the dependant and single-earner reserve months, and the allowance-covers-groceries rule are unreachable for a new user | **Not fixed**: needs new questions with English and Arabic copy. P4 was run with a substitution |
| B3 | The debt and card sheets' "For your plan" fields (rate, rate type, standing, agreed repayment, expected-by date, card payment, pays in full, statement day; migration 0381) were never read by the planner (26 §3.1). The builder asked them again, and a family debt with an agreed schedule was planned as flexible | Fixed |
| B4 | `income.window` (07 §3.1, "Is there a range of days it can land on") is never asked | **Not fixed**: needs a new question; no money effect in P5 |
| B5 | In a ranked shortfall the first unmet payment was named in the engine's order, not the person's (08 §5.2) | Fixed |
