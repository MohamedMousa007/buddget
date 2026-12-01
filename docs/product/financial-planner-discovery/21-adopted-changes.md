# 21. Adopted changes (owner instruction, 2026-12-01)

The owner adopted the two council verdicts in `20-council-verdicts.md`, added a three-level split of information, and asked for every fix to be applied to the package and the prototype, then for the interface to be finished. This file is the single list every change follows. Production code (`src/`, `supabase/`) is still not touched: decision S5 stands until the owner approves implementation.

## A. Rulings adopted

| # | Ruling | Replaces |
|---|---|---|
| A1 | **Three levels of information.** Global (the same for everyone: exchange rates, gold, the inflation range, official tariffs): kept once in the snapshot, never asked from a user. Shared by people in similar conditions (a typical range for a cost by city group and household size): used only to catch a figure that looks wrong and to show context, with source and date, never as a plan amount, and shown only when the range is verified. Personal (the person's own amounts, bills, debts, rates): always wins. | D9 |
| A2 | **One thing, recorded once.** Before a new record is written, anything already held that could be the same thing (same kind, and a similar label or a similar amount) produces a "same as this one?" card. Duplicate-free writing is part of stage A and is stage B's exit gate over real records. | D16, D19 |
| A3 | **"Recommended" trims nothing by itself.** Lifestyle is protected in full. The plan shows what each step still needs and offers named trims the user can accept one by one ("trim eating out by 600 and the starter reserve is reached in March"). The 50% protected share is removed. | O2 |
| A4 | **Varying income** is planned on the lowest month seen in transactions, else the slow month the user gave. With neither, 80% of typical is used, labelled, and the plan's status is "needs information". Refined on 2026-12-01 by decision D39 (council 4): the plan is built on the usual month and the lean month decides whether it may say "covered". | O2 |
| A5 | **No engine-chosen order among debts when money is short.** Needs are funded first. Then the user ranks their debts; debts with signed cheques or a trust receipt are flagged as carrying legal risk. Until ranked, the money left for debts is shown undistributed and the status is "needs information". | D18, O6 |
| A6 | **Is a debt costly?** Compared with the rate the user says their own savings earn; else a verified liquid rate; else the term rate, labelled as such. A flat rate is converted from the quoted rate to an effective yearly rate first. | D4 |
| A7 | **Inflation is a range** (low, base, high) used for goal projections and an explanatory line, never one precise input. A re-plan prompt appears when actual inflation leaves the range. | D9 |
| A8 | **Official tariffs and fares are not plan inputs in the first version.** The user's own bills set amounts. Tariffs are global facts held for "a price change is coming" notices. | D9 |
| A9 | **Feed guards.** A fetched exchange rate or gold price enters a snapshot only if: two sources agree within a band; it has not jumped beyond a band from the last snapshot; it is not frozen (identical to the last digit over repeated fetches); and it is younger than a maximum age. Otherwise the last good value is kept and labelled stale. Gold is the local 21-karat price for the side the person pays. Bank buy and sell rates are held beside the mid-market rate. | D9 |
| A10 | **Snapshots are immutable and cut daily or on an approved change.** A plan keeps its snapshot id and is never recalculated silently. On next open, a material change shows "Prices updated on [date]" with the effect on the user's own numbers. | new |
| A11 | **Slow global values change only by approval**: old value, new value, quoted source, link. No unattended writes; no "two sources agree" auto-accept. | O4 |
| A12 | **Validation findings become acceptance tests** and the validation harness is the release gate for every stage. A read-only run of the new engine over real tester records comes before stage B. | new |
| A13 | Lawyer now (O5); proceed without the testing report (O1), the owner confirming rows B01 to B30 when convenient. | |

### Clarifications (the lead's rulings on four points sections A left undecided)

| # | Point | Ruling |
|---|---|---|
| K1 | With lifestyle untouched (A3), how do the three versions of the month differ? | "As you live now" (no trims); "with the trims you chose"; "if you accepted every suggested trim". A suggested trim is computed from what a step still needs, largest effect first, and each says what it buys and by when |
| K2 | Which status wins when a plan is short and information is also missing (A4, A5)? | One status, in this order: `shortfall` (what must be paid is more than the income, whatever the missing answer turns out to be), then `needs_info` (the plan may or may not be covered until the answer is given), then `timing_gap`, then `ok`. A shortfall plan still lists what is missing |
| K3 | Where do known costs and commitments to people sit when the user ranks their debts (A5)? | Needs first, then essential known costs. Everything else that is owed (debts of every standing, savings-circle contributions, committed support, zakat) is one list. When the money covers all of it, order does not matter. When it does not, the user ranks that one list; items with legal risk are flagged and shown first as a suggestion, never applied without the user |
| K4 | Tolerances for matching (A2) and for the feed guards (A9) | Matching: same kind, and either labels at least 80% alike or amounts within 10%, raises "same as this one?". Guards: two sources within 1.5%; a move of more than 5% from the last snapshot is held; identical to the last digit over six fetches counts as frozen; maximum age 24 hours for exchange rates and gold. All four are product choices in the policy file |

Added after the engine round, on the implementer's evidence:

| # | Point | Ruling |
|---|---|---|
| K5 | B5 taken literally asks for a schedule on almost every cost | A cost with no schedule in the words is taken as monthly and shown as "each month" on its card for the user to correct, except when its category is commonly yearly or termly (school fees, insurance, licence, travel, tuition) or its amount is above a set share of monthly income; only then is the schedule asked before it is planned |
| K6 | B6 would let a dated debt with legal risk fall short while lifestyle is funded | The set-aside for a dated payment that carries legal risk is funded before lifestyle; if it cannot be, the status is shortfall |
| K7 | A1 has no verified range to use yet | The rule stands and the table starts empty; nothing is shown until a range is verified. Said plainly in documents 09 and 16 |
| K8 | Seasonal income (A4) | Planned on the year's average month, with the dated ledger showing the months that run short; the low months are named on the review |

## B. Fixes to the engine and intake (from document 19 and `validation/results/`)

| # | Fix |
|---|---|
| B1 | Reserve target includes the ongoing pace of essential yearly costs (specification deviation) |
| B2 | A yearly or one-off commitment (zakat, support) stays a commitment to people; it is not demoted to a goal |
| B3 | A one-off debt payment keeps its standing and stays in the debt list |
| B4 | A flat-rate loan's effective rate comes from the quoted flat rate and term, not from balance and payments left |
| B5 | A cost with no schedule in the user's words is not assumed monthly: the schedule is asked. A schedule word in the quote ("a year", "a month", "a week", Arabic equivalents) must agree with the stored schedule or the card is flagged |
| B6 | A known cost due soon does not turn the month into a shortfall by itself. The month is judged on what the month must pay; the bill is judged in the dated ledger, giving "cash runs short on [date]" |
| B7 | The dated ledger pays required items in full whether or not the plan could fund them, so a plan with no income shows the date the money runs out |
| B8 | A saving that cannot be reached before a date (a certificate) is not counted as reserve until then |
| B9 | Egyptian Arabic number words are parsed; a spoken amount gets a read-back card, not a rejection |
| B10 | After a description, the app still asks about any ordinary cost nobody mentioned (transport, personal spending, small bills) |
| B11 | The profile can hold: income that differs by month (seasonal); a pay day that falls in a window; a certificate's maturity date; a card balance and limit entered at setup |
| B12 | The input hash does not change with the order of answered-question ids |
| B13 | The eleven places the specification did not decide (listed in `validation/results/RECALC.md`) are each decided and written down |

## C. Documents

Reconcile every document with `DECISIONS.md` after it is updated; add to document 08 pseudocode for matching, pacing and debt handling and a comparison of methods on the brief's ten criteria; remove the "decisions govern" banners once the drafts agree.

## D. Interface

The simulation page becomes the reference for the interface: every screen of the journey, for a beginner, with nothing that does not work.

## Not done here, and why

- "Before" screenshots of today's app: they need signed-in browser runs on the dev site, which the project runs only on the owner's word.
- Research the brief named that could only be recalled, the legal questions, and Egyptian debt practice: they need a person, a lawyer and a local adviser.
