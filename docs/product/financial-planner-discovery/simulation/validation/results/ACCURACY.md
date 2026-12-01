# Accuracy of the planner prototype against the truth and the market

Independent assessment, 2026-12-01. Inputs: `personas/v1..v8.md` (truth tables, counsellor conclusions), `runs/*/*` (candidates, logs, states, plans), `results/never-asked-r1.md`, `people/*/base-notes.md`, `market-isolated.md`, `snapshot.js`, `../data/snapshot.js`, and the engine source to explain causes. Nothing outside `validation/results/ACCURACY.md` was changed. Per-run counts were entered by hand from dumps of every `candidates.json`, `log.json`, `state.json` and `plan.json`. Every rate and mean below is computed by one scratch script from those counts.

## Counting rules (apply to every table)

- **Fact** = a planning-relevant item. Part 1 counts facts the *message* states (an item named without an amount still counts, e.g. "zakat once a year"). Part 2 counts facts in the persona's *truth table*.
- **Correct card** = right kind of thing, right amount, right currency or unit, right schedule, judged against the message. Amounts the extractor rules forbid computing (EXTRACTOR.md rule 3: "do not convert, add up") are not errors when left out: v1 bonus "two months' salary" (76,000), v1 "5 gold pounds" (40 g), v7 "85 thousand, paid 25" (60,000). They are excluded from the exact-amount denominator and listed as derived amounts.
- **Invented** = a card for something not in the message, including a second card for one fact (a split).
- **Flagged** = a red check (`quote_not_in_text`, `amount_not_in_quote`, `currency_mismatch`), the only checks the harness rejects on. Neutral checks (`needs_readback`, `currency_assumed`, `date_assumed`) are reported separately. "Which one?" cards left open are counted as **open**, not flagged.
- A card that is accepted and then dropped by the engine's validity layer (`dropWarnings`, e.g. "no amount given") is still an accepted card; the drop is noted because it raises a fix question.
- **Exact-amount rate** = stated numeric amounts captured with the exact number / stated numeric amounts.
- **Duplicates** in the final profile (the same real thing recorded twice) count as *wrong*. Money completeness is given strict (duplicates wrong; the scorecard uses this) and ignoring duplicates.
- **Money** = monthly-equivalent flows: incomes plus must-pay and regular costs; yearly costs /12; one-off costs inside 12 months /12; balances excluded (they are in the fact count). Within 5% of the truth counts as correct (people's own round numbers).
- Engine figures are quoted as printed in `plan.txt` first. Where I compare like with like, the figure is labelled **derived (mine)**: engine income basis minus every asked amount in the must steps (needs, priority, known, social, standard) and lifestyle.

---

## 1. Extraction accuracy (27 runs with a message)

v8 said nothing (0 candidates) and is excluded.

| person | run | facts stated | cards | correct | wrong amount | wrong kind or place | wrong unit or currency | wrong schedule | invented | missed | red flags | of which right | false alarms | open | wrong cards accepted unflagged | precision | recall | exact amount |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | r1 | 23 | 21 | 20 | 0 | 0 | 0 | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 95.2% | 87.0% | 100.0% |
| v1 | x2 | 23 | 21 | 20 | 0 | 0 | 0 | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 95.2% | 87.0% | 100.0% |
| v1 | x3 | 23 | 21 | 19 | 0 | 1 | 0 | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 2 | 90.5% | 82.6% | 100.0% |
| v2 | r1 | 10 | 10 | 9 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 1 | 90.0% | 90.0% | 87.5% |
| v2 | r2 | 10 | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v2 | r3 | 10 | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v2 | r4 | 10 | 10 | 9 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 1 | 90.0% | 90.0% | 87.5% |
| v2 | r5 | 10 | 10 | 9 | 1 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 1 | 90.0% | 90.0% | 87.5% |
| v3 | r1 | 7 | 7 | 5 | 0 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | 2 | 71.4% | 71.4% | 100.0% |
| v3 | x2 | 7 | 6 | 4 | 0 | 1 | 0 | 0 | 1 | 2 | 0 | 0 | 0 | 1 | 1 | 66.7% | 57.1% | 100.0% |
| v3 | x3 | 7 | 5 | 3 | 0 | 1 | 0 | 0 | 1 | 3 | 0 | 0 | 0 | 1 | 1 | 60.0% | 42.9% | 100.0% |
| v4 | r1 | 8 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v4 | r2 | 8 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v4 | r3 | 8 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v4 | r4 | 8 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v4 | r5 | 8 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v5 | r1 | 9 | 7 | 6 | 0 | 1 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 85.7% | 66.7% | 100.0% |
| v5 | x2 | 9 | 7 | 6 | 0 | 1 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 85.7% | 66.7% | 100.0% |
| v5 | x3 | 9 | 7 | 6 | 0 | 1 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 85.7% | 66.7% | 100.0% |
| v6 | r1 | 12 | 12 | 10 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 91.7% | 83.3% | 100.0% |
| v6 | r2 | 12 | 13 | 11 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 92.3% | 91.7% | 100.0% |
| v6 | r3 | 12 | 12 | 10 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 91.7% | 83.3% | 100.0% |
| v6 | r4 | 12 | 12 | 11 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 100.0% | 91.7% | 100.0% |
| v6 | r5 | 12 | 12 | 12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 100.0% | 100.0% | 100.0% |
| v7 | r1 | 8 | 8 | 7 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 87.5% | 87.5% | 100.0% |
| v7 | x2 | 8 | 8 | 7 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 87.5% | 87.5% | 100.0% |
| v7 | x3 | 8 | 8 | 7 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 87.5% | 87.5% | 100.0% |

Precision = correct cards / cards. Recall = correct facts / facts stated. In v6 r2 one fact (household) came as two correct cards, so cards exceed facts.

**Totals over 27 runs:** 277 cards, 255 correct, 22 wrong. 25 red flags, 0 of them on a wrong card, 25 false alarms (all v2). Of the 22 wrong cards, 17 were accepted with no red flag and 5 were held open as "which one?" cards (v3 x2, x3: the split instalment; v5 r1, x2, x3: borrowed gold). 21 stated facts missed, 3 invented (all v3 splits). Exact amounts 196 / 199.

**Per person (mean of runs):**

| person | runs | precision | recall | exact amount |
|---|---|---|---|---|
| v1 | 3 | 93.7% | 85.5% | 100.0% |
| v2 | 5 | 94.0% | 94.0% | 92.5% |
| v3 | 3 | 66.0% | 57.1% | 100.0% |
| v4 | 5 | 100.0% | 100.0% | 100.0% |
| v5 | 3 | 85.7% | 66.7% | 100.0% |
| v6 | 5 | 95.1% | 90.0% | 100.0% |
| v7 | 3 | 87.5% | 87.5% | 100.0% |

**What was wrong, by person.**
- v1: Umrah goal has no date although "in Ramadan" is stated (all runs). Missed: servicing as its own cost (folded into the 9,500 card), and the monthly certificate interest income. x3 filed licence and insurance under `transport.car_service`. Derived, by rule not extracted: bonus 76,000, gold 40 g.
- v3: one loan ("the instalment 2,500" and "cheques with the trader") became two debts in every run. Missed: the household (wife, pregnant) in all runs; housing in x2 and x3; "no savings" in x3.
- v5: "took 15 grams of gold from my uncle" became gold *held* (an asset) in 3/3 runs. The card did carry the right reading as option two ("Gold I borrowed and must return"), so the harness left it open. Missed: the ECG (no amount) and the household (wife, unemployed son).
- v6: "School is 45,000 a year" lost its yearly schedule in r1, r2, r3 (no cadence); r4 and r5 kept `annual` but had no month, so the engine dropped them and asked. Missed: the husband pays the home (r1, r3, r4).
- v7: "last season about 150 thousand net" became an *irregular* income of 150,000 per occurrence in r1 and x3 (with no cadence in x2), so a season total reads as one month's pay. The wholesaler debt carries no balance (60,000 is derived).

**The five special cases.**
- **Arabic number-word voice note (v2).** Every run produced the five cost cards with the right amounts: tutoring 500, nursery 450, washing-machine instalment 450 with 8 left, gam'eya 400, food 3,000. Every run rejected all five on `amount_not_in_quote`: 25 rejections, 25 false alarms. I re-ran the guard (`intake/resolve.js guard()`) on the r1 quotes and got the same result. The number-word list knows `ألف` but not `خمسميت`, `أربعميت`, `تلات` or `تلاف`. So "food about 3,000" (`والأكل حوالي تلات تلاف`) is rejected, while the income card "best month 3,000" passes with only a neutral `needs_readback`, because its quote also contains `ألف`. The one wrong v2 card (r1, r4, r5: best month 3,000 stored as the *typical* value) passed under that neutral check. All five rejected costs came back later through questions, at the same amounts.
- **Contradiction (v6).** Nanny: "5,000 a month, though last month I think I paid 4,500". 5/5 runs took 5,000, which is right. The quote ends at "5,000 a month", so no check saw 4,500. School: the message says 45,000 a year; the truth is 48,000. 5/5 runs took 45,000 with no flag. r4 and r5 reached 48,000 only because the annual card without a month was dropped and the fix question was answered from the truth sheet.
- **Ambiguous amount (v3, "بقبض 1800" with no period).** 3/3 runs left the period empty; the card was dropped and a fix question asked, as it should be. In r1 the answer (weekly) was correct, but it created a *second* weekly income beside the tapped "Weekly pay", doubling income to 15,600 (see part 2).
- **Mixed language (v4).** 8/8 correct in 5/5 runs, including AED 11,000, "flat 14%" (rate type `flat`), 450,000 EGP for the wedding and 500 to Wael. Side effects: `currency_assumed` fired on the salary and the remittance although "AED" and "درهم" were said, because the currency list has no AED. In 5/5 runs, "savings in an account here" became a new account with no amount instead of matching the tapped "Dubai savings 24,000". The plan then stayed `needs_info` on that stray record.
- **Irrelevant personal details (v5).** Heart pain, the quarrel with the son and the fear: nothing was invented from them in 3/3 runs. The one plan-relevant item inside them, the ECG, was also dropped (no amount said), so it never reached the profile.

---

## 2. Final profile against the truth (20 full-flow runs)

| person | run | truth facts | correct | wrong | missing | facts correct | money correct (strict) | money ignoring duplicates |
|---|---|---|---|---|---|---|---|---|
| v1 | r1 | 28 | 21 | 5 | 2 | 75.0% | 72,457 / 84,982 = 85.3% | 93.6% |
| v2 | r1 | 20 | 13 | 4 | 3 | 65.0% | 5,950 / 11,150 = 53.4% | 94.6% |
| v2 | r2 | 20 | 11 | 4 | 5 | 55.0% | 5,400 / 11,150 = 48.4% | 89.7% |
| v2 | r3 | 20 | 11 | 4 | 5 | 55.0% | 5,400 / 11,150 = 48.4% | 89.7% |
| v2 | r4 | 20 | 12 | 4 | 4 | 60.0% | 5,800 / 11,150 = 52.0% | 93.3% |
| v2 | r5 | 20 | 13 | 3 | 4 | 65.0% | 7,300 / 11,150 = 65.5% | 93.3% |
| v3 | r1 | 15 | 8 | 2 | 5 | 53.3% | 5,918 / 18,185 = 32.5% | 89.2% |
| v4 | r1 | 21 | 17 | 1 | 3 | 81.0% | 18,620 / 19,270 = 96.6% (AED) | 96.6% |
| v4 | r2 | 21 | 18 | 1 | 2 | 85.7% | 18,820 / 19,270 = 97.7% | 97.7% |
| v4 | r3 | 21 | 16 | 2 | 3 | 76.2% | 18,320 / 19,270 = 95.1% | 95.1% |
| v4 | r4 | 21 | 17 | 1 | 3 | 81.0% | 18,620 / 19,270 = 96.6% | 96.6% |
| v4 | r5 | 21 | 18 | 1 | 2 | 85.7% | 18,820 / 19,270 = 97.7% | 97.7% |
| v5 | r1 | 19 | 10 | 3 | 6 | 52.6% | 5,580 / 9,580 = 58.2% | 58.2% |
| v6 | r1 | 17 | 13 | 2 | 2 | 76.5% | 45,600 / 51,600 = 88.4% | 88.4% |
| v6 | r2 | 17 | 13 | 2 | 2 | 76.5% | 45,600 / 51,600 = 88.4% | 88.4% |
| v6 | r3 | 17 | 13 | 2 | 2 | 76.5% | 45,600 / 51,600 = 88.4% | 88.4% |
| v6 | r4 | 17 | 14 | 2 | 1 | 82.4% | 49,600 / 51,600 = 96.1% | 96.1% |
| v6 | r5 | 17 | 13 | 3 | 1 | 76.5% | 49,600 / 51,600 = 96.1% | 96.1% |
| v7 | r1 | 14 | 10 | 2 | 2 | 71.4% | 17,450 / 31,950 = 54.6% | 98.4% |
| v8 | r1 | 18 | 11 | 0 | 7 | 61.1% | 8,850 / 10,280 = 86.1% | 86.1% |

Means over 20 runs: facts correct 70.6% (worst 52.6%, v5); money correct, strict, 76.3% (worst 32.5%, v3 r1); ignoring duplicates 91.4% (worst 58.2%, v5).

**Largest things missing or wrong at the end, and why.**

- **v1.** *Wrong:* the bonus is on file twice (tapped "Bonus" plus "Annual bonus" from the message, filled in by its fix question), +6,333 a month of income. Licence and insurance 9,500 is on file twice (the message card due 2027-01-01, plus the answer to `car.car_licence`). The salary account (85,000) and the Umrah account (60,000) are each on file twice. Cause: records are matched by exact label only (`resolve.js KEY`), and the answerer can only update a record by repeating its label. Zakat is 14,000 where the truth is 16,800: the tester gave the person's own estimate from the "if asked" answer. *Missing:* personal spending 4,000 a month and the certificate's earmark to the house deposit (never asked).
- **v2.** *Wrong:* all three incomes are on file twice in r1 to r4, and two of them in r5 (labels differ: "Irregular income" against "Day work (sewing and cleaning)", "Brother" against "Money from brother"). The support's 10th-to-20th arrival cannot be represented (base-notes). *Missing:* gas cylinder 200, mobile 150, cleaning 250 (never asked); the tuk-tuk 400 (r2, r3) and the pharmacy 150 (r2 to r5) only where the tester's answer to `children.costs` left them out. The mother is not in the household.
- **v3.** *Wrong:* income on file twice (tapped weekly 1,800 plus the fix-question weekly 1,800), +7,800 a month. The trader loan is on file twice: a phantom "Instalment" debt with no balance and 2,500 a month, beside "Cheques to trader" 35,000 at 2,500 a month, legal. It came from the extraction split; its three critical questions were answered "unknown" and stay open. *Missing:* baby delivery 8,000 and baby items 3,000, prenatal checks 400 and transport 650 (never asked), and the household.
- **v4.** *Wrong:* the loan instalment (about 292 AED) is counted on top of the 1,500 AED remittance that already pays it. The profile cannot say that one cost is paid out of another, and the question was never asked. In r3 the two flights became one 3,600 on 2027-04-10 (answer format). *Missing:* transport 450 (never asked); the gym 200 in r1, r3, r4 (the tester's lifestyle answer); the earmark of the 24,000 AED and 52,000 EGP to the wedding (never asked). Extra: a stray "Savings account" with no amount keeps the plan at `needs_info`.
- **v5.** *Wrong:* "food, electricity and medicine 4,000" is one record, and electricity 300 is also on file, so electricity counts twice. The truth for those three is 3,500. The Umrah goal (140,000) is not linked to the 25,000 cash set aside for it. *Missing:* the son's pocket money 200, doctor and transport 150, social obligations 250, miscellaneous 150, the ECG (about 600 within two weeks) and the household (all never asked: `never-asked-r1.md`).
- **v6.** *Wrong:* the 14,000 account is on file twice ("Main account" plus "Account"), in 5/5 runs. School fees are 45,000 *a month* in r1 to r3 (part 4). In r4 and r5, next year's fee is 48,000 due 2027-09-01 where the truth is 55,000 (27,500 due 2027-09-10). *Missing:* personal spending 2,000 (never asked); next year's school in r1 to r3. The licence-and-insurance split could not be expressed (one 7,800 bill).
- **v7.** *Wrong:* income. The harness's `base.json` holds the season one month late (Jan 2,000, Feb 30,000, Mar 80,000, Apr 40,000; the taps say Jan 30,000, Feb 80,000, Mar 40,000, Apr 2,000). That is a harness error, not the product's. The message card adds a second income of 150,000 (irregular, low month 2,000). The household lacks the wife. *Missing:* transport 500 (never asked) and the 85,000 of unsold stock. The trust receipt is on file with consequence `legal` from the extraction card; `debt.standing` was never asked.
- **v8.** *Missing:* transport 900, mobile 250 and the inhaler 280 (never asked); the 12 g of gold (never asked); the certificate's maturity on 2027-02-10 for 60,500 (no field: base-notes); the card's rate (the person does not know it: `unknown`); the household. Nothing on file is wrong.

---

## 3. Plan against the counsellor (r1, then the range over repeats)

"Printed" is the engine's own line. "Like for like" is **derived (mine)**: basis minus the asked amounts for needs, priority, known, social, standard and lifestyle. The hand figure includes lifestyle in all eight personas. Share = difference / hand monthly income.

| person | hand income | engine basis | hand outgo | engine outgo (derived) | hand covered or short | engine printed | like for like (derived) | difference | share of income | verdict same? | most urgent same? |
|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | 43,500 | 56,167 | 35,149 | 48,633 | +8,351 | ok, shortfall 0 | +7,533 | -818 | 1.9% | yes (covered) | no |
| v2 | 4,600 | 5,500 | 6,550 | 7,450 | -1,950 | shortfall 1,650; cash gap 1,219 on 2026-12-23 | -1,950 | 0 | 0.0% | yes (short) | yes (school fee 2027-01-25) |
| v3 | 7,800 | 15,600 | 9,468 | 10,918 | -1,668 | needs_info, shortfall 0, free 2,372 | +4,682 | +6,350 | 81.4% | **no** | partly |
| v4 (AED) | 11,000 | 11,000 | 8,270 | 7,612 | +2,730 | needs_info, shortfall 0 | +3,388 | +658 | 6.0% | yes (covered) | n/a |
| v5 | 4,800 | 4,800 | 4,730 | 4,780 | +70 | ok, shortfall 0 | +20 | -50 | 1.0% | yes (thin cover) | no |
| v6 | 26,000 | 26,000 | 25,600 | 92,017 | +400 a month; short 4,958 on 2027-01-15 | shortfall 65,117; cash gap 14,877 on 2027-01-20 | -66,017 | -66,417 | 255.4% | **no** | no (first missed: Nanny) |
| v7 | 14,000 (average) | 10,967 | 17,950 (with the 60,000 at /12) | 32,450 | -3,950 a month; cash runs out about 2026-12-26 | shortfall 21,483; cash gap 7,393 on 2027-01-10 | -21,483 | -17,533 | 125.2% | short: yes; date: no | partly |
| v8 | 0 | 0 | 10,280 | 8,850 | -10,280; liquid lasts to about end of March 2027 | shortfall 7,450; cash gap 0 | -8,850 | +1,430 | n/a (no income); 13.9% of must-pay | short: yes; run-out date: **no** | no |

Gross error (|income difference| + |outgo difference|, derived): v1 26,151; v2 1,800; v3 9,250; v4 658; v5 50 net, 1,550 inside outgo; v6 66,417 (r1), 26,750 (r4, r5); v7 17,533; v8 1,430.

Covered-or-short verdict reached: 6 of 8 (v3 and v6 wrong). Date verdicts (v6, v7, v8): 0 of 3 from the cash ledger. v6 r4 and r5 show the Jan 15 problem only as a known-cost line ("short on the day 7,100"). Mean absolute like-for-like difference: 67.3% of income (7 people, v8 excluded); median 6.0%; worst 255.4% (v6). Small differences in v1 and v2 come from errors that cancel, not from agreement (gross errors below).

**Causes, person by person.**

- **v1.** Income +12,667. *Input:* the bonus on file twice, +6,333 (part 2). *Rule:* the engine averages the yearly bonus into monthly income, +6,333; the counsellor keeps it out because the person "can't promise it". The counsellor's rule is more defensible for a "safe to save" figure. Outgo +13,484. *Rule:* known costs are asked at the pace to their due date, so this month carries 9,500 + 9,500 + 1,333 = 20,333 of car costs against the counsellor's 1,459 a month spread over the year (+18,874). *Input:* one of those 9,500s is the duplicate. *Rule:* zakat sits in the goals step, not must-pay (-1,400 of the counsellor's 2,859 yearly set-aside). *Input:* personal spending 4,000 never asked (-4,000); the `lifestyle` question is raised only when no lifestyle line exists (`questions.js`), and eating out was already on file. Small amounts net +10 (utilities 2,000 against 1,950, subscriptions 1,600 against 1,640). Check: 18,874 - 1,400 - 4,000 + 10 = 13,484. Gross error 26,151 (income 12,667 + outgo 13,484) nets to -818. Most urgent: the counsellor says the 9,500 (2027-01-10) and the 35,000 Umrah balance (2027-01-15) are paid "with no strain" from the 85,000 account. The engine funds the car costs, but marks Umrah **LATE** (reached 2027-03-01): goals are funded only from monthly flow, never from the spending balance (rule; the counsellor's is more defensible). House deposit: the engine targets 652,920 EGP over 19 months (34,364 a month) and does not net off the 300,000 certificate (earmark never asked). Market: the persona uses 50 EGP per USD.
- **v2.** Income +900, from two errors. *Input:* duplicate incomes +2,000 (brother counted twice; the second day-work record adds its low month). *Rule:* the variable income is planned on its low month (1,000) rather than the 2,100 average, -1,100. Outgo +900. *Rule:* the 1,800 term fee is asked in full against the counsellor's 300 a month (+1,500). *Input:* gas, mobile and cleaning missing (-600). The counsellor counts clothing as must-pay where the engine has it as lifestyle; the like-for-like includes lifestyle, so this nets to 0. Gross error 1,800 nets to 0. Most urgent: both name the school fee on 2027-01-25 (engine "first missed", "short on the day 700"). The gam'eya, which the counsellor would protect, is unfunded (0 / 400) in the engine. Repeats: printed shortfall 1,650, 1,100, 1,100, 1,500, 3,000; like-for-like differences 0, +550, +550, +150, -1,350 (0.0% to 29.3% of income). All five say short. r5's first missed is "Private tutoring", not the school fee.
- **v3.** *Input:* income doubled (+7,800); phantom debt +2,500; transport and prenatal missing (-1,050). The verdict flips: the engine shows money left over (free 2,372, starter reserve reached 2027-04-01) for a household 1,668 a month short before the baby and 4,418 short with it. The legal debt is funded first in the priority step, which is right for the cheques. The plan is stuck at `needs_info` on three questions about the phantom debt.
- **v4.** *Input:* transport 450 and gym 200 missing (-650). *Rule:* flights are in the goals step (-300). *Input or representation:* the loan payment is counted twice (+292). Net +658 (r2 and r5: +458, with the gym). Wedding: the counsellor finds him ahead by 21,953 AED. The engine reports "on time", funding 3,388 of 3,432 a month, because the 24,000 AED and 52,000 EGP sit in the reserve rather than the goal (earmark never asked). Loan: the tester gave a balance of 160,000 (close to the 161,500 left to repay), so the engine shows interest of 103 AED. The counsellor's point, a real cost of about 23% and 48,000 EGP to save by early payoff, never appears. On the package snapshot the whole plan collapses: income 0, every AED amount "left out: no rate for AED" (`plan-package.txt`).
- **v5.** *Input:* the bundle and the separate electricity add +800 against the truth; four never-asked lines remove -750; net +50. Gross error 1,550. Most urgent: the counsellor says the ECG (about 600) and medicine. The engine never heard of the ECG and instead flags the gold debt as "LATE for the date expected", "clears never". *Market:* the engine values 15 g at 83,541 (21k derived as 24k x 0.875); the persona uses 84,000.
- **v6.** Like-for-like difference -66,417 (r1 to r3) and -26,750 (r4, r5). *Rule:* the 24,000 term due 2027-01-15 is asked whole in the current month, and 7,800 due 2027-02-20 at 3,900 a month; the counsellor spreads school, car insurance and servicing over the year (5,150 a month) and treats the date in a calendar. *Input:* school 45,000 a month (r1 to r3; part 4), personal spending missing (-2,000). The engine says the month does not add up; the counsellor says it adds up by 400 and only 2027-01-15 is short. Cash: the ledger opens with 28,000 because the 14,000 account is on file twice. In r4 and r5 that hides the January gap (cash gap 0). **Derived (mine):** with 14,000 less opening cash, the r4 ledger's 15-30 January period ends at 8,326 - 14,000 = -5,674, close to the counsellor's -4,958. In r1 to r3 the ledger's gap of 14,877 on 2027-01-20 is computed with a 45,000-a-month school line at its funded share. Most urgent: r4 and r5 name the right item (first missed: "School second term (due 2027-01-15)"); r1 names the nanny, r2 and r3 the monthly school line.
- **v7.** *Rule:* season months are planned at 80% (`policy.variableIncomeBasis = 0.8`) and slow months at the low month. *Harness:* the base profile puts the season one month late. *Input:* the duplicate 150,000 record adds 2,000. **Derived (mine):** the basis 10,967 = 14,000 - 2,500 (rule) - 2,533 (month shift) + 2,000 (duplicate). Outgo: *rule:* the 60,000 trust receipt is asked at 20,000 a month for the three months to 2027-03-20, where the counsellor spreads it over the year; *input:* transport 500 missing. December: the counsellor's cash runs out about 2026-12-26. The engine shows no December gap: its ledger spends only the funded part of costs (10,816 in December against 12,950 needed), and the duplicate undated income adds 2,000 on 2026-12-31. The engine's first gap, 2027-01-10, is partly the harness's month shift (January income 2,000 instead of 30,000). Most urgent: both name the wholesaler ("short on the day 60,000"); the engine misses December.
- **v8.** *Input:* transport, mobile and the inhaler missing (-1,430). *Rule:* lifestyle is not in the printed shortfall (7,450 against 8,850). The run-out date is lost to an engine rule. With zero income nothing is funded, and the ledger pays costs only at their funded share. So the ledger has no outflows at all (`cashflow.periods`: one period from 2026-12-01 to 2027-05-04, income 0, due 0, spread 0, end 39,900) and reports "cash gap 0". It also reports the 50,000 certificate as a reserve "now", with targets "reached 2026-12-01". The counsellor: 39,900 lasts 3.9 months, and the certificate pays only on 2027-02-10. The spec (`08-planning-engine.md` section 6) says must-pays leave on their due dates and a negative balance sets `timing_gap`. The code (`cashflow.js`: `ratio = funded / want` for dated lines; the spread uses `funded`) pays unfunded must-pays at 0. The spec does not say what happens to a must-pay the waterfall could not fund. I classify this as an **engine rule that contradicts the spec's wording** (an error if the spec is read literally). Either way, the counsellor's rule is the defensible one. Most urgent: the counsellor says keep the 1,550 card minimum and decide a partial payoff. The engine's first missed is the gam'eya; the card shows "pays 0/month, clears never, interest 0" (rate unknown, left as an open critical question).

---

## 4. Drift diagnosis

The engine is deterministic: 5,600/5,600 identical rebuilds and 1,400/1,400 with shuffled records (`RUNS.md`). Every plan difference below traces to a difference in the profile.

**v6, shortfall 65,117 (r1, r2, r3) against 25,450 (r4, r5).**
1. Extraction of "School is 45,000 a year". In r1 to r3 the card has no `cadence`. In r4 and r5 it has `{"type":"annual"}` without a month.
2. Checks: the quote contains "a year", but no check compares a schedule with its quote. All five cards are accepted.
3. Engine validity: a spend with no cadence is valid, and `normalize.js` defaults it to monthly (`s.cadence ?? { type: 'monthly' }`), so r1 to r3 carry 45,000 a month. In r4 and r5 an annual cadence without a month is invalid ("a yearly schedule needs its month"), so the card is dropped and `fix:spend.cX:invalid` is asked.
4. Answer (r4, r5): "School fees 48,000, annual, month 9", which adds a yearly cost due 2027-09-01, asked at 48,000 / 9 = 5,333 a month.
5. Plan: r1 to r3 needs 60,550 (15,550 + 45,000), known 28,567, must 91,117, minus income 26,000 = 65,117. r4 and r5: needs 15,550, known 33,900 (adds 5,333), must 51,450, minus 26,000 = 25,450. Difference 45,000 - 5,333 = 39,667. That is the whole gap.
6. Knock-on effects: first missed (Nanny, School fees, School second term); level indicative against usable (the cash-gap cap in r1 to r3); nanny funded 1,800 against 5,000. Smaller differences: `housing.status` asked only when no housing card was extracted (r1, r3, r4); `household.partner` not asked in r5 (no adults card); licence or insurance category from answers; label wording.

**v2, income basis 4,000 in r5 against 5,500 in r1 to r4.** In r5 the support card's label, "Ex-husband support", equals the tapped record's label. The resolver therefore *updated* the tapped income (log: `action: update, targetId: inc.support, changes: [stability]`) and made it variable. That raised `income.low:inc.support`, answered 0 (it was missed in October), so its basis is 0. In r1 to r4 the labels differ ("Alimony from ex-husband", "Child support from ex", "Child support from ex-husband"). A new record is made and gets the low month 0, while the tapped record stays fixed at 1,500 and keeps 1,500 in the basis. Ironically, r5 is the run where matching worked, and it gives the most prudent basis. Other v2 drift: needs 4,500 (r1), 3,950 (r2, r3), 4,350 (r4, r5), because the `children.costs` answers listed different items (tuk-tuk 400 and pharmacy 150 in r1; neither in r2 and r3; tuk-tuk only in r4 and r5). Fix questions (`fix:incomes.cN:invalid`) appear only in r2 and r3, where the day-work card had no value and the support card no schedule.

**v4.** Lifestyle 1,020 against 1,220: the gym answered only in r2 and r5. Goals asked 4,331.71 against 4,106.71: in r3 the flights were answered as one 3,600 bill. Wedding funding 3,388 against 3,188 follows from the gym. Extraction was identical across 5/5 runs.

**Extraction-only repeats.**
- v1: x2 and x3 have basis 49,833 against r1's 56,167. The bonus card in x2 and x3 was never filled in, so there is no duplicate; in r1 the fix question filled it in, which made the duplicate. Known costs are 9,500 in x2 and x3 against 20,333 in r1 (the second 9,500 and the servicing came from r1's answers). x3's house deadline 2028-06-01 against 2028-07-01 changes goals asked from 34,364 to 36,273.
- v3: x2 and x3 have basis 7,800, because the dropped income card was not re-answered, so there is no duplicate. The instalment card was held open (options "shop instalment" or "home instalment"), and the cheque debt has no balance and is left out, so must-pay is only 3,700 and the plan is free 3,317. In r1 the instalment card had no options and was accepted.
- v5: needs 4,000 against r1's 4,580 (r1's utilities answers add 580).
- v7: x2's income card has no schedule and is dropped, giving basis 11,200 (168,000 / 12 x 0.8). x3 accepts the irregular 150,000; as an extraction-only run, none of its 25 open questions was answered, so it has no low month, giving basis 131,200 and **free 115,830 a month**. r1's answer (low month 2,000) caps it.

