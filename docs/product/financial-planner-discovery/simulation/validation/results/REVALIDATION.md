# Revalidation after the fixes (n1 runs)

Independent grading, 2026-12-01. I read `personas/v1..v8.md`, every file in `runs/v1..v8/n1/` (`candidates.json`, `log.json`, `answers-*.json`, `state.json`, `plan-output.txt`), `replans/v1..v8/n1/plan.json`, `ACCURACY.md` sections 3 and 6, `../../CHANGES.md` and `../../../19-validation-report.md` section 5. I changed nothing except this file. The checks below marked "in memory" rebuilt plans from a parsed copy of `state.json` with `engine/plan.js` and `intake/resolve.js` and wrote nothing. All eight rebuilt plans have the same input hash as the saved `replans/*/n1/plan.json`.

## Counting rules

- **Before** means the r1 row of `ACCURACY.md` section 3, the only per-person row it gives.
- **Like for like** means engine income basis minus the asked amounts in `needs`, `known`, `owed` and `living` (lifestyle). This follows ACCURACY's rule with the new step names. The new `catchup` step is left out: it holds what a dated bill needs beyond its steady yearly pace, and the counsellor spreads those bills over the year. Catch-up figures are given separately.
- **Difference** is engine like for like minus the counsellor's covered-or-short figure. **Share** is that difference divided by the counsellor's monthly income.
- **Verdict match** means the engine's printed shortfall gives the same answer (covered or short) as the counsellor. `needs_info` with shortfall 0 counts as covered, as in ACCURACY. I also give the count when that case is treated as no verdict.
- **Date match** means the engine's first cash-gap or run-out date is within 14 days of the date the counsellor names. Only v6, v7 and v8 name a date, as in ACCURACY.
- **Money completeness** uses ACCURACY section 2's rules: monthly equivalents, within 5%, and in the strict count a duplicate makes its item wrong. As in ACCURACY's r1 count, v1's 9,500 "servicing, licence and insurance" bundle covers servicing. If servicing is counted as missing instead, v1 falls from 96.4% to 95.6%.

---

## 1. Per person

| person | counsellor: income / must-pay / covered or short | before (r1): basis / outgo / printed / like for like / difference | now (n1): basis / outgo / printed / like for like | difference now (share) | verdict match before → now | date |
|---|---|---|---|---|---|---|
| v1 | 43,500 / 35,149 / +8,351 | 56,167 / 48,633 / ok, shortfall 0 / +7,533 / -818 (1.9%) | 49,833 / 35,900 (+ catch-up 23,250 asked, 13,933 funded) / ok, shortfall 0, no cash gap / +13,933 | +5,582 (12.8%) | yes → yes | none named |
| v2 | 4,600 / 6,550 / -1,950 | 5,500 / 7,450 / shortfall 1,650, gap 1,219 on 2026-12-23 / -1,950 / 0 (0.0%) | 2,000 (typical 4,600) / 6,150 (+ catch-up 1,650) / shortfall 3,850, cash runs out 2026-12-02 (16,117) / -4,150 | -2,200 (47.8%); on the typical month -1,550, difference +400 (8.7%) | yes → yes | none named |
| v3 | 7,800 / 9,468 / -1,668 | 15,600 / 10,918 / needs_info, free 2,372 / +4,682 / +6,350 (81.4%) | 7,800 / 11,968 / shortfall 4,168, cash short 2026-12-01 (16,705) / -4,168 | -2,500 (32.1%) | **no → yes** | none named |
| v4 (AED) | 11,000 / 8,270 / +2,730 | 11,000 / 7,612 / needs_info, shortfall 0 / +3,388 / +658 (6.0%) | 11,000 / 8,478 / needs_info, shortfall 0, `covered: null`, cash short 2026-12-20 (798) / +2,522 | -208 (1.9%) | yes → yes (no engine verdict) | none named |
| v5 | 4,800 / 4,730 / +70 | 4,800 / 4,780 / ok, shortfall 0 / +20 / -50 (1.0%) | 4,800 / 5,580 (+ catch-up 550) / shortfall 330 / -780 | -850 (17.7%) | **yes → no** | none named |
| v6 | 26,000 / 25,600 / +400; short 4,958 on 2027-01-15 | 26,000 / 92,017 / shortfall 65,117, gap 14,877 on 2027-01-20 / -66,017 / -66,417 (255.4%) | 26,000 / 27,350 (+ catch-up 66,667 asked, 0 funded) / timing_gap, shortfall 0, lifestyle 1,550 of 2,900 funded, cash short 2027-01-01 (53,835) / -1,350 | -1,750 (6.7%) | **no → yes** | 2027-01-01 against 2027-01-15: 14 days early, on the limit (see below) |
| v7 | 14,000 / 17,950 / -3,950; runs out about 2026-12-26 | 10,967 / 32,450 / shortfall 21,483, gap 7,393 on 2027-01-10 / -21,483 / -17,533 (125.2%) | 18,967 (typical 26,500) / 32,950 / shortfall 13,983, cash runs out 2026-12-23 (13,586) / -13,983 | -10,033 (71.7%) | yes → yes | **no → yes** (3 days early) |
| v8 | 0 / 10,280 / -10,280; liquid lasts to about the end of March 2027 | 0 / 8,850 / shortfall 7,450, cash gap 0 / -8,850 / +1,430 (13.9% of must-pay) | 0 / 10,280 / shortfall 8,880 (lifestyle 1,400 not in it), cash runs out 2027-04-09 / -10,280 | 0 (0.0% of must-pay; no income) | yes → yes | **no → yes** (9 days late) |

