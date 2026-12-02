# Revalidation 4 (n5 runs for v1..v11)

Independent grading, 2026-12-02. I read `personas/v1..v11.md`, `results/REVALIDATION.md` (counting rules, n1 values), `REVALIDATION-2.md`, `REVALIDATION-3.md`, `ANSWERER.md`, and for every `runs/<id>/n5/` folder: `candidates.json`, `log.json`, `questions-N.txt`, `a-N.json`, `answers-N.json`, `answer-out-N.txt`, `state.json`, `plan-output.txt`, `determinism-output.txt`, `plan-err.txt`, plus `replans/<id>/n5/plan.json`. For the side-by-side I used `runs/<id>/n4/` and `n2/` (and the figures printed in REVALIDATION-3). I did not read anything under `engine/`, `intake/`, `market/`, `check.mjs` or `CHANGES.md`. I changed nothing except this file. Throwaway scripts were kept outside the repository.

Method notes:

- The plan hash in `plan-output.txt` equals `meta.inputHash` of `replans/<id>/n5/plan.json` in all 11 runs.
- Step amounts come from the "steps (asked / funded)" block. My script reproduces the n4 outgo figures printed in REVALIDATION-3 (for example v1 35,050, v6 18,600, v10 1,430) before I used it on n5.
- Counting rules are those of REVALIDATION-2/3: like for like = income basis minus the asked amounts in needs, known, owed and living (catch-up left out and given separately); difference = that minus the counsellor's covered-or-short; share = absolute difference divided by the counsellor's income (v8: of must-pay); verdict match = printed shortfall 0 or covered counts as covered; date match = within 14 days of the counsellor's named date.
- Amounts are in the person's plan currency: v4 AED, v9 SAR, v10 USD, v11 EUR, all others EGP. In section 1 each n5 figure is followed by [n4] then [n2].
- I could not see the testers' own reports. Section 4 is my reading of the questions, the answer files and the persona truth tables.
- Round counts: I count answer rounds (listings minus one), the rule REVALIDATION-3 used. The conductor note gives v10 as 3 rounds; `log.json` for v10 n5 holds two answer entries (`answers-1`, `answers-2`) and the third listing is the final state, so I count 2.

---

## 1. Per person

### 1a. Money, like for like

| person | counsellor: income / must-pay / surplus (+) or short (-) | income basis n5 [n4] [n2] | outgo = needs + known + owed + living n5 [n4] [n2]; catch-up asked / funded | like-for-like surplus n5 [n4] [n2] | difference, share of income n5 [n4] [n2]; n1 share |
|---|---|---|---|---|---|
| v1 | 43,500 / 35,149 / +8,351 | 49,833 [49,833] [49,833] | 35,283 [35,050] [35,000]; 24,417 / 14,550 [23,250 / 14,783] [23,250 / 14,833] | +14,550 [+14,783] [+14,833] | +6,199, 14.25% [+6,432, 14.8%] [+6,482, 14.9%]; n1 12.8% |
| v2 | 4,600 / 6,550 / -1,950 | 4,600 [5,500] [2,000 slow-month basis; usual 5,500] | 6,150 [6,150] [6,150]; 1,650 / 0 [1,650 / 0] [1,650 / 0] | -1,550 [-650] [-4,150; usual month -650] | +400, 8.7% [+1,300, 28.3%] [-2,200, 47.8%; usual month 28.3%]; n1 47.8% |
| v3 | 7,800 / 9,468 / -1,668 | 7,800 [7,800] [7,800] | 10,385 [10,385] [13,852]; 2,083 / 0 [2,083 / 0] [2,083 / 0] | -2,585 [-2,585] [-6,052] | -917, 11.8% [-917, 11.8%] [-4,384, 56.2%]; n1 32.1% |
| v4 (AED) | 11,000 / 8,270 / +2,730 | 11,000 [11,000] [11,000] | 8,270 [8,070] [7,970]; 375 / 375 [375 / 375] [0 / 0] | +2,730 [+2,930] [+3,030] | 0, 0.0% [+200, 1.8%] [+300, 2.7%]; n1 1.9% |
| v5 | 4,800 / 4,730 / +70 | 4,800 [4,800] [4,800] | 4,730 [5,230] [5,280]; no catch-up line [0 / 0] [550 / 0] | +70 [-430] [-480] | 0, 0.0% [-500, 10.4%] [-550, 11.5%]; n1 17.7% |
| v6 | 26,000 / 25,600 / +400 | 26,000 [26,000] [26,000] | 22,450 [18,600] [23,600]; 22,000 / 3,550 [25,417 / 7,400] [25,417 / 2,400] | +3,550 [+7,400] [+2,400] | +3,150, 12.1% [+7,000, 26.9%] [+2,000, 7.7%]; n1 6.7% |
| v7 | 14,000 / 17,950 / -3,950 | 14,000 [14,000] [7,500 slow-month basis; usual 14,000] | 32,950 [32,950] [32,950]; no catch-up line | -18,950 [-18,950] [-25,450; usual month -18,950] | -15,000, 107.1% [-15,000, 107.1%] [-21,500, 153.6%; usual month 107.1%]; n1 71.7% |
| v8 | 0 / 10,280 / -10,280 | 0 [0] [0] | 8,730 [10,280] [10,280] | -8,730 [-10,280] [-10,280] | +1,550 (outgo too low), 15.1% of must-pay [0, 0.0%] [0, 0.0%] |
| v9 (SAR) | 6,900 / 6,305 / +595 | 6,900 [6,900] [6,900] | 6,302 [6,302] [6,102]; 668 / 598 [668 / 598] [525 / 525] | +598 [+598] [+798] | +3, 0.04% [+3, 0.04%] [+203, 2.9%] |
| v10 (USD) | 2,600 / 1,430.66 / +1,169.34 | 2,600 [2,600] [2,600] | 1,108 [1,430] [1,412]; 937 / 937 [937 / 937] [392 / 392] | +1,492 [+1,170] [+1,188] | +323, 12.4% [+0.66, 0.03%] [+19, 0.7%] |
| v11 (EUR) | 2,045 / 2,162.78 / -117.78 | 2,045 [2,045] [2,045] | 2,035 [2,125] [2,305]; 175 / 10 [175 / 0] [175 / 0] | +10 [-80] [-260] | +128, 6.2% [+38, 1.8%] [-142, 6.9%] |