**Classification of every source found.**

| source | instances |
|---|---|
| Extraction wording or splitting | v6 school cadence (none against annual); v2 support label (merge in r5 only); v2 day-work value (3,000 against none); v3 split debt and option sets (accepted against open); v7 income cadence (irregular against none); v1 bonus and gold labels, house deadline, licence category; v6 housing and adults cards; v5 cash role; labels everywhere (`drift.md`: agreement 30.0% to 100.0% of signatures) |
| Flagged card rejected in one run and not another | **none**: v2's five red rejections are identical in 5/5 runs |
| Card left open in one run and accepted in another | v3 instalment (open in x2, x3; accepted in r1); v3 food (open in r1; accepted in x2, x3) |
| Question answered differently | v2 `children.costs`; v4 `lifestyle` (gym), `irregular.any` (flights); v6 utilities and car category labels; v1 r1 against x2 (fix questions answered, so duplicates exist) |
| Question asked in one run and not another | v2 `income.low:inc.support` (r5), `fix:*` (r2, r3), `debt.standing` (r3); v6 `fix:spend.*` (r4, r5), `housing.status`, `housing.paid`, `household.partner` (each follows from the extraction differences above) |
| Engine | **none**: no run-to-run difference with identical inputs. Deterministic rules *amplify* small input differences: a spend with no cadence becomes monthly; matching is by exact label; known costs are asked at the pace to their due date |