Income and outgo differences now (engine minus counsellor): v1 +6,333 / +751; v2 -2,600 / -400; v3 0 / +2,500; v4 0 / +208; v5 0 / +850; v6 0 / +1,750; v7 +4,967 / +15,000; v8 0 / 0.

**Causes, person by person.**

- **v1 (+5,582).**
  - Income +6,333. *Engine rule:* the yearly bonus is averaged in; the counsellor leaves it out ("I can't promise it"). The bonus is now on file once, because card c2 updated the tapped `inc.bonus`.
  - Outgo +751:
    - Internet 450 and mobile 400 are on file twice, +850; the 2,000 bundle itself is +50 against the true 1,950. The message card "Utilities, internet and mobile 2,000" was filed under `utilities.electricity`, so `bills.other` asked for internet and mobile and the tester answered them. *Traced to extraction (a bundle filed under one category) plus the new bills question.* No "same as" card was raised.
    - Insurance is on file twice: the message card c8 "servicing, licence and insurance" 9,500, due 2027-01-01, plus the answer to `car.car_insurance` 9,500, due 2027-01-10. The engine did raise "same as this one?" (`card:car.car_insurance.0`), and the tester chose `add`. *Card decision:* +124 against the counsellor's 667 + 792.
    - Zakat is 14,000 against the true 16,800, -233. *Answer:* the tester gave the person's own estimate.
    - Subscriptions are 1,600 against 1,640, -40.
  - Before, the -818 was two large errors that cancelled (gross 26,151, |income difference| + |outgo difference|). By the same rule the gross is now 7,084; summing every component separately it is 7,630.
  - Unchanged: Umrah is LATE (goals funded 0), and the house deposit does not net off the certificate.
- **v2 (-2,200).**
  - Income -2,600. *Engine rule A4 (adopted):* the basis is each income's slow month (1,000 + 0 + 1,000) against the counsellor's average (2,100 + 1,500 + 1,000). The basis of 2,000 is the counsellor's own worst month (short 4,550), so the 47.8% comes from which counsellor figure is compared, not from a wrong record. The message's "Day work" card has a slow month but no amount, so it is left out. It is no longer a second income: before it was +2,000 of duplicates.
  - Outgo -400:
    - Cleaning and household items 250 were never asked (no question covers them). *Question never asked.*
    - The 1,800 term fee is paced at 150 a month plus a 1,650 catch-up, against the counsellor's 300 a month for the year. *Engine rule.*
  - Most urgent: both still name the school fee on 2027-01-25 (short on the day 1,800). The gam'eya and the instalment get 0, because `debts.rank` stayed open (section 3a).