Outgo make-up, n5 (needs / known / owed / living): v1 22,200 / 1,583 / 1,400 / 10,100; v2 4,850 / 150 / 850 / 300; v3 6,968 / 917 / 2,500 / none; v4 4,750 / 300 / 2,000 / 1,220; v5 4,080 / none / none / 650; v6 10,550 / 2,000 / 2,000 / 7,900; v7 12,950 / none / 20,000 / none; v8 1,430 / none / 5,900 / 1,400; v9 2,980 / 375 / 2,347 / 600; v10 713 / 165 / 95 / 135; v11 1,778 / 35 / 102 / 120.

### 1b. Printed verdict, cash gap, slow month, dates

The plan now prints a slow-month line only for v2 and v7. Rule applied: covered in a usual month but short in a slow month counts as NOT covered. v2 and v7 are already not covered in the usual month, so the rule changes no verdict. No other plan prints a slow-month line (v1's bonus, v9's housing allowance and v11's Saturday job are not marked variable).

| person | printed status, covered, shortfall n5 [n4] [n2] | cash gap n5 [n4] [n2] | slow-month line and ruling | verdict match | date match |
|---|---|---|---|---|---|
| v1 | ok, covered, 0 [ok, 0] [ok, 0] | none [none] [none] | none; covered stands | yes | none named |
| v2 | shortfall, not covered, 1,250 [350] [3,850] | 4,717 on 2027-01-17; runs out 2026-12-24 [3,834 on 2026-12-20] [15,886 on 2026-12-09] | slow month: 3,500 comes in, 1,500 short of needs (the counsellor's bad-month income is also 3,500). Not covered in a usual month or a slow month | yes | none named |
| v3 | shortfall, not covered, 2,585 [2,585] [6,052] | 6,705 on 2026-12-01 [same] [17,105 on 2026-12-01] | none; not covered | yes | none named |
| v4 | ok, covered, 0 [timing_gap, 0] [timing_gap, 0] | 314 on 2026-12-24, text says savings cover it [136 on 2026-12-26] [1,645 on 2026-12-17] | none; covered | yes | none named |
| v5 | ok, covered, 0 [needs_info, 0] [needs_info, 0] | none [none] [none] | none; covered | yes | none named |
| v6 | timing_gap, covered, 0 [timing_gap, 0] [timing_gap, 0] | 11,395 on 2027-01-15 [1,532 on 2027-01-26] [12,785 on 2027-01-15]; counsellor 4,958 on 2027-01-15 | none; covered | yes | yes, 0 days [11 days late] [0 days] |
| v7 | shortfall, not covered, 18,950 [18,950] [25,450] | 2,093 on 2026-12-23 [same] [28,637 on 2026-12-23] | slow month: lowest month of the year, 2,000 comes in, 10,950 short of needs (n4 said 11,500, a guess). Not covered in either | yes | yes, 3 days early (counsellor about 2026-12-26) [3 early] [3 early] |
| v8 | shortfall, not covered, 7,330 [8,880] [8,880] | none; cash runs out 2027-11-04 [2027-09-10] [2027-11-01] | no income; none | yes | **no**, 41 days late against the counsellor's about 2027-09-24 [yes, 14 days early] [no, 38 late] |
| v9 | ok, covered, 0 [ok] [ok] | none [none] [none] | none; covered | yes | none named |
| v10 | ok, covered, 0 [ok] [ok] | none [none] [none] | none; covered | yes | none named |
| v11 | timing_gap, covered, 0 [needs_info, 0] [shortfall, 140] | 952 on 2026-12-03 [991 on 2026-12-03] [1,415 on 2026-12-03] | none | **no**: plan says covered, the counsellor says short 117.78 a month. Cause in section 10 | yes, 0 days [0] [0] |

## 2. Totals

- **Verdict match: 10 of 11; the original eight 8 of 8.** (n4 10 of 11 and 8 of 8; n2 11 of 11 and 8 of 8.) The one miss is v11, now a contradiction (covered against short) and not a "no verdict" as in n4, because the status is `timing_gap` with nothing open. No plan has status `needs_info`.
- **Dates: 3 of 4** named dates matched (v6 0 days, v7 3 days, v11 0 days); v8 missed by 41 days. n4 4 of 4; n2 3 of 4.
- **Like-for-like gap, share of counsellor income** (v8 left out, no income). Per person: v1 14.25, v2 8.70, v3 11.76, v4 0.00, v5 0.00, v6 12.12, v7 107.14, v9 0.04, v10 12.41, v11 6.25. v8 on its own base: 15.1% of must-pay.
  - Ten people: mean **17.3%** (n4 20.3%, n2 30.5%), median **10.2%** (n4 11.1%, n2 9.6%), worst **107.1% (v7)** (n4 107.1%, n2 153.6%).
  - Original seven (v1..v7): mean **22.0%** (n1 27.2%, n2 42.1%, n4 28.7%), median 11.8% (n1 17.7%, n2 14.9%, n4 14.8%), worst 107.1% (n1 71.7%, n2 153.6%, n4 107.1%). Better than n1 on the mean, worse on the worst case.
  - New three (v9, v10, v11): mean 6.2% (n4 0.6%, n2 3.5%). v10 went from 0.03% to 12.4% and v11 from 1.8% to 6.2%.
  - Without v7 the nine-person mean is 7.3%. v7 alone is 107% in all of n4 and n5.
  - Real improvements against n4: v2 (28.3 to 8.7), v4 (1.8 to 0), v5 (10.4 to 0), v6 (26.9 to 12.1). Real regressions: v10 (0.03 to 12.4), v11 (1.8 to 6.2), v8 (0 to 15.1). v1 and v3 unchanged to within the bonus and the baby.
- Gaps above about 10% of income: v1, v3, v6, v7, v10 (and v8, 15.1% of must-pay). Section 10.

## 3. Extraction, crashes, answers

**Totals over the 11 runs:** 102 cards (81 accepted, 21 opened as "which one / same as?", 0 rejected), 322 answers sent: 273 applied, 19 skipped (`unknown` or `declined`), 29 rejected, 1 no_effect. (n4, 11 runs: 101 cards, 336 answers: 259 applied, 58 skipped, 18 rejected, 1 no_effect. n2, 14 runs: 127 cards, 455 answers, 36 rejected.)

- **Cards wrongly rejected: 0 of 102.** The v6 nanny (5,000) is now accepted and in the state. The v9 number written in words stays accepted.
- **Cards accepted with a date the person did not give** (each marked `assumed: date` on the card, so visible): v1 c8 (due 2027-01-01 from "January"), v1 c21 (house deposit 2028-06-01 from "mid-2028", truth 06-30), v4 c7 (2027-09-01, corrected to 09-10 by `event.details:wedding`), v9 c8 (2029-01-01 from "2029", truth 2029-06-30, never corrected), v10 c11 (2027-11-01, truth 11-30), v11 c9 (2027-02-01, corrected to 02-10 by an answer). v6 c9 holds the person's own 45,000 (truth 48,000); a fix card replaced it. v10 c7 (96,000 a year) is flagged `missing: month` and asked.
- **"Engine left out" lines in apply (`dropWarnings`): 16 in 9 runs** (v1 Gold pounds and Zakat, no amount; v2 Day work, no amount, and Food, no schedule; v3 Rent, no schedule, and the cheques debt, no balance; v4 Savings account, no amount, and the bank loan, no balance; v5 Gold from uncle Gamal, purity out of range; v6 School fees, no month; v7 Home food, no schedule, and the wholesaler debt, no balance; v10 School fees, no month; v11 Overdraft account, Rent and Deutschlandticket). Every one had a matching question in the first listing (`fix:`, `schedule:` or `debt.balance`), and in every case the figure is in the final state or was removed on purpose (v4 stray savings, v5 gold account, v11 overdraft account; the v5 gold is carried as a debt of 15 g, the v11 overdraft as the account limit). No figure was lost through a drop line.
- **Figures lost without a question or warning (plan prints `warnings: none` or an unrelated warning):**
  - **v6: car licence and insurance 7,800 (due 2027-02-20) and servicing 6,000.** The tester sent both in `irregular.any`; that answer was rejected for ordering ("not an open question at this point"), then `car.car_insurance`, `car.car_licence` and `car.car_service` were answered `[]` in the same batch. The question never came back. Worth 1,150 a month in the counsellor's must-pay.
  - **v10: "Eating out and personal" 15,000 EGP (USD 276 a month) and the school bus 2,500 EGP (USD 46).** `lifestyle` and `transport.any` were rejected for ordering and not re-asked in rounds 2 or 3 (not in `answered`, not in the open list). The bus had also been applied through `card:c8`, then dropped when the tester answered the spawned `card:c8.same` ("looks like School fees", an education line matched to a transport line) with "The new one is already inside School fees". The option "They are two different things: keep both" was available, so that part is a tester error on a false match.
  - **v9: flat-goal deadline 2029-06-30.** `goals.any` was rejected for ordering; the goal kept the extractor's 2029-01-01, so the plan prints "LATE" on a date the person did not give.
  - **v8: credit-card minimum 1,550. v11: credit-card minimum 90.** Both were applied by `debt.payment:card.credit` (v11 also in `debts.any`), then a card `card:debt.payment-6875b96f.0` ("looks like what I already have") appeared and the tester chose "Keep what I have", which discards the payment. Its other options are "Use the new one (this drops your 31,000 / 2,700 for Credit card)", "keep both" and "none of these". None says "this is the payment on that card". Both plans print "Credit card ... pays 0/month; clears never". This is the only case where an `applied` answer's figure is absent from the final state (my check across all 273 applied answers: three hits, v8 1,550 and v11 90 twice).
  - **Never extracted and never asked (v11):** transfer fee 3.50, sports club 25, overdraft interest about 12 (the 12.5% rate was entered and applied; the plan prints "interest none printed"). Same as n2 and n4.
  - **Never asked (v2):** cleaning and household items 250. **v5:** the ECG, about 600 (no amount in the message, no question). **v1:** servicing 8,000 has no line of its own (9,500 "Servicing, yearly licence and insurance" is counted beside a second 9,500).
- **Crashes: 0.** No stack trace, `TypeError` or thrown error in any `answer-out-N.txt`, `plan-output.txt` or `determinism-output.txt`; all 11 `plan-err.txt` files are empty.
- **Silent no_effect: 0. Reported no_effect: 1.** v6 round 1 `housing.cost` (the tester sent the housing status as a fact): "nothing on file changed; the question stays open". Closed in round 2 with `none`.
- **Answers half-applied: 0 by the engine** (every `applied` answer wrote what it said, bar the three card-payment cases above, which were written and then removed by a later answer to a card the engine raised). **Dropped whole: 3** `rejected` answers that held a figure or field not recovered: v6 `irregular.any`, v10 `lifestyle` and `transport.any`; plus v9 `goals.any` (deadline only).
- **Correct answers refused: 3.** v6 `payments:irregular.c10`, "One payment of several", rejected in rounds 2, 3 and 4 with `this answer needs "How many payments in a year" as well`. Section 4 covers whether the format could carry the count. The v5 gold card, v1 label and v3 choice-plus-fact refusals of earlier rounds did not recur.
- **Rejected for ordering: 26** (reason "not an open question at this point (answers are applied in order, after the ones above it)"): v1 `goal.price:goals.c20`, `goal.price:goals.c21`; v2 `personal.any`; v3 `fix:debts.c5:debt_no_balance`, `debts.more:1`, `debt.balance:debts.c3`, `debts.rank`, `debt.standing:debts.c3`, `due:debts.c3`, `debts.more:2`; v4 `fix:debts.c5:debt_no_balance`, `goal.price:goals.c7`; v6 `fix:spend.c9:invalid`, `irregular.any`; v7 `fix:debts.c7:debt_no_balance`; v9 `transport.any`, `personal.any`, `car.car_insurance`, `goals.any`, `goal.price:goals.c8`; v10 `food.groceries`, `lifestyle`, `transport.any`, `debt.payment:card.credit`; v11 `personal.any`, `health.any`. Of 26, I find data lost in 4 (v6 `irregular.any`, v9 `goals.any`, v10 `lifestyle`, v10 `transport.any`); in the other 22 every figure is in the final state through another answer. n4 had 14 and no loss; n2 27.
- **Total rejected 29** = 26 ordering + 3 refused payments answers. No_effect 1.

**Per run summary:**

| run | answer rounds [n4] [n2] | sent / applied / skipped / rejected / no_effect | cards (accepted / opened / rejected) | final status; questions open at end |
|---|---|---|---|---|
| v1 | 2 [2] [2] | 27 / 25 / 0 / 2 / 0 | 21 (18 / 3 / 0) | ok, usable; 0 |
| v2 | 3 [2] [3] | 31 / 29 / 1 / 1 / 0 | 10 (8 / 2 / 0) | shortfall, indicative; 0 |
| v3 | 3 [2] [3] | 31 / 24 / 0 / 7 / 0 | 6 (4 / 2 / 0) | shortfall; 0 |
| v4 | 2 [2] [2] | 30 / 27 / 1 / 2 / 0 | 8 (8 / 0 / 0) | ok; 1 (`savings.rate`, set aside) |
| v5 | 2 [3] [4] | 20 / 20 / 0 / 0 / 0 | 7 (6 / 1 / 0) | ok, usable; 0 |
| v6 | 4 [2] [2] | 30 / 24 / 0 / 5 / 1 | 13 (11 / 2 / 0) | timing_gap, indicative; 1 (`payments:irregular.c10`, critical, refused 3 times) |
| v7 | 3 [3] [3] | 33 / 25 / 7 / 1 / 0 | 7 (6 / 1 / 0) | shortfall; 0 |
| v8 | 3 [4] [5] | 31 / 27 / 4 / 0 / 0 | 0 | shortfall; 1 (`debt.apr:card.credit`, set aside, the person does not know it) |
| v9 | 3 [2] [3] | 27 / 19 / 3 / 5 / 0 | 8 (7 / 1 / 0) | ok; 1 (`car.car_service`, critical, set aside as unknown) |
| v10 | 2 [3] [3] | 33 / 26 / 3 / 4 / 0 | 11 (6 / 5 / 0) | ok, usable; 2 (`goal.earmark`, `savings.rate`, set aside) |
| v11 | 3 [3] [5] | 29 / 27 / 0 / 2 / 0 | 11 (7 / 4 / 0) | timing_gap; 0 |

## 4. Questions a person could answer that the format could not carry

**How I counted.** A question counts when the persona truth or its "If asked" list holds an answer and neither the answer format in `ANSWERER.md` nor the card options had a way to carry it, so the question stayed open, was refused, or closed with a lost or wrong value. Questions the person cannot answer (an interest rate, a servicing cost not in the truth) and questions the tester chose to set aside are not counted.

**v6 `payments:irregular.c10`, the question you asked about.** The question reads "Is EGP 24,000 the whole year or one payment of several?" with two options and `critical: false` in the listing (the plan later prints it as `*` critical). The person can answer: 48,000 a year in two terms of 24,000, so "one payment of several", count 2. The format did not offer a way to say the count:
- The question text and options carry no count field, and `ANSWERER.md` (last modified 2026-12-01 22:16, before the n4 and n5 runs of 2026-12-02) has no entry for `payments:` questions and no field named for a count. Its choice section lists `day`, `anchor`, `month` and `date` for schedules only.
- The rejection text names the missing item as `"How many payments in a year"`, which is a label and not a key the tester could type.
- The tester sent the identical answer, `{ "choice": "One payment of several" }`, in rounds 2, 3 and 4 and never tried a count, so both causes apply: a format gap, and no attempt to probe it. The question stayed open and the school fee stays a single 24,000 term paced at 2,000 a month (counsellor 4,000, year 48,000).

| run | open at the end | refused, closed later | closed with a lost or wrong value |
|---|---|---|---|
| v1 | 0 | 0 | 1: the person's 9,500 for "servicing, licence and insurance" and the later 9,500 for "licence and insurance" are two records. The "same as" card (`card:car.car_insurance.0`) offers keep, update or keep both and no way to say "the first already contains this"; the tester chose "keep both" |
| v2 | 0 | 0 | 0 |
| v3 | 0 | 0 | 0 |
| v4 | 0 | 0 | 1: 4,000 EGP of the 1,500 AED remittance is wedding saving. `support.covers` lists medicine, loan, school, rent, bills, food, none; savings is not on the list, so the whole 1,500 stays support and the wedding goal is LATE |
| v5 | 0 | 0 | 0 |
| v6 | **1** (`payments:irregular.c10`, three refusals) | 0 | 1 (the same fee: the year is 24,000, truth 48,000) |
| v7 | 0 | 0 | 0 |
| v8 | 0 | 0 | 1: the card minimum 1,550 has no way to be attached to the card (see section 3) |
| v9 | 0 | 0 | 0 (the cash-half goal is now carried by the card option "Save only the half paid in cash") |
| v10 | 0 | 0 | 1: school fees are two payments (Feb and Sep, 48,000 each). The extractor asks only for a month; no `payments` question is raised for a yearly `spend` line (only for `irregular` records), so 96,000 sits in February |
| v11 | 0 | 0 | 1: the card minimum 90, as v8 |

Totals: 1 left open at the end (v6; n4 2, n2 2); 0 refused-then-closed (n4 1); 6 closed with a lost or wrong value (n4 5): v1, v4, v8, v10, v11 plus v6's fee. v9's earlier gap is closed.

## 5. Rounds, and whether the open count grew

Rounds (n4, n2 in brackets; sum 30 [28] [35]): v1 2 [2] [2], v2 3 [2] [3], v3 3 [2] [3], v4 2 [2] [2], v5 2 [3] [4], v6 4 [2] [2], v7 3 [3] [3], v8 3 [4] [5], v9 3 [2] [3], v10 2 [3] [3], v11 3 [3] [5]. If the conductor's count of 3 for v10 is right the sum is 31. v6's rounds 3 and 4 are pure retries of the refused payments question. Rounds fell for v5, v8 and v10 and rose for v2, v3, v6 and v9: the extra rounds are ordering rejections (v3, v9) and the refused payments answer (v6).

Open questions shown at the start of each round, total (unanswered in brackets where they differ):

- v1 25, 2, 0; v2 26, 4, 1, 0; v3 21, 8, 2, 0; v4 23, 7, 1 (0); v5 17, 3, 0; v6 25, 3, 1, 1, 1; v7 24, 8 (1), 1, 0; v8 18, 10 (9), 3 (1), 1 (0); v9 20, 5 (4), 2 (1), 1 (0); v10 24, 9 (8), 2 (0); v11 23, 5, 1, 0.

**The count never grew between rounds in any run.** v8's 18, 10, 3, 1 and v11's 23, 5, 1, 0 are monotone (n2: 18, 9, 4, 11, 7, 2 and 23, 7, 6, 11, 7, 2). v6 sits at 1 for three rounds because the one open question cannot be answered in the format.

## 6. Duplicate records in each final state

- **v1: one duplicate.** `irregular.c8` "Servicing, yearly licence and insurance" 9,500 (due 2027-01-01) and `spend.car.car_insurance.0` "Licence and insurance" 9,500 (annual, 10 January). The tester answered "keep both" to the "same as" card. Plan: known step 1,583 with two lines (9,500 and 9,500). The servicing 8,000 has no line. Same as n2 and n4.
- v2, v3, v4, v5, v6, v7, v8, v9, v10, v11: **none.** Checked in each `state.json`: v2 income merged (`inc.irregular` removed by `card:merge.incomes.c3`), one gam'eya, one uncle debt; v3 one debt (cheques 35,000, payment 2,500), phantom removed by merge; v4 one loan, one friend debt, father's medicine paid from the remittance and flagged `paid_from`; v5 one cash account (the "Cash at home" answer updated the tapped record), one gold account, one gold debt; v8 one card record and one laptop debt; v10 one card carrying the laptop plan, printed once; v11 one credit card record and one overdraft account, no chained ids.

## 7. Determinism

All 11 runs: same input, 200 builds, whole plan and hash identical **200/200**. Every record array shuffled (seeded), 50 builds (50 actually reordered something each time): identical **50/50** in all 11. The "answered" id list shuffled, 10 builds: identical **10/10** in all 11. (n4: the same 11 of 11; n2: v8 23/50 and v11 5/50.) The hash in each `plan-output.txt` equals `meta.inputHash` of the saved plan.

## 8. Status of the earlier defects

### 8a. The thirteen defects of REVALIDATION-2, section 9

1. **Card cascade (v8, v11): fixed.** No chained ids in either state; open counts 18, 10, 3, 1 and 23, 5, 1, 0. One spawned card per run remains, and answering it with "Keep what I have" removes the payment (new problem 1, section 11).
2. **Duplicate records in v11: fixed.** One credit card record, one overdraft account; no triple card payment.
3. **Shuffled-order determinism: fixed.** 50/50 in all 11, 10/10 for the answered list.
4. **Correct choice refused (v5 `card:c4`): not exercised.** The gold-in-grams figure was left out at extraction with a drop warning (purity out of range), then handled by a `fix:` answer that removed the stray account, and the 15 g came in through `debts.any` as a 15,000 mg debt. There were 0 refusals in v5, but the option that once failed was never offered.
5. **`household.partner` options but facts only (v6): fixed.** "Yes, kept separate" applied in round 1 in n4 and again in n5 (state: `partner: earns true, shares false`).
6. **A schedule choice plus a fact loses the fact (v3): fixed.** Food is 700 a week in the state and 3,033 a month in the plan, in n4 and n5.
7. **"Update it" on a second school-term card replaces the yearly record (v6): partly.** The card now offers "Another payment of School fees: one cost paid more than once a year", and a `payments:irregular.c10` question exists. The tester chose "Use the new one" and then the payments question was refused three times, so the fee is still one 24,000 term and not 48,000 (year 24,000; counsellor 48,000).
8. **A slow month higher than the month is accepted (v7): not exercised.** The tester set the three season lows aside as unknown and entered none; the slow-month line uses the lowest month, 2,000.
9. **Fixed costs filed as goals (v9 flight, v10 club, v4 flights): fixed.** v9 flight 2,400 and insurance 2,100, v10 club 221 and v4 two flights of 1,800 are all in the known-costs step.
10. **Bundle and later question both kept (v1 insurance): not fixed.** 9,500 twice, tester chose "keep both"; no option says the first record already contains the second.
11. **Transfer fee never extracted (v11): not fixed.** No 3.50 anywhere; no question asks for it. Sports club 25 and overdraft interest 12 are also absent.
12. **Ordering rejections cost a round: not fixed, and worse.** 26 of 29 rejections (n4 14 of 18, n2 27 of 36), and in 4 of the 26 a figure or field was lost without a re-ask (v6, v9, v10 twice).
13. **Extraction misses: partly.** 0 cards wrongly rejected (n4 1, n2 1); the number in words stays accepted; v10 asks for the month. A date the person did not give is still filled in on goals (v9 2029-01-01, v1 2028-06-01, v10 2027-11-01), each marked `assumed: date`; the v9 one is never corrected.

### 8b. The ten new problems of REVALIDATION-3, section 11

1. **v6 correct card rejected, nanny lost: fixed.** Nanny 5,000 accepted; 0 of 102 cards rejected.
2. **v4 wedding goal LATE: not fixed.** Plan: needs AED 2,979 a month, funded 2,230, reached 2027-10-01, deadline 2027-09-10. The counsellor has the goal about 21,950 AED ahead. The 24,000 AED Dubai savings counts as reserve and the 4,000 EGP of saving inside the remittance counts as support (section 4).
3. **v4 loan prints "pays 0/month, never clears": partly.** Now "pays AED 286/month (paid from the money sent to Money to family in Tanta); clears 2032-07-01; interest AED 8,402". The "never" is gone; the clear date is 2032 against the person's schedule ending 2030-01-05, because the 160,000 EGP is treated as a 14% reducing loan.
4. **v11 prints shortfall 0 with `needs_info`: partly.** The stuck insurance card is gone (the tester used the new option "None of these: I will add it myself" and added the insurance as a fact; 0 open at the end) and the status is `timing_gap`. The plan still says covered against a counsellor who says short 117.78, now because the card minimum 90, fee 3.50, overdraft interest 12 and club 25 are missing.
5. **v10 school fee as one lump of 96,000 in February: not fixed.** Plan: "School fees USD 1,764 due 2027-02-01: set aside USD 882/month". No `payments` question is raised for this line.
6. **v9 flat goal at the full 1,500,000: partly.** Target is now 750,000 through the card option "Save only the half paid in cash" and `saved` 180,000. The deadline is still the extractor's 2029-01-01 and the plan prints "needs SAR 1,568 a month, funded 0, LATE".
7. **v2 `c3` offered no "keep what I have": fixed.** Cards `c4` and `c5` offered "Keep what I have", the tester used it, and the usual month stays 2,100 (income basis 4,600, the counsellor's figure).
8. **v7 slow-month figure was a guess (11,500): fixed.** Now "your lowest month of the year, 2,000 comes in, 10,950 short of what you need", which equals the person's nine low months.
9. **v1 `goal.earmark` refused a renamed label: not exercised.** The tester chose "Keep what I have" on the account cards, so no rename happened and both `saved.where` and `goal.earmark` applied. The refusal did not recur; whether a rename still breaks the label match is not shown.
10. **v5 explicit 300 and 800 thrown away by a raised card: not exercised, outcome right.** The tester answered the bundle card `c3` with "None of these: I will add it myself"; the 4,000 bundle is not in the state, and food 2,400, medication 800, electricity and water 300 are. The `card:health.any.0` and `card:utilities.bills.0` cards were not raised.

**Count over the 23: fixed 9** (defects 1, 2, 3, 5, 6, 9; problems 1, 7, 8), **partly 5** (defects 7, 13; problems 3, 4, 6), **not fixed 5** (defects 10, 11, 12; problems 2, 5), **not exercised 4** (defect 4, defect 8; problems 9, 10).

## 9. v9, v10, v11 checks

- **Anything Egyptian the person did not say.** v9 (Riyadh): the only EGP figures are the ones she gave (14,500, 180,000, 750,000); no cheque, trust-receipt, gam'eya or zakat question; the standing question reads "could you lose the car, the home or something you own?" with "I could lose the car, the home or a service" and "Neither". The warning is `not_held: local prices: saving rates and gold prices`. v11 (Dortmund): no EGP in the state or the plan; neutral standing wording; the warning is `no_local_prices`. v10 (Cairo, country Egypt): every EGP amount was stated or answered (22,000, 14,000, 6,000, 2,500, 96,000, 15,000, 12,000, 1,800, 600, 400, 650,000); the standing question about cheques or a trust receipt is expected for an Egyptian profile (it sits on a USD card laptop plan). One trace persists in the profile block shown to the testers: an empty `"gameya": []` for all of them, v9 and v11 included.
- **Currencies converted, or reported left out.** `heldOut` is empty in all three plans. v9: 14,500 EGP shows as SAR 997 a month; the 180,000 EGP account and the 750,000 goal are converted; no EGP left standing in the money lines. v10: pound costs converted at about 54.4 (rent 22,000 EGP shows as 404; groceries 257; Uber 110; school fees 96,000 shows as 1,764; club 221). v11: 340 TND converted to about EUR 101.7 (owed step 102, against the counsellor's 99.28).
- **Three-decimal dinar amounts: not tested.** The message says "340 dinars", the state holds `340 TND`, an integer; no value with three decimals occurs in any candidate, state or plan.

## 10. Mismatches above about 10% of income, one line each

- **v1 (+6,199, 14.25%): counsellor's scope.** The engine averages the 76,000 yearly bonus into 49,833 (+6,333); the counsellor leaves it out and lists it apart. Outgo is +134 over (engine 35,283 against 35,149): zakat now 1,400 (tester gave 16,800, counsellor 1,400), subscriptions -40 and utilities +50, the doubled 9,500 and missing 8,000 servicing +124.
- **v3 (-917, 11.8%): counsellor's scope.** Needs 6,968 plus cheques 2,500 equals the counsellor's 9,468 exactly; the whole gap is the baby (delivery 8,000, items 3,000, 917 a month), which the counsellor's -1,668 leaves out.
- **v6 (+3,150, 12.1%): extraction, answers and format.** The school fee is one 24,000 term paced at 2,000 against 4,000 (-2,000; the count cannot be carried, section 4) and the car licence, insurance and servicing are missing (-1,150; ordering rejection, section 3). The catch-up step, which the rules leave out, asks 22,000 and funds 3,550. The cash gap lands on the counsellor's date (2027-01-15) with 11,395 against 4,958.
- **v7 (-15,000, 107.1%): engine.** The wholesaler's 60,000, due 2027-03-20, is set aside at 20,000 a month (funded 1,050) against an income basis that averages the season over twelve months (14,000); the counsellor spreads 60,000 over the year at 5,000. The base file is right and the date matches (3 days). The same figure in n4.
- **v10 (+323, 12.4%): answers and harness.** Outgo is short by 15,000 EGP eating out and 2,500 EGP bus (USD 276 and 46; sections 3, 4). Money otherwise matches to the dollar.
- **v8 (+1,550 on must-pay of 10,280, 15.1%): answers and format.** The card minimum 1,550 was dropped by "Keep what I have" on the spawned card; the run-out date moves to 2027-11-04, 41 days after the counsellor's.
- Under 10% but worth a line: **v11 (+128, 6.2%)** card minimum 90 (-90), club 25, fee 3.50, overdraft interest 12 (answers/extraction), +2.40 from the dinar rate; the verdict flips to covered. **v2 (+400, 8.7%)** cleaning 250 never asked and school paced at 150 against 300 (extraction and counsellor's arithmetic: she uses the full 3,600). **v4** matches to the unit; the plan still shows a cash gap of AED 314 on 2026-12-24 while 24,000 AED sit in savings, flagged as covered by savings in its own text. **v9 (+3)** and **v5 (0)** match.

## 11. New problems

1. **A card payment given in answer to a payment question is discarded (v8, v11).** `debt.payment:card.credit` writes the payment, then raises a "same as" card whose only non-destructive options cannot attach a payment to a card; "Keep what I have" removes it, "Use the new one" would drop the 31,000 or 2,700 balance. Result: card shows "pays 0/month; clears never", v8 outgo is 1,550 short, v11 verdict flips to covered.
2. **Ordering rejections lose figures and the question does not come back (v6, v9, v10).** Four rejected answers held data that never reached the state (v6 `irregular.any` 7,800 and 6,000; v10 `lifestyle` 15,000, `transport.any` 2,500; v9 `goals.any` deadline). The plans print no warning. Section 3.
3. **A question the format cannot answer holds a critical slot for three rounds (v6).** `payments:irregular.c10` is refused with a label, not a field name; no documentation of the count. Section 4.
4. **False "same as" match between a bus and school fees (v10).** The bus (a transport line) was offered as "looks like School fees"; the wrong option, chosen by the tester, silently removes the bus. The engine's match is the cause of the card.
5. **Plans in a shortfall print "pays 0/month; clears never" for debts whose payment is in the plan (v2 washing machine, v8 laptop, v11 card).** The line shows the funded amount (0), not the person's payment (450, 1,900, 90). Only v11's is a lost figure; v2's and v8's are the funded amount in an unfunded plan.
6. **v4 loan clear date moved from "never" to 2032-07-01** against the person's 2030-01-05, and 8,402 AED of interest is printed on a flat 14% loan treated as reducing.
7. **v6 and v10: a one-off or yearly school cost can not be given as a count of payments** (v6 refused, v10 never asked), the same gap seen from two sides.

## 12. What an owner should conclude

The engine is stable and honest on arithmetic: 10 of 11 verdicts match, nothing crashed, no card was wrongly rejected, the answer count never grew, and determinism holds 200/200 and 50/50 everywhere. Nine of the 23 earlier problems are fixed, five partly, five not, four not exercised. Most of the remaining money error comes from the answer path and not from extraction: an answer rejected for ordering can vanish with its figure (v6, v9, v10), and a card payment typed in answer to the payment question is dropped by the "same as" card it raises (v8, v11). One mismatch is the engine's own rule: v7's wholesaler debt paced over three months against a twelve-month income average (107%). Fix those two answer-path faults and the count field for yearly payments before the next round; the ten-person mean of 17.3% falls to about 7% without v7, which should be settled as a rule decision.

---

## n6 (five people)

Independent grading, 2026-12-02. People: v1, v6, v8, v10, v11. I read the five personas, and for each `runs/<id>/n6/` the files `candidates.json`, `log.json`, `questions-N.txt`, `a-N.json`, `answers-N.json`, `answer-out-N.txt`, `state.json`, `plan-output.txt`, `determinism-output.txt`, `plan-err.txt`, plus `replans/<id>/n6/plan.json` (hash only) and the n5 run beside each. Counting rules are the ones above (step "asked" amounts; catch-up left out; share of the counsellor's income, v8 of must-pay; verdict covered when printed shortfall 0 or covered; date within 14 days; a plan with no verdict counts as a miss, as v11 n4 did). Each figure is n6 followed by [n5]. I did not read engine, intake, market, check.mjs or CHANGES.md. Rounds are as the conductor gave them: v1 2, v11 3, v8 2, v10 3, v6 3.

### n6.1 Money, like for like

| person | counsellor: income / must-pay / surplus (+) or short (-) | income basis n6 [n5] | outgo = needs + known + owed + living n6 [n5]; catch-up asked / funded | like-for-like surplus n6 [n5] | difference, share of income n6 [n5] |
|---|---|---|---|---|---|
| v1 | 43,500 / 35,149 / +8,351 | 49,833 [49,833] | 35,283 [35,283]; 24,417 / 14,550 [24,417 / 14,550] | +14,550 [+14,550] | +6,199, 14.25% [+6,199, 14.25%] |
| v6 | 26,000 / 25,600 / +400 | 26,000 [26,000] | 25,350 [22,450]; 44,667 / 650 [22,000 / 3,550] | +650 [+3,550] | +250, 0.96% [+3,150, 12.1%] |
| v8 | 0 / 10,280 / -10,280 | 0 [0] | 10,280 [8,730]; no catch-up line [none] | -10,280 [-8,730] | 0, 0.0% of must-pay [+1,550, 15.1%] |
| v10 (USD) | 2,600 / 1,430.66 / +1,169.34 | 2,600 [2,600] | 1,430 [1,108]; 937 / 937 [937 / 937] | +1,170 [+1,492] | +0.66, 0.03% [+323, 12.4%] |
| v11 (EUR) | 2,045 / 2,162.78 / -117.78 | 2,045 [2,045] | 2,125 [2,035]; 175 / 0 [175 / 10] | -80 [+10] | +37.78, 1.85% [+128, 6.2%] |

Make-up n6 (needs / known / owed / living): v1 22,200 / 1,583 / 1,400 / 10,100; v6 15,550 / 4,900 / 2,000 / 2,900; v8 1,430 / none / 7,450 / 1,400; v10 759 / 165 / 95 / 411; v11 1,778 / 35 / 192 / 120. The split between steps changed for v6 (n5 10,550 / 2,000 / 2,000 / 7,900); only the sum is compared.

v6's small figure hides a wrong record: the known step carries school fees as 45,000 a year (3,750 a month) against the counsellor's 48,000 (4,000), and the plan puts the whole 45,000 due on 2027-01-01. The outgo gap is -250 only because the car licence and insurance (650) and servicing (500) are back and the nanny, utilities and personal costs are all present.

### n6.2 Printed verdict, cash gap, slow month, dates

No plan prints a slow-month line (no variable income marked in these five), so the slow-month rule changes nothing.

| person | printed status, covered, shortfall n6 [n5] | cash gap n6 [n5] | verdict match | date match |
|---|---|---|---|---|
| v1 | ok, covered, 0 [ok, covered, 0] | none [none] | yes | none named |
| v6 | needs_info, "covered: not said (an answer is still needed)" [timing_gap, covered, 0] | 36,296 on 2027-01-01 [11,395 on 2027-01-15]; counsellor 4,958 on 2027-01-15 | **no**: no verdict (n5 yes) | 14 days early, which is inside the rule, but the amount is 7 times the counsellor's and comes from the 45,000 lump [0 days] |
| v8 | shortfall, not covered, 8,880 [7,330] | none; runs out 2027-09-10 [2027-11-04]; counsellor about 2027-09-24 | yes | yes, 14 days early [no, 41 late] |
| v10 | ok, covered, 0 [ok, covered, 0] | none [none] | yes | none named |
| v11 | timing_gap, covered, 0 [timing_gap, covered, 0] | 991 on 2026-12-03 [952 on 2026-12-03] | **no**: plan says covered, counsellor short 117.78. The engine funds 40 of the 120 personal costs and counts the rest as living; the counsellor counts it as must-pay. Still missing: club 25, transfer fee 3.50, overdraft interest about 12 | yes, 0 days [0] |

Other printed changes: v10 car goal now "needs 1,086, funded 232, reached 2027-12-01, deadline 2027-11-01, LATE" [funded 554, on time]; the counsellor has the car feasible by about 15,589 USD. The cause is the two figures that came back (276 and 46 a month); the deadline 2027-11-01 is the extractor's (truth 2027-11-30).

### n6.3 Totals against n5 (same five people)

- Verdict match **3 of 5** [4 of 5]. Misses: v6 (no verdict), v11 (covered against short).
- Dates: 3 of 3 named matched [2 of 3]; v6 only on the letter of the 14-day rule.
- Like-for-like gap, share of income (v8 of must-pay): n6 v1 14.25, v6 0.96, v8 0.0, v10 0.03, v11 1.85. Mean **3.4%** [12.0%], median **0.96%** [12.4%], worst **14.25% (v1)** [15.1% (v8)]. Without v1 (the counsellor leaves the 76,000 bonus out; the engine averages it in, +6,333) the other four average 0.7% [11.5%].
- Rounds 13 [14]: v1 2 [2], v6 3 [4], v8 2 [3], v10 3 [2 by my count], v11 3 [3].

### n6.4 Extraction, answers, crashes

- Cards from the first listing: 53 [56], 43 accepted, 10 opened as "same as" questions, **0 rejected** (v1 21, v6 12, v8 0, v10 10, v11 10). Left out at extraction with a warning: v1 gold and zakat, v11 overdraft, rent schedule and ticket, v10 school fee schedule; each was asked and is in the final state (gold 40 g, zakat 16,800, ticket 63, rent 920, school fee February).
- Answers sent 152 [150]: applied 127 [129], skipped 15 (unknown or declined; n5 7), held 7 (kept and retried; the new outcome), **rejected 3** [13], no_effect 0 [1]. All 3 rejections are v6 `card:c6` (below). **Rejected for ordering: 0** [13 among these five].
- Crashes: **0**. All five `plan-err.txt` are empty; no error text in any answer-out, plan or determinism file.
- Open at end: v1 1 (`events.coming`, declined), v6 1 (`card:c6`, critical, engine-rejected), v8 2 (`debt.apr`, `card.costs`, unknown), v10 3 (`goal.earmark`, `savings.rate`, `card.inFull`, unknown), v11 0. The open count never grew between rounds (v1 24, 3, 1; v11 26, 3, 1, 0; v8 20, 9, 2; v10 23, 8, 5, 3; v6 23, 4, 3, 1).
- Dates the person did not give, still filled in: v1 Umrah 2027-01-15 is right, house deposit 2028-07-01 (truth 06-30); v10 car 2027-11-01 (truth 11-30); v1 bundle due 2027-01-01 (truth 2027-01-10).

### n6.5 The n5 faults

1. **"Keep what I have" dropped a card payment (v8 1,550, v11 90): gone.** The payment now travels in `card.inFull:card.credit` (field "What you pay on it each month"): v8 sent "No" plus 1,550, v11 "No" plus 90, both applied, both in the state (`paysInFull: no`, `payment`). v8 raised no "same as" card at all; v11's `card:c9` (credit card) was answered "Keep what I have" and the 90 survived (plan: "Credit card, in debt payment EUR 90"). v8 outgo is 10,280, the counsellor's figure to the pound; v8 owed step 7,450 holds 1,550, 1,900, 1,500 and 2,500.
2. **Answers rejected for ordering lost figures (v6, v10; v9 style): not seen.** The batch is now held, not rejected. v6 `irregular.any` applied in round 1 with the car licence and insurance 7,800 (due 2027-02-20) and servicing 6,000 (due 2027-09-01); both are in the state and the plan. v10 `lifestyle` and `transport.any` are no longer needed: eating out 15,000 EGP (276 USD) and the school bus 2,500 EGP (46 USD) are in the state and the plan, and the bus-versus-school-fees false match did not recur (the cards were the laptop and the savings). **What the "not applied" list holds at the end, all with the figure already in the state through another answer:** v1 `goal.price` for Umrah and the house deposit ("The full price", the default); v6 `car.car_insurance` and `car.car_service` (7,800 and 6,000, same records as `irregular.any`); v10 `debt.standing:card.credit` ("Neither", equals the stored `consequence: standard`) and `card.due:card.credit` (day 15, `dueDay` 15 is on the card); v11 `personal.any` (120, same as `lifestyle`); v8 none. Nothing was lost. Risk: these stay on the list forever; if one reopened it could add a second copy.
3. **v6 payments question and card:c6: not closed, and worse.** `payments:irregular.c10` never appeared. In its place `card:c6` ("second term is 24,000 due on January 15th") stayed open and critical for the whole run. The tester chose "Another payment of School fees: one cost paid more than once a year", the right option, in rounds 1, 2 and 3; each time the engine rejected it: `the engine could not use it: "School fees": unknown category "undefined"` (the candidate carries `cat: education.school`, so this is an engine fault, not a tester one). Result: school fee stays 45,000 a year in January, no 24,000 term, no count, status needs_info, cash gap 36,296 on 2027-01-01. The nanny 5,000 is correct.
4. **v1 9,500 bundle counted twice: not fixed.** `irregular.c6` "Servicing, licence and insurance" 9,500 (due 2027-01-01) and `spend.car.car_insurance.0` 9,500 (annual, 10 January) are both in the plan (known 1,583, two lines). The "same as" card (`card:car.car_insurance.0`) still offers keep, use new, keep both, none; the tester chose "keep both". Servicing 8,000 still has no line.

### n6.6 The new card questions

- **Pay in full (`card.inFull`):** v8 "No" with 1,550; v11 "No" with 90; v10 "unknown", never closed (the card is a laptop plan at 0%; plan correct). Applied answers were not dropped later.
- **Which costs go on it (`card.costs`):** v11 "None of them", v10 "None of them", v8 "unknown" (set aside). No cost was attached to a card, so nothing is counted twice or dropped because of it; the plan lines match the persona truth. Cosmetic: the option lists show raw category keys for records without a label (`housing.rent` in v11, `utilities.mobile` in v8 round 3).
- **Due day (`card.due`):** v8 20, v11 20, v10 15 (via `due:card.credit`), all on the card record. v10's plan still prints "a due day is assumed"; I could not tell which one.
- **Removed card:** no question about a removed card appeared in these five. The only removal answer was v11 `fix:accounts.c8:invalid` removing a stray "Overdraft" account; the overdraft is still carried through the Girokonto limit (plan: overdraft owed 480, interest 0).
- Duplicates in final states: v1 one (the 9,500 bundle); v6, v8, v10, v11 none. Debt payments: v10 laptop 95 once (card record, 760 owed, clears 2027-08-01), v8 laptop 1,900 once.

### n6.7 Determinism

All five: same input, 200 builds, whole plan and hash identical **200/200**; every record array shuffled, 50 builds (each reordered something), identical **50/50**; the "answered" id list shuffled, 10 builds, identical **10/10**. Hash in `plan-output.txt` equals `meta.inputHash` in `replans/<id>/n6/plan.json` for all five.

### n6.8 New problems and what is left

1. **Engine fault on the "Another payment" option (v6):** rejected three times with "unknown category undefined"; leaves a critical question open, the school fee a 45,000 lump on 2027-01-01, and the verdict empty. This is the one regression against n5 (v6 went from timing_gap covered with the cash gap on the right date to no verdict).
2. **v6 numbers look good and are wrong:** the like-for-like gap of 0.96% sits on a 45,000 fee against 48,000 and on a cash gap seven times too large.
3. **v10 car goal flipped to LATE** now that the real costs are in; counsellor says feasible. Goal deadline is the extractor's 2027-11-01.
4. **v10 school fees** are still one 96,000 lump in February; no count of payments is asked for a yearly spend line (same as n5).
5. **v11:** club 25, transfer fee 3.50 and overdraft interest 12 are never asked; verdict stays covered against short. **v1:** bundle twice, servicing 8,000 missing, 14.25% against the counsellor's scope.
6. Cosmetic: raw category keys in card option lists; held answers never leave the list.