---

## 5. Market accuracy

**(a) Every value in the product's snapshot against the blind search.**

| value | product | product date and source type | blind | blind date and source type | difference | changes a plan? |
|---|---|---|---|---|---|---|
| USD/EGP | 54.41 | 2026-12-01, aggregator mid (open.er-api) | 54.42 (CBE board mid of 54.35 / 54.49) | 1 Dec 2026, news report of the CBE board | -0.02% | No. v1: 12,000 USD = 652,920 against 653,040 |
| Gold 24k per gram | 6,365 | 2026-12-01, mean of two aggregators | 6,613 | 1 Dec 2026, Youm7 roundup | -3.75% | No verdict change (below) |
| Gold 21k per gram (derived by the engine as 24k x 0.875) | 5,569.38 | as above | 5,810 (S4); 5,765 (S6) | 1 Dec 2026 | -4.14% / -3.39% | v5 debt 15 g: 83,541 against 87,150 (+3,609). 25,000 cash covers 4.30 g, not 4.49 g. Still unpayable from income. No change |
| Safe 3-year certificate | 18.75% | 2026-11-19, NBE via Banky | 18.75% (NBE, Banque Misr) | effective 8 Nov 2026, Masrawy, provider price | 0.00% | No |
| Inflation, urban | 12.7% | 2026-11-09, CAPMAS via Arab News | 12.7% | 10 Nov 2026, CAPMAS via EnterpriseAM | 0.00% | No |
| Liquid saving rate | none (null) | - | not found | - | missing in both | - |
| AED/EGP (validation snapshot only) | 14.57 | 2026-11-12, **taken from this same blind file** (S3) | 14.57; peg-derived 14.82 | 12 Nov 2026 | -1.68% against the peg-derived rate; **not an independent comparison** | No (below) |
| SAR/EGP (validation snapshot only) | 14.23 | same | 14.23; peg-derived 14.51 | 12 Nov 2026 | -1.94% against the peg-derived rate; not independent | No test person uses SAR |