- **v3 (-2,500).** The phantom "Instalment" debt (2,500 a month, no balance) sits beside "Cheques to the trader" (35,000 at 2,500, legal). *Extraction split (finding 7 of ACCURACY, still present).* The wage is no longer doubled: the engine raised `card:c1` ("same as Weekly pay") and the tester chose `keep`. Baby costs (11,000 by April) are not on file. `irregular.any` asks about "costs that come once or twice a year", and the tester answered none. That is a question never asked for a one-off event, but it does not affect this comparison, because the counsellor's -1,668 is before the baby.
- **v4 (-208).**
  - Father's medicine, 216 AED, was added through `health.any` on top of the 1,500 AED remittance that already pays it. The loan instalment, 292 AED, is still counted on top of the same remittance. Together +508. *The profile cannot say that one cost is paid out of another, and nothing asks.*
  - Flights are in the goals step, -300. *Engine rule.*
  - The status stays `needs_info` on the stray "Savings account" card with no amount (the same as before).
  - New against the counsellor: the wedding reads LATE (funded 2,461 of 3,432 a month, reached 2027-12-01). Before it read on time. The counsellor finds him 21,953 AED ahead. The 24,000 AED and 52,000 EGP are still in the reserve (27,569 AED now), not in the goal: the earmark is never asked. The engine also shows a 798 AED gap on 2026-12-20 in the spending account, while 24,000 AED sit in savings.
- **v5 (-850, verdict now wrong).**
  - The message's "food, electricity and medicine about 4,000" is the person's own figure; the truth is 3,500. +500. *A record that holds the person's estimate.*
  - Electricity 300 was added again through `utilities.bills`, because the bundle is filed under `food.groceries`. +300. *Traced to extraction (a bundle in one category) plus the bills question.*
  - The ECG pace adds +50.
  - Before, the four lines that were never asked (pocket money, doctor and transport, social obligations, miscellaneous: 750) cancelled this error. They are now asked and on file (B10), so the error shows and the 70 margin becomes a shortfall of 330. The ECG is now on file (600 due 2026-12-15, short on the day 600), and the counsellor names it as most urgent. `card:c4` (the gold) is still open (section 3a). The gold debt itself came in through `debts.any`.
- **v6 (-1,750; verdict and date reached, the date at the limit).**
  - School is on file twice: "School is 45,000 a year" (card c5), with month 1 invented by the extractor, so it is due 2027-01-01; and "the second term is 24,000 due on January 15th" (card c6). That makes 5,750 a month against the counsellor's 4,000 (48,000 / 12). *Extraction: a split, an invented month, and the person's 45,000 against the true 48,000.* "Same as" checks compare a card with records already held, not with other cards from the same message, so it was not caught.
  - Every other line matches the counsellor to the pound.
  - The engine says covered (shortfall 0, `timing_gap`). Like for like is -1,350 only because lifestyle (personal 2,000, subscriptions 900) is funded 1,550 of 2,900.
  - The ledger's first gap, 53,835 on 2027-01-01, is the phantom 45,000 bill. **Derived (mine):** without it, the ledger's 30 December balance of -34,299 would be +10,701, and the first gap would fall on 2027-01-15 (about -300 on the day, about -8,700 before the 30th pay). The counsellor's gap is -4,958 on 2027-01-15. The date is reached by the 14-day rule, but from the wrong bill.
- **v7 (-10,033; date reached).**
  - Owed 20,000 a month against the counsellor's 5,000 (60,000 over the year). *Engine rule K6 (adopted):* a legal-risk sum due once is set aside in full over the three months to 2027-03-20, before lifestyle. -15,000.
  - Income +4,967:
    - The message card "about 150 thousand net last season" became a second income beside the 12 tapped month records. The tester's answer to `schedule:incomes.c1` (yearly, February) made it a yearly 150,000 planned at 80%, +10,000. *Extraction (a season total as one income) plus the "same as" check missing it.*
    - The three season months have no slow month (answered unknown), so they fall back to 80%, -1,867. *Engine rule A4.*
    - The tester gave April a slow month of 2,000 (true), but the harness's base still has April at 40,000, one month late. -3,167. *Harness base (`people/v7/base.json`).*
  - Run-out 2026-12-23 against about 2026-12-26: within 3 days. December was not affected by the month shift.
