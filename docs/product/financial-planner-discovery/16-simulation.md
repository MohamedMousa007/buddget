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

**Current totals** (both rerun on 2026-12-02): `check.mjs` passes 40,326 checks (8 personas x 3 stages x 3 versions of the month, 162 named tests, including the 300-profile seeded property test); `smoke.mjs` runs 26,170 renders in all (an 11,006-render sweep, a 6,300-step random walk over 9 people, 218 scripted presses, 214 questions answered through their own fields with 74 bad values refused, 365 Ask Buddgy answers checked figure by figure, 1,272 Arabic renders, and 558 pages of the app mockup) with no crash, no broken value and no dead control; the engine is frozen after Round 12 of `simulation/CHANGES.md`; `node validation/harness.mjs plan v1 r1` runs clean and writes its plan to `validation/replans/`, never over a frozen run. `simulation/CHANGES.md` lists every row of document 21 with its status, the test that covers it and the decisions taken on points the specification left open; document 08 section 4.2 carries those decisions.

**The page was rebuilt for beginners** after the rulings of document 21. The screen list and the notes on what each screen shows are in `simulation/UI_NOTES.md`; this document does not repeat them.

Passing its own checks did not make the prototype right: the independent validation (document 19) found the first prototype wrong for two of eight people while its own suite passed, which is why the validation harness is the release gate (D33). The engine round was also checked against the eight validation people (see "Replay of the validation people" below), with an honest limit stated there.

## The two pages, how to run them, what to try

**What they are.** The app mockup shows the journey as it would look in the app: https://claude.ai/artifact/CMdEfrxVDEGLnt7bCUkRJk (source `simulation/mockup.html`). The reviewer lab shows the same journey, the same engine and the same state beside a reviewer panel with the step list and "Under the hood": https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv (source `simulation/index.html`). Neither calls a model (document 10, section 9).

**How to run them.** Open the links, or serve the folder (`python3 -m http.server 4176` in `simulation/`) and open `mockup.html` or `index.html`. The checks above need only Node. The links show the page as last published and may lag the folder.

**What to try, in the app mockup.**
- **The person chooser.** Pick one of the invented people (Karim, Salma, Hassan, Nour, Youssef, Layla, Mona, Tamer, Dina, Faisal in Riyadh planning in riyals, Lena in Berlin planning in euros with no local prices held), or press **Start empty** and type your own numbers; with Start empty there are no test helpers and the words box starts empty, so a typed number becomes a card you name.
- **The Test menu** (a 44 px button above the primary button): switch person, restart, jump to a stage (About you, Your money, Questions, Your plan, Pay dates, Keeping it true, Build it yourself), change language, theme and plan currency, move the first income 2,000 up or down, and change where the person lives.
- **Both languages.** Switch to Arabic: right to left, a draft mark on every screen, held texts in English; the plan must be the same in both.
- **Plan currency and country.** Choose any of the 141 held currencies; choose Saudi Arabia (inflation held, saving rates and gold not) or any other country ("no local prices held": your own numbers and held exchange rates only).
- **Credit cards.** Nour pays her card in full (groceries and fuel on it, due on the 25th); Karim carries a balance, which grows and shows in amber. Open "Your cards" on the plan and the pay dates to see the card payment on its due day, not on the day of each purchase; answer the card questions; remove a card.
- **Edit your words** and press "Check my changes" (D36); rank what is owed (Youssef); accept a trim; try "a change".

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
- **Not built:** real voice capture, a reviewed Arabic text (the interface and question texts are a machine-style draft in Modern Standard Arabic with a draft mark; 34 legal, consent and disclaimer keys are held in English until reviewed, D37), saving to any database, the consent screens' system dialogs, an approval queue for slow global values (A11), the release gate itself (A12).

## Replay of the validation people