Recomputed where it matters:
- **Dollar (v1).** The persona's 50 EGP per USD is 8.12% below market. At the product's 54.41 the deposit is 652,920, not 600,000, and the counsellor's own gap grows from 24,331 to 77,251. The verdict (the two goals do not both fit) is unchanged; the size of the gap is 3.2 times larger.
- **Dirham (v4).** The persona's 13.6 is 6.66% below the validation 14.57. Wedding: 33,088 AED (persona) against 30,885 (14.57) against 30,368 (peg-derived 14.82). The Egypt fund is worth 3,824 against 3,569 against 3,509 AED. The verdict (feasible) is unchanged. The package snapshot has no AED at all and drops every AED amount.
- **Gold (v1, v5, v7, v8).** The persona's 5,600 per gram of 21k is 3.61% below the blind 5,810. v1's 40 g: 222,775 (engine) against 232,400 (blind) against 5 pounds x 45,290 = 226,450 (blind gold-pound price). Gold is a store in every plan, so no verdict changes.
- **Nisab.** The persona v5 uses 85 g of 24k (about 97 g of 21k). The blind search finds Dar al-Ifta's rule is 85 g of **21k** (85 x 5,810 = 493,850 EGP). v5's net 29.5 g is below both, and v1 (672,000) is above both, so no verdict changes; the two rules differ.

