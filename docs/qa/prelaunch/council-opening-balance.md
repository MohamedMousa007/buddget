# Council: cash on hand when no spending account is recorded (iOS round 13b, P5a), 2026-12-10

## The finding
P5a on the device recorded a savings account (15,000) but no current account. The builder never asks for cash on hand, so `normalize` summed no spending account and the cash walk started at a bare 0. It reported "Covered, with one short week": 16,682 short on 10 Dec 2026, status `timing_gap`. The oracle records a current account of 15,000. In that case the short week is 1,682, savings cover it, and the status is `ok`. A unit test reproduced both results.

## The decision
The intended behaviour was ambiguous, so two councils decided it.
- **First council (four voices):** a non-critical question, asked only when it matters (option A). They rejected the other options:
  - A critical question would put every user without a bank account at "One answer needed".
  - A silent skip would hide real gaps.
  - The status quo is a false alarm built on a figure the person never gave.
- **Second council (validation):** confirmed A with five amendments. They are folded into the rule below.

## The rule
1. If no spending account is recorded, the opening cash is unknown (`n.openingUnknown`). A recorded account at 0, or an overdrawn one, counts as known. Untracked Cash is already left out.
2. With an unknown opening, both cash walks still run from 0. If neither finds a gap, nothing changes.
3. If either walk finds a gap (the short week or the run-out date), no cash date is claimed from it. That means:
   - `timingGap` is 0, and `firstGapDate` and `runsOutOn` are null.
   - There is no savings note and no close-gap offer.
   - The slow-month cash line is dropped as well (the lean walk uses the same rule).
   - `cashflow.openingUnknownGap` holds the amount.
4. Readiness is capped at `indicative` ("cash on hand is not known").
5. The builder asks `cash.now`, "How much is in your current account and cash now?":
   - It is not critical, so it never sets needs_info.
   - It belongs to the income domain, so it is asked with the first topic, before the "enough" screen.
   - Its stake is the gap.
   - 0 is a valid answer.
   - The answer becomes a spending account record, and the normal path applies.
6. A spending account is never read as the "same as" a savings account, whatever the amounts (`resolve.ts` `sameKind`). Without this, a current account of 15,000 beside savings of 15,000 opened a duplicate card.

## Tests
These live in `src/lib/planner/__tests__/oracle.profiles.test.ts`, under "iOS round 13b":
- **No account:** status ok, no short date, no run-out, no lean cash line, readiness indicative, `cash.now` asked (not critical, income), free 10,750.
- **Answered 15,000:** the oracle's P5a (the 1,682 short week covered by savings).
- **Answered 0, or a current account recorded at 0:** `timing_gap` on 10 Dec, no `cash.now`.
- **The oracle's own P5a:** never asks `cash.now`.

Golden: the eight `app:omar` cases were restamped. Their plans have no spending account, so they carry the new `openingUnknown` mark. No gap is found and every figure is unchanged.