- **v8 (0).** Every must-pay line is on file at its true amount (10,280).
  - Run-out 2027-04-09 against about the end of March. That is 9 days late, for two reasons:
    - The ledger pays only required items, so the 1,400 of lifestyle does not leave cash.
    - The certificate's 60,500 on 2027-02-10 is recorded (`maturesOn`, `maturityValue`) but is not a ledger inflow (`cashflow.payouts` is empty). So the counsellor's second figure, 9.8 months with the certificate, never appears.
  - So the date match rests on that omission (section 3b item 6). Once the payout enters the ledger, the run-out moves to autumn 2027, which matches the counsellor's second figure and not the end of March.
  - The card shows interest 0 and "clears never", because its rate is unknown and the person does not know it. The engine correctly invents no rate.

---

## 2. The ten findings of the validation report (section 5)

| # | Finding | Status in n1 | Evidence |
|---|---|---|---|
| 1 | Something said twice is counted twice | **partly** | Fixed where a "same as" card was raised and answered: v3 wage (`card:c1` keep, basis 7,800 against 15,600), v1 bonus (c2 updated `inc.bonus`), v1 accounts (c18, c19 keep), v6 account (c9 keep, opening 14,000 not 28,000), v2 incomes (no second income). Still twice: v7 season 150,000 (+10,000 a month), v6 school (45,000 yearly plus 24,000 term), v3 instalment (+2,500), v1 internet and mobile (+850) and v5 electricity (+300) through the bills questions, v1 insurance (card raised, tester chose `add`). Duplicate records in money: 7 in 5 people (v1 3: internet, mobile, insurance; v3, v5, v6, v7 1 each). r1 before: 5 people (v1, v2, v3, v6, v7) |
| 2 | "45,000 a year" became 45,000 a month | **fixed** | v6 card c5 kept `annual`; the plan sets aside 3,750 a month (45,000 / 12). K5 and B5 schedule questions were raised in 7 of 8 runs (`schedule:` or `schedule.check:`). New shape of the same card: an invented month 1 (see 1 and 3b) |
| 3 | Upcoming bills loaded into this month | **partly** | Fixed for known costs: they are paced steadily (`known`) with the rest as `catchup` after lifestyle. v6 now `timing_gap`, shortfall 0 (was shortfall 65,117); v1 known 1,583 (was 20,333 of car costs). Still present by adopted rule K6 for a legal-risk debt due once: v7's trust receipt is 20,000 a month, which drives a shortfall of 13,983 against the counsellor's 3,950 |
| 4 | With no income the plan never runs out; a locked certificate counted as reserve | **fixed** (two residues) | v8 cash runs out 2027-04-09 (minimum -7,090); the ledger pays 39,750 of dated items over 154 days. The certificate is `locked` (50,000) and reserve now is 0. v7's December gap now shows (2026-12-23). Residues: the certificate's maturity payout is not a ledger inflow, and lifestyle is not paid in the ledger |
| 5 | Egyptian number words refused | **fixed** | v2: 0 of 10 cards rejected (before 5 of 5 cost cards in every run); 7 accepted with `needs_readback`, at the right amounts. The other half of the finding (costs never asked afterwards) is fixed too: `bills.other`, `transport.any`, `health.any` and `lifestyle` were asked and answered in v2 |
| 6 | Flat-rate loan valued at 0.6% | **fixed** | v4 `effApr` 22.9%, `costly: true`, `rateType: flat` (the counsellor says about 23%). Remaining gap: the balance answered was 160,000 (the repayable total) and the number of payments left was never asked, so it clears in 67 months against the true 38 |
| 7 | Trust-receipt debt filed with known costs | **fixed** | v7 "Goods from wholesaler" is a debt, standing `legal`, paid once on 2027-03-20, in the `owed` step. It is funded 6,017 of 20,000 a month and clears 2027-10-01, after its date |
| 8 | Zakat moved below lifestyle and given nothing | **fixed** | v1 zakat is in `owed` at its steady 1,167, funded 1,167; short on the day 0 |
| 9 | Reserve target understated (yearly pace left out) | **fixed** (derived) | **Derived (mine):** v1 full target 75,025 = 3 × 25,008, and 25,008 = needs 23,050 + zakat 1,167 + one car pace 792. Before, no yearly pace was in it |
| 10 | Things the profile cannot hold | **partly** | The fields exist, and v8's maturity was recorded and used for the lock. But the base profiles were not rebuilt: v7's season is still 12 separate yearly records (so no `byMonth`, K8 does not apply, and 4 slow-month questions stay open), v2's 10th-to-20th support is still `day 1` with no `window`, and v8's card balance went in as a debt, not `cards[].balance`. v1's maturity answer used `matures`, which was stored and ignored |

