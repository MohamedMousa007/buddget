# Revalidation 2 (n2 runs for v1..v11, n3 for v2, v3, v6)

Independent grading, 2026-12-01. I read `personas/v1..v11.md`, `results/REVALIDATION.md`, and for every run folder `runs/<id>/n2/` (and `n3/` for v2, v3, v6): `candidates.json`, `log.json`, `questions-N.txt`, `a-N.json` (identical to `answers-N.json`, checked with `cmp`), `answer-out-N.txt`, `state.json`, `plan-output.txt`, `determinism-output.txt`, `plan-err.txt`, plus `replans/<id>/n2/plan.json`. I did not read anything under `engine/`, `intake/`, `market/`, `check.mjs` or `CHANGES.md`. I changed nothing except this file. Throwaway scripts were kept outside the repository.

Method notes:

- Figures come from `replans/*/plan.json`, summed by step (`alloc.parts`, tier by tier, minor units divided by 100). Its `meta.inputHash` equals the hash printed in `plan-output.txt` in all 14 runs, so it is the plan the testers saw.
- The `a-N.json` files hold only answers (`q`, `facts`, sometimes `response`). They contain no tester notes. For section 4 I used `answer-out-N.txt`, the `questions-N.txt` files and the persona truth tables.
- The harness folder has no per-run `plan.json`; the saved plan is in `replans/`.

## Counting rules (same as REVALIDATION.md)

- Like for like = engine income basis minus the asked amounts in `needs`, `known`, `owed` and `living`. Catch-up is left out and given separately.
- Difference = engine like for like minus the counsellor's covered-or-short figure. Share = difference divided by the counsellor's monthly income. v8 has no income, so its share is of must-pay.
- Verdict match: printed shortfall 0 or `needs_info` with shortfall 0 counts as covered. I also give the count when `needs_info` is treated as no verdict.
- Date match: first cash-gap or run-out date within 14 days of the counsellor's named date. Named dates: v6, v7, v8, v11.
- Amounts are in each person's plan currency: v4 AED, v9 SAR, v10 USD, v11 EUR, others EGP.

---

## 1. Per person

| person | counsellor: income / must-pay / covered or short | now (n2): basis / outgo / printed / like for like | difference (share); n1 share | verdict match | date match |
|---|---|---|---|---|---|
| v1 | 43,500 / 35,149 / +8,351 | 49,833 / 35,000 (+ catch-up 23,250 asked, 14,833 funded) / ok, shortfall 0, no cash gap / +14,833 | +6,482 (14.9%); n1 12.8% | yes | none named |
| v2 | 4,600 / 6,550 / -1,950 | 2,000 (typical 5,500) / 6,150 (+ catch-up 1,650) / shortfall 3,850, cash runs out 2026-12-09 (15,886) / -4,150 | -2,200 (47.8%); n1 47.8%. On the typical month: -650, difference +1,300 (28.3%) | yes | none named |
| v3 | 7,800 / 9,468 / -1,668 | 7,800 / 13,852 (+ catch-up 2,083) / shortfall 6,052, cash short 2026-12-01 (17,105) / -6,052 | -4,384 (56.2%); n1 32.1% | yes | none named |
| v4 (AED) | 11,000 / 8,270 / +2,730 | 11,000 / 7,970 / timing_gap, shortfall 0, covered true, cash gap 1,645 on 2026-12-17 / +3,030 | +300 (2.7%); n1 1.9% | yes | none named |
| v5 | 4,800 / 4,730 / +70 | 4,800 / 5,280 (+ catch-up 550) / needs_info, shortfall 0, covered null / -480 | -550 (11.5%); n1 17.7% | yes (counted covered; no verdict if needs_info is excluded) | none named |
| v6 | 26,000 / 25,600 / +400; short 4,958 on 2027-01-15 | 26,000 / 23,600 (+ catch-up 25,417 asked, 2,400 funded) / timing_gap, shortfall 0, cash short 2027-01-15 (12,785) / +2,400 | +2,000 (7.7%); n1 6.7% | yes | yes, 0 days (2027-01-15 both); n1 14 days |
| v7 | 14,000 / 17,950 / -3,950; runs out about 2026-12-26 | 7,500 (typical 14,000) / 32,950 / shortfall 25,450, cash runs out 2026-12-23 (28,637) / -25,450 | -21,500 (153.6%); n1 71.7%. On the typical month: -15,000 (107.1%) | yes | yes, 3 days early |
| v8 | 0 / 10,280 / -10,280; liquid lasts to about end of March 2027; 9.8 months (about 2027-09-24) with the certificate | 0 / 10,280 / shortfall 8,880 (lifestyle 1,400 not in it), cash runs out 2027-11-01 / -10,280 | 0 (0.0% of must-pay) | yes | **no**: 2027-11-01 is about 7 months after end of March, and 38 days after the 9.8-month date. n1 was 9 days late |
| v9 (SAR) | 6,900 / 6,305 / +595 | 6,900 / 6,102 (+ catch-up 525) / ok, shortfall 0, no cash gap / +798 | +203 (2.9%) | yes | none named |
| v10 (USD) | 2,600 / 1,430.66 / +1,169.34 | 2,600 / 1,412 (+ catch-up 392) / ok, shortfall 0, no cash gap / +1,188 | +19 (0.7%) | yes | none named |
| v11 (EUR) | 2,045 / 2,162.78 / -117.78; cash short 2026-12-03 | 2,045 / 2,305 (+ catch-up 175) / shortfall 140, cash short 2026-12-03 (1,415) / -260 | -142 (6.9%) | yes | yes, 0 days |

