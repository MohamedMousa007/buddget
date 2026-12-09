# Plan shape, for the page designer

`buildPlan(profile, snapshot, opts)` in `engine/plan.js` returns one plain object. Money is always an integer in **minor units** (piastres) of `plan.cur`; dates are `YYYY-MM-DD` strings; `null` means "not known" or "not reached" and must be shown in words, never printed. `view.js` is the current, minimal renderer; it is not the design.

`opts`: `scenario` (`current` | `chosen` | `all_trims`, default `chosen`), `asOf`, `sensitivity: false` and `options: false` (skip the what-if runs and the dates of goal options and suggested trims, for speed), `reference` (shared ranges, default `engine/reference.js`).

## The plan object

| Field | Meaning |
|---|---|
| `meta` | `engine`, `policy`, `snapshot` (id of the prices used: show it, a plan is never recalculated silently), `asOf`, `scenario`, `inputHash` |
| `status` | One of `shortfall`, `needs_info`, `timing_gap`, `ok`, in that order of precedence. A shortfall plan still lists what is missing |
| `verdict` | The headline. `covered` true, false, or `null` (do not say covered or short: something is missing); `shortBy`; `undistributed` (money held until the user ranks what they owe); `rankNeeded`; `cashShortOn` (first day cash goes below zero in the next ~3 months); `runsOutOn` (first day it does within a year if nothing moves to savings); `heldOut` (records left out of the plan: `id`, `code`, `what`, `detail`, `value` as entered or null); `missing` (ids of critical questions); `lean` (D39, below, or null when no income varies) |
| `cur` | Planning currency |
| `n.incomes[]` | Each income as planned: `typical`, `basis` (since D39 the usual month: equal to `typical`), `basisNote`, `basisFallback` (no slow figure: the lean month uses 80%, labelled), `varying`, `slow` (its slow month, or null), and for a seasonal income `byMonth` and `lowMonths` (calendar months below the average: name them on the review) |
| `alloc` | This month: `income`, `lines` (below), `parts` (the same money step by step), `free` (not assigned), `undistributed`, `shortfall`, `mode` (`ok` or `shortfall`), `owed` (the list the user ranks: `id`, `label`, `want`, `legalRisk`, legal risk first as a suggestion), `rankNeeded`, `ranked`, `firstMissed` (label, or null while ranking is needed), `costlyTarget`, `costlyThreshold`, `costlyBasis` (`own`, `liquid`, `term`, `fallback`), `strategy` |
| `alloc.lines[]` | One row per thing: `id`, `kind` (`spend`, `known`, `debt_min`, `debt_extra`, `debt_flex`, `commitment`, `reserve`, `goal`, `longterm`), `tier` (step, labels in `allocate.js` `TIERS`: needs, known, owed, living, catchup, starter, costly, reserve, goals, longterm), `group` (for grouping on screen), `label`, `want` (what it asks), `funded`, `trim` (accepted trim on a lifestyle line), `unfunded`, `need`, `steady` (for a bill or a one-off debt: what the month carries; the rest is a catch-up, except for a dated payment with legal risk, whose whole set-aside is a must-pay), `legalRisk`, `assumedMonthly` (no schedule was said: show "each month" with a way to correct it), `protect`, `prov` (where the number came from: `source`, `status` confirmed/stated, `quote`, `firstQuote`), `conv.via` (currency or gold conversion with rate, side, date, source) |
| `cashflow` | The dated ledger: `opening`, `periods[]` (from one pay day to the next: `start`, `end`, `income`, `maturities[]` (a certificate that matured into cash on that date: `label`, `amount`), `due[]` each `{ date, amount, label, known?, dueAssumed? }`, `spread` and `perDay` everyday spending, `transfer` to savings and goals, `deferred`, `holdForNext`, `endBalance`), `firstGapDate`, `timingGap`, `runsOutOn`, `runsOutBasis` (`current`: lifestyle as lived), `payouts`, `closeGap` (when cash runs short and a reachable savings account could cover it: `accountId`, `label`, `amount`, `goalId`, `goalLabel`, `weeks` the goal moves or null, `text`, `strings`), `lean` (D39: the ledger re-run on the lean month, only when it finds a gap: `firstGapDate`, `amount`, `basis`, `label`, `text`, `strings`; otherwise null) |
| `projection` | Month-by-month roll-forward dates (the outlooks below already read it) |
| `debts` | `perDebt[]`: `label`, `paidFrom` (paid out of money sent to family), `standing`, `legalRisk`, `balance` (null if unknown), `monthly`, `date` cleared, `months`, `interest` (null when `never`: no total is printed for a debt that never clears), `contractual`, `never`, `late` and `expectedBy` (family debts), `once` (paid in one sum: `date`, `amount`), `flatMismatch`, `limit`, `fromCard`; plus `avalanche`, `snowball`, `minimumOnly` comparisons |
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

