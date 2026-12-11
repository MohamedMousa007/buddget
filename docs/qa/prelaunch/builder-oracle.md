# Budget builder (planner v3): independent oracle for 5 profiles

Written 2026-12-10, before anyone ran these profiles in the app. **Independent:** computed by hand from the written rules only. Not read: `src/lib/planner/**`, engine tests, golden fixtures, `simulation/` (policy.js, CHANGES.md, check.mjs, export-golden.mjs), `e2e/journeys/specs/planner/*`. Where doc 08 says "CHANGES.md governs", this oracle uses 08's restatement (08 §4.2, §10) and says so.

**Source of the rules.** The discovery docs are not on `origin/dev`. They were read from `origin/claude/council-spare-money` at `6a62d0c7`, folder `docs/product/financial-planner-discovery/`: `DECISIONS.md` (S1-S9, D1-D47, K1-K8), `council-spare-money.md` (D48, **draft**), `05`, `07`, `08`, `24`, `25`, `03` §4 (reserve months), `09` M15 (term rate 18.75%). The D48 worked example's figures (351, ~7,900, cushion 7,000-7,500) are engine outputs and were not used.

**Conventions**
- `asOf` = **2026-12-10**. Date-dependent figures are marked †. They hold for any test date from 2026-12-01 to 2026-12-20. On another date, recompute: months to a date = calendar months from asOf to the date, minus one if the date's day of month is before asOf's day, at least 1 (08 §4.2 D6). Goal pace = round_up((target − saved) / months). The † change then moves free money and the D48 rows by the same amount.
- Money is EGP. Paces are rounded **up to the piastre** (08 §4.2 D16). D48 rows are rounded **down to 50, once, at the end** (D48). Every figure is given to the piastre. How the screen displays a piastre figure is AMBIGUOUS-8.
- Start type is **C (no tour)**: a fresh `qa-e2e-*` user who taps "I'll explore on my own", then the intent card on the Budget empty state (24 §3). Every record (income, account, card, debt, goal, subscription) is entered through its own sheet when the builder opens it (24 §3 rule 6).
- Ladder (08 §5, 13.3; D24; K3; 24 §5.3): needs → essential known costs (steady pace) → owed list → lifestyle in full → known-cost catch-up → starter reserve → the steps reordered by intent → free. Intents: **debt** puts costly-debt extra first, **save** puts the fuller reserve first, **goal** puts the chosen goal first (24 §5.3, D44).
- Reserve (08 §4.1, §4.2 D8/D9; 03 §4). "Monthly must" = needs + scheduled debt payments + circle contributions + monthly commitments to people. Starter = 1 week of it if any costly debt exists, else 3 weeks, built over 6 months. One week = monthly × 12/52 (AMBIGUOUS-1). Fuller target = months × (monthly must + steady pace of essential known costs). Months = 3 for a steady single income, +2 if the income varies, +1 for dependants, +1 if one income serves more than one adult, capped at 9. Fuller pace = (target − max(held reserve, starter target)) / 24.
- Costly debt (D27, 08 §5.4): the comparison rate is the person's saving rate, else a verified liquid rate (none is held), else the 3-year certificate rate of 18.75% (09 M15), labelled. A card with an unknown rate is costly (08 §4.2 D12). Extra = the amortising payment that clears the balance in 24 months, minus the minimum. One debt at a time, in D44 order. Monthly rate = APR / 12 (08 §4.2 D14). Instalments, flat-rate and family debts never take extra (08 §4.2 D18).
- D48 (draft) gate: status `ok`, intent debt, save or goal, and free > 0. cushion = 1 month (2 if income varies) × (needs + essential known costs + owed minimums). spare = free − cushion. Targets are filled in order, each up to its cap, at most 3 rows, then rounded down to 50. Where a build does not have D48 yet, the whole `free` shows as "Money left over, with no job yet" and there are no rows. Both versions are given.
- Invariant checked on every profile (08 §11 inv. 1): funded lines + free = income, exactly.
- Each profile has its own opening cash in a current account. It is enough that the dated ledger never goes below 0 before the next pay day, so no profile turns `timing_gap` by accident.

