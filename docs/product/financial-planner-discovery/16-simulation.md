# 16. Proof of concept and simulation

App mockup (the journey exactly as it would look in the app, with a person chooser and "Start empty"; source `simulation/mockup.html`): https://claude.ai/artifact/CMdEfrxVDEGLnt7bCUkRJk (private to the owner until shared).

Reviewer lab (the same journey beside a reviewer panel; source `simulation/index.html`): https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv. Shared by link; updated on 2026-12-01 to the rebuilt interface (version 3) on the owner's word. To run it locally, serve `simulation/` (`python3 -m http.server 4176` in that folder).

Everything is under `simulation/`. Plain JavaScript modules, no dependencies, nothing imported from `src/`. All people and amounts are invented.

## Run it

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

```bash
node docs/product/financial-planner-discovery/simulation/smoke.mjs
```

The first runs the engine's own checks (the invariants on every person, stage and scenario, named regression tests built from the independent review's probes and the validation findings, and a seeded property test over random profiles) and prints each person's plan. The second renders every screen of the page for every person at every step and fails on a crash or a broken value.

**Current totals** (from `simulation/CHANGES.md`): `check.mjs` passes 29,360 checks in 101 named tests, including a 300-profile seeded property test run in all three versions of the month; `smoke.mjs` runs 50,204 renders (every screen for every person, an 18,000-step random walk that types into fields, and 199 questions answered through their own fields, 66 bad values refused) with no crash, no broken value and no dead control; `node validation/harness.mjs plan v1 r1` runs clean and writes its plan to `validation/replans/`, never over a frozen run. `simulation/CHANGES.md` lists every row of document 21 with its status, the test that covers it and the decisions taken on points the specification left open; document 08 section 4.2 carries those decisions.

**The page was rebuilt for beginners** after the rulings of document 21. The screen list and the notes on what each screen shows are in `simulation/UI_NOTES.md`; this document does not repeat them.

Passing its own checks did not make the prototype right: the independent validation (document 19) found the first prototype wrong for two of eight people while its own suite passed, which is why the validation harness is the release gate (D33). The engine round was also checked against the eight validation people (see "Replay of the validation people" below), with an honest limit stated there.

## What is in it

| Path | Role |
|---|---|
| `engine/money.js`, `schedule.js` | Integer money, conversion with the original kept, exact splits, dates |
| `engine/catalog.js` | The category library with default treatments |
| `engine/policy.js` | Every judgement number and its basis |
| `engine/normalize.js` | Profile to planning-currency records; lumpy bills; payouts; the reserve |
| `engine/allocate.js` | The ladder and the three scenarios |
| `engine/cashflow.js` | The dated ledger with the backward and forward passes |
| `engine/debts.js` | Month-by-month payoff, both orders |
| `engine/readiness.js` | Checklist, money by evidence, freshness, level, the four parts of well-being |
| `engine/questions.js` | Open questions and their order |
| `engine/project.js` | The month-by-month roll-forward that dates goals, debts, the reserve and freed money |
| `engine/plan.js` | Puts it together; status; the three versions of the month; suggested trims; "Prices updated"; sensitivity; input hash |
| `engine/reference.js` | The table of shared ranges (level two, A1). It holds one range from the market research, marked unverified; nothing is shown until a range is verified (K7) |
| `intake/resolve.js` | Candidates to proposals to confirmed records; the amount-in-quote check; "same as this one?" cards; schedule words |
| `intake/numbers.js` | Egyptian Arabic number words, so a spoken amount gets a read-back card (B9) |
| `market/guard.js` | The feed guards and the daily cut of an immutable snapshot (A9, A10) |
| `data/snapshot.js` | The global values only, with source ids from research 03: exchange rates with bank buy and sell, local 21-karat gold, the inflation range, tariffs held for notices |
| `data/personas.js` | Eight invented people, each in three stages |
| `view.js`, `app.js`, `index.html` | The page, rebuilt for beginners (`UI_NOTES.md`) |
| `check.mjs`, `smoke.mjs` | The two checks |
| `replay.mjs` | Replays a saved validation run in memory through the new intake and engine, with the harness's card rule; holds the answers to the new questions that the engine's author wrote from each person's truth file |
| `validation/` | The harness (`harness.mjs`), the eight validation people and their frozen runs; `plan` writes to `validation/replans/` |
| `CHANGES.md`, `PLAN_SHAPE.md`, `UI_NOTES.md` | What changed and why; the plan object for the page designer; the screen list |
| `review/` | Probe scripts written by the independent reviewer (document 17) |

## The eight people, and what each demonstrates