Counts, out of 6 items (the 5 values the package snapshot holds or leaves null, plus AED and SAR as one item): within 1%: 3 (USD, certificate, inflation); within 5%: 1 (gold, -3.75%); more than 5% off: 0; missing: 2 (the liquid rate; AED and SAR, which are absent from the package snapshot, while the validation snapshot copied them from the blind file).

**(b) Found by the blind search, not held by the product.** AED and SAR rates (v4 needed AED; without them the plan is empty). The local 21k gram price and the gold-pound price (v1, v5, v7, v8; the engine's 24k x 0.875 is 3.39% to 4.14% low). The private minimum wage, 8,500 from 2027-01-01 (v3's 7,800 a month is below it). The nisab rule (v1, v5). The LPG cylinder at about 275 (v2, v3, v5 all buy cylinders). Fuel prices (v1, v6). Electricity bands (v2, v3, v5, v7). The WE internet price (v1). Mobile bundles. The CBE policy rates, and the 17 December 2026 meeting that can move certificate rates (v1 and v8 hold certificates). Government school and STEM fees. Tutoring examples. Samsung instalment prices (v6). Metro fares are in the research table and only in the package's Layla persona, not in the snapshot. Neither search found a credit-card rate (v8 needed one).

**(c) Stated costs against the blind ranges.**