---

## P1. Debt-heavy (intent: Get out of debt). Tests: D44 order, unknown card rate ("estimated"), D48 rows

### Inputs
| Fact | Value |
|---|---|
| Country / currency | Egypt / EGP; 1 adult, no children, dependants 0 |
| Income | Salary, **75,000 net**, monthly, fixed, pay day 25 |
| Account | CIB current account, balance 20,000 (spending, not reserve); no savings (`savings.any` = No savings) |
| Housing | Rent, 10,000, due day 1 |
| Utilities | Electricity 700, water 100, gas 100, internet 350, mobile 250 (= 1,500), each month |
| Groceries | 5,000 a month |
| Car | Owned. Fuel 2,500 a month; service 250 a month; licence 1,200 **once a year**, due 2027-12-20; insurance 6,000 **once a year**, due 2027-12-20; nothing saved toward either |
| Car instalment | 7,000 a month, 30 payments left (balance 210,000 computed, 08 §13.5), due day 28, rate "I don't know", standing: "could lose the car" (priority) |
| Personal instalment | Appliance via an instalment app: 1,500 a month, 10 left (balance 15,000 computed), due day 28; standing: none of these |
| Card A (CIB Visa) | Balance 3,000, limit 30,000, **36% a year, reducing**, does not pay in full, payment 150, due day 5, costs on this card: none |
| Card B (NBE Mastercard) | Balance 8,000, limit 20,000, **rate "I don't know"**, does not pay in full, payment 400, due day 15, costs on this card: none |
| Saving rate | "I don't save", so the comparison is the term rate 18.75%, labelled |
| Support / circle / subs / events / goals | none / none / none / none / none |
| Lifestyle | Eating out 3,000; clothes and personal 2,000 |

### Expected plan
| # | Line | Amount | Rule and arithmetic |
|---|---|---|---|
| 1 | Needs | **19,250.00** | 08 §5 step 1. 10,000 + 1,500 + 5,000 + 2,500 + 250 |
| 2 | Essential known costs (steady) † | **600.00** | 08 §5 step 2, 13.4. Licence 1,200/12 = 100; insurance 6,000/12 = 500. 12 months to 2027-12-20, so catch-up = 1,200/12 = steady, and the catch-up after lifestyle is 0 |
| 3 | Owed list | **9,050.00** | 08 §5 step 3, K3. Card A 150 + Card B 400 + personal instalment 1,500 + car instalment 7,000. Income covers it, so no ranking is asked (08 §5.2 item 4) |
| 4 | Lifestyle, in full | **5,000.00** | D24. 3,000 + 2,000. Pool after = 75,000 − 33,900 = 41,100 |
| 5 | Starter reserve | **1,088.47** | 08 §4.1. Cards are costly, so 1 week. Monthly must = 19,250 + 9,050 = 28,300. Target = 28,300 × 12/52 = 6,530.77. Pace = 6,530.769 / 6 = 1,088.46 → up to 1,088.47 |
| 6 | Card A extra (costly debt, first) | **27.15** | D44 order: no legal risk; Card A is the highest known rate (36% > 18.75%). Monthly rate r = 0.03, n = 24: payment = 3,000 × 0.03 / (1 − 1.03^−24) = 177.1422 → 177.15. Extra = 177.15 − 150 = 27.15 |
| 6b | Card B extra | **0** | One debt at a time (08 §5). AMBIGUOUS-4 (unknown rate) does not change this month |
| 7 | Fuller reserve | **3,340.39** | 3 months (steady, single adult). Target = 3 × (28,300 + 600) = 86,700. Gap = 86,700 − max(0, 6,530.77) = 80,169.23. Pace = 80,169.23 / 24 = 3,340.38 → up to 3,340.39 |
| 8 | Goals / long term | 0 | None |
| 9 | **Free** | **36,643.99** | 41,100 − 1,088.47 − 27.15 − 3,340.39. Check: 38,356.01 + 36,643.99 = 75,000 ✓ |
| | Status | **ok** | No shortfall. Unknown rates are non-critical questions (07 §3.1 `debt.apr`); the level is capped, the status is not |
| | Level | Not "detailed" | Unknown rates and no observed data (08 §8) |