Income and outgo differences (engine minus counsellor): v1 +6,333 / -149; v2 -2,600 / -400; v3 0 / +4,384; v4 0 / -300; v5 0 / +550; v6 0 / -2,000; v7 -6,500 / +15,000; v8 0 / 0; v9 0 / -203; v10 0 / -19; v11 0 / +142.

## 2. Totals

- **Verdict match: 11 of 11; the original eight 8 of 8** (n1: 7 of 8, v5 was wrong). With `needs_info` counted as no verdict (v5): 10 of 11 and 7 of 8.
- **Date match: 3 of 4** named dates (v6, v7, v11). v8 fails. v6 now matches on the right bill (the 24,000 term on 2027-01-15, no invented 45,000 bill).
- **Like-for-like gap as a share of income, computed as in n1.** v8 is out of the mean (no income). Ten people enter: v1, v2, v3, v4, v5, v6, v7, v9, v10, v11.
  - Mean absolute gap, ten people: **30.5%**; median 9.6%.
  - Worst: **153.6% (v7)** (n1 worst 71.7%).
  - Original seven (v1..v7) only, to compare with n1's 27.2%: **42.1%** (n1 27.2%), median 14.9% (n1 17.7%). It is worse. v7 went from 71.7% to 153.6% and v3 from 32.1% to 56.2%; v5 improved from 17.7% to 11.5%; v1 12.8% to 14.9%; v2 unchanged; v4 and v6 about the same.
  - New people v9, v10, v11: mean 3.5%.
- Gaps above about 10% of income: v1 14.9%, v2 47.8%, v3 56.2%, v5 11.5%, v7 153.6%. v5 sits just over the line.

## 3. Extraction, crashes, answers

**Totals over the 14 runs (11 n2, 3 n3):** 127 cards (99 in n2), 455 answers sent: 388 applied, 30 skipped (`unknown` 28, `declined` 2), 36 rejected, 1 no_effect.