| person | stated item | blind evidence | verdict |
|---|---|---|---|
| v1 | rent 11,000, New Cairo | 2-bed asking prices 35,000 to 95,000 (listings, not averages) | below the only range found; flat size unknown, not determinable |
| v1 | internet 450; mobile 400; utilities 1,100 | WE 150 to 395 before VAT (395 x 1.14 = 450); bundles 20 to 45; family-of-four example 380 + 145 + 232 = 757 | internet matches the top WE tier; mobile is above entry bundles (typical not found); utilities 45% above one family example |
| v1 | fuel 3,200; groceries 6,000 (single) | 95 octane 24.00 a litre (133 litres); single-adult groceries not found | plausible; not determinable |
| v2 | food 3,000, family of four, village | family of four 4,200 to 7,000 (Cairo-area households) | 28.6% below the lowest; rural not found |
| v2 | gas cylinder 200; tutoring 500 | LPG about 275; tutoring 2,700 (one family, all children) | gas -27.3%; tutoring not comparable |
| v3 | food 1,500 a month (message); truth 3,033 | family of four 4,200 to 7,000; couple not found | **implausibly low**: 35.7% of the lowest family figure. The product did not notice. x2 and x3 accepted 1,500 with no check; r1 got 3,033 only because the open card's question was answered from the truth sheet |
| v3 | wage 1,800 a week (7,800 a month) | private minimum wage 7,000 now, 8,500 from 2027-01-01 | below the new minimum from January; the product holds no minimum wage |
| v3 | rent 2,200 Alexandria; electricity 250; water 60; gas 225 | Alexandria rents not found; 380 / 145 / LPG 275 | rent not determinable; gas -18.2% |
| v4 | rent 2,800 AED shared flat, Dubai | Dubai bed space not found in AED | not determinable; nothing else found for Dubai |
| v5 | food 2,400 (truth); medicine 800; electricity and water 300; gas 200 | family of four 4,200 to 7,000 (urban); treatment and personal items 1,100 to 1,200; 380 + 145; LPG 275 | rural not found; gas -27.3%; ECG price not found |
| v6 | groceries 6,500 (three people); fuel 2,200 | 4,200 to 7,000; 92 litres at 24.00 | inside the range; plausible |
| v6 | school 48,000 a year; phone instalment 2,000 a month | private fee bands not found (STEM 10,000 to 50,000); Samsung 203 to 881 a month (tenor not shown) | not determinable; the phone payment is above every Samsung example, but price and tenor are unknown |
| v6 | nanny 5,000; car licence and insurance 7,800 | not found | not determinable |
| v7 | food 5,000 (family of five); home rent 3,000; utilities 700 | Shubra El-Kheima family of four 4,800; family rents 3,500 to 4,000; 757 | consistent; rent slightly below |
| v8 | transport 900; inhaler 280; card at 3.25% a month | metro 10 to 20 a trip; inhaler not found; card rate not found | not determinable |