### D48 proposal (intent debt; first item on the review)
| Row | Target | Cap | Fill | Shown |
|---|---|---|---|---|
| | cushion | 1 × (19,250 + 600 + 9,050) = **28,900** | spare = 36,643.99 − 28,900 = **7,743.99** | |
| 1 | Card A (CIB Visa), highest known rate | 3,000 + 90 (one month at 3%) − 150 − 27.15 = **2,912.85** | 2,912.85 | **2,900** |
| 2 | Card B (NBE), unknown rate, after known (D44) | None: an unknown rate gets no D48 amount (council rule 4, D12) | 0 | **no figure**: "Add NBE Mastercard's rate to size this." |
| | Personal and car instalments | Excluded: instalments (D48, 08 §4.2 D18) | | |
| | Left over after everything | 36,643.99 − 2,900. Intent debt has no target after Card B, so the rest stays here | | **33,743.99** (≥ cushion 28,900 ✓) |

Copy to check (council rule 4, 2026-12-10): row 2 reads "Add NBE Mastercard's rate to size this." with no figure, no Accept button, no "interest saved" line and no invented rate. No row says "cleared in N months". "At least 28,900 (1 month of needs and payments) stays free." Nothing moves until Accept. Before Accept the plan lines are the table above. After Accepting row 1, Card A gets 150 + 27.15 + 2,900, Card B stays at 400, and free becomes 33,743.99.

---

> Screen note (device round 4, finding 13; council rule 8): the review shows free as the whole-pound remainder of the shown column, so P1 reads 36,645 (33,745 after Accept) beside the oracle's 36,643.99 (33,743.99); every sentence on the screen now says the same figure as the Unplanned tile.

## P2. Saver (intent: Save more). Tests: reserve gap row, then a dated goal row, rounding down to 50

### Inputs
| Fact | Value |
|---|---|
| Country / household | Egypt (Alexandria); 1 adult, no children, dependants **0** |
| Income | Salary **50,000 net**, monthly, fixed, pay day 27 |
| Accounts | Current account 10,000; **savings account 35,000** (reserve) |
| Housing | Rent 6,000, due day 5 |
| Utilities | Electricity 400, water 100, gas 100, internet 250, mobile 150 (= 1,000) |
| Groceries / transport | 3,000 / 1,500 (no car). Any way of getting around is a need, a taxi too (council-taxi-need.md): "Taxi 1,500" gives the same figures as "Bus 1,500" |
| Support | Sends parents 2,000 a month; it pays for nothing on file |
| Debts / circle / yearly costs / events | No debts / no / none / none |
| Subscription | Gym 600 a month |
| Lifestyle | Eating out 2,500; clothes 1,500 (+ gym 600) |
| Goal | Laptop, 30,000, by 2027-06-20, saved 0; "Is any savings already for the laptop?": none of it |

### Expected plan
| # | Line | Amount | Rule and arithmetic |
|---|---|---|---|
| 1 | Needs | **11,500.00** | 6,000 + 1,000 + 3,000 + 1,500 |
| 2 | Essential known costs | 0 | |
| 3 | Owed list: support to parents | **2,000.00** | 08 §4 (support is a commitment), K3 |
| 4 | Lifestyle | **4,600.00** | 2,500 + 1,500 + 600. Pool after = 50,000 − 18,100 = 31,900 |
| 5 | Starter | **0** | No costly debt, so 3 weeks. Target = (11,500 + 2,000) × 3 × 12/52 = 9,346.15. Held 35,000 ≥ 9,346.15 |
| 6 | Fuller reserve (first, Save more) | **229.17** | 3 months × 13,500 = 40,500. Gap = 40,500 − max(35,000, 9,346.15) = 5,500. 5,500/24 = 229.166 → 229.17 |
| 7 | Laptop goal † | **5,000.00** | 6 months (Dec 2026 → Jun 2027, day 20 ≥ 10). 30,000/6 |
| 8 | **Free** | **26,670.83** | 31,900 − 229.17 − 5,000. Check 23,329.17 + 26,670.83 = 50,000 ✓ |
| | Status | **ok** | |

