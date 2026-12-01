# Changes after the adversarial review (document 17)

**Final totals: `node check.mjs` 10,148 checks passed (44 named tests, including a 300-profile seeded property test); `node smoke.mjs` 5,625 renders, no crash and no broken value.**

Scope: everything in `simulation/` except `review/`. Every test is named after the defect it covers.

## Defects

| Id | Status | Where | Test in `check.mjs` |
|---|---|---|---|
| R-01 | fixed | `cashflow.js` (known costs are dated must-pays, `sinking` removed from transfers), `normalize.js` (`fromCash`) | R-01 (P4a: gap on 20 Dec, status `timing_gap`, level `indicative`) |
| R-02 | fixed | `normalize.js` (warnings carry `drops`), `questions.js` (`fix:` critical question), `readiness.js` (cap) | R-02 |
| R-03 | fixed | `schedule.js` (`cadenceError`), `normalize.js` (`once` spending and `once` debts become known costs; `irregular` spending is invalid) | R-03 |
| R-04 | fixed | `normalize.js` (`amountError` and field checks at the boundary) | R-04 |
| R-05 | fixed | `intake/resolve.js` (label match; code-built "Update it / Add as another" card; guided path still by key) | R-05 |
| R-06 | partly | `intake/resolve.js` (`guard`) | R-06 (table of 19 quotes plus swapped fields, invented rate, karat, options, own tap) |
| R-07 | fixed | `allocate.js`, `policy.js` (`ladder`, `priorityStandings`, `socialOrder`, `survivalRank`), `catalog.js` (`commitment`) | R-07 |
| R-08 | fixed | `money.js` (`amortising`), `allocate.js`, `project.js` (pace over the months left) | R-08 (both P2 cards clear within 24 months in the roll-forward; no `**` in the engine) |
| R-09 | fixed | `normalize.js` (`rateType: 'flat'`, bisection), `debts.js` (contractual schedule) | R-09 (30.6% effective, costly, 54,008 contractual interest) |
| R-10 | fixed | `normalize.js` (`negAm`, costly), `questions.js` (`debt.rate:` critical) | R-10 |
| R-11 | fixed | `normalize.js` (`aprUnknown` card is costly, no rate invented), `debts.js` (`interestIncluded`), `readiness.js` (cap) | R-11 |
| R-12 | fixed | `normalize.js` (`flags.overlap`), `questions.js` (`allowance.overlap:` critical) | R-12 |
| R-13 | fixed | `normalize.js` (`placeSaved`), `questions.js` (`saved.where:`) | R-13 |
| R-14 | fixed | `normalize.js` (payouts on or after `asOf` only; collected circle) | R-14 |
| R-15 | fixed | `allocate.js` (goals passes), `project.js` (new), `plan.js` (outlooks and `options`) | R-15 (P14 both goals on time; Nour has dates and options) |
| R-16 | fixed | `cashflow.js` (transfers by days) | R-16 |
| R-17 | fixed as ruled | `cashflow.js` (`ledgerLookaheadDays` 62) | R-17 (Q7: shared periods equal at 95 and 100 days) |
| R-18 | fixed | `resolve.js` (`apply` keeps certainty), `readiness.js` (`observed` class; top level needs it) | R-18 (also P6: cheapest path stays a first sketch) |
| R-19 | fixed | `readiness.js` (caps), `plan.js` (`status`) | R-19 |
| R-20 | fixed | `money.js` (`canonical`), `plan.js` (hash of accepted records plus warnings), `normalize.js` (duplicate ids rejected) | R-20 |
| R-21 | partly | `normalize.js` (indexing only in the planning currency, loop power) | R-21 |
| R-22 | fixed (amended ruling) | `normalize.js` (`expected`), `allocate.js` (goals step, ahead of goals), `plan.js` (`late`, `expectedBy`) | R-22 |
| R-23 | fixed | `normalize.js` (ended circle excluded; collected circle is a priority debt) | R-23, R-14 |
| R-24 | fixed | `policy.js` (`starterWeeksWithCostlyDebt`, basis relabelled `choice`) | R-24 |
| R-25 | not addressed | not in the rulings | none |
| R-26 | fixed | `data/snapshot.js` (`liquidRate: null`), `normalize.js` (`threshold` with its basis), `readiness.js` (every field's age) | R-26 |
| R-27 | not addressed | not in the rulings; P3b still shows the reserve months rising from 3 to 5 | none |
| R-28 | fixed | `normalize.js` (`balanceUnknown`), `allocate.js` | R-28 |
| R-29 | partly | `catalog.js` (zakat is a `commitment`), `allocate.js` (social step, user order) | R-29 |
| R-30 | fixed | `normalize.js` (`standing`, default `relational` for family and friend, else asked), `questions.js` (`debt.standing:`) | R-30 |
| R-31 | fixed (amended ruling) | `money.js` (`shareCapped`), `allocate.js` (contract debts by balance first, agreed family debts after) | R-31, R-31b, INV9 |
| R-32 | partly | `check.mjs` (invariant 8 restated as "as answers close the open questions, the level does not fall") | Part 1 |
| R-33 | partly | `policy.js` (`questionPrior`, `questionStake`), `questions.js` (car stake = what it unlocks) | R-33 |
| R-34 | fixed | `schedule.js` (`isDate`), `normalize.js` (past deadline and overdue cost not paced), `questions.js` | R-34 |
| R-35 | fixed | every comparator has an id tie-break (`allocate.js`, `project.js`, `cashflow.js`, `questions.js`, `debts.js`) | R-35 |
| R-36 | fixed | `normalize.js` | R-36 |
| R-37 | fixed as ruled | `cashflow.js` (last day of the month, `undatedIncome` flag) | R-37 |
| R-38 | fixed | `money.js` (`toMinor` from the decimal string) | R-38 |
| R-39 | fixed | `view.js` (`perPay`) | R-39 |
| R-40 | fixed | `policy.js` (section F numbers moved in, each with a basis) | R-40 |

Counts: 33 fixed (two of them "as ruled", see below), 5 partly, 2 not addressed.

What "partly" leaves open:
- R-06: the model does not yet return a character span per value (H item 2); colloquial number words, duals and fractions (ألفين, نص مليون) are not parsed, only routed to `needs_readback`; a year is recognised only after a cue word (since, in, سنة).
- R-21: no index table in the snapshot and no exchange-rate sensitivity for a goal priced in dollars or riyals.
- R-29: zakat is no longer a need, but it is not yet a lunar yearly cost computed from wealth and debts.
- R-32: restated in the test, not yet in document 08.
- R-33: dependency unlocks (H6) are only approximated by the car stake.

## Rulings not implemented, or implemented with a reading the lead should confirm

1. **Goals pass 3 is not coded.** The cap was not stated. Capping each goal at its monthly ask (so undated goals, flexible debts and long term still get money) makes pass 3 a no-op: after pass 2 either every dated goal is at its ask or nothing is left. Topping up to the full remaining amount would starve everything after goals.
2. **Invariant 9 cannot hold with competing dated goals.** Pass 1 depends on G, the money reaching the step: in P14, raising G from 5,000 to 5,500 drops goal A's line from 5,000 to 3,500 (at 5,000 goal B misses its date; at 5,500 both are on time, so the move is right, but the invariant breaks). The test is scoped to the five personas without competing dated goals, and allows a one-piastre rounding move.
3. **Flat-rate loans** are converted and classed costly, but take no extra payment: early-settlement terms are not modelled (review A4).
4. **A red check also needs its own tap**, not only `needs_readback`. My addition: otherwise a card whose quote is not in the utterance would be written by a group "accept".
5. **A family debt planned from an expectation** is a flexible repayment in the goals step, so the ledger treats it as a transfer that waits for spare cash.
6. **Overdue known cost: critical question. Past goal deadline: non-critical.** Product choice; the ruling did not say.
7. **The profile field stays `consequence`** (values `legal`, `priority`, `standard`, `relational`); the engine's normalised field is `standing`. Kind `gold` is gone from the personas.
8. **Persona answers added** so every person can close their questions: Karim (car instalment standing, due days for the car and the circle, card standing), Salma (goal order, trip indexed), Nour (where the 20,000 and 50,000 are kept, goal order, three goals not indexed), Youssef (standing of three debts: the phone instalment is backed by a trust receipt; due days of the loan and the phone), Layla (course not indexed). The 08 spec's claim about the waterfall is not edited (outside this folder); proposed text: "The monthly waterfall is exact for the monthly model; dates come from the month-by-month roll-forward; no solver."
9. **Probes P3 and P10 now stop on their last line**: they read a line the engine now excludes (an invalid rent, an ended circle). The behaviour is what the ruling asks; the probe assumes the old shape.

## Before and after, each person's finished plan (stage s2, recommended)

| Person | Before | After |
|---|---|---|
| Karim | ok, free 0, level detailed; starter reserve 1,601 of 3,689; brother's loan 0 (in goals) | status ok, free 0, level usable; starter reserve 1,253 of 1,253 (target now one week, with the 36% card); extra on the card 348 of 407; brother's loan 0 of 3,000 this month, flagged late (expected Aug 2028, cleared after three years on this plan) |
| Salma | ok, free 6,916, detailed | ok, free 6,916, usable; trip indexed (pound goal), laptop not (dollar goal); both goals on time (Jun and Sep 2027) |
| Hassan | ok, free 0, detailed | ok, free 0, usable; family support now a social commitment, funded in full |
| Nour | ok, free 0, detailed; all three goals "never" | ok, free 0, usable; Umrah May 2028, holiday Oct 2028 (Jan 2028 if put first), car after three years; full reserve by Dec 2028 |
| Youssef | shortfall 2,875, detailed; groceries cut to 5,100 of 6,000 while the card got 480 | shortfall 4,000, indicative; every need paid in full; phone instalment (trust receipt) 600 of 600; bank loan 392 of 3,400 and card 108 of 1,100, shared by balance; gold debt to the sister's husband 0 of 7,735 (goals step, flagged late); cash runs out on 26 Dec |
| Layla | ok, free 3,086, detailed | ok, free 3,035, usable; course on time (May 2027) |

No persona reaches the top level, by design: it needs observed transactions.

## Rulings amended after implementation

- **A family or friend debt with only a stated expectation is not a required payment.** It is funded in the goals step, ahead of every goal by default (`defaultPriority.flexDebt`), at balance over the months to the expected date. The outlook flags it `late`, with the expected date and the date the roll-forward clears it, when the plan cannot meet that date. It does not count toward the shortfall. Reason: as first implemented, sharing step 5 by balance gave Youssef's interest-free gold debt 366 of the 500 left for creditors, while his 28% bank loan got 105 against about 1,870 of monthly interest and grew.
- **In step 5, contract debts (bank, card, shop) are paid first**, sharing by balance; family debts with an agreed schedule share what is then left. Same reason.
- **Invariant 9 stays scoped**, and the test name says why: deadline-ordered goals are not monotone in the money reaching them.
- **Goals pass 3 stays out** (point 1 above).

## Where the rulings may still be wrong

- **Invariant 9** as restated cannot hold together with pass 1 of the goals step (point 2 above).
- **Youssef's bank loan still grows**: 392 a month is below its interest, so it is in negative amortisation while the shortfall lasts. The plan says so; no ladder order can fix a 4,000 shortfall.
- **The costly threshold still uses the term rate** because `liquidRate` is null; until the data exists, the R-26 change does not alter any classification.