The product has no plausibility check by design (DECISIONS D9: survey figures are "context at most, never a plan amount"). It flagged none of these.

**(d) The metro estimate.** Package persona Layla: 15 EGP x 2 trips x 22 days = 660 a month, dated 2026-03-27, source "R3 S17 Cairo Metro fares". Blind: 15 EGP for up to 23 stations from 27 Mar 2026 (Masrawy). The fare difference is 0.00%. The figure depends on the tier: 440, 528, 660 or 880 for fares of 10, 12, 15 or 20. A monthly one-zone pass of 310 EGP appeared in a search snippet that was not opened; if it applies, it is 53% below the estimate. People over 60 pay half.

---

## 6. Scorecard

| measure | mean | worst |
|---|---|---|
| Extraction precision (27 runs) | 90.5% | 60.0% (v3 x3) |
| Extraction recall (27 runs) | 85.6% | 42.9% (v3 x3) |
| Exact-amount rate (27 runs) | 98.6% (196 / 199) | 87.5% (v2 r1, r4, r5) |
| Red-flag precision | 0 of 25 red flags on a wrong card | 25 false alarms, all v2 |
| Wrong cards accepted with no red flag | 17 of 22 wrong cards | - |
| Profile completeness by money, strict (20 runs) | 76.3% | 32.5% (v3 r1) |
| Profile completeness by money, ignoring duplicates | 91.4% | 58.2% (v5 r1) |
| Profile completeness by facts | 70.6% | 52.6% (v5 r1) |
| Covered-or-short verdict same as the counsellor | 6 of 8 (75%) | v3, v6 wrong |
| Date verdict (runs out on a date) from the ledger | 0 of 3 (v6, v7, v8) | - |
| Absolute like-for-like difference, share of income (7 people, r1) | 67.3% (median 6.0%) | 255.4% (v6) |
| Repeatability v2 (5 runs) | status same 5/5; printed shortfall 1,100 to 3,000 | spread 1,900 = 41.3% of income |
| Repeatability v4 (5 runs) | status, basis and shortfall same 5/5; wedding funding 3,188 to 3,388 | spread 200 = 1.8% of income |
| Repeatability v6 (5 runs) | status same 5/5; shortfall 25,450 to 65,117 | spread 39,667 = 152.6% of income; three different first-missed items |
| Market values (package snapshot) | within 1%: 3; within 5%: 1; more than 5%: 0; missing: 2 | gold -3.75% (21k derived -4.14%) |