### D48 proposal (Save more: reserve gap, then dated goals by deadline)
| Row | Target | Remaining gap (cap) | Fill | Shown |
|---|---|---|---|---|
| | cushion | 1 × (11,500 + 0 + 2,000) = **13,500** (AMBIGUOUS-10) | spare = 26,670.83 − 13,500 = **13,170.83** | |
| 1 | Fuller reserve | 40,500 − 35,000 − 229.17 = **5,270.83** | 5,270.83 | **5,250** |
| 2 | Laptop † | 30,000 − 0 − 5,000 = 25,000 | 7,900.00 | **7,900** |
| | Left over | 26,670.83 − 5,250 − 7,900 | | **13,520.83** (≥ 13,500 ✓) |

If support is not counted in the cushion (AMBIGUOUS-10): cushion 11,500, spare 15,170.83, row 1 5,250, row 2 **9,900**, left over 11,520.83. No rate-comparison line (no debt).

---

## P3. Goal-focused (intent: Plan a big goal). Tests: goal funded first, non-round pace, no proposal when spare ≤ 0

### Inputs
| Fact | Value |
|---|---|
| Household | Egypt (Giza); 1 adult, no children, dependants 0 |
| Income | Salary **45,000 net**, fixed, pay day 28 |
| Accounts | Current 8,000; savings account **20,000** (none of it for the wedding) |
| Housing / utilities / groceries / transport | Rent 5,000 due day 1 / 800 / 3,500 / 2,000 (no car) |
| Debts, support, circle, subs, yearly costs | none |
| Lifestyle | Eating out 3,000; personal 1,500 |
| Goal | **Wedding, 300,000, by 2028-02-20** (14 months), saved 0, no inflation indexing |

### Expected plan
| # | Line | Amount | Rule and arithmetic |
|---|---|---|---|
| 1 | Needs | **11,300.00** | 5,000 + 800 + 3,500 + 2,000 |
| 2-3 | Known costs / owed | 0 / 0 | |
| 4 | Lifestyle | **4,500.00** | Pool after = 45,000 − 15,800 = 29,200 |
| 5 | Starter | **0** | 3 weeks: 11,300 × 36/52 = 7,823.08. Held 20,000 ≥ |
| 6 | Wedding (first, goal intent) † | **21,428.58** | 300,000/14 = 21,428.571 → up to 21,428.58. Display: AMBIGUOUS-8 (21,428.58 or 21,429) |
| 7 | Fuller reserve | **579.17** | 3 × 11,300 = 33,900. Gap = 33,900 − 20,000 = 13,900. 13,900/24 = 579.166 → 579.17 |
| 8 | **Free** | **7,192.25** | 29,200 − 21,428.58 − 579.17. Check 37,807.75 + 7,192.25 = 45,000 ✓ |
| | Status | **ok**; the wedding is on time (Feb 2028) | |
| | D48 | **No proposal** | cushion 11,300; spare = 7,192.25 − 11,300 = −4,107.75 ≤ 0. The label still reads "Left over after everything: 7,192.25" |
| | First pay-day move (28 Dec 2026) † | **22,007.75** | Council rule 19: the regular amount, 21,428.58 + 579.17, with no catch-up from build day. 14 pay days (28 Dec 2026 to 28 Jan 2028) |

---

### P3, price question left unanswered (expert review (c), 2026-12-10)
The wedding is 14 months away (at least 7), in EGP, so it rises with prices by default at the snapshot base (12.7%), labelled "Assumed until you answer".

| | Expected |
|---|---|
| Wedding target | **344,904.74** = 300,000 × (1 + monthly 12.7%)^14, with the low-to-high range |
| Wedding pace | **24,636.06** over 14 pay days |
| Free | **3,984.77** |
| D48 | **No proposal** (free below the cushion) |