Count: 7 fixed, 3 partly, 0 still present as described.

---

## 3. What went wrong that was not seen before

### 3a. The answer-format failures the testers reported: harness or engine?

**Both, at the boundary between them. None of them changes a verdict.** Counts from `log.json`:

- **Card choices given as a label** were silently ignored. `answer()` returns the profile unchanged when no option key matches, and the harness logs "applied". This happened 9 times: v1 2 (c18, c19 first round), v3 2 (c1: a label, then "1"), v5 4 (c4: a label, "1", "owed", "debt"), v6 1 (c9). In v1, v3 and v6 every card closed once the tester sent the key (`keep`, `add`); v5 is the exception below. *Engine and harness:* the `card:` question lists option **labels** only (`questions.js` line 36), while `answer()` matches the hidden option **key** (`resolve.js` lines 380-382). `ANSWERER.md` never describes `{ choice }`, `card:` answers, `debts.rank` or removal. CHANGES.md says the harness learned `{ choice }`, but the instructions were not updated.
- **`{ choice }` on any other question** made the engine throw. This happened 16 times:
  - v3 `schedule:` 1 and `debts.rank` 7;
  - v4 `schedule.check:` 2;
  - v6 `schedule.check:` 3;
  - v8 `debts.rank` 2;
  - v2: 1, from `{ domain: "set", path: "debts.rank" }`.

  The cause is that `answer()` handles a choice only for `card:` questions and passes every other fact to `resolve()`, where `KEY[undefined]` throws. The `schedule:` and `schedule.check:` questions do offer options ("Every month", ...) but have no handler for picking one. *Engine defect* (a product UI that sends the tapped option would also fail), *exposed by the harness*, which lets a choice through on any question. The v2 `set` on path `debts.rank` overwrote `profile.debts` with an object (`setPath`), and the next read threw. *Engine robustness.* Every schedule question was later closed with a data fact, so no figure depends on these 16.
- **`debts.rank` stayed open in v2, v3 and v8.** It can only be answered as `{ domain: "set", path: "prefs.debtOrder", data: [record ids] }` (`replay.mjs` line 78). The question shows only labels; the ids are in the engine's `owed` list, which the harness strips (`shownQuestion`). Two more tries did nothing and were logged "applied": v2 answers-2 put a top-level `choice` with no facts, and v8 answers-4 sent debt facts. *Harness instructions and engine contract.* **In memory:** setting `prefs.debtOrder` to the `owed` ids closes it in all three runs. v3's cheques then get 832 of 2,500, the money that was held back undistributed. v2 and v8 have nothing to distribute. No status or shortfall changes. An id list that matches nothing also closes the question and distributes nothing.
- **v5 `card:c4` stayed open.** The right key, `borrowed`, was sent once, and the harness rejected it under its rule against answers that make the engine leave a record out. **In memory:** `borrowed` creates a second debt, "Gold from uncle Gamal", with no amount, because the extractor's option carries no grams. The 15 g debt was already on file from `debts.any`. *Extraction (an incomplete option), with the harness rule correctly stopping a bad write.*