`node replay.mjs` runs each of the eight validation people (v1 to v8) through the new intake and engine from their saved r1 inputs. On saved inputs, records held out fall from 19 to 7; one person of eight (v8) gets a verdict and none gets a wrong one; the other seven stop at "needs information" because of "same as this one?" cards and large or yearly costs, not ordinary monthly bills. With one answer written for each new question, all eight match the counsellor's verdict. **The limit:** those answers were written by the engine's author, not by an independent player, and the figures still differ from the counsellor's (v3 short 3,118 against 1,668; v7 short 21,617 against 3,950, because K6 puts the whole 20,000 a month for the trust receipt before lifestyle and the counsellor spread it over a year; v2 short 1,450 against 1,950). The run should be repeated by an independent person before it counts as evidence. The full before and after is in `simulation/CHANGES.md`.

## Validation history, and how to read it

Each run used independent testers who read a persona, wrote a description and answered the engine's questions, and an independent grader who compared the plan with a counsellor's answer written from the person's truth file (`simulation/validation/results/`). **Gap** means: the plan's like-for-like surplus or short (income basis less what the plan asks for needs, known costs, owed and living, catch-up left out) minus the counsellor's covered-or-short, as a share of the counsellor's income (for the person with no income, of must-pay). **Verdict** means: the plan and the counsellor agree on covered or short.

| Run | People | Verdict same as the counsellor | Mean gap, share of income | Worst gap |
|---|---|---|---|---|
| Frozen package (r1, `ACCURACY.md`, document 19) | 8 | 6 of 8 | 67.3% (7 people; median 6.0%) | 255.4% (v6) |
| n1 (`REVALIDATION.md`) | 8 | 7 of 8 | 27.2% (7 people; median 17.7%) | 71.7% (v7) |
| n2 (`REVALIDATION-2.md`) | 11 | 11 of 11 | 30.5% (10 people; original seven 42.1%) | 153.6% (v7) |
| n4 (`REVALIDATION-3.md`) | 11 | 10 of 11 | 20.3% (10 people) | 107.1% (v7) |
| n5 (`REVALIDATION-4.md`) | 11 | 10 of 11 | 17.3% (10 people; median 10.2%) | 107.1% (v7) |
| n6 (`REVALIDATION-4.md`, last section) | 5 (v1, v6, v8, v10, v11) | 3 of 5 | 3.4% (5 people) | 14.25% (v1) |

**An honest reading.**
- The rows are not like for like. The set of people and the set counted in the mean change from row to row (7, then 10, then 5), and n6 reran only five people after fixes aimed at them, so 3.4% must not be compared with 17.3%. A falling mean also hid worse individual results more than once: in n1 the mean fell while v1, v2 and v5 each got worse because their cancelling errors were removed first. Part of n4's improvement over n2 was only a change of basis for two people.
- What improved: no crash, no wrongly rejected card in n6, determinism identical in every run (200 of 200 builds and 50 of 50 with records shuffled), and the answer path (no answer rejected for ordering in n6, a card payment no longer lost).
- What is still wrong, from the last grading: v6's school fee in n6 (the "Another payment" option was rejected, leaving no verdict; the engine fix N6-1 landed after that run and has not been rerun by anyone independent); v1's 9,500 insurance bundle counted twice and a missing 8,000; v11 printed as covered where the counsellor says short by 117.78; v10's car goal flipped to late; v10's school fees still one lump; and v7's 107%, which is a rule decision (K6 sets 60,000 aside over three months, the counsellor spread it over the year) and not a fault.
- **The counsellor is one person's judgement, not the truth.** Gaps of the size of v1's 14.25% come from scope (the counsellor leaves a yearly bonus out; the engine averages it in), and the grader says so for v1 and v3. A gap is therefore a prompt to look, not a measure of error.
- The testers and graders are agents working from files (README, "Who did what"). The replay below used answers written by the engine's author and counts as no evidence.
- A fifth run of all eleven people after the last engine round has not been made. The next one should be run by someone who has not read `CHANGES.md`.

## Known gaps in the prototype

Listed in document 08, section 12, and in `simulation/CHANGES.md` (rows marked "partly" or "not done"), and extended by the independent review in document 17.
