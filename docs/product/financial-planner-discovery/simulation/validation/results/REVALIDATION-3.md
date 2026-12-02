# Revalidation 3 (n4 runs for v1..v11)

Independent grading, 2026-12-02. I read `personas/v1..v11.md`, `results/REVALIDATION.md` and `results/REVALIDATION-2.md`, and for every `runs/<id>/n4/` folder: `candidates.json`, `log.json`, `questions-N.txt`, `a-N.json` (and `answers-N.json`), `answer-out-N.txt`, `state.json`, `plan-output.txt`, `determinism-output.txt`, `plan-err.txt`, plus `replans/<id>/n4/plan.json`. For the n2 side I used `runs/<id>/n2/` and `replans/<id>/n2/`. I did not read anything under `engine/`, `intake/`, `market/`, `check.mjs` or `CHANGES.md`. I changed nothing except this file. Throwaway scripts were kept outside the repository.

Method notes:

- The plan hash in `plan-output.txt` equals `meta.inputHash` of `replans/<id>/n4/plan.json` in all 11 runs, so the saved plan is the plan the testers saw.
- Step amounts (needs, known, owed, living, catch-up) come from the "steps (asked / funded)" block. My script reproduced the n2 report's figures exactly (ten-person mean 30.5%, original-seven mean 42.1%) before I used it on n4.
- I was told the answering agents for rounds 1 and 2 reported what they could not express. Those reports are not in the files I was allowed to read, so section 4 is my own reading of the questions, the answer files and the persona truth tables.
- Counting rules are those of REVALIDATION-2: like for like = income basis minus the asked amounts in needs, known, owed and living (catch-up left out and given separately); difference = that minus the counsellor's covered-or-short; share = difference divided by the counsellor's income (v8: of must-pay); verdict match = printed shortfall 0 or `needs_info` with shortfall 0 counts as covered; date match = within 14 days of the counsellor's named date.
- Amounts are in the person's plan currency: v4 AED, v9 SAR, v10 USD, v11 EUR, all others EGP. The n2 value is in brackets after each n4 figure.
- v7's base file was corrected before n4 (season months), so the n2 v7 income basis (7,500) came from a wrong base. For v7 and v2, n2 printed its headline on the slow-month income; n4 builds on the usual month, so I give the n2 usual-month figure too.

---

## 1. Per person

### 1a. Money, like for like

| person | counsellor: income / must-pay / surplus (+) or short (-) | n4 income basis [n2] | n4 outgo = needs + known + owed + living [n2]; catch-up asked / funded [n2] | like-for-like surplus [n2] | difference, share of income [n2]; n1 share |
|---|---|---|---|---|---|
| v1 | 43,500 / 35,149 / +8,351 | 49,833 [49,833] | 35,050 [35,000]; 23,250 / 14,783 [23,250 / 14,833] | +14,783 [+14,833] | +6,432, 14.8% [+6,482, 14.9%]; n1 12.8% |
| v2 | 4,600 / 6,550 / -1,950 | 5,500 usual [2,000 slow-month basis; usual 5,500] | 6,150 [6,150]; 1,650 / 0 [1,650 / 0] | -650 [-4,150; on the usual month -650] | +1,300, 28.3% [-2,200, 47.8%; on the usual month +1,300, 28.3%]; n1 47.8% |
| v3 | 7,800 / 9,468 / -1,668 | 7,800 [7,800] | 10,385 [13,852]; 2,083 / 0 [2,083 / 0] | -2,585 [-6,052] | -917, 11.8% [-4,384, 56.2%]; n1 32.1% |
| v4 (AED) | 11,000 / 8,270 / +2,730 | 11,000 [11,000] | 8,070 [7,970]; 375 / 375 [0 / 0] | +2,930 [+3,030] | +200, 1.8% [+300, 2.7%]; n1 1.9% |
| v5 | 4,800 / 4,730 / +70 | 4,800 [4,800] | 5,230 [5,280]; 0 / 0 [550 / 0] | -430 [-480] | -500, 10.4% [-550, 11.5%]; n1 17.7% |
| v6 | 26,000 / 25,600 / +400 | 26,000 [26,000] | 18,600 [23,600]; 25,417 / 7,400 [25,417 / 2,400] | +7,400 [+2,400] | +7,000, 26.9% [+2,000, 7.7%]; n1 6.7% |
| v7 | 14,000 / 17,950 / -3,950 | 14,000 usual [7,500 slow-month basis; usual 14,000] | 32,950 [32,950]; 0 / 0 [0 / 0] | -18,950 [-25,450; on the usual month -18,950] | -15,000, 107.1% [-21,500, 153.6%; on the usual month -15,000, 107.1%]; n1 71.7% |
| v8 | 0 / 10,280 / -10,280 | 0 [0] | 10,280 [10,280]; 0 / 0 | -10,280 [-10,280] | 0, 0.0% of must-pay [0, 0.0%] |
| v9 (SAR) | 6,900 / 6,305 / +595 | 6,900 [6,900] | 6,302 [6,102]; 668 / 598 [525 / 525] | +598 [+798] | +3, 0.04% [+203, 2.9%] |
| v10 (USD) | 2,600 / 1,430.66 / +1,169.34 | 2,600 [2,600] | 1,430 [1,412]; 937 / 937 [392 / 392] | +1,170 [+1,188] | +0.66, 0.03% [+19, 0.7%] |
| v11 (EUR) | 2,045 / 2,162.78 / -117.78 | 2,045 [2,045] | 2,125 [2,305]; 175 / 0 [175 / 0] | -80 [-260] | +38, 1.8% [-142, 6.9%] |

