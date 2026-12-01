# 16. Proof of concept and simulation

Live page (private to the owner until shared): https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv

Everything is under `simulation/`. Plain JavaScript modules, no dependencies, nothing imported from `src/`. All people and amounts are invented.

## Run it

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

```bash
node docs/product/financial-planner-discovery/simulation/smoke.mjs
```

The first runs the engine's own checks (the invariants on every person, stage and scenario, named regression tests built from the independent review's probes, and a seeded property test over random profiles) and prints each person's plan. The second renders every screen of the page for every person at every step and fails on a crash or a broken value. The counts are printed by the scripts and change as the prototype is updated; they are not quoted here (the first draft of this document quoted counts that no longer matched the tree). `simulation/CHANGES.md` lists what changed after the review, finding by finding. **The prototype is being updated to the owner's adopted decisions (documents 20 and 21) by a separate pass; this document describes the people and the checks, and where the prototype and `08-planning-engine.md` differ, the specification governs.** Passing its own checks did not make the prototype right: the independent validation (document 19) found it wrong for two of eight people while its own suite passed, which is why the validation harness is the release gate (D33).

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
| `engine/plan.js` | Puts it together; status; sensitivity; input hash |
| `intake/resolve.js` | Candidates to proposals to confirmed records; the amount-in-quote check |
| `data/snapshot.js` | The market snapshot with source ids from research 03 |
| `data/personas.js` | Six invented people, each in three stages |
| `view.js`, `app.js`, `index.html` | The page |
| `check.mjs`, `smoke.mjs` | The two checks |
| `review/` | Probe scripts written by the independent reviewer (document 17) |

## The six people, and what each demonstrates

| Person | Situation | Demonstrates |
|---|---|---|
| Karim | One salary, partner not earning, two children, rent, car instalment, a card, a loan from his brother, a savings circle, no savings. Speaks in Egyptian Arabic | Voice to cards; household allowance; several debts of different standing; a payout counted once toward school fees; yearly bills with a catch-up pace; lifestyle trims offered by name and accepted by the user (D24) |
| Salma | Freelancer paid in dollars into a dollar account, steady side income in pounds, lives with family, saves in gold | Two incomes; income planned on a slow month; three currencies kept apart; subscriptions in dollars; a restated income updating the existing record; an unchanged fact not duplicated; an ambiguous balance asked rather than guessed; exchange-rate sensitivity |
| Hassan | Weekly cash wage, rent on the first, owes a friend with an agreed schedule | Weekly periods; cash held back for a bill due after a later pay; guided questions only |
| Nour | Two incomes on different schedules, home on instalments, private school, paid-off car, three goals | Accounts and cards for a household; money already set aside not counted as reserve; goals that cannot all be met; investing the plan has no room for |
| Youssef | One salary for four, bank loan, card, shop instalment backed by a trust receipt, 50 g of gold owed to a relative | Income does not cover required payments: needs in full, the debt with legal exposure flagged, no engine-chosen order among lenders (the user ranks them, D26; the first prototype shared what was left in proportion, which is withdrawn), the bank loan growing and said so; gold kept in grams with a dated value |
| Layla | First budget; two-weekly part-time pay and family help; types nothing | The path without a description; one labelled estimate from a published fare; a first-sketch plan that says what would sharpen it |

## How the brief's list is covered

| The simulation must demonstrate | Where |
|---|---|
| Natural-language and voice capture | Karim (voice, Arabic), Youssef (typed, Arabic), Salma and Nour (typed, English): steps 4 and 5 |
| Structured financial facts | Step 5 cards; `intake/resolve.js` |
| Several accounts and cards | Step 3b; Nour, Karim |
| Several income streams | Salma, Nour, Layla |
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
| Market-data estimates and provenance | Layla's metro estimate; the snapshot panel; every converted line |
| Missing-information questions | Step 7; the checklist |
| Deterministic allocation and constraint checks | "Under the hood": the invariants computed live on the plan shown |
| An understandable final review | Step 8 |
| User edits and scenario recalculation | Remove a card; answer a question; protect a line; the three versions; "Try a change" |
| Insufficient money | Youssef; or lower anyone's income in "Try a change" |

## What is simulated and what is real

- **Real:** the engine, the checks, the matching of candidates to records, the amount-in-quote check, every figure on every screen.
- **Recorded:** the model's reading of each description. In production this is the one model call; here it is a fixed output so the page behaves the same every time. Tampering with a recorded amount is caught by the check (`check.mjs`, section 13).
- **Synthetic:** the people. Their amounts are plausible, not sourced.
- **Sourced:** the market snapshot (exchange rate, gold, safe saving rate, inflation, the metro fare), each with its row in research 03.
- **Not built:** Arabic interface text, real voice capture, saving to any database, the consent screens' system dialogs.

## Known gaps in the prototype

Listed in document 08, section 12, and extended by the independent review in document 17.