## P4. Shortfall (no intent needed; tested under Get out of debt). Tests: K3 one owed list, legal-risk flag, ranking, first unmet payment

### Inputs
| Fact | Value |
|---|---|
| Household | Egypt (Cairo); 2 adults, partner "not working at the moment", 2 children |
| Income | Salary **17,000 net**, fixed, pay day 1 |
| Account | Current account 2,000; no savings |
| Housing | Rent 4,500, due day 1 |
| Utilities | 1,200 a month in total |
| Household allowance | 5,000 a month to the partner; covers **groceries** (so `food.groceries` is not asked) |
| Children | Tutoring 1,500 a month; school fees: none (public school) |
| Transport | 1,000 a month; no car |
| Debt 1: appliance instalment (shop) | 2,500 a month, 8 left (20,000), due day 10, **signed cheques** (legal) |
| Debt 2: credit card | Balance 15,000, 30% reducing, does not pay in full, payment 1,500, due day 20, costs on card: none |
| Debt 3: brother | 12,000 owed, **agreed 1,000 a month**, due day 1 (relational) |
| Support / circle / subs / yearly / goals | none |
| Lifestyle | Outings 500 |

### Expected plan
| # | Line | Amount | Rule and arithmetic |
|---|---|---|---|
| 1 | Needs | **13,200.00** funded in full | 4,500 + 1,200 + 5,000 + 1,500 + 1,000. Pool after = 3,800 |
| 2 | Known costs | 0 | |
| 3 | Owed list, asking 5,000 | **3,800 available, short 1,200** | 2,500 + 1,500 + 1,000 = 5,000 > 3,800 (08 §5.2) |
| 4 | Lifestyle 500 | **0 funded** | Nothing below the owed step is funded when it is short (08 §5 table, inv. 3) |
| 5+ | Reserve, extra debt, goals | 0 | |
| | Free | **0** | |
| | Status | **shortfall**, before and after ranking (K2, 08 §5.2 item 3) | |
| | Headline | Short by **1,200** a month on what must be paid (18,200 − 17,000) | 08 §5.3 |
| | D48 | **No proposal** (shortfall) | |

**Before ranking** (`debt.rank` critical; 07 §3.1): needs funded; **3,800 shown undistributed**, "not yet shared out". The appliance instalment is flagged **legal risk (signed cheques)** and listed first as a suggestion only. "Ranking" is listed as missing. Under the production plan, approval is blocked while undistributed > 0 (26, plan fields `rankNeeded`).

**D44 pre-filled suggestion** (applied only on Confirm): 1. appliance (legal risk); 2. card (30%, the highest known rate); 3. brother (no rate: after known rates; relational).

**After Confirm with that order:** appliance **2,500** (pool 1,300) → card **1,300 of 1,500** → brother **0 of 1,000**. First payment not met in full: **the card, short 200**. The brother's 1,000 is also unmet. Total unmet 1,200 ✓. Check: 13,200 + 2,500 + 1,300 + 0 = 17,000 ✓.

**If the tester ranks brother before card:** appliance 2,500, brother 1,000, card 300 of 1,500; first unmet = the card, short 1,200.

Trims: none can help. Lifestyle sits below the owed list and needs are never cut (D24, 08 §5.1). A "cash runs short on [date]" line may also appear, because required items are paid in full in the ledger (B7). Its date is not oracled. The status stays shortfall.

---

## P5. Variable income (intent: Save more). Tests: D39 usual/lean, 2-month cushion, skipped slow month → needs_info

### Inputs
| Fact | Value |
|---|---|
| Household | Egypt (Cairo); 1 adult; work: self-employed |
| Income | Freelance design. Last three months **22,000, 38,000, 30,000**. Varies. Typical month **30,000** (mean and median of the three agree, AMBIGUOUS-3). Slow month **22,000**. Pay days land between day 5 and day 10 (window). No transaction history |
| Accounts | Current 15,000; savings account **15,000** |
| Needs | Rent 7,000 (due day 1), utilities 1,000, groceries 4,000, transport 1,500 |
| Subscription | Adobe 1,000 a month (taken as lifestyle, AMBIGUOUS-13) |
| Lifestyle | Eating out 2,000 (+ Adobe 1,000) |
| Debts / support / goals | none |