**Ten findings that matter most for a real user, ranked.**

1. **What you say twice is counted twice.** Tapped records and message records with different labels both stay; v3's wage is doubled (15,600 against 7,800) and the verdict flips from short to surplus. Source: label-only matching in `resolve.js`. The accepted card created the record (logged as `action: create` with no target, so the card gave no hint that it matched a tapped record); answering its fix question then made it count. Caveat: the harness accepts every card without a red check, and a real person might decline such a card. *Fix in one line: match message facts to tapped records by kind and amount, not label.*
2. **With no income, the plan never runs out of money.** The ledger pays costs only at their funded share. v8 shows no cash gap and a reserve "reached" today; v7's December gap is hidden. Source: `cashflow.js` uses `funded / want`, which contradicts spec section 6's "must-pays on their due dates". *Fix: pay must-pays in full in the ledger.*
3. **A yearly cost with no schedule becomes monthly.** v6's "45,000 a year" became 45,000 a month in 3 of 5 runs; shortfall 65,117 against 25,450. Source: the extraction drops "a year", and `normalize.js` defaults to monthly without asking. *Fix: no cadence means a question, not monthly.*
4. **Known costs land in this month's must-pay in full.** v6 "shortfall 25,450" for a month that adds up by 400; v7 -21,483 against -3,950. Source: the pace-to-due-date rule in the waterfall. *Fix: report the date shortfall separately from the monthly balance.*
5. **Egyptian number words are rejected.** 25 of 25 correct v2 cost cards were refused; 0 red flags hit a real error. Source: the `NUMBER_WORDS` list in `resolve.js` lacks Egyptian forms. *Fix: extend the list and add a test with the v2 quotes.*
6. **Everyday costs are never asked.** Personal spending (v1 4,000, v6 2,000), transport (v3, v4, v7, v8), small bills (v2 600, v5 750), baby costs 11,000 (v3), the ECG (v5). Source: the question catalogue. Transport is asked only of car owners (`questions.js`: `car.owned`, then fuel, servicing, licence and insurance), and `lifestyle` only when no lifestyle line exists. *Fix: one catch-all "what else do you spend on" question.*
7. **Debts are misread or split.** Borrowed gold became gold held (v5, 3/3 runs); one loan became two debts with a phantom 2,500 a month (v3, 3/3 runs). Source: extraction, and options the harness cannot pick. *Fix: present the option card to the person.*
8. **Money set aside for a goal is not linked to it.** v1 needs 652,920 instead of 352,920; v4's wedding reads as just on time instead of 21,953 AED ahead; v4's loan instalment is counted twice. Source: earmark questions are never asked, and the shape cannot say that one cost pays another. *Fix: ask "what is this money for" for every savings account.*
9. **Season totals read as a month.** v7's "150 thousand last season" was stored as a typical 150,000 per occurrence (3/3 runs); unanswered, it gives free 115,830 a month (x3). Separately, the harness's v7 base shifts the season one month. Source: extraction (income unit); harness (`people/v7/base.json`). *Fix: a check on irregular income far above the tapped income.*
10. **Market gaps.** 21k gold is derived 3.4% to 4.1% below the local price; there is no AED in the package snapshot (v4 plans nothing); there is no minimum wage or plausibility context (v3's food 1,500 passed in 2/3 extraction runs). Source: `data/snapshot.js` scope. *Fix: add local 21k, AED and SAR, and the minimum wage.*