Income difference and outgo difference (engine minus counsellor), n4 [n2]: v1 +6,333 / -99 [+6,333 / -149]; v2 +900 / -400 [-2,600 / -400]; v3 0 / +917 [0 / +4,384]; v4 0 / -200 [0 / -300]; v5 0 / +500 [0 / +550]; v6 0 / -7,000 [0 / -2,000]; v7 0 / +15,000 [-6,500 / +15,000]; v8 0 / 0; v9 0 / -3 [0 / -203]; v10 0 / -1 [0 / -19]; v11 0 / -38 [0 / +142].

### 1b. Printed verdict, cash gap, slow month

The plans now carry a separate slow-month line (`verdict.lean`, `cashflow.lean`). Rule applied: a plan that is covered in a usual month but short on needs in a slow month counts as NOT covered. Only v2 and v7 have a slow-month line at all (the tester was asked for slow-month figures only where an income was marked variable), and both are already not covered in the usual month. So the rule changes no verdict in this round. Per person:

| person | printed status, shortfall [n2] | cash gap [n2] | slow-month line and ruling | verdict match | date match |
|---|---|---|---|---|---|
| v1 | ok, 0 [ok, 0] | none [none] | none printed; covered stands | yes | none named |
| v2 | shortfall, 350 [3,850] | 3,834 on 2026-12-20 [15,886 on 2026-12-09] | slow month: 2,000 comes in, 3,000 short of needs; cash short by 15,834 from 2026-12-11. Not covered in a usual month and not covered in a slow month | yes | none named |
| v3 | shortfall, 2,585 [6,052] | 6,705 on 2026-12-01 [17,105 on 2026-12-01] | none printed; not covered | yes | none named |
| v4 | timing_gap, 0 [timing_gap, 0] | 136 on 2026-12-26 [1,645 on 2026-12-17] | none printed; covered | yes | none named |
| v5 | needs_info, 0 (printed "ok") [needs_info, 0] | none [none] | none printed; counted covered by the rule | yes (counted covered) | none named |
| v6 | timing_gap, 0 [timing_gap, 0] | 1,532 on 2027-01-26 [12,785 on 2027-01-15]; counsellor 4,958 on 2027-01-15 | none printed; covered | yes | yes, 11 days late [0 days] |
| v7 | shortfall, 18,950 [25,450] | 2,093 on 2026-12-23 [28,637 on 2026-12-23] | slow month 11,500 comes in (a fallback guess, marked as such), 1,450 short of needs. Not covered in either | yes | yes, 3 days early [3 days early] |
| v8 | shortfall, 8,880 [8,880] | none; cash runs out 2027-09-10 [2027-11-01] | no income, none | yes | yes, 14 days early against the counsellor's 9.8-month date of about 2027-09-24 (exactly on the 14-day line) [no: 38 days late] |
| v9 | ok, 0 [ok, 0] | none [none] | none printed; covered | yes | none named |
| v10 | ok, 0 [ok, 0] | none [none] | none printed; covered | yes | none named |
| v11 | needs_info, 0 (printed "ok") [shortfall, 140] | 991 on 2026-12-03 [1,415 on 2026-12-03] | none printed | **no** by the stated rule (needs_info with shortfall 0 counts as covered; the counsellor says short 117.78); with needs_info treated as no verdict it is "no verdict", not wrong | yes, 0 days [0 days] |