**`fields`** (every question carries it): the ordered list of what the person fills in, so a page needs no knowledge of the question family. Each field is

```
{ key, kind, label, optional, help?,
  cur?          // kind 'amount': the currency of the amount
  options?, multi?, ordered?   // kind 'choice': labels; multi allows several; ordered means "first to last"
  future?       // kind 'date': must be after today
  rows?, suggest? }  // kind 'list': rows = the sub-fields of one row; suggest = row names the engine offers
```

`kind` is one of `amount`, `day` (1 to 31), `date` (YYYY-MM-DD), `rate` (percent a year), `count` (whole number), `text` (a name), `choice`, `list`. A question with `options` also has the equivalent `choice` field.

A field may carry `when: { key, is: [...] }`: the page shows it only once the sibling field `key` (in the same row, for a list) holds one of those values; a hidden field is simply left out of `values`.

**Answering from fields:** `answerFromFields(profile, questionId, values, meta)` from `intake/answers.js` (re-exported by `intake/resolve.js`). `values` maps each field `key` to what was typed (a list field: an array of row objects keyed by the row's sub-field keys; a choice: a label, a 1-based number, or an array of them when `multi`). `meta`: `{ question, asOf, at }` (`question` is the object from `plan.questions`). Returns `{ profile, result, reason, errors? }` with `result` `applied` | `no_effect` | `rejected`, and `errors: [{ key, message }]` in plain words ("Type the amount as a number", "Choose a date after today", "Fill in at least one, or choose None"). Empty optional fields are left out; an all-empty form is rejected. None, Not sure and Later stay `answerChecked(profile, id, [])` and `response`.

**`plan.questionSummary`:** `{ needed, sharpen }`, the counts of critical and other open questions ("3 needed, the rest make it sharper").

`{ id, domain, ask, why, critical, stake, options?, owed?, reference? }`. `critical` questions block a verdict (status `needs_info`) unless the plan is short whatever the answer. Answer with `answer(profile, questionId, facts)` from `intake/resolve.js`. Families of ids the page must handle:

| Id | Answer |
|---|---|
| `schedule.check:<lineId>` | Not blocking: the cost was taken as each month; confirm or give the schedule |
| `schedule:<recordId>` | Blocking: a commonly yearly or termly cost, a large one, or one whose words named another schedule. A schedule (`options`: every month, every week, once a year, just once), as a fact for that record with `cadence` |
| `card:<cardId>` | One of the card's options: `[{ choice: optionKey }]` |
| `debts.rank` | An order of `owed[].id`: `[{ domain: 'set', path: 'prefs.debtOrder', data: [ids] }]`. Show legal-risk items first, marked, as a suggestion only |
| `plausible:<lineId>` | Neutral: "is it right?". Keep or edit the amount. `reference` carries the range, source and date |
| `fix:<id>:<code>` | Correct the record, or remove it: `[{ domain, remove: true }]` |
| `debts.more:<n>` | "Anyone else?": new debt facts, or `[]` for no. Asked again after each new debt |
| `debt.security:<id>` | Options "Yes, cheques or a trust receipt" / "No" |
| `events.coming` | Options (several allowed): A baby, A wedding, A move, A new job, A child starting school, None. `[{ choice: [...] }]` |
| `event.details:<kind>` | The event as a record: `irregular` (baby, move, school) with `due`, a `goals` record (wedding), or an `incomes` record (new job). `q.expects` says which |
| `support.covers:<spendId>` | What money sent to family already pays (several): Medicine or doctors, A loan or instalment, School, Rent, Bills, Food, None of these |
| `support.overlap:<recordId>` | Blocking: options "Extra, on top of what I send" / "Already paid out of what I send" (the record then carries `paidFrom` and is not planned again; a debt stays listed with `paidFrom`) |
| `goal.earmark:<goalId>` | A `goals` fact with `saved` and `heldIn`, or `[]`; `options` are the savings accounts |
| `stock.any`, `owed.to.you` | An `accounts` fact (`type: 'stock'` or `'receivable'`, `role: 'store'`), or `[]` |
| `debts.rank` (extra) | `owed[]` items now also accept the label shown, a short id or a number: `[{ choice: [refs in order] }]` |
| others | Facts for the record or the topic named |

## The proposal card object (from `resolve()`)

`{ id, domain, data, quote, certainty, action, checks, targetId?, changes?, options?, sameAs? }`. `action`: `create`, `update`, `duplicate`, `set`, `answered`, `clarify`. `checks`: red (`quote_not_in_text`, `amount_not_in_quote`, `currency_mismatch`: written only on the user's own tap), read back (`needs_readback`: "I heard 1,500, is that right?", own tap), neutral (`currency_assumed`, `date_assumed`, `check_which_number`, `schedule_not_said`, `schedule_mismatch`, `schedule_heard`). A `clarify` card with `sameAs` is "same as this one?" with options `update`, `keep`, `add`; unanswered it stays in `profile.pending` and comes back as a `card:` question.

Card options may also carry `removes: { domain, id }` (`card:merge.<id>`, raised when a later answer gives a record an amount and it then looks like another record: "they are one" removes the other) and keys `keep` (nothing written). A bill inside a bundle ("food, electricity and medicine") gets `keep` / `add` only.

**Answering.** `answerChecked(profile, questionId, facts, meta)` from `intake/resolve.js` returns `{ profile, result, reason }` with `result` one of `applied`, `no_effect` (nothing changed; the question stays open) or `rejected` (with a plain reason; nothing changed). It never throws. `answer()` is the same returning only the profile. Show `no_effect` and `rejected` to the user; never treat them as applied. A choice is `{ choice }` with the option's label as shown, its number, or its key. Formats with run examples: `validation/ANSWERER.md`.

A suggested trim, `plan.suggestions[]`: `{ id, lineId, label, by, buys: [{ tier, label, amount }], reaches: { what, before, after } | { what, due, shortBefore, shortAfter } }`. Accepting it sets `prefs.trims[lineId] = by` (minor units); a trim the person types can be `{ amt, cur }` in the planning currency.

## State the page needs

`pid` (person), `intent` (`save`, `goal`, `debt` or null for Blank), `log` (answers given; `by: 'estimate'` is Buddgy's estimate accepted with one tap, kept with its basis), `focus` (the question "Enter the real amount" puts first), `rec` (amounts corrected in a record's own sheet), `added` (accounts added), `tell` (the "Tell Buddgy instead" box), `man` (Build it yourself), `debtOrder`, `trims`, `scenario`, `snap`, `edits` (the reviewer's switches), `approved`, `screen`, `sheet`, `tab`. Everything shown is computed from these through `compute()` in `model.js`: `appOf(state)` gives the app-shaped state (the person's records with the corrections, and `budgetProfile` holding every builder answer that has no record), and `adapter/fromApp.js` gives the engine's profile. Nothing is stored in the page.

## Currencies and countries

- **Plan currency** (`profile.planCur`) and **country of residence** (`profile.country`) are separate inputs. The plan currency is any code the snapshot holds a rate for (141 held from `research/05-country-values.json`, `data/held-rates.js`); a value already in the plan currency needs no rate. Money in a currency that is not held is left out and reported (`warnings[].code === 'no_conversion'`), never converted. Minor units follow ISO 4217 (`decimalsOf(cur)`, `unitOf(cur)`, `toMinor(major, cur)`, `fmt(minor, cur)` in `engine/money.js`): 2 for most, 0 for JPY-like, 3 for KWD, BHD, OMR, JOD, TND.
- **Country pack** (`data/countries.js`): `{ name, currency, inflation: {low, base, high}, liquidRate, termRate, gold21k, weekend, yearlyCategories, legalRisk: {cheques, trustReceipt}, examples, features: {savingsCircle} }`, each field `{ value, source, date, status: 'approved' | 'proposed' }`. Only approved values are used. Egypt is approved; Saudi Arabia is proposed (empty in use). Any other country, or a null value, means "no local prices held": `warnings` gains `no_local_prices`, and the plan has no inflation range, no saving-rate comparison (`n.threshold.basis === 'none'` unless the person gives their own rate), no gold price and no cheque wording.
- Saudi Arabia's pack is `approved` for inflation, weekend and peg (owner's instruction of 2026-12-01 after a second check) and holds no saving rates or gold; `values` lists which items are held.
- **`plan.n.market`**: `{ country, pack: 'approved' | 'proposed' | 'none', noLocalPrices, legalRisk, yearlyCategories, weekend, examples, features, currency, values }`, as read by the engine.

## Keys for translation

Every engine string has a key: `question.strings = { ask, why }`, `field.strings = { label }`, `warning.strings`, `explanation.paragraphKeys[]`, each `{ key, template, params, text }`. `template` is the English with names, quotes, dates, amounts and percentages replaced by `{pa}`, `{pb}`, ...; `render(template, params)` from `engine/keys.js` gives `text` back. One key always has one English template. The engine takes no locale.

## Explanations ("Ask Buddgy", `engine/explain.js`)

- `topicsFor(plan)` → `[{ id, ask }]`: `status`, `missing`, `reserve`, `debts.when`, `debt:<id>`, `income.drop`, `line:<lineId>`, `fx:<cur>`.
- `explain(plan, profile, topicId)` → `{ title, paragraphs: string[], paragraphKeys: [{ key, template, params, text }], numbers: [{ from, value, text }] }` or null. Every figure in a paragraph is listed in `numbers` with the plan path it was read from.
- `matchTopic(plan, text)` → a topic id or null (fixed English keywords).

## Typed numbers and transcript edits

- `readNumber(text)` (`intake/typed.js`): Arabic-Indic and Persian digits, `٫` and `٬`, Western commas and spaces; null when not a number. Every field answer uses it.
- `reread({ oldText, newText, cards, profile })` (`intake/reread.js`), nothing written: `{ cards: [{ id, status: 'unchanged' | 'amountChanged' | 'quoteGone', quote, newQuote?, from?, to?, options? }], found: [{ quote, amount, cat: null, suggest }], unread: [{ quote, message }] }`. Applying any of them goes through `resolve`/`apply` with the person's choice.

## Display, list currencies, overdrafts and cards

- `fmt(minor, cur)` and `fmtAmount(minor, cur)` show `displayDigitsOf(cur)` digits: the currency's own decimals when one unit is worth at least half a US dollar at the held rate (USD 8.20, EUR 12.50, KWD 2.345), otherwise whole units (EGP, SAR, AED, JPY). Fixed at ingest (`data/held-rates.js` `DISPLAY_DIGITS`). The plan's own figures are never rounded.
- A `list` field's rows that contain an amount also have an optional sub-field `{ key: 'cur', kind: 'currency', label: 'Currency, if different', optional: true }`; a row's `cur` applies to its amounts. `currency` is a field kind: a three-letter code.
- **Overdraft:** an account may have `balance.amt < 0` with `overdraftLimit: { amt, cur }` and `overdraftApr`. The dated ledger starts from the negative balance; `cashflow.overdraftLimit` is the limit in minor units and cash runs short only below minus the limit. The overdrawn amount appears in `debts.perDebt` as `{ id: '<account id>.overdraft', kind: 'overdraft', balance }` (owed, not a required payment). Question `account.overdraft:<id>` (blocking) asks the limit when it is missing.
- **Cards:** `cards[]` may carry `balance`, `limit`, `apr`; a credit card with a balance becomes a debt (`fromCard`, `limit`, `apr`). Question `card.balance:<id>` (blocking) asks a credit card's balance, limit and rate when nothing is known; later questions about the card's payment write a debt record with `cardId`.

## Usual month and lean month (D39)

The plan, its amounts and any shortfall are sized on the **usual month**: each varying income at its typical figure, a seasonal income at its year's average. The **lean month** is a second figure, `n.lean` and `verdict.lean`:

| Field | Meaning |
|---|---|
| `income` | Money coming in in the lean month |
| `usual` | The usual month it is compared with |
| `basis` | `household_low` (month-by-month figures for every varying income: the lowest household month), `all_slow` (every income slow at once: two or more vary and the person said yes, not sure, or has not been asked yet), `one_slow` (one income varies, or the person said the slow months do not come together: the usual month less the single biggest drop) |
| `label` | Show it next to the figure ("if every income is slow at once", "if one income has a slow month", "if Freelance has a slow month", "your lowest month of the year"; with the 80% fallback the label says so) |
| `fallback` | true when a slow figure is missing and 80% was used; the plan is then `needs_info` with `income.low:<id>` |
| `shortOnNeeds` | What needs and essential known costs lack in the lean month (0 when paid) |
| `holdBack` | The amount to hold back from usual months, or null. Offered only when the usual month has room to build it within `policy.leanHoldBackMonths` months, or before the first dated slow month |
| `holdBackPossible` | Whether that is so |
| `text`, `strings` | The sentence, keyed `verdict.lean` (for example "Covered in a usual month. In a slow month you would be short by EGP 2,100 on what you need. Holding back EGP 2,100 from usual months would cover it.") |

Status: covered in a usual month but short on needs in the lean month is `timing_gap` with `verdict.covered` false: never show "covered" alone. Such a `timing_gap` can arrive with `cashflow.timingGap` 0 and `verdict.cashShortOn` null: read `verdict.lean` for the sentence. While a critical question is open (`needs_info`, including the 80% fallback) `verdict.covered` stays null. `income.slowTogether` is critical only when its answer decides whether needs are paid in a slow month. `verdict.lean.labelStrings` is the label's own key. A usual month already short is `shortfall` sized on the usual month; `verdict.lean` is a second line and has no hold-back. Question `income.slowTogether` (options Yes / No / Not sure) is asked once when two or more incomes vary; its answer is `household.slowTogether` (`yes`, `no`, `not_sure`).

## Other fields added in the n2 fix round

- Cards: a card record carries its debt fields (`balance`, `limit`, `apr`, `payment`, `cadence`, `consequence`, `rateType`, `remaining`); a spoken card debt that matches a tapped card is a card `card:` question whose options update the card.
- Proposal card options: `another` (a second payment of the same thing, with `partOf` the record id); a goal said with yearly words gets `yearly` (a known cost, category `household.yearly`) or `goal`.
- The card question's fields gain an optional `amount` when an option needs one.
- `answered` may hold `debts.more:no` ("anyone else you owe?" closed); the question is asked at most twice.

## Country items held, and gold (Round 9)

- `n.market.pack` is `approved` for Saudi Arabia. `n.market.items[]` says which local items are held: `item` (`inflation`, `liquidRate`, `termRate`, `gold`, `weekend`), `held`, `source`, `date`. Use it to say "inflation held; saving rates and gold not held". `n.market.noLocalRates` and `noLocalGold` are the two summaries; a `not_held` warning carries the same in words.
- Gold: every record valued in gold carries `goldNote` (`text`, `strings`, key `gold.onePrice`): "Valued at one market price; a dealer's buying price is lower." `n.goldNote` is set when the plan holds any gold. `conv.via.karat` is `24k`, `21k`, `18k` or `<purity>/1000`, and `conv.via.derived` is true when the price was derived from the 21 karat base by purity.
- The `savings.any` list rows have an optional `karat` choice ("24 karat", "21 karat", "18 karat") shown for gold only where a local gold price is held.
- No engine string contains null, undefined or NaN; a `timing_gap` with no cash date explains itself with `verdict.lean.text`.

## Cards, dropped figures, payments, dates (Round 10)

- Proposal card options (`options[]`): `key`, `label`, `strings` (key per option family `card.option.<key>`), `aliases` (older labels that still pick it), `checks` (an option whose figure is not in the words carries `amount_not_in_quote`), `inherited` (the field it took from the card's words). "Same as" order: `keep`, `update` (or `update:<id>` per lookalike), `add`, then `inside` and `split` when one may contain the other, `another` for a term or part, and always `none` ("None of these: I will add it myself") last. Which-one cards also end with `none`.
- A card's `fields` can carry `amount`, `karat` (gold in grams with no karat) and `due` (a known cost with no date) next to `choice`.
- `profile.rejected[]` entries that carried an amount hold `domain`, `data`, `why` (`rejected`, `refused`, `unconfirmed`). The plan then has question `mentioned:<id>` (options "Yes, add it" / "No, leave it out", fields amount, how often, month) and warning `mentioned_not_planned`.
- Known costs: `irregular[].payments: [{ due, value }]` (several dated payments of one cost); `n.irregular` then holds one item per payment (`id` `<id>.p<k>`, label "… (payment k of N)", `paymentOf`). Question `payments:<id>`.
- Dates: `prov.dateAssumed` on a record whose date was not in the words; questions `date.when:<id>`, `goal.when:<id>` (critical) and `goal.price:<id>`; a goal may hold `price` (the full price) next to `target` (what is saved).
- Records may hold `aliases` (other wording for the same thing; the person's own `label` is never replaced by an update).
- `debts.perDebt[].paidFrom`: paid out of money sent to that person; `monthly` and `date` come from the debt's own payment and schedule.
- `n.incomes[].monthVec`: the twelve monthly amounts when known (a seasonal income, or an income paid once a year in a named month).
- `cashflow.note`: a short week the person's own un-earmarked savings cover (`accountId`, `amount`, `date`, `text`, `strings`); status is then `ok`.
- `debts.perDebt[].setAside` (a dated payment funded under K6): `amount`, `due`, `months`, `perMonth`, `fullBy`, `fullByText`, `text`/`strings` (the arithmetic), `dateText`/`dateStrings` ("Set aside in full by …; paid on …"); show `dateText` instead of a "clears" date. The matching `alloc.lines[]` row has `why` (`text`, `strings`).

## Credit cards (D40) and kept answers (Round 11)

- `plan.cards[]`: `id`, `label`, `mode` (`full` or `carry`), `assumed` (not known whether paid in full), `paysInFull`, `limit`, `balance`, `available` (limit − balance, or null), `spendMonthly` (costs that go on it), `lineIds`, `payment` (a full payer: this month's payment, the last statement), `interestMonthly`, `dueDay`, `statementDay`, `accountId`, `growing`, `growthPerMonth`, `limitReachedOn`, `months[]` (twelve: `spend`, `interest`, `payment`, `balance`), `year` (`cashOut`, `spending`, `interest`, `balanceChange`), and sentences with keys: `modeText` (`card.mode.full`, `card.mode.carry`, `card.mode.assumed`), `growthText` ("You put … on the card each month and pay …: the balance grows by about … a month.", `card.growth`), `limitText` ("At this pace the card reaches its limit of … around ….", `card.limit`).
- QA round 7 (2026-12-09), shape changes: `verdict.empty` (true when there is no income and nothing at all to plan: show no verdict, no safety net, no "use this plan", and `sensitivity` is `[]`); `debts.perDebt[]` `date`, `months` and `interest` come from one run (the roll-forward) whenever it gives a date, and `never` is false then; a carried card that its own spending outgrows is `never: true` with `interest: null` and no date; `cashflow.periods[].due[]` entries carry `short` (minor units of that payment this month's money does not cover; absent when funded); `alloc.lines[]` a cost charged to a carried card with its payment planned has `onCard` (the card id), `funded: 0` and `unfunded: 0` (D45: it is spending, the card payment is the cash); `quality.known.lines[]` may hold `missing: 'income'` (income still to ask) and `missing: 'debts'` (a debt payment still to ask); `quality.checklist[].status` is `needed` for a part nobody has asked about and no record holds (never `nothing`, which now means an explicit none); `convert` of the base currency into a foreign plan currency uses the bank's sell rate (money in) and buy rate (money out).
- `alloc.lines[]` costs that go on a card keep their amounts (they are the month's spending); in `cashflow.periods[].due` they do not appear on their own day; a full payer's `"<card> payment"` appears on the due day (`dueAssumed` when no due day is known). `debts.perDebt[].cardSpend` is what is added to a carried card each month.
- Questions: `card.inFull:<id>` (options Yes / No / Not sure, field `payment`), `card.costs:<id>` (multi-choice of spending lines, "None of them"), `card.due:<id>` (field `day`), `card:removed.<id>` (Keep it as a plain debt / Remove its debt too). Warnings: `paid_by_cleared`, `card_missing`. Topics: `card:<id>`, `paidby:<lineId>`.
- `plan.notApplied[]`: answers that matched no open question when sent (`q`, `facts`, `why`); show them first, with their figures.
- Records: `spend[].paidBy` (a card id); cards: `statementDay`, `dueDay`, `paysInFull`, `payment`, `accountId`.

## Does the month fit as lived (Round 12)

- `verdict.livingShort`: lifestyle as lived that the "as you live now" month cannot fund (0 when it fits).
- `verdict.livingText` (`text`, `strings`, key `verdict.livingShort`): "What you must pay is covered. Your everyday spending as you live now is X more than what is left." Shown when `livingShort` is above zero and the plan is not a shortfall.
- `verdict.fits`: one answer to "does this month fit as the person lives?": false when `shortBy`, the slow-month short or `livingShort` is above zero; null while a needed answer is open and nothing is short; else true. `verdict.covered` keeps meaning "what must be paid is covered".
- Option labels and question texts never show a category key: a record with no label is named by its category's name.
- A pending card may carry `ask` (its own question text, for example the removed-card question); the `card:` question uses it.

## The builder on the new onboarding (Round 13, document 24)

**Input contract.** The engine reads only its profile. `fromApp(app, { at })` in `adapter/fromApp.js` returns `{ profile, results }` from the app-shaped state:

| App record (main, `src/lib/store/types.ts`) | Engine record |
|---|---|
| `PaymentMethod` of type `bank_account`, `wallet`, `cash`, `prepaid_card` with `balance` | `accounts[]` role `spending`; the balance less every pocket (`SavingsAccount.heldInPaymentMethodId`) inside it, so `cashflow.opening` is free to spend |
| `PaymentMethod` of type `debit_card`, `credit_card` (`parentId` = its account); a credit card's `Debt` (`debtType: 'credit_card'`, `linkedPaymentMethodId`, `creditLimit`, `balance`, `paymentDueDay`) | `cards[]` with `limit`, `balance`, `dueDay` |
| `IncomeSource` (`amount`, `recurringFrequency`, `dayOfMonth`, `paydayDays`, `irregular`, `nextPayday`, `paymentMethodId`) | `incomes[]`, net (an income source holds what reaches the account). A monthly pay's `nextPayday` (the app's snapped working day) is `cadence.next`: that month's pay is on it, later months on their day. The engine has no weekend rule |
| `Subscription` (`amount`, `billingCycle`, `billingDay`, `billingMonth`) | `spend[]` category `subscriptions.item` with its schedule |
| `SavingsAccount` (`currentBalance`, `maturityDate`) | `accounts[]` role `savings` (`certificate` with `maturesOn` when it matures later) |
| `InvestmentHolding` gold (`quantity` grams, `karat`); stock, crypto, property (`value`, `priceDate`) | `accounts[]` role `store`, gold in milligrams at its purity; others at the app's price, `prov.at` the price date |
| `Debt` `direction: 'they_owe'` (money lent, D43) | `accounts[]` `type: 'receivable'`, `role: 'store'`, `expectedBy` when known: never spending, never income; it does not close "do you have savings?" |
| `Debt` `installment`, `personal` (`relationship`), `general` (`balance`, `installmentAmount`, `installmentFrequency`, `paymentDueDay`, `installmentCount`, `interestFree`) | `debts[]` kind `installment`, `family`/`friend`, `bank_loan` (an internal kind name, never shown) |
| `Goal` (`targetAmount`, `targetDate`, `monthlyContribution`, `manualCurrentAmount`, `priority`) | `goals[]` |
| Profile `country`, `currency` | `country`, `planCur` |
| `financialProfile.housing`, `dependents`, `hasCar`, `supportsOthers` (an older onboarding) | `housing.status`, `household.children`, `car.owned`, `answered: support.family` |
| `financialProfile.onboarding.tour.status` | Rules 1 to 6 below, as `answered` ids |
| `financialProfile.budgetProfile` | `planner` (engine-shaped facts with no record: housing, household, costs, yearly costs, circles, preferences including `intent`, open cards) and `answers` (the builder's answers in order, applied with `answerChecked` / `answerFromFields`) |

**Writes (rule 6).** An answer given in a record's sheet is applied to the adapter's profile and each record it changed or added is written onto its app record (`writeRecord` in `data/app-records.js`: the app's fields, laid over what the record held, and `planner` for the rest), so `fromApp` reads it back exactly; what has no record goes to `budgetProfile.planner`. `budgetProfile.answers` holds only answers about facts with no record.

A record may carry `planner`: the fields its sheet has no place for yet (a rate, a standing, a schedule detail), overlaid on the reading; `planner.$drop` lists derived fields the record does not have. **Contract change:** `budgetProfile` on main is flat (`Record<string, string | number | boolean | string[]>`); the builder stores JSON there (`planner`, `answers`). Stage B either widens the type or flattens these two keys.

**Rules (document 24, section 3).** A stop `done` closes its "do you have any" and "anyone else" questions (`debts.any`, `debts.more:no`, `owed.to.you`; `savings.any`; `subs.any`; `goals.any`); `none` does the same only for debts, savings, subscriptions and goals, and only with no record (a record beats a status); income `none` with the stored monthly average (`financialProfile.incomeAverage`) is a varying income (`inc.varying`) whose slow month is asked, and without one it asks income; `skipped` or no status closes nothing. A goal's saved amount on a done Goals stop answers `goal.earmark`. A gap in a record is asked as that record's question, answered in its sheet.

**New plan fields.**

| Field | Meaning |
|---|---|
| `meta.intentGoal` | "Plan a big goal": the goal put first (`prefs.intentGoal`, else the first by priority), or null |
| `meta.intent` | `save`, `goal`, `debt` or null (Blank); from `profile.prefs.intent`, so it is in `inputHash`. `prefs.intentGoal` names the goal for "Plan a big goal" (else the first goal by priority) |
| `alloc.parts` order | Needs, known costs, what is owed, lifestyle, catch-ups and the starter safety net keep their order and amounts. After them: Save more = fuller safety net, long term, goals, extra debt payments; Plan a big goal = goals (the chosen one first), extra debt payments, fuller safety net, long term; Get out of debt = extra debt payments (to any debt that can take extra, not only costly ones), money owed to family and friends before goals, fuller safety net, long term. No intent = the default order |
| `quality.known` | D42: `{ lines: [{ id, label, kind, amount, weight, known, missing? }], uncapped, total, known, unknown, percent }`. Lines are each income and each cost carried (spending, dated costs at their monthly pace, debt payments, commitments); plan outputs are not lines. A part still missing is a line `missing.<part>` at Buddgy's estimate where it is a share of income (`estimateFor`), else `policy.questionPrior[part]` x income, unknown. An accepted estimate is unknown; when it weighs less than the part it closes, the line carries `counts` (the weight used instead of `amount`), so accepting one never raises the number. Each line weighs at most 40% of `uncapped`. One function (`knownShare` in `engine/readiness.js`), so the definition can change in one place |
| `quality.knownPercent` | `floor(100 x known / total)`, or null when `total` is 0 (show "Nothing to measure yet. Start with what you earn."). 100 only when nothing is unknown. Why it went down is the page's comparison of two `quality.known` (`knownDrop` in `model.js`) |
| `debts.proposedOrder` | D44: debt ids, legal risk first, then the highest effective rate, then the smallest; `debts.avalanche` runs in this order (its `totalInterest` and dates) and `debts.snowball` is the other order |
| `alloc.suggestedOrder` | D44: the owed list in that order, for the ranking screen; applied only when the person confirms (`prefs.debtOrder`) |
| `cashflow.periods[].repaid`, `repayments[]` | D43: money lent coming back on its expected date (`label`, `amount`): cash in, never `income` |
| `n.receivables[]` | `id`, `label`, `minor`, `expectedBy` |
| `charged` | D45: `{ spending, interest, fees, notPaid }`, the month's card purchases, interest and fees not paid yet; show "Charged to cards, not paid yet: X" beside month spending |
| `cards[].feesMonthly`; card record `advances: [{ amount, fee, kind }]` | D46: a cash advance, ATM withdrawal or wallet top-up on a credit card adds itself and its fee to what is owed and lowers the available limit; it is not spending; the fee is |
| Question order | With no income known, `income.any` is asked first (every other stake is a share of income) |
| Buddgy's estimate (Round 14) | `estimateFor(question, profile, plan)` in `engine/policy.js`: `{ family, cat, value: { amt, cur }, minor, basis: { by: 'share' \| 'fixed', pct, size, scaled, part, family, country, note } }` or null (no estimate: hide the link). Show `value` before it is taken. Accepted, the record's `prov` is `{ source: 'buddgy', status: 'estimate', basis, note }` and so is its plan line's: label it "Buddgy's estimate" with the basis in one line (`pct`% of what comes in, for a household of `size`; `by: 'fixed'` says it is a fixed figure, not the person's numbers) and offer "Enter the real amount" |
| `questions[]` `estimate.confirm:<lineId>` | The real amount for an estimated line; carries `estimate: { label, amount, cur, basis }`; its answer updates the same record (no second line) |