| Person | Situation | Demonstrates |
|---|---|---|
| Karim | One salary, partner not earning, two children, rent, car instalment, a card, a loan from his brother, a savings circle, no savings. Speaks in Egyptian Arabic | Voice to cards; household allowance; several debts of different standing; a payout counted once toward school fees; yearly bills with a catch-up pace; lifestyle funded in full, with five trims offered by name for him to accept (D24); a timing gap of 409 on 26 Dec shown, not hidden |
| Salma | Freelancer paid in dollars into a dollar account, steady side income in pounds, lives with family, saves in gold | Two incomes; income planned on a slow month; three currencies kept apart; subscriptions in dollars; a restated income updating the existing record; an unchanged fact not duplicated; an ambiguous balance asked rather than guessed; exchange-rate sensitivity |
| Hassan | Weekly cash wage, rent on the first, owes a friend with an agreed schedule | Weekly periods; cash held back for a bill due after a later pay; guided questions only |
| Nour | Two incomes on different schedules, home on instalments, private school, paid-off car, three goals | Accounts and cards for a household; money already set aside not counted as reserve; goals that cannot all be met; investing the plan has no room for |
| Youssef | One salary for four, bank loan, card, shop instalment backed by a trust receipt, 50 g of gold owed to a relative | Income does not cover required payments: needs in full, the debt with legal exposure flagged, no engine-chosen order among everything owed (the user ranks the phone instalment, the bank loan and the card, D26 and K3; the first prototype shared what was left in proportion, which is withdrawn), the bank loan growing and said so; gold kept in grams with a dated value |
| Layla | First budget; two-weekly part-time pay and family help; types nothing | The path without a description; her own transport cost asked, not estimated from a published fare (A8); a first-sketch plan that says what would sharpen it |
| Mona (new) | Works at a hotel in Hurghada: full pay in the winter season, much less in summer. Rents, supports her mother, and has a certificate that matures in June | Seasonal income planned on the year's average month with the low months named (B11, K8); a certificate counted as reserve only from June (B8); the reserve reached in July 2027. Her opening balance is set to 12,000 so her story is about the season, not a pay-day gap |
| Tamer (new) | Salaried; entered his pay at setup and said it again in his message. Rents, and pays a club membership once a year | A "same as Salary?" card so one pay is counted once (A2, D23); a yearly cost said in words with its schedule checked (B5). His opening balance is set to 18,000 for the same reason as Mona's |

## How the brief's list is covered

| The simulation must demonstrate | Where |
|---|---|
| Natural-language and voice capture | Karim (voice, Arabic), Youssef (typed, Arabic), Salma and Nour (typed, English): steps 4 and 5 |
| Structured financial facts | Step 5 cards; `intake/resolve.js` |
| Several accounts and cards | Step 3b; Nour, Karim |
| Several income streams | Salma, Nour, Layla; seasonal pay: Mona |
| Income frequencies and currencies | Weekly (Hassan), two-weekly (Layla), twice monthly and monthly (Nour), irregular in dollars (Salma) |
| Debts and instalments | Karim, Youssef |
| Informal and family debts | Karim (no schedule), Hassan (agreed schedule) |
| Gold-denominated obligations | Youssef |
| Household and dependants | Karim, Youssef, Nour |
| Subscriptions | Karim, Salma, Layla |
| Savings, or none | Nour, Salma; Karim, Hassan, Youssef, Layla |
| Emergency reserves | Every plan: starter and fuller, with reasons and dates |
| Goals | Salma, Nour, Layla |
| Relevant expense categories | The plan's groups; only those that apply appear |
| Market-data estimates and provenance | The snapshot panel (global values only, with the snapshot id); every converted line, with the rate and the side used. No tariff or fare is a plan input (A8) |
| Missing-information questions | Step 7; the checklist |
| Deterministic allocation and constraint checks | "Under the hood": the invariants computed live on the plan shown |
| An understandable final review | Step 8 |
| User edits and scenario recalculation | Remove a card; answer a question; accept a suggested trim; rank what is owed; the three versions of the month (K1); "Try a change". The screens are listed in `UI_NOTES.md` |
| Insufficient money | Youssef; or lower anyone's income in "Try a change" |
| A saving that cannot be reached yet; the same thing said twice | Mona; Tamer |

## What is simulated and what is real

- **Real:** the engine, the checks, the matching of candidates to records (including "same as this one?"), the amount-in-quote check, the Arabic number parser, the feed guards and the snapshot cut, every figure on every screen.
- **Recorded:** the model's reading of each description. In production this is the one model call; here it is a fixed output so the page behaves the same every time. Tampering with a recorded amount is caught by the check. Also recorded: the answers to the new questions in `replay.mjs` (`TRUTH_ANSWERS`), which the engine's author wrote from each validation person's truth file after seeing the engine's questions.
- **Invented:** the people and their amounts, which are plausible, not sourced. Mona's and Tamer's opening balances were set by hand so each story is about its own point.
- **Sourced:** the global values in the snapshot (exchange rate, gold, saving rate, inflation range), each with its row in research 03. The 21-karat gold price uses one price and says so, because the dealer's two sides were not found; inflation is held as a range (low, base, high).
- **The table of shared ranges starts empty.** The prototype holds one range, from the market research, marked unverified. **Nothing is shown from this table until a range is verified (K7),** so no "this looks low for a household like yours" question appears in any demonstration. A test (A1) shows the question works once a range is verified.
- **Not built:** Arabic interface text, real voice capture, saving to any database, the consent screens' system dialogs, an approval queue for slow global values (A11), the release gate itself (A12).

## Replay of the validation people

`node replay.mjs` runs each of the eight validation people (v1 to v8) through the new intake and engine from their saved r1 inputs. On saved inputs, records held out fall from 19 to 7; one person of eight (v8) gets a verdict and none gets a wrong one; the other seven stop at "needs information" because of "same as this one?" cards and large or yearly costs, not ordinary monthly bills. With one answer written for each new question, all eight match the counsellor's verdict. **The limit:** those answers were written by the engine's author, not by an independent player, and the figures still differ from the counsellor's (v3 short 3,118 against 1,668; v7 short 21,617 against 3,950, because K6 puts the whole 20,000 a month for the trust receipt before lifestyle and the counsellor spread it over a year; v2 short 1,450 against 1,950). The run should be repeated by an independent person before it counts as evidence. The full before and after is in `simulation/CHANGES.md`.

## Known gaps in the prototype

Listed in document 08, section 12, and in `simulation/CHANGES.md` (rows marked "partly" or "not done"), and extended by the independent review in document 17.