- **Cards wrongly rejected: 1.** v9 `c7` (flat in Egypt, 1,500,000 EGP): rejected with `red check: amount_not_in_quote`, because the person wrote "مليون ونص" in words. The amount was right. The goal came back later through `goals.any` as 750,000 EGP (the cash half), so no figure was lost. n1: 0 of 71.
- **Cards accepted with a visible flaw (my reading of candidates against truth): 8 of 99 in n2.** v1 c8 (9,500 bundle of servicing, licence and insurance), v1 c11 (2,000 bundle filed as electricity), v3 c3 (phantom "Instalment" debt), v5 c3 (4,000 food, electricity and medicine bundle filed as groceries), v6 c5 (invented month 9 and the person's 45,000 against the true 48,000), v10 c5 (invented month 1 for the school fee; true payments are February and September), v11 c9 (insurance due day invented as 2027-02-01; true 02-10), v11 c11 (second "Credit card" record beside the tapped `card.credit`). n1: 4 of 71.
- **Cards opened as "which one?" and then answered:** v1 2, v2 3, v3 2 (n3 1), v5 1 (never closed), v6 2, v7 1, v10 2, v11 3. v8 had no message, so 0 cards.
- **Crashes: 0.** No stack trace, `TypeError` or thrown error in any `answer-out-N.txt`, `plan-output.txt`, `determinism-output.txt`; all 14 `plan-err.txt` files are empty. n1 had 16 throws on `{ choice }`; those paths now give a clean rejection (for example `household.partner`: "this question is answered with facts, not a choice").
- **Silent no_effect:** 1 reported by the harness (v10 `debt.payment:card.credit`, "nothing on file changed; the question stays open"; the payment was already held on `debts.c7`, so nothing was lost). Card choices written as labels now work (n1: 9 silently ignored); a label that matches nothing is rejected with the list of valid options (v11).
- **Answers logged "applied" that changed nothing (my check: every money fact in an applied answer must appear in the final state):** 2, both the same defect. v3 n2 and n3 `schedule.check:spend.c4`: the tester sent `{choice: "Every week"}` plus a fact "food 700 a week". The engine applied the choice to the existing 1,500 record (so food became 1,500 a week = 6,500 a month) and dropped the 700 fact without a message. Everything else matched, though the check covers only facts with an amount. v5's 300 electricity was replaced on purpose by the "keep what I have" card answer.
- **Rejected answers, by reason (36):**
  - 27 "not an open question at this point (answers are applied in order)". These are answers sent before the question existed (v3 n2 8, v3 n3 2, v8 3, v11 3, v9 2, v1 1, v2 n2 1, v2 n3 1, v4 1, v5 1, v6 n2 1, v6 n3 1, v7 1, v10 1). The question came back next round; one round of tester effort lost each time.
  - v5 `card:c4`: 4 rejections, the same text each round, "the engine could not use it: debt \"Gold from uncle Gamal\": no balance and no payment given". The tester picked the right option each time ("Gold borrowed from my uncle Gamal that I must give back").
  - v6 n3 `household.partner`: 3 rejections, "this question is answered with facts, not a choice". The question shows three options but only accepts a fact (`earns: true`). Closed in round 4.
  - v1 `saved.where:goals.c20`: `heldIn "Umrah savings account"` matches no account by id or label (the record is "Umrah account"). Closed next round.
  - v11 `card:debts.any.0`: the tester wrote "update"; the card's valid answers are `update:card.credit`, `update:cards.c11`, `add`.

**Per run summary (n2 unless stated):**

| run | rounds | sent / applied / skipped / rejected / no_effect | cards (accepted / opened / rejected) | final status; open at end |
|---|---|---|---|---|
| v1 | 2 | 28 / 24 / 2 / 2 / 0 | 21 (19 / 2 / 0) | ok, usable; 1 (`events.coming`, declined) |
| v2 | 3 | 29 / 27 / 1 / 1 / 0 | 10 (7 / 3 / 0) | shortfall; 0 |
| v2 n3 | 2 | 28 / 27 / 0 / 1 / 0 | 10 (7 / 3 / 0) | shortfall; 0 |
| v3 | 3 | 38 / 24 / 6 / 8 / 0 | 5 (3 / 2 / 0) | shortfall; 0 |
| v3 n3 | 3 | 26 / 24 / 0 / 2 / 0 | 5 (4 / 1 / 0) | shortfall; 0 |
| v4 | 2 | 28 / 26 / 1 / 1 / 0 | 8 (8 / 0 / 0) | timing_gap; 1 (`savings.rate`) |
| v5 | 4 | 23 / 18 / 0 / 5 / 0 | 7 (6 / 1 / 0) | needs_info; 1 (`card:c4`, critical) |
| v6 | 2 | 24 / 23 / 0 / 1 / 0 | 12 (10 / 2 / 0) | timing_gap; 0 |
| v6 n3 | 4 | 28 / 24 / 0 / 4 / 0 | 13 (11 / 2 / 0) | timing_gap; 0 |
| v7 | 3 | 41 / 37 / 3 / 1 / 0 | 7 (6 / 1 / 0) | shortfall; 0 |
| v8 | 5 | 49 / 41 / 5 / 3 / 0 | 0 | shortfall; 2 (`debt.apr`, `debts.more:2`) |
| v9 | 3 | 26 / 18 / 6 / 2 / 0 | 8 (7 / 0 / 1) | ok; 2 (`debt.standing`, `car.car_service`) |
| v10 | 3 | 33 / 26 / 5 / 1 / 1 | 10 (8 / 2 / 0) | ok, usable; 2 (`goal.earmark`, `savings.rate`) |
| v11 | 5 | 54 / 49 / 1 / 4 / 0 | 11 (8 / 3 / 0) | shortfall; 2 (`debts.rank`, critical; `debts.more:4`) |

Question counts per round show the cascade: v8 18, 9, 4, 11, 7, 2; v11 23, 7, 6, 11, 7, 2 (rounds 4 and 5 grew after answers in rounds 2 and 3).

## 4. Open questions a person could answer but the tester could not express

**How I counted.** A question counts when the persona truth or "If asked" list has an answer, and the answer could not be carried by the answer format or the card options, so the question stayed open, was rejected, or closed with the wrong value. Questions the person truly cannot answer (an interest rate, a servicing cost not in the truth) and questions the tester chose to skip are not counted. The testers' reports are not in the files, so this is my reading of the questions against the truth.

| run | open at the end and blocked by format | blocked, then closed later | closed with a lost or wrong value |
|---|---|---|---|
| v1 | 0 | 1 (`saved.where`, label of the account) | 0 |
| v2 / v2 n3 | 0 / 0 | 0 / 0 | 0 / 0 |
| v3 / v3 n3 | 0 / 0 | 0 / 0 | 1 / 1 (700 a week dropped) |
| v4 | 0 | 0 | 0 |
| v5 | **1** (`card:c4`, answered correctly 4 times, refused 4 times) | 0 | 0 |
| v6 / v6 n3 | 0 / 0 | 0 / 1 (`household.partner`, 3 refusals) | 1 / 1 (school card: "update it" replaced the 45,000 yearly record with the 24,000 term; no option says "this is one term of the yearly fee") |
| v7 | 0 | 0 | 0 |
| v8 | 0 (`debts.more:2` is a re-asked "owe anyone else?", the person says none; `debt.apr` the person does not know) | 0 | 0 |
| v9 | 0 | 0 | 0 |
| v10 | 0 | 1 (`debt.payment:card.credit`, no_effect; 95 on the 15th is in the truth) | 0 |
| v11 | **1** (`debts.rank`: three options are all labelled "Credit card payment", the answer needs record ids) | 1 (`card:debts.any.0`, option key) | 0 |

Totals: 2 questions left open at the end that a person could answer (v5, v11); 4 blocked and closed later (v1, v6 n3, v10, v11); 4 closed with a lost or wrong value (v3 twice, v6 twice). Two more questions ended open only because the cascade keeps re-asking `debts.more:N` (v8, v11), where the person's answer is "none".

## 5. n2 against n3 (v2, v3, v6)

| person | basis n2 / n3 | outgo n2 / n3 | like-for-like gap n2 / n3 (share of income) |
|---|---|---|---|
| v2 | 2,000 / 2,000 | 6,150 / 6,150 | -2,200 / -2,200 (47.8% / 47.8%); difference between runs 0 |
| v3 | 7,800 / 7,800 | 13,852 / 13,852 | -4,384 / -4,384 (56.2% / 56.2%); difference 0 |
| v6 | 26,000 / 26,000 | 23,600 / 23,600 | +2,000 / +2,000 (7.7% / 7.7%); difference 0 |

The headline numbers are identical. Below them:

- v2: the same shortfall 3,850 and cash gap on 2026-12-09; only labels differ ("Gam'eya", "Youssef's school fees") and the hash (`e4800ac6` against `c2a7af6b`).
- v3: catch-up 2,083 against 1,833 (baby filed as two records of 8,000 and 3,000 in n2, one record of 11,000 in n3).
- v6: the nanny is a need in n3 (needs 15,550, living 2,900) and a lifestyle item in n2 (needs 10,550, living 7,900). The total is the same, but the reserve targets differ (starter 8,688 against 12,150, full 54,800 against 74,800), and so does the order in which the plan funds things. The tester gave the same answers; the engine's step for the nanny came from the card's category.

## 6. Determinism

All 14 runs: same input, 200 builds, whole plan and hash identical 200/200.

| run | shuffled record order, 50 builds | "answered" list shuffled, 10 builds |
|---|---|---|
| v1, v2, v2 n3, v3, v3 n3, v4, v5, v6, v6 n3, v7, v9, v10 | 50/50 identical | 10/10 |
| **v8** | **23/50**; first difference at `.meta.inputHash` | **4/10** |
| **v11** | **5/50**; first difference at `.meta.inputHash` | **3/10** |

n1 had 50/50 in all eight. The output reports only the first difference; it does not say whether any money figure moved, so I cannot say if the plans differ beyond the hash. Both failing runs hold records with chained ids (see section 9), which is consistent with an id-dependent order, but that is my inference, not something the output shows.

## 7. v9, v10, v11 specifically

**Anything Egyptian that the person did not say.**

- v9 (Riyadh): no EGP amount in the state that the person or the "If asked" list did not give (14,500 remittance, 180,000 Egypt account, 750,000 cash half). No cheque, trust-receipt, gam'eya or zakat question appeared. The standing question reads "could you lose the car, the home or something you own?". Market data: country SA, `legalRisk` false.
- v10 (Cairo): all EGP amounts in the state are stated (22,000, 14,000, 6,000, 2,500, 120,000 tap) or given in answer to a question (15,000, 1,800, 600, 400, 48,000 twice, 12,000, 650,000). The country is Egypt (`legalRisk` true), so `gameya.any` ("Are you in a gam'eya?") and "did you sign cheques or a trust receipt for it?" are expected. That wording was put on a USD credit-card laptop plan, which is an odd target but not a leak.
- v11 (Dortmund): nothing Egyptian in the plan, the questions or the state. Country DE, `legalRisk` false, no gam'eya question, neutral standing wording. One trace: the profile block shown to the tester in `questions-1.txt` carries an empty key `"gameya": []` for v9 and v11 (it also appears for v8 and v10, the other two I checked). Harmless, but it is an Egyptian field name in a German person's view.
- "Legal risk" standing questions: asked for all three (as `debt.standing`), neutral for v9 and v11, cheque and trust-receipt wording only for v10.

**Currencies converted or reported as left out.** `heldOut` is empty in all three plans; nothing was dropped and no warning other than `no_local_prices` (v9, v11) was raised.

- v9: 14,500 EGP became SAR 997.23 a month (rate about 14.54 against the counsellor's 14.5, a 2.77 difference); the Egypt account (180,000 EGP) and the goal (750,000 EGP) are in the plan in SAR.
- v10: every pound cost converted at 54.4 (rent 22,000 EGP = USD 404; school pace 8,000 EGP = USD 147.04); the 120,000 EGP account converted.
- v11: 340 TND converted to EUR 101.68 (`conv`: rate 0.29906 mid, as of 2026-12-01, from two named sources; the counsellor used 0.292, giving 99.28). The 3.50 EUR transfer fee never reached the plan. No warning about the dinar, and none was needed since it was converted.

**Three-decimal dinar amounts.** Not tested. The message says "340 dinars", so the candidate and the state hold `{amt: 340, cur: "TND"}`; no value with three decimals exists in any candidate, state or plan for v11. The persona's 340.000 appears only in the truth table.

## 8. Mismatches (verdict, date, or gap above about 10% of income)

No verdict is wrong (11 of 11). Dates: v8 only.

- **v1 (+6,482, 14.9%):** counsellor's own choice and engine rule. Income +6,333: the engine averages in the yearly 76,000 bonus (6,333 a month); the counsellor leaves it out ("I can't promise it") while listing it separately. Outgo -149 is made of zakat -233 (14,000 given against 16,800), subscriptions -40, car costs +125. The car line is two errors that nearly cancel: insurance counted twice (+792; the tester chose "A different one: add it" for the "same as" card, so answers) and servicing 8,000 missing as its own line (-667).
- **v2 (-2,200, 47.8%):** engine rule. Basis 2,000 is the sum of each income's slow month (1,000 + 0 + 1,000) against the counsellor's average income 4,600 (2,100 + 1,500 + 1,000). Outgo -400: cleaning and household items 250 never asked (extraction, question never asked) and the school term paced at 150 a month against the counsellor's 300 (engine). On the typical month the gap is +1,300 (28.3%), because the day-work record holds the good-month 3,000 (typical 5,500 against 4,600): the tester's answer for the best and worst month, not the average.
- **v3 (-4,384, 56.2%):** answers and engine. Food is 6,500 against the counsellor's 3,033: +3,467. The tester sent "700 a week", the engine applied the weekly schedule to the old 1,500 figure and dropped the 700 (section 3), giving 1,500 a week. Baby costs add +917 a month as known costs; the counsellor's -1,668 is before the baby, so that part is the counsellor's scope. The phantom 2,500 instalment of n1 is gone (the tester merged it into the cheques debt), so the n1 gap of +2,500 no longer exists. The gap grew because the food error is larger.
- **v5 (-550, 11.5%):** the person's own estimate and counsellor scope. The message's 4,000 for food, electricity and medicine against the true 3,500 (+500; the extraction is faithful, the person is wrong), plus the ECG paced at 50 (+50, a one-off the counsellor leaves out). The verdict is covered (shortfall 0) but the printed status is `needs_info` because of `card:c4`.
- **v7 (-21,500, 153.6%):** harness base, answers and engine. Income -6,500: the 12 base income records have the season shifted one month (Jan 2,000, Feb 30,000, Mar 80,000, Apr 40,000; the truth is Jan 30,000, Feb 80,000, Mar 40,000, Apr 2,000), and the tester then answered "slow month" with the true figures (Jan low 30,000 on a 2,000 month, Feb low 80,000 on a 30,000 month, Mar 40,000 on an 80,000 month). The plan accepted lows above the record's own value and ended with basis 7,500 (typical 14,000 is right). Outgo +15,000: engine rule K6 sets the 60,000 trust-receipt debt aside over three months (20,000 a month) where the counsellor spreads it over the year (5,000). The date still matches (3 days early).
- **v8, date:** engine ledger and scope. Run-out 2027-11-01 against about 2027-03-31 (liquid only) or about 2027-09-24 (with the certificate). My check: the 60,500 payout appears to be in the ledger now, and the ledger pays only the required items, 8,880 a month, not 10,280; 100,400 / 8,880 = 11.3 months, about the engine's date. The counsellor's 9.8 months uses 10,280. The money gap is 0.
- **v11, within 10% but with errors inside (-142):** +180 from two extra card minimum payments (duplicate records, section 9), -25 sports club never asked, -12 overdraft interest not in outgo, -1.10 Tunisia (rate +2.40, fee -3.50). The cash gap of 1,415 on the same date as the counsellor's 348 over the limit: the figures differ, and I did not trace why; the counsellor pays food and personal from cash, which the engine may not.
- **v4, within 10%, new false alarm:** the plan shows a cash gap of AED 1,645 on 2026-12-17 while 24,000 AED sit in savings; the counsellor sees no gap. n1 also had it.
- **v9 (+203, 2.9%) and v10 (+19, 0.7%):** the flight (v9, 200 a month) and the club membership (v10, 18.4 a month) are filed in the `goals` step and left unfunded ("short on the day 2,400" and "221"), so they fall outside like for like. Counsellor and engine disagree on the tier, not the amount.

## 9. New defects seen

1. **Card cascade (v8, v11).** Answering a "same as / update it" card without amounts spawns records with chained ids (`debts.debt.payment:card.credit.0`, `debts.debt.standing:cards.c11.0`, `card:merge.debts.debt.payment:card.credit.0`) and a new round of questions about each (payment, balance, standing, rate, security). Open questions per round: v8 18, 9, 4, 11, 7, 2; v11 23, 7, 6, 11, 7, 2. v8 ended with 2 open after 5 rounds (the state is clean: one card debt, one laptop debt); v11 with 2 open, including the critical `debts.rank`.
2. **Duplicate records in v11.** Two credit-card records (`card.credit` from the tap, `cards.c11` from the message), three card debts, plus a fourth derived from the card, and two overdraft debts (480 each). The plan prints four "Credit card" debts of 2,700 and three card payments of 90 (270 instead of 90), with unpaid-debt interest totals of EUR 476,812 and 571,600 and 19,539 for the overdraft.
3. **Shuffled-order determinism fails (v8 23/50, v11 5/50).** n1 was 50/50 in all eight runs. Both failing runs carry the chained-id records of item 1.
4. **Correct choice refused (v5 `card:c4`).** The right option was sent 4 times and rejected 4 times: the option "gold borrowed" creates a debt with no balance, and the harness refuses a write that leaves the engine without a balance. The 15 g is already on file through `debts.any`, so the card only keeps the status at `needs_info`. Cause on the extraction side: the option carries no grams.
5. **`household.partner` shows options but accepts facts only (v6 n3).** Three refusals, closed in round 4 with `earns: true`; the fact cannot say "kept separate" against "share costs".
6. **A schedule choice plus a fact in one answer: the fact is lost without a message (v3, both runs).** Food 700 a week became 1,500 a week.
7. **"Update it" on a second school-term card replaces the yearly record (v6, both runs).** The card offers update, keep or add; none says "one term of the same yearly fee". Result: the year's fee is 24,000, not 48,000; outgo -2,000 a month against the counsellor.
8. **A slow month higher than the month's value is accepted (v7).** Lows of 30,000, 80,000 and 40,000 on records worth 2,000, 30,000 and 80,000.
9. **Cost categories that are fixed in the counsellor's view are filed as goals (v9 flight, v10 club, v4 flights).** They are left unfunded and counted outside like for like.
10. **Duplicate between a bundle and a later question (v1 insurance).** The "same as" card was raised and the tester chose "add". The insurance stayed twice (+792 a month). This repeats n1 and is a tester choice, not an engine fault, but the offered options include `keep` and `update` and the plan has no way to tell the bundle 9,500 already contains the insurance.
11. **Transfer fee never extracted (v11).** Nothing in v9, v10 or v11 was dropped for currency; the 3.50 EUR fee on the Tunisia transfer is simply absent.
12. **Ordering rejections cost a round (27 of 36 rejections).** The harness needs the tester to send answers only for questions already open; dependent questions (`debts.more`, `personal.any`, `irregular.any`) are lost and re-asked.
13. **Extraction misses.** Month or day invented for a yearly or dated cost (v6 month 9, v10 month 1, v11 day 1 of February), and a number written in words refused (v9 `c7`).

Fixed since n1, from the files: no card label ignored (0 of 9 before), no thrown error (0 of 16), no phantom instalment in v3, no second income in v2, no 45,000 phantom bill in v6, v5 verdict now matches, v4 wedding on time (701 a month funded, reached 2027-09-01).