### P5a: slow month answered
| # | Line | Amount | Rule and arithmetic |
|---|---|---|---|
| | Basis | **usual month 30,000**; lean month 22,000 | D39, 08 §14.3 (AMBIGUOUS-2 against D25) |
| 1 | Needs | **13,500.00** | 7,000 + 1,000 + 4,000 + 1,500 |
| 4 | Lifestyle | **3,000.00** | Pool after = 30,000 − 16,500 = 13,500 |
| 5 | Starter | 0 | 3 weeks: 13,500 × 36/52 = 9,346.15. Held 15,000 ≥ |
| 6 | Fuller reserve (first, Save more) | **2,750.00** | 3 + 3 (varies; expert review (e), 2026-12-10, was 3 + 2) = 6 months × 13,500 = 81,000. Gap 81,000 − 15,000 = 66,000. 66,000/24 = 2,750.00 (was 2,187.50) |
| 7 | **Free** | **10,750.00** | Check 19,250 + 10,750 = 30,000 ✓ (was 11,312.50) |
| | Lean check | Covered | Needs + known costs 13,500 ≤ 22,000, so "covered" is allowed and there is no hold-back line (D39) |
| | Status | **ok** | |
| | D48 | **No proposal** | cushion = **2** months × 13,500 = 27,000; spare = 10,750 − 27,000 < 0. With 1 month it would still be ≤ 0 |

### P5b: slow month skipped (the needed answer left open)
| | Expected |
|---|---|
| Status | **needs_info** (D25, 08 §14.3: "with no slow figure the labelled 80% fallback stays and the status is needs_info") |
| Fallback | 80% × 30,000 = **24,000**, labelled "an assumption" |
| Reading A (D39: plan on the usual month, fallback as the lean figure) | Lines as in P5a; free **10,750.00**; lean 24,000 ≥ 13,500; slow-month text "4,750 EGP free" |
| Reading B (D25: fallback is the basis) | Pool = 24,000 − 16,500 = 7,500; fuller 2,750; free **4,750**. Check 19,250 + 4,750 = 24,000 |
| D48 | **No proposal** in either reading (the status is not ok) |
| Review | Lists the slow month as the needed question ("Answer 1 quick question", 07 §9). `verdict.covered` is not "everything is covered" (08 §5.3) |

---

## Device entry steps