Notes on the two awkward cases. v11: all needs, known and owed items are funded, the living step is 40 of 120, the plan prints "shortfall 0 (ok)" beside a cash gap of 991 on the same date the counsellor gives, and the status is `needs_info` only because `card:c8` (insurance, see section 4) can never be closed. v8: the run-out date is the date the counsellor gives for the case with the certificate; the plan's shortfall (8,880) leaves out the 1,400 living step, the counsellor's 10,280 includes it, so I could not tell from the files why the engine's date is 14 days earlier.

## 2. Totals

- **Verdict match: 10 of 11; the original eight 8 of 8** (n2: 11 of 11 and 8 of 8). v11 is the one miss and only because of the counting rule above. With `needs_info` counted as no verdict: 9 of 11 matched, 2 no verdict (v5, v11), 0 contradicted; original eight 7 matched, 1 no verdict (v5). (n2 under the same count: 10 of 11 and 7 of 8.)
- **Dates matched: 4 of 4** named dates (v6, v7, v8, v11); n2 was 3 of 4. v6 matches only loosely (11 days, and the gap amount is 1,532 against the counsellor's 4,958, because the nanny is missing, section 10). v8 sits exactly on the 14-day line.
- **Like-for-like gap, share of counsellor income** (v8 out, no income). Per person: v1 14.8, v2 28.3, v3 11.8, v4 1.8, v5 10.4, v6 26.9, v7 107.1, v9 0.04, v10 0.03, v11 1.8.
  - Ten people: mean **20.3%** (n2 30.5%), median **11.1%** (n2 9.6%), worst **107.1% (v7)** (n2 153.6%).
  - Original seven (v1..v7): mean **28.7%** (n1 27.2%, n2 42.1%), median 14.8% (n1 17.7%, n2 14.9%), worst 107.1% (n1 71.7%, n2 153.6%). It is back near n1's mean, still worse in the worst case.
  - New three (v9, v10, v11): mean 0.6% (n2 3.5%).
  - Effect of v6 alone: if the nanny card had not been lost, v6 would be +2,000 (7.7%), giving an original-seven mean of 26.0% and a ten-person mean of 18.4%.
  - Part of the improvement from n2 is only the change of basis: for v2 and v7, the n2 usual-month figures (28.3% and 107.1%) are identical to n4. Real improvements against n2: v3 (56.2 to 11.8), v5, v9, v10, v11, v4. Real regression: v6 (7.7 to 26.9).
- Gaps above about 10% of income: v1, v2, v3, v5, v6, v7 (section 10).

## 3. Extraction, crashes, answers

**Totals over the 11 runs:** 101 cards (84 accepted, 16 opened as "which one / same as?", 1 rejected), 336 answers sent: 259 applied, 58 skipped (`unknown` 56, `declined` 2), 18 rejected, 1 no_effect. (n2, 14 runs: 127 cards, 455 answers, 36 rejected, 1 no_effect.)

- **Cards wrongly rejected: 1 of 101.** v6 `c8` (nanny, 5,000 a month): rejected with `red check: amount_not_in_quote`, although its quote, "The nanny is 5,000 a month", is a verbatim sentence of the message and holds 5,000. My inference, not shown in the output: the card carries two options (5,000 and "4,500 last month") and the check may have run against the 4,500 too. The nanny never came back: no question re-asks it, and it is absent from the final state. n2: 1 of 99 (v9, number written in words). That v9 card is now accepted (the goal target 1,500,000 is in the state).
- **Cards accepted with a visible flaw (my reading against truth): 8 of 101** (n2 8 of 99): v1 c7 (a 9,500 bundle of servicing, licence and insurance, due day 1 invented from "January"), v3 c4 (a phantom "Instalment" debt; the tester merged it into the cheques debt, final state clean), v4 c7 (wedding deadline day invented, 2027-09-01 against 09-10), v5 c3 (4,000 bundle of food, electricity and medicine filed as groceries), v6 c6 (45,000 yearly school fee, month 9 invented, the person's own error; later replaced), v9 c9 (flat goal at the full 1,500,000 and deadline 2029-01-01 invented), v10 c5 (96,000 school fee filed as one yearly payment; truth is two of 48,000), v11 c8 (insurance due 2027-02-01 invented; corrected to 02-10 by an answer).
- **Cards opened as "which one?" and then answered:** v1 2, v2 3, v3 1, v5 1 (never closed), v6 2, v7 1, v10 2, v11 4 (one of them, `c8`, never closed). v4, v8, v9: none.
- **Crashes: 0.** No stack trace, `TypeError` or thrown error in any `answer-out-N.txt`, `plan-output.txt` or `determinism-output.txt`; all 11 `plan-err.txt` files are empty.
- **Silent no_effect: 0. Reported no_effect: 1.** v11 round 3, `card:c8`: "nothing on file changed; the question stays open". The tester sent the insurance (420, due 2027-02-10) as a fact, and it was already on file from `irregular.any`, so nothing was lost; the question stays open because its two options (health insurance, car insurance) fit neither "liability, contents, legal".
- **Answers half-applied or silently dropped: 0 by the engine.** My check: every money figure in an applied answer must be in the final `state.json`. All pass except two figures in v5 (electricity and water 300, medicine 800), which are gone because the tester answered the later cards `card:utilities.bills.0` and `card:health.any.0` with "Already in 'Food, electricity and medicine': keep what I have". The card says plainly what it does, so I do not count it as silent, but it throws away two figures the person gave explicitly and keeps the 4,000 bundle (truth 3,500). The v3 defect (a choice plus a fact, fact lost) did not recur: food is 700 a week in the state and 3,033 a month in the plan.
- **Correct answers refused: 4 refusals that were not ordering problems.**
  - v5 `card:c4` ×3 (rounds 1, 2, 3): the right option ("Gold I borrowed from my uncle Gamal and owe back") refused each time with `this answer needs the amount as well: add "amount"`. The tester repeated the same answer in rounds 2 and 3. The 15 g is already on file through `debts.any` (87,150 EGP in the plan), so only the status is affected, but the card stayed open and critical to the end. In n2 it was refused 4 times with a different text.
  - v1 `goal.earmark:goals.c19` ×1: `heldIn "Umrah savings account" matches no accounts record by id or label`. The tester used the name from the onboarding tap; an earlier answer in the same batch (`card:c18`, "update it") had renamed the account to "Umrah account". Closed the next round.
- **Rejected for ordering, 14** ("not an open question at this point (answers are applied in order, after the ones above it)"): v2 `personal.any`; v3 `fix:debts.c6:debt_no_balance`, `debts.more:2`, `irregular.any`; v4 `fix:debts.c5:debt_no_balance`; v6 `irregular.any`; v7 `fix:debts.c7:debt_no_balance`; v9 `transport.any`, `personal.any`, `car.car_insurance`; v10 `due:card.credit`; v11 `personal.any`, `health.any`, `debt.payment:card.credit`. In none of the 14 did the question come back in a later round, and every figure in those answers (checked) is in the final state through another answer, so no data and no round was lost. n2: 27 such rejections, each costing a round.
- **Rejected, other: 4** (the 3 v5 and the 1 v1 above). **Total rejected 18** = 14 + 4.

**Per run summary:**

| run | rounds [n2] | sent / applied / skipped / rejected / no_effect | cards (accepted / opened / rejected) | final status; questions open at end |
|---|---|---|---|---|
| v1 | 2 [2] | 25 / 22 / 2 / 1 / 0 | 21 (19 / 2 / 0) | ok, usable; 1 (`events.coming`, declined) |
| v2 | 2 [3] | 29 / 28 / 0 / 1 / 0 | 10 (7 / 3 / 0) | shortfall; 0 |
| v3 | 2 [3] | 32 / 16 / 13 / 3 / 0 | 6 (5 / 1 / 0) | shortfall; 0 unanswered, 6 set aside as unknown |
| v4 | 2 [2] | 29 / 27 / 1 / 1 / 0 | 8 (8 / 0 / 0) | timing_gap; 1 (`savings.rate`, set aside) |
| v5 | 3 [4] | 24 / 21 / 0 / 3 / 0 | 7 (6 / 1 / 0) | needs_info; 1 (`card:c4`, critical, unanswered) |
| v6 | 2 [2] | 25 / 24 / 0 / 1 / 0 | 13 (10 / 2 / 1) | timing_gap; 0 |
| v7 | 3 [3] | 54 / 35 / 18 / 1 / 0 | 7 (6 / 1 / 0) | shortfall; 3 (`income.low` for Jan, Feb, Mar, critical, set aside) |
| v8 | 4 [5] | 34 / 26 / 8 / 0 / 0 | 0 | shortfall; 2 (`debt.apr`, `food.groceries`, set aside) |
| v9 | 2 [3] | 25 / 14 / 8 / 3 / 0 | 9 (9 / 0 / 0) | ok; 4 (set aside) |
| v10 | 3 [3] | 29 / 22 / 6 / 1 / 0 | 10 (8 / 2 / 0) | ok, usable; 2 (`goal.earmark`, `savings.rate`, set aside) |
| v11 | 3 [5] | 30 / 24 / 2 / 3 / 1 | 10 (6 / 4 / 0) | needs_info; 1 (`card:c8`, critical, set aside after a no_effect) |

## 4. Questions a person could answer that the format could not carry

**How I counted.** A question counts when the persona truth or "If asked" list holds an answer and the answer format or the card options had no way to carry it, so the question stayed open, was refused, or closed with a wrong value. Questions the person cannot answer (an interest rate, a servicing cost not in the truth) and questions the tester chose to mark unknown or decline are not counted. I could not see the testers' own reports.

| run | open at the end | refused, closed later | closed with a lost or wrong value |
|---|---|---|---|
| v1 | 0 | 1 (stale account label, section 3) | 0 |
| v2 | 0 | 0 | 1: card `c3` offers only "update" (three records) or "add"; "update" replaced the tapped usual month 2,100 with the best month 3,000. No "keep what I have" option exists, and the answer "my usual is 2,100" has nowhere to go |
| v3 | 0 | 0 | 0 |
| v4 | 0 | 0 | 1: 4,000 EGP of the 1,500 AED remittance is wedding saving; the overlap questions only offer "extra" or "already paid out of what I send" for debts and health, so the whole 1,500 stays "support" |
| v5 | **1** (`card:c4`, 15 g gold borrowed; answered correctly 3 times) | 0 | 0 |
| v6 | 0 | 0 | 1: school card `c7`; no option says "this is one term of the same yearly fee", so "update it" replaced the yearly record with the 24,000 term (year 24,000, truth 48,000) |
| v7 | 0 | 0 | 0 |
| v8 | 0 | 0 | 0 |
| v9 | 0 | 0 | 1: the flat's price is 1,500,000 but she pays half in cash (750,000); nothing in the goal questions carries "the cash share", so the goal stays at the full price |
| v10 | 0 | 0 | 1: school fees are two payments (Feb and Sep, 48,000 each); the fix question "a yearly schedule needs its month" takes one month, so 96,000 is due in February |
| v11 | **1** (`card:c8`, the insurance is liability, contents and legal; the options are "health insurance" and "car insurance") | 0 | 0 |

Totals: 2 left open at the end (v5, v11; same two as n2); 1 refused and closed later (n2: 4); 5 closed with a lost or wrong value (n2: 4). The count grew by one because five different gaps remain (v2, v4, v6, v9, v10) where n2 had v3 twice and v6 twice. v9 and v10 are new items, since n2 had no comparable question or the same answer was carried another way.

## 5. Rounds, and whether the open count grew

Rounds needed (n2 in brackets; sum 28 [35]): v1 2 [2], v2 2 [3], v3 2 [3], v4 2 [2], v5 3 [4], v6 2 [2], v7 3 [3], v8 4 [5], v9 2 [3], v10 3 [3], v11 3 [5]. v5's third round was a pure retry of the refused card. v8's fourth round was re-asked from a fresh agent after the usage cut; the state was untouched, so it is counted once.

Open questions shown at the start of each round, "unanswered" (total including set aside in brackets):

- v1 22, 2 (3), 0 (1); v2 25, 4, 0; v3 24, 3 (10), 0 (6); v4 22, 7, 0 (1); v5 17, 6, 1, 1; v6 24, 1, 0; v7 37, 1 (13), 1 (4), 0 (3); v8 18, 9 (10), 1 (3), 1 (3), 0 (2); v9 19, 2 (6), 0 (4); v10 19, 5 (7), 1 (3), 0 (2); v11 22, 6, 1 (3), 0 (1).

**The count never grew between rounds in any run** (the totals shown are also non-increasing in all 11). n2 had v8 18, 9, 4, 11, 7, 2 and v11 23, 7, 6, 11, 7, 2, both growing in rounds 4 and 5. New questions are still spawned by answers (v8 round 3 `card:debt.payment-6875b96f.0`, v11 round 2 `card:debts.any.0`, v5 round 2 two cards), but each is one card, not a chain.

## 6. Duplicate records in each final state

- v1: **one duplicate.** `irregular.c7` "Car servicing, licence and insurance" 9,500 (due 2027-01-01) and `spend.car.car_insurance.0` "Licence and insurance" 9,500 (Jan 10) both hold the licence and insurance; the tester answered "A different one: add it" to the "same as" card. The servicing (8,000) has no line of its own. Same as n2.
- v2, v3, v4, v5, v6, v7, v8, v9, v10, v11: none. Checked: v3 has one debt (the cheques, 35,000, payment 2,500); v8 has one card (`card.credit`) and one laptop debt; v10 has one USD card carrying the laptop plan, shown once (owed 760, pays 95); v11 has one `card.credit` (owed 2,700, pays 90), one overdraft (`acc.giro`, 480) and no chained ids. n2 v11 had two credit-card records, three card debts, two overdraft debts and three card payments.

## 7. Determinism

All 11 runs: same input, 200 builds, whole plan and hash identical 200/200. Shuffled record order, 50 builds (50 actually reordered something each time): identical **50/50 in all 11**, including v8 (n2 23/50) and v11 (n2 5/50). The "answered" id list shuffled, 10 builds: identical 10/10 in all 11 (n2: v8 4/10, v11 3/10).

## 8. The thirteen defects of section 9 of REVALIDATION-2

1. **Card cascade (v8, v11): fixed.** Open counts per round v8 18, 10, 3, 3, 2 and v11 22, 6, 3, 1 (n2 grew to 11 in round 4). No chained ids (`debts.debt.payment:card.credit.0` and the like) in either final state. One spawned card per run remains.
2. **Duplicate records in v11: fixed.** One credit card, one overdraft, one 90 payment, interest on the card EUR 906 (n2 totals of 476,812 and 571,600). See section 6.
3. **Shuffled-order determinism: fixed.** 50/50 in all runs, 10/10 for the answered list.
4. **Correct choice refused (v5 `card:c4`): not fixed.** Refused 3 times with a new text ("needs the amount as well: add amount"), the card is open and critical at the end, status `needs_info`.
5. **`household.partner` options but facts only: fixed on this evidence.** v6 n4 sent the choice "Yes, kept separate" in round 1 and it was applied. One run only (n2 v6 n3 refused it three times).
6. **A schedule choice plus a fact loses the fact (v3): fixed.** The state holds food 700 a week; the plan shows 3,033 a month, the counsellor's figure (n2: 1,500 a week, 6,500 a month).
7. **"Update it" on a second school-term card replaces the yearly record (v6): not fixed.** The card now has a fourth option, "Another payment of School fees: keep both", but it keeps the person's wrong 45,000 and adds 24,000, which is a different fix. None of the four options says "one term of the same yearly fee". After "update it" the year is 24,000 (paced at 2,000 a month; counsellor 4,000).
8. **A slow month higher than the month is accepted (v7): not shown either way.** The tester answered "unknown" for January to March; the nine lows given (April to December, 2,000) equal their months' 2,000, none higher. The base is corrected.
9. **Fixed costs filed as goals (v9 flight, v10 club, v4 flights): fixed.** v9 flight (SAR 2,400, due 2027-07-15) and insurance, v10 club (USD 221, due 2027-01-20), v4 two flights (AED 1,800 each) are now in the known-costs step.
10. **Bundle and later question both kept (v1 insurance): not fixed.** Same state as n2: 9,500 twice. The tester chose "add"; the card still has no way to say the bundle already contains the insurance.
11. **Transfer fee never extracted (v11): not fixed.** No 3.50 EUR anywhere in state or plan, and no question asks for it. Sports club (25) and overdraft interest (12) are also absent.
12. **Ordering rejections cost a round: partly fixed.** 14 of 18 rejections remain (n2 27 of 36), but none was re-asked and no figure was lost.
13. **Extraction misses: partly fixed.** A number written in words is now accepted (v9 goal 1,500,000); v10 no longer invents a month (the engine asks for it). Invented day or month remain in v1 c7, v4 c7, v9 c9, v6 c6 and v11 c8 (see section 3). A new miss replaces the old kind: a correct card rejected (v6 nanny).

Also from the n2 closing list: v4 wedding "on time" is now LATE (section 11), v5 verdict still matches, no card label is ignored, no thrown error.

## 9. v9, v10, v11 checks

- **Anything Egyptian the person did not say.** v9 (Riyadh): no EGP figure in the state that the person or the "If asked" list did not give (14,500, 180,000, 1,500,000). No cheque, trust-receipt, gam'eya or zakat question appeared. The standing question reads "lose the car, the home or something you own" with options "lose the car, the home or a service" and "Neither". The warning is "not_held: saving rates and gold prices". v10 (Cairo): every EGP amount was stated or answered (22,000, 14,000, 6,000, 2,500, 96,000, 120,000, 650,000, 12,000). Country is Egypt, so "Are you in a gam'eya?" and "did you sign cheques or a trust receipt for it?" are expected; the cheque wording sits on a USD credit-card laptop plan, an odd target but not a leak. v11 (Dortmund): nothing Egyptian in plan, questions or state; neutral standing wording ("lose the car, the home or something you own"). One trace persists: the profile block shown to testers carries an empty `"gameya": []` for all of them, v9 and v11 included.
- **Currencies converted or reported left out.** `heldOut` is empty in all three plans; nothing dropped. v9: 14,500 EGP becomes SAR 997 a month (rate 0.06877 SAR per EGP, about 14.54 EGP a riyal against the counsellor's 14.5); the 180,000 EGP account and the goal are in SAR. v10: every pound cost converted at about 54.4 (rate 0.018379; rent 22,000 EGP shows as 404.34). v11: 340 TND converted to about EUR 101.68 (rate 0.29906 against the counsellor's 0.292, which gives 99.28), inside the owed step (90 card payment + 101.68 = 191.68, printed 192).
- **Three-decimal dinar amounts: not tested.** The message says "340 dinars", so the state holds `340 TND`, an integer; no value with three decimals occurs in any candidate, state or plan. The persona's "340.000" is only in the truth table.

## 10. Mismatches above about 10% of income, one line each

- **v1 (+6,432, 14.8%): counsellor's choice.** Income +6,333: the engine averages the yearly 76,000 bonus in (6,333 a month), the counsellor leaves it out of 43,500 ("I can't promise it") and lists it apart. Outgo -99 (engine 35,050 against 35,149): zakat 1,167 against 1,400 (-233; the person gave 14,000), subscriptions -40, the doubled insurance and missing servicing roughly cancel (+124).
- **v2 (+1,300, 28.3%): extraction and answers.** Income +900: the tapped usual month 2,100 was replaced by the best month 3,000 (card `c3`, no "keep" option, section 4), giving 5,500 against 4,600. Outgo -400: cleaning and household items (250) never asked, and the school term paced at 150 against 300 (the counsellor uses the full 3,600 a year).
- **v3 (-917, 11.8%): counsellor's scope.** Needs 6,968 plus the cheques payment 2,500 equals the counsellor's 9,468 exactly; the whole gap is the baby (delivery 8,000, baby items 3,000, 917 a month), which the counsellor's -1,668 leaves out.
- **v5 (-500, 10.4%): the person's own figure and the answers.** The message's bundle of 4,000 for food, electricity and medicine against the true 3,500 (+500); the tester chose "keep what I have" on the two cards, which discarded the explicit 800 and 300.
- **v6 (+7,000, 26.9%): extraction and answers.** The nanny (5,000) is missing because its card was wrongly rejected (-5,000), and the school fee is one 24,000 term paced at 2,000 against the counsellor's 4,000 (-2,000). The catch-up step, which the rules leave out, asks 25,417 and funds 7,400. The missing nanny also explains the cash gap of 1,532 against the counsellor's 4,958 and 12,785 in n2.
- **v7 (-15,000, 107.1%): engine.** The wholesaler's 60,000 is set aside as 20,000 a month (owed step 20,000, funded 1,050) against the counsellor's 5,000 a month over a year; the receipt is due 2027-03-20. The base is now right (usual basis 14,000, truth average 14,000), so this is the same engine rule as in n2. The date matches (3 days).

Within 10% but worth a line: **v8** like-for-like 0, but the run-out date is on the 14-day line and uses an 8,880 outgo against 10,280. **v11** (+38): +2.40 from the dinar rate, -25 sports club, -3.50 fee, -12 overdraft interest, never extracted or asked. **v4** (+200): the counsellor's 2,730 against 2,930; the plan still shows a cash gap of AED 136 on 2026-12-26 while 24,000 AED sit in savings, a false alarm (n2 1,645). **v9** (+3) and **v10** (+0.66): money matches to the unit.

## 11. New problems

1. **v6: a correct card is rejected and the figure is never recovered.** The nanny (5,000) is gone from the state, no question re-asks it, and the plan's needs and cash gap are wrong with no warning. Largest single regression of the round.
2. **v4: the wedding goal is now LATE.** Plan: needs 2,979 a month, funded 2,430, reached 2027-10-01, deadline 2027-09-10. The counsellor finds the goal about 21,950 AED ahead. The 24,000 AED Dubai savings is counted as reserve, not wedding money, and the 4,000 EGP a month inside the remittance is counted as support (section 4). n2 had the goal on time (701 a month, reached 2027-09-01).
3. **v4: the Egyptian loan prints "pays AED 0/month; clears never; interest none printed: at this payment it never clears".** The 4,250 EGP instalment is paid from the remittance (the tester answered "Already paid out of what I send"), so the line is misleading. The loan clears on 2030-01-05 on the persona's own schedule.
4. **v11: the plan prints "shortfall 0 (ok)" with status `needs_info`, against a counsellor who says short.** The living step is funded 40 of 120. The one open card, `card:c8`, has two options that fit neither the person's insurance nor any answer the tester could give, so the status cannot clear. n2 printed shortfall 140.
5. **v10: the school fee is one lump of 96,000 due 2027-02-01** (USD 1,764, "set aside 882 a month"). The truth is 48,000 in February and 48,000 in September. Cash still covers it, but the known-costs line is wrong by half in February.
6. **v9: the flat goal is the full 1,500,000 EGP** with a deadline invented as 2029-01-01, so the plan says "needs SAR 3,631 a month, funded 0, LATE". The person pays half in cash (750,000) by about 2029-06-30. n2 reached 750,000 through `goals.any`; this time the question was not asked because the goal existed.
7. **v2: card `c3` and its siblings offer no "keep what I have".** They overwrote a correct tapped figure (2,100) with an extreme one (3,000), moving the usual-month income by 900 a month.
8. **v7: the slow-month figure is a guess** (11,500, marked as a fallback), while nine of the twelve months in the person's own records are 2,000. The line says "short on needs by 1,450", which understates the real strain; it is labelled as a guess, but the printed number is far from the records.
9. **v1: `goal.earmark` refused a label that an earlier answer in the same batch had just renamed** ("update it" on the card changed "Umrah savings account" to "Umrah account"). The engine overwrote the name the person tapped at onboarding with the wording of the message.
10. **v5: two answers the person gave explicitly (300 and 800) are thrown away by a card the engine raised on its own** (`card:health.any.0`, `card:utilities.bills.0`); only one of the two options is right for a bundle of 3,500 and the card does not say that the bundle figure would then override them.