### 3b. Other new defects

1. **A "which one?" card that also needs read-back disappears.** `apply()` skips a `needs_readback` card before it can be put in `pending`, so it is never asked. v2 c5 (brother 1,000) was logged "open" but is not in `pending`. It was harmless here, because the tapped "Brother" income holds it.
2. **The new everyday-cost questions duplicate bundles.** A bundle filed under one category does not stop the category-based questions: v1 internet 450 and mobile 400 beside the 2,000 bundle, and v5 electricity 300 beside the 4,000 bundle. 2 people, +850 and +300 a month. In v5 this flips the verdict.
3. **The extractor invents a month for a yearly cost**, and two cards from one sentence are not compared with each other. v6's 45,000 "a year" became due 2027-01-01, beside the 24,000 term due 2027-01-15. Result: a cash gap of 53,835 against the counsellor's 4,958.
4. **An answer's schedule turns a season total into a yearly income.** v7's 150,000 became yearly (February) through the new `schedule:` question, adding +10,000 a month to the basis.
5. **Unknown answer fields are stored and ignored.** v1 `account.matures` was answered with `matures`; the engine reads `maturesOn`. The question closed and the date was lost.
6. **The ledger leaves out a recorded maturity payout.** v8's 60,500 on 2027-02-10 is held in the profile but is not a ledger inflow.
7. **v4's wedding reads LATE** (was on time). Its savings still sit in the reserve. Father's medicine was counted on top of the remittance through the new `health.any` question.

The engine is still deterministic: 200 of 200 identical rebuilds and 50 of 50 shuffled, in all eight runs.

---

## 4. Scorecard

| measure | before (r1, ACCURACY) | now (n1) |
|---|---|---|
| Covered-or-short verdict same as the counsellor | 6 of 8 (v3, v6 wrong) | **7 of 8** (v5 wrong); 6 of 8 if v4's `needs_info` counts as no verdict |
| Date within 14 days (v6, v7, v8) | 0 of 3 | **3 of 3** by the calendar; 1 of 3 from the right cause (v7). v6 is 14 days early and comes from the phantom 45,000 bill; v8 holds only because the ledger leaves out the certificate payout |
| Mean absolute like-for-like difference, share of income (7 people, v8 excluded) | 67.3% (median 6.0%) | **27.2%** (median 17.7%) |
| Worst | 255.4% (v6) | **71.7% (v7)** |
| v8 difference, share of must-pay | 13.9% | 0.0% |
| Money completeness, strict | 69.4% (worst 32.5%, v3); 20-run mean 76.3% | **86.1%** (worst 56.2%, v7) |
| Money completeness, ignoring duplicates | 88.1% (worst 58.2%, v5); 20-run mean 91.4% | **93.5%** (worst 66.6%, v5) |
| Extraction cards wrongly rejected | 5 (all v2; 25 over 27 runs) | **0** of 71 |
| Wrong extraction cards accepted | 6 | **4** of 71 (v1 c20 Umrah with no date, v3 c3 split instalment, v6 c5 invented month, v7 c1 season total) |
| Wrong card choices accepted (testers) | not measured | 1 (v1 `add` on the insurance card); correct choices 4 |
| Answers silently ignored but logged "applied" | not measured | 11 (9 card labels, 2 rank) |
| Answers the engine threw on | not measured | 16 |
| Findings of section 5 | 10 open | 7 fixed, 3 partly, 0 still present |

Per person, money completeness strict / ignoring duplicates: v1 96.4 / 98.4; v2 97.8 / 97.8; v3 81.2 / 95.0; v4 98.4 / 98.4; v5 66.6 / 66.6; v6 92.2 / 92.2; v7 56.2 / 100; v8 100 / 100.

Shares by person now: v1 12.8%, v2 47.8%, v3 32.1%, v4 1.9%, v5 17.7%, v6 6.7%, v7 71.7%. The mean fell because v3, v6 and v7 improved. v1, v2 and v5 each got worse: their old small differences came from errors that cancelled, and the fixes removed the cancelling errors first.