The builder orders questions by value of information (07 §4): critical ones first, then the largest money at stake. So **the order is computed, not fixed** (AMBIGUOUS-9 against doc 25's topic segments). Answer whichever question appears using the lookup below. Critical questions come first: income, housing status and cost, debt payments and balances, schedule questions for yearly costs, "same as this one?", and `debt.rank` in shortfall. Any question not listed: P1-P5 answer **No / None / 0**, except "dependants" = 0 and "anyone else you owe?" = No.

Setup for every profile: sign in as a fresh `qa-e2e-*` user through the auth API (no typed password) on dev.buddget.app → the tour asks → "I'll explore on my own" → Budget tab → the empty state.

| Question (ask, 07 §3.1 / §9) | P1 | P2 | P3 | P4 | P5 |
|---|---|---|---|---|---|
| Intent card | Get out of debt | Save more | Plan a big goal | Get out of debt | Save more |
| `income.any` What comes in, how often (income sheet) | Salary 75,000 monthly, day 25, fixed | Salary 50,000, day 27, fixed | Salary 45,000, day 28, fixed | Salary 17,000, day 1, fixed | Freelance, varies: typical 30,000 |
| `income.net` Is this what reaches you | Yes | Yes | Yes | Yes | Yes |
| `income.low` What a slow month brings | n/a | n/a | n/a | n/a | P5a: 22,000. **P5b: Skip** |
| `income.window` Range of days | n/a | n/a | n/a | n/a | 5 to 10 |
| Accounts (account sheet) | CIB current 20,000 | Current 10,000; Savings 35,000 | Current 8,000; Savings 20,000 | Current 2,000 | Current 15,000; Savings 15,000 |
| `housing.status` | Rent | Rent | Rent | Rent | Rent |
| `housing.cost` + `due` | 10,000, day 1 | 6,000, day 5 | 5,000, day 1 | 4,500, day 1 | 7,000, day 1 |
| `utilities.bills` | Elec 700, water 100, gas 100, internet 350, mobile 250 | Elec 400, water 100, gas 100, internet 250, mobile 150 | Total 800 (one line, monthly) | Total 1,200 | Total 1,000 |
| Adults / partner / allowance | 1 adult | 1 | 1 | 2; partner "not working at the moment"; allowance 5,000 covers groceries | 1 |
| Children / dependants | No / 0 | No / 0 | No / 0 | 2 children; tutoring 1,500 a month; school fees none / 0 | No / 0 |
| `food.groceries` | 5,000 | 3,000 | 3,500 | (not asked: allowance covers it) | 4,000 |
| `car.owned` | Yes | No; transport 1,500 | No; transport 2,000 | No; transport 1,000 | No; transport 1,500 |
| `car.fuel` / `car.car_service` | 2,500 / 250 each month | | | | |
| `car.car_licence` / `car.car_insurance` + `schedule` | 1,200 once a year, due 20 Dec 2027 / 6,000 once a year, due 20 Dec 2027 | | | | |
| `car.instalment` (debt sheet, instalment) | 7,000/month, 30 left, day 28; rate: I don't know; standing: could lose the car | | | | |
| `debts.any` (tiles) | Credit card ×2, Instalment | No debts | No debts | Instalment, Credit card, Money from someone | No debts |
| Debt sheets | Card A: 3,000 balance, limit 30,000, 36% reducing, payment 150, day 5. Card B: 8,000, limit 20,000, rate I don't know, payment 400, day 15. Appliance instalment: 1,500 × 10 left, day 28 | | | Appliance instalment 2,500 × 8 left, day 10. Card: 15,000, 30% reducing, payment 1,500, day 20. Brother: 12,000, agreed 1,000 a month, day 1 | |
| `card.inFull` / `card.costs` / `card.due` | No (each) / None of them / 5 and 15 | | | No / None / 20 | |
| `debt.standing` | Card A, Card B, appliance: none of these | | | Appliance: **signed cheques**; card: none | |
| `saving.rate` | I don't save | | | I don't save | |
| `support.family` / `support.covers` | No | Yes, 2,000 a month; covers: none of these | No | No | No |
| `support.relies` (council rule 15) | n/a | **No** (they would not rely on it if the income stopped) | n/a | n/a | n/a |
| `gameya.any` / `irregular.any` / `events.coming` | No / (car only) / None | No / None / None | No / None / None | No / None / None | No / None / None |
| `subs.any` | None | Gym 600 monthly | None | None | Adobe 1,000 monthly |
| `savings.any` | No savings | (account recorded) | (account recorded) | No savings | (account recorded) |
| `lifestyle` | Eating out 3,000; clothes and personal 2,000 | Eating out 2,500; clothes 1,500 | Eating out 3,000; personal 1,500 | Outings 500 | Eating out 2,000 |
| `goals.any` / goal sheet | No goal | Laptop 30,000 by 20 Jun 2027, saved 0 | Wedding 300,000 by 20 Feb 2028, saved 0 | No goal | No goal |
| `goal.earmark` | | None of it | None of it | | |
| `debt.rank` (shortfall only) | | | | Accept the pre-fill, then a second run with brother before card | |
| "Same as this one?" (if shown) | "They are two different things: keep both" for Card A/B; otherwise "Keep what I have" | same | same | same | same |
| Then | Build my plan → review → check the D48 block first → Accept rows 1 and 2 → re-check the lines | Accept rows 1 and 2 | Check that there is no proposal | Rank → check the first unmet payment | P5a then P5b |

---

## AMBIGUOUS (16 points; none resolved silently)

1. **Week from month.** 1 week = monthly × 12/52 (08 §3 states weekly → monthly as × 52/12) or monthly ÷ 4, or × 7/30. P1 starter target is 6,530.77 (12/52), 7,075 (÷4) or 6,603.33 (7/30). The pace is 1,088.47, 1,179.17 or 1,100.56, and the fuller pace and free move to match. P2-P5 are unaffected, because held savings exceed every reading.
2. **Varying-income basis.** D25 (basis = slow month, else 80%) is not marked "amended" in DECISIONS, while D39 and 08 §14.3 plan on the usual month with the slow month as the lean figure. This oracle follows D39. Under D25, P5a's basis is 22,000: pool 5,500, free 3,312.50. P5b gives two readings.
3. **Typical month from three stated months.** Mean, median or the latest month. P5 is chosen so mean = median = 30,000; the latest-month reading gives 30,000 too only by input order. The docs never say how three months become "typical". The builder asks for a typical month and a slow month (07 §6), so the tester types 30,000.
4. **Unknown-rate card.** 08 §4.2 D12 says "no extra sized until the rate is known". 08 §5 puts "a card whose rate is unknown" in the costly-debt step. D48's cap needs "a typical card rate", and no doc gives its value. P1 is built so the outcome does not depend on it (Card B is second, and its cap exceeds the remaining spare for any rate).
5. **"This month's pace" in the Save cap.** Does it include the starter pace as well as the fuller pace? No effect in P2/P5 (starter 0).
6. **Months to a date.** "Less one if the day has not come" is read as: the due date's day is before asOf's day. All † dates use day 20 with asOf day 10, so the readings agree up to 20 Dec.
7. **"A saving rate first" under Save more** (24 §5.3). The docs never define a saving-rate step. It is ignored here: no plan line, and no question in P2/P5.
8. **Display rounding.** Paces are exact to the piastre (D16), but 08 §14.1 says display digits for a currency follow whether one unit is worth at least half a US dollar (EGP is not, so whole pounds). The screen may show 21,429 / 1,088 / 3,340. The stored plan should keep piastres.
9. **Question order.** 07 §4 (value of information, critical first) against 25's topic segments (Home, Everyday, Debts and cards, Goals and savings) and 24 start C "income first". Hence the lookup table instead of a fixed script.
10. **D48 cushion "owed minimums".** Does committed support (on the owed list per K3) count as an owed minimum? It decides P2's row 2: 7,900 or 9,900.
11. **Rounding residue.** The rows are rounded down once at the end. Does the residue (P1 12.85 + 31.14) join "Left over", as assumed here? Filling with unrounded or rounded rows gives the same shown rows in P1/P2.
12. **Lifestyle in shortfall.** In P4 lifestyle 500 is unfunded. Does `livingShort` show it, or only the 1,200 shortfall? 08 §14.6 shows `livingText` only when not a shortfall.
13. **Category treatment.** Adobe (work tool) and a gym subscription are taken as lifestyle, and car service as a need (transport). If Adobe were a need, P5's cushion would be 29,000; the outcome is unchanged.
14. **Status with open non-critical rate questions.** P1 expects `ok`: `debt.apr` is non-critical and an unknown rate caps the level only. If the build treats an unknown card rate as `needs_info`, D48 disappears from P1. Report that as a conflict, not a pass.
15. **Supporting parents as a dependant.** The fuller-reserve "+1 for dependants" (03 §4) may or may not count parents the person supports. P2 enters dependants 0. If the engine infers +1, the target is 54,000, the gap 19,000 and the pace 791.67, and both D48 rows change.
16. **Instalment rate question.** Whether `debt.apr` is asked for an instalment (07 says "bank or card debt"). The car instalment is taken as a bank debt and answered "I don't know". No money effect; it only affects the level.

## How to read a mismatch
A difference that one AMBIGUOUS reading explains is a **decision for the owner**, not a bug. Any other difference to a bold figure, a status or the D48 row order is a **candidate bug**. Report it with the profile, the line number and both values.
