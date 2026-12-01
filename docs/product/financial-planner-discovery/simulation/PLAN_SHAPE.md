# Plan shape, for the page designer

`buildPlan(profile, snapshot, opts)` in `engine/plan.js` returns one plain object. Money is always an integer in **minor units** (piastres) of `plan.cur`; dates are `YYYY-MM-DD` strings; `null` means "not known" or "not reached" and must be shown in words, never printed. `view.js` is the current, minimal renderer; it is not the design.

`opts`: `scenario` (`current` | `chosen` | `all_trims`, default `chosen`), `asOf`, `sensitivity: false` and `options: false` (skip the what-if runs and the dates of goal options and suggested trims, for speed), `reference` (shared ranges, default `engine/reference.js`).

## The plan object

| Field | Meaning |
|---|---|
| `meta` | `engine`, `policy`, `snapshot` (id of the prices used: show it, a plan is never recalculated silently), `asOf`, `scenario`, `inputHash` |
| `status` | One of `shortfall`, `needs_info`, `timing_gap`, `ok`, in that order of precedence. A shortfall plan still lists what is missing |
| `verdict` | The headline. `covered` true, false, or `null` (do not say covered or short: something is missing); `shortBy`; `undistributed` (money held until the user ranks what they owe); `rankNeeded`; `cashShortOn` (first day cash goes below zero in the next ~3 months); `runsOutOn` (first day it does within a year if nothing moves to savings); `heldOut` (records left out of the plan: `id`, `code`, `what`, `detail`, `value` as entered or null); `missing` (ids of critical questions) |
| `cur` | Planning currency |
| `n.incomes[]` | Each income as planned: `typical`, `basis`, `basisNote`, `basisFallback`, and for a seasonal income `byMonth` and `lowMonths` (calendar months below the average: name them on the review) |
| `alloc` | This month: `income`, `lines` (below), `parts` (the same money step by step), `free` (not assigned), `undistributed`, `shortfall`, `mode` (`ok` or `shortfall`), `owed` (the list the user ranks: `id`, `label`, `want`, `legalRisk`, legal risk first as a suggestion), `rankNeeded`, `ranked`, `firstMissed` (label, or null while ranking is needed), `costlyTarget`, `costlyThreshold`, `costlyBasis` (`own`, `liquid`, `term`, `fallback`), `strategy` |
| `alloc.lines[]` | One row per thing: `id`, `kind` (`spend`, `known`, `debt_min`, `debt_extra`, `debt_flex`, `commitment`, `reserve`, `goal`, `longterm`), `tier` (step, labels in `allocate.js` `TIERS`: needs, known, owed, living, catchup, starter, costly, reserve, goals, longterm), `group` (for grouping on screen), `label`, `want` (what it asks), `funded`, `trim` (accepted trim on a lifestyle line), `unfunded`, `need`, `steady` (for a bill or a one-off debt: what the month carries; the rest is a catch-up, except for a dated payment with legal risk, whose whole set-aside is a must-pay), `legalRisk`, `assumedMonthly` (no schedule was said: show "each month" with a way to correct it), `protect`, `prov` (where the number came from: `source`, `status` confirmed/stated, `quote`, `firstQuote`), `conv.via` (currency or gold conversion with rate, side, date, source) |
| `cashflow` | The dated ledger: `opening`, `periods[]` (from one pay day to the next: `start`, `end`, `income`, `due[]` each `{ date, amount, label, known?, dueAssumed? }`, `spread` and `perDay` everyday spending, `transfer` to savings and goals, `deferred`, `holdForNext`, `endBalance`), `firstGapDate`, `timingGap`, `runsOutOn`, `payouts` |
| `projection` | Month-by-month roll-forward dates (the outlooks below already read it) |
| `debts` | `perDebt[]`: `label`, `standing`, `legalRisk`, `balance` (null if unknown), `monthly`, `date` cleared, `months`, `interest`, `contractual`, `never`, `late` and `expectedBy` (family debts), `once` (paid in one sum: `date`, `amount`), `flatMismatch`, `limit`, `fromCard`; plus `avalanche`, `snowball`, `minimumOnly` comparisons |
| `goals[]` | `label`, `target`, `targetToday`, `targetRange` (`low`, `high` from the inflation range, when indexed), `saved`, `needed` a month, `funded`, `date` reached, `deadline`, `onTime`, `options` (`earliest`, `first` if put first, `slips`) |
| `reserve` | `now`, `locked` (savings not reachable yet, such as a certificate), `starterTarget`, `fullTarget`, `months` and `reasons`, `starterDate`, `fullDate`, paces and funded amounts |
| `sinking[]` | Known costs: `label`, `amount`, `due`, `saved`, `steady`, `catchUp`, `pace`, `funded`, `shortAtDue` |
| `questions[]` | Below |
| `suggestions[]` | Proposal cards for trims, below |
| `scenarios[]` | The three versions of the month: `scenario`, `label` ("As you live now", "With the trims you chose", "If you accepted every suggested trim"), `mode`, `shortfall`, `free`, `undistributed`, `trims`, `trimmed[]` |
| `sensitivity[]` | What-ifs: `label`, `mode`, `shortfall`, `reduced` (steps that lose money), `debtChange` |
| `quality` | `level` (`needs_clarification`, `indicative`, `usable`, `detailed`), `caps[]` (why the level is held down), `checklist[]` (parts of the person's money with `status`), `outgo` (confirmed, stated, estimated shares), `freshness[]` (age of each market value), `wellbeing` |
| `freeing[]` | Money that frees up later: `label`, `amount`, `date` |
| `warnings[]` | Everything left out or merged, with `drops` when money was left out |

## The question object

`{ id, domain, ask, why, critical, stake, options?, owed?, reference? }`. `critical` questions block a verdict (status `needs_info`) unless the plan is short whatever the answer. Answer with `answer(profile, questionId, facts)` from `intake/resolve.js`. Families of ids the page must handle:

| Id | Answer |
|---|---|
| `schedule.check:<lineId>` | Not blocking: the cost was taken as each month; confirm or give the schedule |
| `schedule:<recordId>` | Blocking: a commonly yearly or termly cost, a large one, or one whose words named another schedule. A schedule (`options`: every month, every week, once a year, just once), as a fact for that record with `cadence` |
| `card:<cardId>` | One of the card's options: `[{ choice: optionKey }]` |
| `debts.rank` | An order of `owed[].id`: `[{ domain: 'set', path: 'prefs.debtOrder', data: [ids] }]`. Show legal-risk items first, marked, as a suggestion only |
| `plausible:<lineId>` | Neutral: "is it right?". Keep or edit the amount. `reference` carries the range, source and date |
| `fix:<id>:<code>` | Correct the record, or remove it: `[{ domain, remove: true }]` |
| others | Facts for the record or the topic named |

## The proposal card object (from `resolve()`)

`{ id, domain, data, quote, certainty, action, checks, targetId?, changes?, options?, sameAs? }`. `action`: `create`, `update`, `duplicate`, `set`, `answered`, `clarify`. `checks`: red (`quote_not_in_text`, `amount_not_in_quote`, `currency_mismatch`: written only on the user's own tap), read back (`needs_readback`: "I heard 1,500, is that right?", own tap), neutral (`currency_assumed`, `date_assumed`, `check_which_number`, `schedule_not_said`, `schedule_mismatch`, `schedule_heard`). A `clarify` card with `sameAs` is "same as this one?" with options `update`, `keep`, `add`; unanswered it stays in `profile.pending` and comes back as a `card:` question.

A suggested trim, `plan.suggestions[]`: `{ id, lineId, label, by, buys: [{ tier, label, amount }], reaches: { what, before, after } | { what, due, shortBefore, shortAfter } }`. Accepting it sets `prefs.trims[lineId] = by`.

## State the page needs

`pid` (person), `told` (description sent), `k` (answers given), `decisions` (per card: `accept`, `reject`, `{ answer }`, `{ edit }`), `scenario`, `edits` (`income`, `protect[]`, `strategy`, `horizon`; accepted trims belong here too, as `prefs.trims`, but `view.js` does not offer them yet), `screen`, `sheet` (line opened), `tab`. Everything shown is computed from these through `compute()` in `view.js`; nothing is stored in the page.
