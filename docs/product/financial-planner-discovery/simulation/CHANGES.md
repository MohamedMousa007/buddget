# Changes for the adopted rulings (document 21)

**Final totals: `node check.mjs` 40,326 checks passed (162 named tests, including the 300-profile seeded property test, which also checks that no sentence or option shows a raw key, and, over every person and stage, that every option of every open card resolves); `check-n2`, `check-n4`, `check-n5`, `check-n6` are part of it; `node validation/harness.mjs determinism` identical 200/200 and 50/50 shuffled on v8 and v11 (n2) and v1, v6, v8, v10, v11 (n6); `node validation/harness.mjs plan v1 r1` runs clean and `runs/v1/r1/plan.json` is unchanged (MD5 78ccd16f6039fe622936fa68ec587617). The engine was frozen after Round 12; Round 13 (document 24, decisions D42 to D46) changed it again, with failing tests first: see Round 13 for its totals.**

Scope: everything in `simulation/` except `review/`. Nothing under `validation/runs/`, `people/`, `personas/` or `results/` was changed. `validation/harness.mjs` changed in two places only: `plan` writes to `validation/replans/` instead of over the frozen `runs/*/plan.json`, and `answer` accepts a card choice (`{ choice }`) and a removal (`{ domain, remove: true }`). The whole harness flow (`init`, `apply`, `questions`, `answer`, `determinism`, `plan`) was run on a copy of this folder in a scratch directory, never in `runs/`. New files: `engine/reference.js`, `intake/numbers.js`, `market/guard.js`, `replay.mjs` (replays a saved validation run in memory, with the harness's card rule), `PLAN_SHAPE.md` (for the designer).

## Round 15: logic and maths findings of the QA round (qa1, and the engine, intake and adapter findings of qa2 and qa4)

Totals after this round: `node check.mjs` 40,646 checks (195 named tests; 16 new, each one failed on the code before this round, then passed). Acceptance figures unchanged: free to spend EGP 29,199, Dahab EGP 2,143 a month, next payday 24 Dec 2026, Mohamed 50% known. The only person-level figure that moved is Samir's "% known", 49% to 48% (QA1-13). Karim's card charges stop asking for cash (QA1-5); his free money was already 0, so his headline figures do not move.

| Finding | Cause | Fix | Test |
|---|---|---|---|
| QA1-1 | `project.js` capped a debt's payment at the balance before that month's interest, so the last payment left a few piastres and added two months | the cap is balance plus that month's interest (not for flat or instalment plans) | `QA1-1` (31 months, 2029-07-01, interest 1,032,655) |
| QA1-1b | `plan.js debtOutlook` printed the interest of the payoff run beside the date of the roll-forward | `project.js` also sums each debt's interest; where the roll-forward gives a date, interest and `never` come from it too; beyond three years the payoff run gives all three | `QA1-1b` |
| QA1-2 | `debts.js payoffPlan` ignored what goes on a carried card (D40) | the card's monthly spend is added each month; it clears only when nothing goes on it, so it prints `never` and no total interest | `QA1-2` |
| QA1-3, QA2-3 | `% known` sized a missing part as a share of income, which is 0 with no income, so costs alone read 100% | while `income.any` is open, a missing-income line weighs what the costs given weigh | `QA1-3` |
| QA1-13 | no line for a debt whose payment is not known | `debt.payment:*` is a missing part of `debts`, sized like it | `QA1-3` |
| QA1-4 | `readNumber` stripped every comma when both marks were present | the mark written last is the decimal point; `1.234.567` reads as a thousands number | `QA1-4` |
| QA1-5 (owner question, D45) | a carried card's charged cost was funded from income as spending, and the card payment was funded as cash too | D45 applied: the charge stays a spending line (want, `% known`, the card's balance) but asks no income while the card's payment is planned (`onCarry`, `onCard` on the line, `funded` 0, `unfunded` 0); the payment is the cash and is never spending. A pays-in-full card, and a carried card with no payment known, are unchanged (the charge stays cash so nothing vanishes) | `QA1-5` |
| QA1-6 | a monthly pay with a given next pay date still produced the computed date of an earlier month (Samir: 1 Dec as well as 1 Jan) | no pay before the month of `next` | `QA1-6` |
| QA1-7, QA1-8, QA1-9 | the adapter ignored `nextBillingDate` on a yearly subscription, `installmentFrequency`, and a paused subscription | the month and day come from the next billing date; weekly, biweekly, quarterly and yearly instalments are planned at their monthly equivalent; paused is left out | `QA1-7-9` |
| QA1-10 | an unknown rate ranked above a known 22% debt and took the extra payment | known rates first by rate, a debt with no rate yet after them (no rate invented) | `QA1-10` |
| QA1-11 | the bank's buy and sell rates were used only when the plan currency was the base currency | base currency into a foreign plan currency uses sell for money in and buy for money out (EGP 32,000 is USD 587.48) | `QA1-11` |
| QA1-16 | `statusOf` called a missing-income plan a shortfall | an unanswered `income.any` counts as unlimited upside, so the status is `needs_info` until income is answered | `QA1-16` |
| QA2-1 | `reread.js` quoted the whole sentence for every amount and suggested one part of life for all | each amount is read with its own clause (cut at commas that are not thousands marks, "and", "plus", Arabic comma and "و"); an amount alone in its clause takes the words before it | `QA2-1` |
| QA2-7 | the checklist called a part nobody asked about "nothing" | `nothing` only when an answer closed it; otherwise `needed` | `QA2-7` |
| QA2-9 | an empty plan still offered income what-ifs and a verdict | `verdict.empty`; no income variants when there is no income | `QA2-9` |
| QA2-10 | the dated ledger pays a required item in full (B7) while the step funded none of it | each such due row carries `short` | `QA2-10` |
| QA4-30 | the adapter read `incomeAverage`, which nothing writes; the tour writes `onboarding.incomeVaries` | reads `incomeVaries { kind: 'varies', average }`; `not_earning` and `supported` close `income.any` with nothing coming in; `incomeAverage` still works | `QA4-30` |

**Review defects fixed after the Opus review (each failed first).** `QA7-R1`: `reread.js` read Arabic-Indic digits as non-digits, so "٤,٥٠٠" was cut at its comma; the lookarounds now cover them, and a joined "و" cuts a new item only before a part of life ("وكهرباء"), never inside a word ("وقود"). `QA7-R2`: the adapter scaled a weekly instalment's payment but not `remaining`; it is now `ceil(count / perMonth)` (52 weekly 1,000 is 12 months of 4,333.33, about 52,000). `QA7-R3`: the checklist keeps `needed` only where a question can still close the part; household, and utilities for someone living with family, read `nothing`. `QA1-6b`: written rule, a pay dated today has arrived (`cashflow.js` skips an income event on the planning day itself); this supersedes the "counted as still to come" convention above for pay. Totals: 40,656 checks, 199 named tests.

**Not fixed, with reasons.** QA1-12 (the demo's later prices hold only USD): the data is in `demo-market.js`, not in this brief's files. QA1-14 (Egypt weekend pay dates): already known, no weekend rule is proposed yet. QA1-15: observation; the "It varies" choice reaches the same place, and QA4-30 now feeds the usual month when the tour wrote it. QA1-6 for people whose pay day equals today (Salma, Layla, Nour): the engine counts a pay or bill due today as still to come, a stated convention, not a contradiction of a record. QA2-8 ("Fill in at least one, or choose None" with no None control): the text depends on which controls the screen draws, so the page owns it (the engine message is unchanged; `check.mjs` still asserts it). QA2-12 (the gold family debt missing from the ranking): the engine puts expected-back family debts in the goals step, not the owed list; the page can list them from `debts.perDebt`.

**New sentence keys for the page (English text; Arabic needed).** `known.part.income` = "income" (the part named when "% known" went down because income is still to ask). No other engine sentence was added. For the page, not copy: lines with `onCard` must not show "this month there is not enough" (`plan.js` line 32 compares `funded < want`); `verdict.empty` should hide the verdict, the safety-net line and "Use this plan"; a due row with `short` should say the plan does not cover it; the checklist `needed` rows may have no open question.

## Round 14: Buddgy's estimate goes into the plan

Owner's instruction: "I'm not sure, estimate it for me" only marked a line as estimated for "% known"; the plan left the cost out. Now the estimate is a real amount in the plan. Totals after this round: `node check.mjs` 40,602 checks (179 named tests, about 18 s), `node smoke.mjs` about 48 s (limit 55), one at a time.

| # | Item | Where | Test |
|---|---|---|---|
| 1 | One table and one function: `POLICY.estimates` (per country pack: survey shares of spending, the survey's spending-to-income ratio, a fixed figure for no income), `POLICY.equivalence` (household scale), both in `POLICY_BASIS`; `estimateFor(question, profile, plan)` returns the amount in the plan currency, rounded to two significant figures, with its basis, or null | `engine/policy.js` | EST-1 |
| 2 | Accepting it writes the record through the existing answer path (`budgetProfile.answers`, `by: 'estimate'`), with `prov: { source: 'buddgy', status: 'estimate', basis, note }`; the plan counts it in its lines and totals like any amount | `state.js` (`qUnsure`), `model.js`, `adapter/fromApp.js`, `intake/resolve.js` (`apply`) | EST-2, smoke 3b |
| 3 | "% known" (D42): a missing part sits at Buddgy's estimate where it is a share of income (else `questionPrior` x income as before), and an accepted estimate weighs at least what the part it closes weighed, so accepting one never raises the number | `engine/readiness.js` (`knownShare`) | EST-2, smoke (every walk) |
| 4 | "Enter the real amount": `estimate.confirm:<line>` (reworded, carries `estimate: { label, amount, cur, basis }`) is held to the end of the pass after accepting (end screen: Estimated) and opened first by `qReal` from the plan line or its sheet; the typed amount updates the same record | `engine/questions.js`, `state.js` (`qReal`, `focus`), `screens/question.js` (`flowOf`) | EST-2, smoke 3b |
| 5 | The screen shows the estimate before it is taken ("Not sure? I'll use about EGP 4,400 for now"), one tap accepts; the insight after it gives the basis; plan line and sheet: "Buddgy's estimate", one-line basis, "Enter the real amount"; English and Arabic | `screens/question.js`, `screens/plan.js`, `copy.js`, `copy.ar.js`, `styles.css` | smoke |
| 6 | An amount typed over the estimate in Build it yourself is the person's own (`prov` typed, stated), no longer labelled Buddgy's | `model.js` (`compute`) | probe |

**The rule.** With income: the survey's share of household spending for the category, times the survey's spending-to-income ratio (36,700 of 44,200), times the person's household on the OECD-modified scale against two adults and two children; fuel is not scaled by household. With no income: the pack's fixed figure scaled to the household, said to be a fixed figure and not the person's numbers. Families: food (34.4%), the household allowance (the food share), medicine (10%), a car's fuel (transport, 6.3%), Egypt only (HIECS 2013/14, S27; fixed food figure 4,200 for a family of four, S24). Mohamed: EGP 4,400 a month for food, "about 14% of what comes in, for a household of 1".

**Failing first:** `EST-1: TypeError: estimateFor is not a function`. A probe over all 15 people found car fuel raising "% known" by one point (80 to 81) because the fuel line closed the transport question's missing part; fixed by the floor in item 3 (EST-2 has the case: with the floor off, the unknown shrinks from 5,090 to 4,490 and the number goes from 66% to 68%), then all 24 accepted estimates moved the outgo by exactly their amount and none raised "% known".

**Changed numbers.** "% known" at entry changes wherever the food or medicine question is open, because that part now weighs Buddgy's estimate instead of 30% (food) or 3% (medicine) of income: Mohamed 48% to 50% (49% after "I rent"). Free to spend EGP 29,199, Dahab EGP 2,143 a month and next payday 24 Dec 2026 are unchanged. This qualifies A1 ("shared information never sets a figure"): a survey share now sets a figure, but only on the person's own tap, labelled as Buddgy's estimate, unknown in "% known", and asked again at the end of the pass.

**Not done.** No estimate (the link is hidden, Skip remains) where nothing supports one: rent or a home instalment, debts, cards, income, a savings circle, stock, a payout, the car's yearly costs (they need a date), events, and every country but Egypt (no survey shares held). List screens (bills, transport, personal spending, children, support, subscriptions) have no amount screen, so no estimate. `check-world` and `check-n2` to `check-n6` run inside `check.mjs` and pass.

## Round 13: the builder starts where the new onboarding ends (document 24; decisions D42 to D46)

Owner's instruction: "adapt the new budget builder to that onboarding design ... ready to start from scratch ... remove the onboarding part completely". Totals after this round: `node check.mjs` 40,568 checks (176 named tests), `node smoke.mjs` about 44 s.

**Removed** (code, state, actions, words in English and Arabic, styles and tests): the screens You, How to tell me, Money in, Where it lives, The big things, Your words (as a step), What I understood (as a step), Keeping it true (bank messages and reminders); the first-picture reveal and the per-day income reveal; the "What Buddgy knows" screen (now the What I know sheet); the chapters About you and Your money; `screens/onboard.js`, `screens/words.js`, the `toggle` and `select` helpers, the Start empty person (`EMPTY`; start C replaces it); the onboarding's actions (`pickHow`, `agree`, `inc*`, `acc*`, `card*`, `home`, `support`, `owe`, `w*`, `fact*`, `save`, `reveal`, `sms*`, `remind*`, `setName`); 323 interface strings (and their Arabic drafts) no screen uses any more; 21 held keys that belonged to those screens (consent, message tracking, reminders, voice-note retention). The engine's questions for every domain stay: they are the from-scratch path and fill the gaps.

**Added**

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Entry: the Budget page's empty state (intent cards, Blank, Template and Copy a plan as an "outside this builder" sheet) | `screens/budget.js`, `state.js` | smoke 3 |
| 2 | App-shaped starting states and the adapter (rules 1 to 6); the earlier people converted through the same adapter, their finished plans unchanged line by line | `data/app-records.js`, `adapter/fromApp.js`, `demo-people.js`, `model.js` | ADAPT-RULES, ADAPT-ONE-PATH |
| 3 | The four starts: Mohamed (A), Rana (B), Omar (C), Samir (D), in the chooser and the lab with tags | `data/app-records.js`, `demo-people.js`, `copy*.js` | ACCEPT-A, smoke 3b |
| 4 | Intent rule (5.3): only what is shared after the starter safety net is reordered; `plan.meta.intent`, hashed | `engine/allocate.js`, `engine/plan.js` | INTENT-1, INTENT-2, smoke 3b |
| 5 | "% known" (D42), one function | `engine/readiness.js` (`knownShare`), `model.js` (`knownDrop`) | D42-1, D42-2 |
| 6 | Money someone owes you (D43): a receivable; repayment in the dated ledger on its date, never income; it does not close savings | `engine/normalize.js`, `engine/cashflow.js`, `engine/questions.js`, `engine/readiness.js` | D43 |
| 7 | The smartest order (D44): legal risk first, then the highest rate; proposed beside the other order; pre-filled on the ranking screen, applied only on the tap; no "loan" in any text (labels renamed: "Money from my brother", "Money from Mahmoud", "Bank debt"; the option "A debt or instalment") | `engine/debts.js`, `engine/allocate.js`, `engine/plan.js`, `engine/options.js`, `engine/fields.js`, `data/personas.js` (labels only), `screens/build.js`, `screens/plan.js` | D44, smoke (every render) |
| 8 | Cards (D45, D46): `plan.charged` ("Charged to cards, not paid yet"); advances on a credit card add themselves and their fee to what is owed, are not spending, the fee is; a card line pays down only the balance carried; an instalment is counted once | `engine/normalize.js`, `engine/cards.js`, `engine/plan.js`, `screens/plan.js`, `lab.js` | D45, D46, ONCE |
| 9 | With no income known, income is asked first | `engine/questions.js` | C-INCOME |
| 10 | The question card in the Studio's look ("N% known", stage bar, What I know), Buddgy in the v5 kit's bubble, record sheets named after the real sheets, What I know, "Tell Buddgy instead" (pending the owner), approval writing `onboarding.tour.status.budget = 'done'` | `screens/build.js`, `screens/records.js`, `screens/kit.js`, `styles.css`, `lab.js` | smoke 3, 3b, 5 |

**Failing first** (each test was run before its code): `INTENT-1: save: plan.meta.intent is undefined`; knownPercent was undefined, then after D42 replaced the first definition `D42-1: nothing entered: no number (0)`; `C-INCOME: first question: housing.status`; `D43: the repayment arrives on its date as money coming back, not income: undefined`; `D44: proposed order: undefined`; `D45: charged to cards, not paid yet: undefined`; `D46` failed on the fees before advances were read. `ONCE` and the "card line pays down only the balance carried" part of D45 passed at once: the engine already did this (debtLineSpendByDebt), now pinned by tests.

**Acceptance against the onboarding mockup (start A, printed by ACCEPT-A).** Free to spend EGP 29,199 (CIB 44,199 less the Emergency pocket 15,000), Dahab EGP 2,143 a month (15,000 over 7 months) and next payday 24 Dec 2026 all match. The payday first came out as 25 Dec: the engine placed a monthly pay on its day of the month. Coordinator's decision: the app's payday model already snaps the 25th (a Friday) to Thursday 24th and the record holds it, so the adapter passes `nextPayday` as `cadence.next` and the engine uses it for that month (test PAYDAY, failing first: `paydays: 2026-12-25,2027-01-25,2027-02-25`); there is no weekend rule in the engine. "% known" at entry: 48% ("48% of this month's money comes from numbers you gave me; the rest is my estimate."); after "I rent" it reads 47% with "Went down: bills added as an estimate". Mohamed is asked, in order: where he lives, food, car, valU's standing (cheques or a trust receipt), transport, events coming, a savings circle, yearly costs, personal spending, family support, whether Dahab's price rises with prices, valU's due day, health.

**Coordinator's decisions applied after the first handback.** Rule 6 in full: an answer given in a record's sheet is written onto that app record (every field, through `writeRecord`, with `planner` for fields the record has no place for); only facts with no record go to `budgetProfile` (smoke: valU's due day lands on the debt record and not in `budgetProfile`; Omar's income becomes an income source). "Plan a big goal" lets the person pick which goal comes first, or add a new goal in the goal sheet (a goal record); the choice is `plan.meta.intentGoal`. "Get out of debt" sending extra to a debt that is not costly is within the approved rule; the plan says which debt gets the extra and why ("Extra this month goes to QNB Visa (…): it costs the most, 36% a year.").

Choices made here, for the lead: an income source is read as net; money lent comes back only on a date the record holds (no date: nothing in the ledger); "Get out of debt" also puts money owed to family and friends before goals; a converted person's "same as this one?" choice became a recorded answer to the card question, so the builder still asks it; Template and Copy a plan stay the app's own features.

## Round 12: three small fixes after the targeted run (n6)

Tests in `check-n6.mjs`; all three failed first (`N6-1: Cannot read properties of undefined (reading 'startsWith')`, `N6-2: ... this drops your 3,000 for transport.car_insurance | card.costs:k option: transport.car_insurance ...`, `N6-3: {"s":"timing_gap","c":true}` with no `livingShort`).

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Cause of "unknown category undefined" on `card:c6` (v6 n6): "Another payment of …" against a yearly cost held as spending wrote a known cost with no category. The option now carries the new payment's category and label. Property check `cardsResolve`: every option of every open card names an existing category, existing records and known fields, and applying it leaves no money out; run for every person and stage | `intake/resolve.js`, `check-n6.mjs`, `check.mjs` | N6-1, Part 1 |
| 2 | A record with no label is named by its category's name (`labelOf`, the card-costs options and fields), never its key. Check `rawKeys`: no question text, option label, warning, sentence, topic or explanation matches `word.word` or `snake_case` (cited web addresses and file names excepted); run over every person, stage and version, and the random profiles | `intake/resolve.js`, `engine/questions.js`, `engine/fields.js` | N6-2, Part 1, PROP |
| 3 | `verdict.livingShort` (lifestyle as lived that the "as you live now" month cannot fund), `verdict.livingText` ("What you must pay is covered. Your everyday spending as you live now is X more than what is left.", key `verdict.livingShort`) when it is above zero and the plan is not a shortfall, and `verdict.fits` (false when the shortfall, the slow-month short or `livingShort` is above zero; null while an answer is needed and nothing is short; else true). `verdict.covered` stays about what must be paid. `readingOf` reads `fits: false` as short; the harness prints "fits as lived" | `engine/plan.js`, `replay.mjs`, `validation/harness.mjs` | N6-3 |

**Three strings the page worked around (after Round 12).** Test N6-4 failed first (`"Which did you mean by \"null\"?"`). The removed-card question now reads "What should happen to what <card name, else this card> carries?" (a pending card may carry its own `ask`); the support-overlap question names the record by label, creditor or category name, never its id; a `card_missing` warning names the cost by its category's name. `edgeStates` builds the states that reach these strings (a removed unnamed card with costs on it, an overlap on an unnamed record, a cost whose card is gone) and every random profile of the property test runs them in its own country and currency through the no-null and no-raw-key checks.

## Round 11: fixes after the fourth run (n5), and credit cards (D40)

Only `validation/runs/<id>/n5/` files were read. Tests in `check-n5.mjs`, synthetic, wired into `check.mjs`. All failed first:

```
FAILED N5-1: applied {"id":"card.credit",... no payment ...}
FAILED N5-2: A.answerBatch is not a function
FAILED N5-3: questionsView is not a function
FAILED D40-4 / D40-5/6 / D40-7 / D40-8 / D40-9 (no card questions, no plan.cards, Groceries taken from cash, no removal handling, no topics)
```

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Cause in v8 n5: the answer to `debt.payment:card.credit` came as a debt fact, so it became a new debt record, which raised a "same as" card against the card; "Keep what I have" then wrote nothing and the 1,550 was lost. Now an answer to a question about a card that carries a debt fact writes the card itself (`cardData`), and "Keep what I have" fills every figure the held record lacks from the new one (never overwriting, never its name) | `intake/answers.js`, `intake/resolve.js` (`keep` carries `fill`) | N5-1 |
| 2 | `answerBatch`: answers applied in order and again after each one; an answer that still matches no open question is kept in `profile.notApplied` with its figures, tried first next time, carried as `plan.notApplied`, and shown first by `harness questions` (`questionsView`). The harness `answer` command uses it | `intake/answers.js`, `engine/plan.js`, `validation/harness.mjs` | N5-2 |
| 3 | The harness `questions` output lists each question's `fields`; a refused choice answer gives the reason, the fields the question takes and an answer in that exact shape (`{ "choice": "One payment of several", "count": 2, "months": "2, 9" }`) | `intake/answers.js`, `validation/harness.mjs`, `validation/ANSWERER.md` | N5-3 |
| 4 | Cards hold `statementDay`, `dueDay`, `paysInFull` (`yes`, `no`, `not_sure`), `payment`, `accountId`; `spend[].paidBy`. Asked once per card: `card.inFull:<id>` ("Do you usually pay this card in full each month?", Yes / No / Not sure, with the payment when No), `card.costs:<id>` ("Which of your costs go on this card?", the person's spending lines), `card.due:<id>` ("Which day is the card's payment due?") | `engine/questions.js`, `engine/fields.js` (a `link` fact names the record it changes), `intake/answers.js`, `intake/resolve.js` | D40-4 |
| 5 | A cost with `paidBy` stays a spending line of its month but is not cash on its own day; `plan.cards[]` reports `available` = limit − balance | `engine/cashflow.js`, `engine/normalize.js` (`n.cards`), `engine/cards.js` | D40-5/6 |
| 6 | Pays in full: no card debt, no interest; the ledger takes the card payment on the due day, each the statement before it, and the month counts the money once (as the spending lines). Carries a balance: the stated payment is the debt's service; the card spending is added to its balance in the projection with interest (`d.cardSpend`), so it does not clear while it grows; `growthText` and `limitText` say so. Not sure: treated as carrying a balance, `assumed: true`, and `card.inFull` stays a critical question, so the status is not `ok` on that basis alone | `engine/cards.js`, `engine/cashflow.js`, `engine/project.js`, `engine/plan.js`, `engine/questions.js` | D40-5/6 |
| 7 | Never counted twice: for a full payer and a carrier, a year's cash out equals spending plus interest minus the change in balance, to the minor unit, and the ledger's card payments equal the card's months; the identity is also an invariant over every persona and random profile | `engine/cards.js`, `check.mjs` | D40-7, invariants, PROP |
| 8 | Removing a card clears `paidBy` on its costs (warning `paid_by_cleared`) and raises `card:removed.<id>` ("Keep it as a plain debt" / "Remove its debt too"); removing a card's debt record while the card stays clears the card's balance and reopens `card.balance:<id>`, so nothing is re-created silently; a debt naming a missing card is kept as a plain debt with warning `card_missing` (invariant in the property test) | `intake/resolve.js`, `engine/normalize.js`, `engine/plan.js` | D40-8, invariants |
| 9 | Topics `card:<id>` ("How does my card work in this plan?") and `paidby:<lineId>` ("Why is this cost not taken from my cash on its day?") | `engine/explain.js` | D40-9 |

Choices made here: a card with no due day is paid on the 28th in the ledger, marked `dueAssumed`, until `card.due` is answered; the payments question takes the months named over the count when they disagree (as before); `card.costs` lists the spending lines in id order.

## Round 10: fixes after the third independent run (n4)

Only `validation/runs/<id>/n4/` files were read (no `REVALIDATION-*.md`, `truth.md` or `personas/`). Tests in `check-n4.mjs`, all synthetic, wired into `check.mjs`. Every test failed first:

```
FAILED N4-1: the 5,000 is in the words: amount_not_in_quote,currency_assumed
FAILED N4-2: Cannot read properties of undefined (reading 'map')
FAILED N4-3: ["Gold I hold (15 grams)","Gold I borrowed from my uncle and owe back"]
FAILED N4-4: The expression evaluated to a falsy value
FAILED N4-5: no date in the words
FAILED N4-6: {... "monthly":0 ... "never":true ...}
FAILED N4-7: no fallback, no slow-month question
FAILED N4-8: timing_gap undefined
FAILED N4-9: {"id":"umrah","label":"Umrah account", ...}
FAILED N4-10/11: summarise is not a function (before that, importing the harness ran its command line and exited)
```

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Cause in v6 n4: the nanny card carried two options, 5,000 (in the words) and 4,500 (said in another sentence); the guard pooled every option's numbers, so the 4,500 marked the whole card `amount_not_in_quote` and the harness rejected it. Now the card's own figure must be in its words, and each option is checked on its own (`option.checks`); a card with no figure of its own needs one option that reads. Rule: a card rejected, refused or left untapped with a red check that carried an amount is kept in `rejected` with its `domain` and `data`; the plan asks `mentioned:<id>` ("You mentioned "…". What is the amount, and how often?", critical; answers "Yes, add it" with amount and how often, or "No, leave it out") and warns `mentioned_not_planned` until answered | `intake/resolve.js` (`guard`, `optionChecks`, `apply`), `engine/questions.js` (`mentioned`), `engine/fields.js`, `engine/plan.js`, `intake/answers.js` (a dismissal closes the question) | N4-1 |
| 2 | "Same as this one?" always offers, in order: Keep what I have; Use the new one (one per lookalike when several), with "(this drops your 800 for Medicine)" when it would discard a figure the person gave; They are two different things: keep both; when one record may contain the other (a larger amount whose words name several things, or the same category on another schedule): The new one is already inside "…" (nothing added) and Replace "…" with separate amounts (the bundle keeps the rest, so the total is unchanged); Another payment of "…" (item 4) for a term or part; None of these: I will add it myself. Keys stay (`keep`, `update`, `update:<id>`, `add`, `another`) plus `inside`, `split`, `none`; earlier labels are kept as `aliases`, so saved answers pick the same option; every option has `strings` | `intake/resolve.js` (`sameAsOptions`, `containsOther`), `intake/answers.js` (`pick` reads aliases) | N4-2, R-05, N1-SAME (updated to the new order) |
| 3 | Every card option usable as offered: an option lacking the figure the card itself carries from the words takes it (`inherited`); the card's `fields` add a karat when gold in grams has none and a due date when a known cost has none, and the answer carries them; every card ends with "None of these: I will add it myself", which closes it as the person's own dismissal (no `mentioned:` question) | `intake/resolve.js`, `engine/fields.js`, `intake/answers.js` | N4-3 (every option of three card kinds through the card's own fields) |
| 4 | A known cost may have several dated payments a year (`irregular[].payments: [{ due, value }]`); each is planned and set aside for by its own date, the year is their sum. Question `payments:<id>` ("Is EGP 24,000 the whole year or one payment of several?") with how many payments and their months; "whole year" splits the amount exactly, "one of several" repeats it. The "another payment" option now adds a dated payment to the one record instead of a second record with a wrong yearly figure | `engine/normalize.js`, `engine/questions.js`, `engine/fields.js`, `intake/resolve.js` | N4-4 |
| 5 | `date_not_in_quote` (not red): a date whose month, year, numeric form or a relative date ("next month", الشهر الجاي) is not in the words is stored with `prov.dateAssumed` and asked (`date.when:<id>` "When is … due?", `goal.when:<id>` "By when do you want …?", both critical). A goal from words asks `goal.price:<id>` "Is … the full price, or what you need to save?" (the full price is kept as `price` when the person gives the saving amount) | `intake/resolve.js` (`dateInQuote`), `engine/questions.js`, `engine/fields.js` | N4-5 |
| 6 | A debt paid out of money sent to family shows `paidFrom`, its own monthly payment and its clear date from its own schedule; the harness prints "paid from the money sent to …" | `engine/normalize.js` (`ownMonthly`), `engine/plan.js`, `validation/harness.mjs` | N4-6 |
| 7 | An income paid once a year in a named month is a month figure (`monthVec`); when every varying income has month figures the lean month is the lowest household month, and no fallback or slow-month question is raised. A single yearly bonus does not create a slow month | `engine/normalize.js` | N4-7 |
| 8 | A short week the person's own un-earmarked, reachable savings cover is `ok` with `cashflow.note` ("Your savings cover a short week of EGP X on DATE.", keyed); `timing_gap` is for a gap nothing reachable covers, or a lean-month shortfall. The readiness cap and the status explanation follow | `engine/plan.js`, `engine/readiness.js`, `engine/explain.js` | N4-8; the status invariant in `check.mjs` now allows a short week only with the note |
| 9 | An update never renames a record the person named: the other wording goes to `aliases` (sorted, once); links (`heldIn`, `accountId`, `payoutTo`) and card choices accept an alias, in the engine and in the harness | `intake/resolve.js`, `intake/answers.js`, `validation/harness.mjs` | N4-9 |
| 10 | The harness prints `runs out: DATE (as you live now: lifestyle in full, nothing moved to savings)` from the plan's own date. The 8,880 in v8 n4 was the shortfall line, not a run-out figure | `validation/harness.mjs` | N4-10/11 |
| 11 | The harness prints `verdict: <plan.status>; covered: …; short by …` from `plan.verdict`; the recomputed "shortfall 0 (ok)" line is gone. Its command line runs only when it is called as a command, so `summarise` can be tested | `validation/harness.mjs` | N4-10/11 |

**K6 (report only, nothing changed).** For a 60,000 legal-risk payment due 2027-03-20 the plan says "This month it gets EGP 20,000", "It is marked as carrying legal risk, so it was suggested first" and "clears on 2027-03-01". It never states the arithmetic ("due in 3 months, so 20,000 a month"). The line's `steady` is 5,000 and its `want` 20,000, so the reason exists in the numbers but not in a sentence. The 2027-03-01 "clears" date is when the set-aside is complete, not when it is paid, which could read as paying early.

**K6 wording (after confirmation).** Test K6-TEXT failed first (no `setAside` on the debt). A dated payment funded under K6 now carries `debts.perDebt[].setAside` (`amount`, `due`, `months`, `perMonth` = the line's want, `fullBy`, `text` "EGP 60,000 is due on 20 Mar 2027, in 3 months, so EGP 20,000 a month is set aside.", key `debt.setAside`; `dateText` "Set aside in full by … ; paid on 20 Mar 2027.", key `debt.setAside.dates`); its owed line carries `why`; the debt, line and "when" explanations use these and never say "clears" for the set-aside date. The test checks the sentence's figures against the plan's.

Choices made here, for the lead to confirm: a date with its month said but its day assumed (`date_assumed` from the extractor) is not asked, only a date with no month, year or relative word in the words; `goal.price` is not critical (the deadline question is); the `payments:` question is not critical, and when months are not given they are spaced evenly from the month held and the record is marked `monthsAssumed`, which asks `date.when`; when the months named and the count disagree, the months win. Persona knock-ons: none. The frozen r1 and n1 replays keep every verdict.

## Round 9: data only (Saudi pack, gold source) and no null in any sentence

D39a to D39e were confirmed by the coordinator as written. Tests written first in `check-n2.mjs`. Before any change: **DATA-SA** failed (every Saudi value null: `{"currency":"SAR","inflation":null,...}`), **DATA-GOLD** failed (`5810000 4959750 6613000`: 18 and 24 karat came from the international 24 karat price, not the 21 karat base). **NULLTEXT** failed with the engine as the designer saw it (`explain status: Cash runs short on null.`): a `timing_gap` that comes only from the lean month has no cash date, and the status explanation printed the date anyway. That fix landed with D39 in this session (the explanation now gives the lean sentence, and the cash date only when there is one); the test was confirmed failing by putting the old line back, then passing with the fix.

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Saudi Arabia from the second check (`research/06-saudi-verification.json`) through the loader: currency SAR with the 3.75 peg note, peg, inflation range 1.7 / 1.8 / 1.9 percent (August to October 2026, each month with its source), weekend Friday and Saturday: `approved`, each with its sources, dates and the note that approval is the owner's instruction of 2026-12-01 conditional on the second check. Saver rates (liquid, term) and gold: null, status `not_held`, with the reason from the check. The policy rate: status `information`, never used as a saver rate. `legalRisk`, `examples`, `features`, `yearlyCategories`: unset (neutral wording and the general list) | `market/ingest.mjs` (`saudiFromVerification`) → `data/held-rates.js` `APPROVED` (only that block and the header line changed; the 141 rates are identical), `data/countries.js` | DATA-SA |
| 1a | `n.market.items[]` lists which local items are held (`item`, `held`, `source`, `date`); `n.market.noLocalRates`, `noLocalGold`. A Saudi resident: inflation held; the costly-debt threshold has no local saver rate (basis `none`) unless the person states their own; a `not_held` warning names saving rates and gold | `market/packs.js`, `engine/normalize.js`, `engine/plan.js` | DATA-SA, CUR-RESIDENTS (now expects `not_held`, since Saudi inflation is held) |
| 2 | Gold source: the Egypt pack names the app's price table `asset_prices` (XAU_24K, XAU_21K, XAU_18K); the held 21 karat value and date are kept as the prototype's snapshot of it; 24 karat (6,640) and 18 karat (4,980) are derived from the same per-gram base by purity and labelled derived. Every purity is now valued from the 21 karat base (before, purities other than 21 karat used the international 24 karat price) | `data/countries.js`, `engine/money.js` (`goldPerGram`) | DATA-GOLD |
| 2a | One price held, so every gold record carries `goldNote` ("Valued at one market price; a dealer's buying price is lower.", key `gold.onePrice`), and `n.goldNote` is set when the plan holds gold | `engine/plan.js` | DATA-GOLD |
| 2b | Gold in grams of 24, 21 or 18 karat: the savings answer has an optional karat choice where a local gold price is held (24 = 1000, 21 = 875, 18 = 750 parts per thousand); spoken karats were already read by `resolve()`. A resident with no local gold price held (Saudi Arabia) gets the gold reported as "no local gold price held for where you live", never valued at Egypt's price | `engine/fields.js`, `engine/money.js` | DATA-GOLD, CTRY-LEAK (no karat choice where no local gold price is held) |
| 3 | No engine sentence shows null, undefined or NaN: checked over every persona, stage and version of the month (in its own country and currency, as a Saudi resident in SAR, and as a French resident in USD), and in the 300-profile property test (random country and currency): reasons, warnings, verdict sentences, explain paragraphs for every topic, question text | `check-n2.mjs` `brokenTexts`, `check.mjs` | NULLTEXT, PROP, Part 1 |

Choice made here: the karat choice is offered only where a local gold price is held, because a karat is valued only against a local per-gram price; elsewhere gold is grams at 999 as before.

## Round 8: fixes after the second independent run (n2, n3), and D39 on varying income

Only the run files under `validation/runs/<id>/n2/` and `n3/` were read; no `truth.md`, no `personas/`, not `REVALIDATION-2.md`. Each fix is a general rule with its own synthetic test in `check-n2.mjs` (wired into `check.mjs`). All twelve N2 tests failed first; the output before any fix was:

```
FAILED N2-1: shuffle 1
FAILED N2-2: the card debt in the words is asked against the card tapped at setup
FAILED N2-3: never true, interest 451698035
FAILED N2-4: applied: {"amt":1500,"cur":"EUR"} {"type":"weekly","anchor":"2026-12-05"}
FAILED N2-5: already on file: closes (applied , 1 debts)
FAILED N2-6: karim household.partner "Yes, and we share costs": this question is answered with facts, not a choice
FAILED N2-7: options: update,keep,add
FAILED N2-8: The expression evaluated to a falsy value
FAILED N2-9: club: goals 40000
FAILED N2-10: runs out 2027-08-01 (undefined)
FAILED N2-11: checks amount_not_in_quote
FAILED N2-12: The expression evaluated to a falsy value
```

The seven D39 tests then failed first as well (`D39-1: planned on 200000`, `D39-2: status shortfall, covered false`, `D39-3: status shortfall short 300000`, `D39-4: usual 140000`, `D39-5: Cannot read properties of undefined (reading 'basis')`, D39-6 and D39-7 falsy).

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Determinism. Cause: `canonical()` sorted record lists by id only, so records sharing an id (removal entries in `rejected` logged twice for one id) kept their input order and the hash moved when lists were shuffled. Lists now sort by id, then by their canonical content: a total order | `engine/money.js` | N2-1; PROP now rebuilds every random profile with every list shuffled (duplicate-id removals and answered ids included): same plan, same hash |
| 2 | Card cascade and duplicates: a spoken card debt that matches a card tapped at setup is one thing, asked as a card whose options update the card; overdrawn accounts are matched against spoken overdrafts; no nested ids; "anyone else you owe?" at most twice, never after "no" | `intake/resolve.js`, `intake/answers.js`, `engine/questions.js` | N2-2 |
| 3 | A debt that never clears prints no interest total (`interest` null) | `engine/plan.js`, `validation/harness.mjs` | N2-3 |
| 4 | A schedule choice with a fact in the same answer ("700 a week"): both apply to the record, or neither | `intake/answers.js` | N2-4 |
| 5 | A card option is applicable as offered: an option that needs an amount takes it from the same answer or from a lookalike already held, else says what is missing | `intake/answers.js`, `intake/resolve.js`, `engine/fields.js` | N2-5 |
| 6 | Every offered option is accepted, typed or chosen (fields-based choices for non-card questions) | `intake/answers.js`, `engine/fields.js` | N2-6 |
| 7 | "Another payment of the same thing": an `another` option with `partOf` | `intake/resolve.js`, `intake/answers.js` | N2-7 |
| 8 | A slow month above the usual amount is refused with a question back | `intake/answers.js` | N2-8 |
| 9 | Yearly costs the person pays are known costs, not goals: a goal said with yearly words gets a "yearly cost or goal?" card; yearly cost goes to `household.yearly` | `intake/resolve.js`, `engine/catalog.js` | N2-9 |
| 10 | The run-out date includes lifestyle as lived (`runsOutBasis: 'current'`) | `engine/cashflow.js` | N2-10 |
| 11 | Egyptian Arabic number words ("a million and a half", "a thousand and a half") were already read by `intake/numbers.js`; the guard refused an amount derived from them by a fraction ("half of it"; نص، ربع، تلت) as not in the words. It is now read back to the person instead | `intake/resolve.js` | N2-11 |
| 12 | A cash gap says what would close it from the person's own reachable savings, and how many weeks it moves the goal held there (`cashflow.closeGap`) | `engine/plan.js` | N2-12 |
| D39 | Usual month and lean month (below) | `engine/normalize.js` (`leanMonth`), `engine/plan.js` (`leanOutlook`), `engine/questions.js`, `engine/fields.js`, `engine/policy.js` | D39-1 to D39-7 |

**D39 replaces A4's basis.** A4 planned a varying income on its slow month, and with several varying incomes that summed every slow month. The independent run showed this is much harsher than a counsellor, who sizes the month on what usually comes in and treats the slow month as a risk to plan for. The council (D39) ruled: the plan and any shortfall use the usual month (typical figure; a seasonal income at its year's average); the lean month is a second figure: the lowest household month when month-by-month figures exist for every varying income; otherwise one varying income gives its slow month, and two or more follow "Do your slow months usually come at the same time?" (Yes or Not sure, and until asked: all slow at once; No: the usual month less the single biggest drop). No slow figure: 80% of the usual month, labelled, `needs_info`. A zero seen in records with nothing behind it is asked, not assumed. Covered only when needs and essential known costs are paid in the lean month too; otherwise `timing_gap` with `verdict.lean` and a hold-back only when usual months have room (`policy.leanHoldBackMonths`, 6, a choice), or a sentence that the dated slow months come first. A usual month already short is a shortfall on the usual month with the lean figure as a second line and no hold-back. The ledger keeps the usual month; `cashflow.lean` is a second run on the lean month. Tests changed with the ruling: A4 (now asserts the usual basis and the lean figure), INV11 (Salma's dollar income: usual planned, the 700 slow month is the lean figure), and `replay.mjs` `readingOf` reads "covered in a usual month, short on needs in a slow month" as short.

Judgement calls made in D39, for the lead to confirm:

| # | Point | Decision |
|---|---|---|
| D39a | How long a hold-back may take | Six usual months (`policy.leanHoldBackMonths`, a choice); with dated slow months, the months before the first one that cannot pay the needs |
| D39b | "A slow month of 0 that comes from no records" | Read as a lowest month of 0 seen in transactions (`observedLow`): asked, not assumed. A slow month of 0 the person states (child support that may not come) is taken as said |
| D39c | "One seasonal plus one day-work income follows the single approach" | Read as: a seasonal income counts as varying like any other, so the two follow the same rule as any two varying incomes (asked whether they are slow together; the seasonal one's slow month is its lowest month). The lowest household month is used only when every varying income has month-by-month figures |
| D39d | `income.slowTogether` before it is answered | All slow at once (the same as "Not sure"); critical only when that and "No" give different answers on whether needs are paid, so a verdict never rests on the unasked question |
| D39e | The validation comparator | `replay.mjs` `readingOf` reads "covered in a usual month, short on needs in a slow month" as short, because `verdict.covered` is false there |
| D39f | `verdict.covered` | null while a critical question is open, false on a shortfall or a lean-month shortfall, else true |

The review of this round added three tests that failed first: D39-1 "when the answer decides whether needs are paid in a slow month, it is needed before the verdict", D39-6 "a lean month on a guessed slow figure never says not covered: false", and the `income.low:` question's reason and stake (it still said the plan was built on the slow month, and its stake was 0). The status explanation (`engine/explain.js`) now gives the lean sentence instead of a cash date that does not exist.

**K6: the 60,000 trust receipt set aside over three months.** The n2 state held that debt with a one-off schedule dated 2027-03-20. From the plan date 2026-12-01 that is three months away, and K6 funds a dated payment with legal risk at its full pace before lifestyle: 60,000 / 3 = 20,000 a month in the owed list. So the three months come from the date in the state and the rule, not from a default.

Persona knock-ons (demonstration people, not validation people): Karim and Youssef now answer their spoken Visa against the card tapped at setup (`decisions: update`, answers to `card.*`); tests R-18 and N1-RANK read the card.

## Round 7: display digits, list currencies, overdrafts, cards, three new validation people (engine frozen after this)

Tests written first in `check-world.mjs`. Before any fix: **DISPLAY** failed ("KWD 2", "USD 8"), **LIST-CUR** failed (both rows in EGP), **OVERDRAFT** failed (a negative balance was refused as invalid), **CARD-FIELDS** failed (a card's rate was dropped). **V9-11** passed at first with a weak check (no `no_conversion` warning); it was strengthened to "no money left out" before the overdraft fix, and then held.

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Display digits per currency, fixed at ingest: the currency's decimals when a unit is worth half a dollar or more, else whole units; `fmt` and question amounts use them; EGP output unchanged | `market/ingest.mjs` → `data/held-rates.js` `DISPLAY_DIGITS`, `engine/money.js` (`displayDigitsOf`, `fmtAmount`, `fmt`), `engine/questions.js` | DISPLAY, CUR-DEC |
| 2 | Each row of a list answer may carry its own currency | `engine/fields.js` (`list` rows gain a `currency` sub-field) | LIST-CUR |
| 3 | v9, v10, v11 run through `harness init/apply/questions/plan` with the held rates; the validation snapshot is now the package snapshot (141 currencies held; the old 12 November AED and SAR override is gone) | `validation/snapshot.js` | V9-11; harness run on a scratch copy (their truth files and personas were not read) |
| 3a | Overdraft: a negative balance down to a stated limit; cash runs short past the limit; the overdrawn amount is shown as owed; the limit is asked when missing | `engine/normalize.js`, `engine/cashflow.js`, `engine/questions.js` (`account.overdraft:`), `engine/fields.js` | OVERDRAFT |
| 3b | Card balance, limit and rate: held on the card and carried to its debt; a credit card with nothing known is asked about (`card.balance:`); answers about a card's payment write a debt linked to the card | `engine/normalize.js`, `engine/questions.js`, `engine/fields.js`, `intake/answers.js` | CARD-FIELDS |
| 3c | Tester instructions for country, planning currency, a per-amount currency, an overdraft and a card | `validation/EXTRACTOR.md`, `validation/ANSWERER.md` | run on v10 and v11 scratch copies |

Knock-on: Nour (demonstration) now answers the card question (her card is paid in full); my v4 truth answers add the same for v4 (truth: paid in full, limit 10,000 AED). Since AED and SAR now come from the research file, the SUPPORT test asserts the fall in must-pay as the sum of the two lines, not fixed AED figures. Nothing was tuned toward v9, v10 or v11.

The page check R-39 renders the designer's page; while the page is mid-change it is reported as "not run" with the reason instead of failing the engine suite (during this round the reason changed with the designer's edits, for example `ui: no handler for action "open"` and `copy: no string "chapter.about"`). The page is also loaded lazily, so a page that fails to load no longer stops the engine checks.

## Round 6: any currency, any country, keys, explanations, transcript edits

Tests were written first, in `check-world.mjs` (run by `check.mjs`; `node check-world.mjs` runs them all and lists failures). Before any fix: **CUR-1** failed (`Cannot read properties of undefined (reading 'perUnit')`), **CUR-DEC** failed (no `decimalsOf`), **CUR-NORATE** failed (a dollar profile planned in dollars needed a dollar rate), **CUR-RESIDENTS** failed (a Saudi resident was planned on Egyptian prices), **CTRY-LEAK** failed (round 0: "Eid" in a French person's questions), **NUM-TYPED**, **KEYS**, **EXPLAIN** and **REREAD** failed (modules did not exist). **CUR-SAME** passed before any fix: two plan currencies already gave the same status and lines within 2 minor units of the coarser currency when the snapshot held the rate. **RATES-HELD** was written when the research file arrived, with the ingest, so it has no before-run.

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Any plan currency the snapshot holds a rate for; same-currency values need no rate; a missing rate excludes and reports | `engine/money.js` (`convert`), `engine/plan.js` (sensitivity for the base currency) | CUR-1, CUR-NORATE, CUR-SAME |
| 2 | Minor units by currency (ISO table from the research file); no absolute money constant left | `engine/money.js` (`decimalsOf`, `unitOf`, `toMinor`, `fmt`), `engine/questions.js`, `engine/reference.js`, `engine/allocate.js`, `engine/plan.js`, `market/guard.js` | CUR-DEC |
| 3 | Residence country separate from plan currency; country packs with source, date, status; only the residence country's approved values are used | `data/countries.js`, `market/packs.js` (`packFor`, `marketFor`, `ingestCountryValues`), `engine/normalize.js`, `engine/questions.js`, `engine/fields.js` | CTRY-LEAK, CUR-RESIDENTS |
| 3b | Research file ingested as data: 141 rates held after the guards; 24 refused (10 failed the two-source check, 1 single-source, 13 without active ISO decimals); Saudi pack proposed (inflation September 2026 1.9% and 1.87% agree; saver rates and local gold null; weekend and peg as given); UAE, Kuwait, US no pack | `market/ingest.mjs` → `data/held-rates.js`, `data/snapshot.js` | RATES-HELD |
| 3c | Egypt O8: inflation source now names the IMF monthly series (October 2026, 12.70%). The local 21 karat price has one named source per reading (Youm7 here, Banky in the research file), and one source does not pass the guard, so it is labelled "one source, indicative" | `data/snapshot.js`, `data/countries.js` | |
| 4 | Discriminating tests: two currencies, one currency with no rates, no-pack country through every question, 0- and 3-decimal round trips, Egyptian resident in USD and Saudi resident in SAR; the property test draws the plan currency and country | `check-world.mjs`, `check.mjs` PROP | CUR-*, CTRY-LEAK, PROP |
| 5 | Explanations from the trace, with a number guard | `engine/explain.js` | EXPLAIN |
| 6 | Keys and params for questions, field labels, warnings and paragraphs; no locale in the engine | `engine/keys.js` | KEYS |
| B | One reader for typed numbers in any script | `intake/typed.js` | NUM-TYPED |
| D | Transcript edits re-read deterministically, nothing written | `intake/reread.js` | REREAD |

**Egyptian defaults found, and where each now comes from**

| Default | Was | Now |
|---|---|---|
| Transport examples (microbus, tuk-tuk) | question text and suggested rows | pack `examples.transport`; elsewhere bus, train, taxi |
| Yearly-cost examples (Eid) | `irregular.any` text and rows | pack `examples.irregular` |
| Savings examples (certificates, 21 karat gold) | `savings.any` text, savings kinds | pack `examples.savingsAsk`, `savingsKinds`, `goldPurity` |
| Small bills (gas cylinder) | `bills.other` text | pack `examples.billsAsk` |
| "a certificate", "term certificate rate" | `savings.rate` question | pack `examples.rateAsk`; with no rate held, "no debt is called costly by its rate" |
| "prices in Egypt" | `goal.indexed` question | pack `examples.place`; elsewhere "where you live" |
| Savings-circle question | `p.country === 'EG'` | pack `features.savingsCircle` |
| Cheques and trust receipts (standing question, `debt.security`, legal-risk flag, K6) | always | pack `legalRisk`; elsewhere "could you lose the car, the home or something you own?" and no legal-risk ordering |
| Zakat as commonly yearly (K5) | `policy.yearlyCategories` | Egypt pack's list; the policy default no longer has it |
| Inflation range, term and liquid rates, local 21 karat gold | the snapshot, for anyone | only for residents of the snapshot's country, or from their own approved pack |
| 20% costly-debt fallback | whenever no rate was held | only where local prices are held; otherwise basis `none` |
| Two-decimal minor units (`* 100`, `/ 100`) | `money.js`, `questions.js`, `reference.js`, `allocate.js`, `plan.js` | ISO decimals per currency |
| 100-minor floor in `pricesUpdated` | absolute | the person's own month: income, or what must be paid |
| `planCur ?? 'EGP'` | `engine/fields.js` | `profile.planCur` |
| Rates rounded to 2 decimals in the guard | `market/guard.js` | 6 decimals (a yen is 0.37 pounds) |
| Weekend and pay-day convention | none used by the engine (undated pay is placed on the last day of the month everywhere) | the pack holds the weekend for later; the engine still uses none |

Kept on purpose: the Egyptian Arabic number words and schedule words, and the currency words, are language, not country; the `giving.zakat` category and the savings-circle record appear only when the person has one.

Not done: question asks and whys are keyed by a generic extractor (names, quotes, dates, amounts become params), not by a hand-written template per question, so a translator sees one key per English sentence shape; a warning's `detail` is one parameter, not separately keyed. The weekend is held but no date is moved by it.

## Round 5: answering from typed fields (found by walking the rebuilt page)

| # | Item | Where | Test |
|---|---|---|---|
| 1 | Every question carries `fields` (amount, day, date, rate, count, text, choice, list), with plain labels, `optional`, `help`, suggested list rows (Electricity, Water, Gas, Internet, Mobile, ...) | `engine/fields.js` (new: `specOf`, `fieldsFor`), `engine/questions.js` (attached in `nextQuestions`), `engine/options.js` (option lists moved here, re-exported from `questions.js`) | FIELDS |
| 2 | `answerFromFields(profile, questionId, values, meta)`: values checked per field, facts built and applied through `answerChecked`; `errors: [{ key, message }]`; a blank form is rejected | `intake/answers.js`, `engine/fields.js` (`factsFromFields`) | FIELDS-BAD |
| 3 | Acceptance: all eight people, every stage, every open question answered from synthesised field values until none is left (80-round cap): every answer applied, every question closes or is replaced | `check.mjs` | FIELDS (answered from fields across 24 runs) |
| 4a | Every question names its subject ("Which day of the month is the rent due?") | `engine/questions.js` | ASK-WORDS |
| 4b | The standing question is a multiple choice; `debt.security` is asked only where it was not asked | `engine/fields.js`, `intake/answers.js`, `engine/questions.js` | STANDING-MULTI, N1-ASKED |
| 5 | `pricesUpdated().material` true when the status changes (D35 revised, in `plan.js` by the lead) | | MATERIAL-STATUS |
| 6 | `plan.questionSummary: { needed, sharpen }` | `engine/plan.js` | QSUMMARY |

Option lists (accounts, goals) are sorted by id, so the questions no longer depend on record order.

## Round 4: life events, remittances, earmarks

| # | Item | Where | Test |
|---|---|---|---|
| 1 | "Is anything big coming up in the next year?" asked once for everyone; each event chosen gets its own blocking follow-up for amount and date and becomes a dated known cost (baby, move, school), a goal (wedding) or an income (new job); None closes it | `engine/questions.js` (`events.coming`, `event.details:`, `EVENTS`), `intake/answers.js` (several choices) | EVENTS (v3: a baby due 5 April becomes an essential known cost of 11,000) |
| 2 | Money sent to family that already pays bills: what it covers, and "are these the same money?" for each covered cost also entered, as with the household allowance | `engine/normalize.js` (`flags.supportOverlap`, `paidFrom` lines left out, `paidFrom` debts listed but not planned), `engine/questions.js` (`support.covers:`, `support.overlap:`) | SUPPORT (v4: father's medicine and the loan instalment, 216.20 and 291.70 AED, counted once) |
| 3 | A goal and a savings balance with nothing linking them: "is any of this already put aside?" | `engine/questions.js` (`goal.earmark:`) | EARMARK (v4: 24,000 AED moves from the reserve to the wedding, now on time) |

`people/v7/base.json` (the season a month late) is a validation input and read-only; it is left as it is.

## Round 3: fixes after the independent re-run (`validation/results/REVALIDATION.md`, run n1)

| # | Item | Status | Where | Test |
|---|---|---|---|---|
| 1 | No input crashes; malformed answers are refused with a reason; an answer that changes nothing is reported as "no effect" | done | `intake/answers.js` (new: `answerChecked`, field lists, choice and ranking resolution), `intake/resolve.js` (rejected cards, never throws), `engine/plan.js` (a record list that is not a list is set aside), `validation/harness.mjs` (logs `applied`, `no_effect`, `rejected`) | N1-CRASH (the 16 n1 answers that threw), N1-EFFECT, N1-RANK |
| 2 | Exact answer formats, each run | done | `validation/ANSWERER.md` (card choice, merge, schedule choice, read-back, removal, ranking, trims), `validation/README.md` | run on a scratch copy of v3, v4 and v1 |
| 3 | Questions never asked | done | `engine/questions.js`: `debts.more:<n>` (again after each new debt until "no"), `debt.security:<id>` for every debt not to family or friends and not already marked legal, `stock.any` for income from trade, `owed.to.you` | N1-ASKED (v2, v5, v7 replays) |
| 4 | Remaining duplicates | done | `intake/resolve.js`: cards of one message compared with each other (v6 school), two yearly costs of one category, a bill inside a bundle (v1 internet and mobile, v5 electricity: `keep` or `add` only), a season total against a season held month by month (v7), debts compared on their instalment; `intake/answers.js`: a later answer that gives a record its amount raises `card:merge.<id>` (v3 phantom instalment) | N1-SAME |
| 5a | v8 certificate pays into cash on its date | done | `engine/cashflow.js` (`periods[].maturities`) | N1-v8 |
| 5b | v5 short 330 against covered by 70 | explained, engine part fixed | 300 is the engine: the bills question added electricity 300 beside the bundle "food, electricity and medicine 4,000", with no check (now a bundle card). The remaining short 30 is the inputs: the person's own 4,000 for the bundle against a true 3,500 (+500), partly offset by lines on file below their truth. With the true 3,500 the plan is covered. | N1-v5 |
| 6 | Replay of the eight n1 runs | done | `node replay.mjs n1` | N1-* |

Also: a "which one?" card that needs reading back is no longer dropped (REVALIDATION 3b.1); a tapped answer that repeats what is on file now confirms it (clears a held schedule) instead of doing nothing; a trim may be given as `{ amt, cur }` as well as in minor units. Shapes are only extended (`PLAN_SHAPE.md`): `answerChecked`, card options `removes`, `periods[].maturities`, the new question ids.

**The eight n1 runs, replayed through this round's code** from their saved `candidates.json` and `answers-*.json`, with no answer rewritten. Answers to a question that is no longer open, or that the new boundary refuses, are listed by `node replay.mjs n1 -v`. "No effect" before counts the answers logged "applied" that changed nothing (REVALIDATION.md section 3a: 9 card labels, 2 rankings); after, nothing that changes nothing is logged as applied, and those answers are reported as `no_effect` or `rejected`.

| Person | Counsellor | n1 as run | n1 replayed now | Crashes before → after | No effect logged as applied, before → after (now reported as no effect / rejected) |
|---|---|---|---|---|---|
| v1 | covered by 8,351 | ok (covered) | needs information: internet and mobile answered later are now asked against the utilities bundle (2 cards, no saved answer) | 0 → 0 | 2 → 0 (0 / 1: `matures`) |
| v2 | short 1,950 | shortfall 3,850; runs out 2 Dec | short 3,850, runs out 2 Dec; status needs information (the brother card, lost before, is now asked) | 1 → 0 | 1 → 0 (0 / 1: `set` on `debts.rank`) |
| v3 | short 1,668 | shortfall 4,168 | shortfall 4,168, cash short 1 Dec; the phantom instalment is now a "merge" card | 8 → 0 | 2 → 0 (5 repeated rankings reported as no effect / 0) |
| v4 | covered by 2,730 AED | needs information; cash short 20 Dec | needs information; cash short 14 Dec. The "Every month" choice that crashed in n1 now applies and closes the question, so the tester's later answer giving the remittance its due day (the 29th) is no longer open; the remittance is spread over the month | 2 → 0 | 0 → 0 |
| v5 | covered by 70 | shortfall 330 | shortfall 30; electricity is a bundle card | 0 → 0 | 4 → 0 |
| v6 | covered by 400; short on 15 Jan | timing gap; cash short 1 Jan | needs information: "the second term" is asked against "45,000 a year" (no saved answer); cash short 1 Jan until it is answered | 3 → 0 | 1 → 0 |
| v7 | short 3,950; runs out about 26 Dec | shortfall 13,983; runs out 23 Dec | short 23,983 and runs out 23 Dec; status needs information because the season total is a card (not counted twice, not answered) | 0 → 0 | 0 → 0 |
| v8 | short 10,280; savings last to about end of March | shortfall 8,880; runs out 9 Apr | shortfall 8,880; the certificate's 60,500 arrives on 10 Feb, so cash lasts beyond the year | 2 → 0 | 1 → 0 |

Crashes: 16 before, 0 after. Answers silently ignored: 11 before, 0 after. Verdicts on the n1 replay: v3 and v8 match; v5 still differs (by 30, from its inputs); v1, v2, v4, v6 and v7 now stop at a question the saved answers never saw. None of these n1 figures depends on an answer I wrote. The r1 "new questions answered" column below does: its answers are mine (`replay.mjs`, `TRUTH_ANSWERS`), and this round I changed them for v2 (card keys now name the record, since cards of one message are compared), v5 (the electricity bundle) and v7 (the season card instead of a removal), and removed schedule answers that K5 made unnecessary.

Not fixed after round 4: v7's harness base still has the season one month late (`people/v7/base.json` is a read-only validation input). The remittance, the wedding earmark and upcoming events (v3's birth) are now asked (round 4), but only a new run answers them: the saved n1 answers never saw these questions.

## Rows of document 21

| Row | Status | Where | Test |
|---|---|---|---|
| A1 Three levels of information | done | `engine/reference.js` (one range, from `market-isolated.md` B2, `verified: false`), `questions.js` (`plausible:`), `data/snapshot.js` (global values only) | A1 |
| A2 One thing, recorded once | partly | `intake/resolve.js` (`lookalikes`, `labelLikeness`, pending cards, question targets, recheck on a card choice, removal answers) | A2, VAL-v3, VAL-v2, R-05. Not caught: two records split from one sentence in the same message when the amount arrives later in an answer (v3's phantom "Instalment" 2,500 beside the trader's cheques: the card had no amount to compare, and a targeted answer is not rechecked) |
| A3 "Recommended" trims nothing | done | `allocate.js` (lifestyle in full, `prefs.trims`), `plan.js` (`suggestTrims`, three versions), `policy.js` (`wantKeep` removed) | A3, R-40 |
| A4 Varying income | done | `normalize.js` (`observedLow`, `low`, labelled 80% with `basisFallback`), `questions.js` (`income.low:` critical) | A4 |
| A5 No engine-chosen debt order | done | `allocate.js` (owed list, `undistributed`, `prefs.debtOrder`), `questions.js` (`debts.rank`, legal risk first) | A5, R-29, R-30 |
| A6 Is a debt costly | done | `normalize.js` (own rate, then liquid, then term, labelled), `questions.js` (`savings.rate`) | A6, R-26 |
| A7 Inflation as a range | done | `data/snapshot.js` (`inflation` low, base, high, latest), `normalize.js` (`targetRange`), `plan.js` (`pricesUpdated().replanPrompt`) | A7 |
| A8 Tariffs not plan inputs | done | `data/personas.js` (Layla's metro estimate removed; her own 700 asked through `transport.any`), `data/snapshot.js` (`tariffs`, no `estimatesAsOf`) | A8 |
| A9 Feed guards | done | `market/guard.js` (`guardReading`), `data/snapshot.js` (bank buy and sell, local 21 karat), `engine/money.js` (side-aware conversion) | A9, INV10, INV11 |
| A10 Immutable snapshots, cut daily | done | `market/guard.js` (`cutSnapshot`), `plan.js` (`pricesUpdated`) | A10 |
| A11 Slow values by approval | partly | `cutSnapshot` takes approvals with old value, source and link and refuses a stale one; there is no approval queue (not in this brief) | A10 |
| A12, A13 | not done | outside the engine (release gate, lawyer) | none |
| K1 Three versions of the month | done | `allocate.js` (`SCENARIOS`), `plan.js` | A3 |
| K2 Status order | done | `plan.js` (`statusOf` with the answer upside) | K2, A5 |
| K3 One owed list | done | `allocate.js`, `policy.js` (`ladder: needs, known, owed`) | A5, R-29, B2 |
| K5 Unsaid schedule taken as monthly, with exceptions | done | `normalize.js` (cost with no schedule words taken as each month and flagged `assumedMonthly`; held and asked if its category is in `policy.yearlyCategories`, its amount is above `policy.scheduleAskShare` (a quarter) of monthly income, or the words named another schedule), `questions.js` (`schedule.check:` not blocking, `schedule:` blocking) | K5, B5, VAL-v6-r1, VAL-v6-r3 |
| K6 Legal-risk dated payment before lifestyle | done | `allocate.js` (its whole set-aside is in the owed list; no catch-up after lifestyle) | K6, B3, VAL-v7 |
| K7 Reference table empty until verified | done (as already built) | `engine/reference.js` | A1 |
| K8 Seasonal income on the yearly average | done | `normalize.js` (`lowMonths`), `view.js` (named on the income card) | K8, B11 |
| K4 Tolerances | done | `policy.js` (`sameLabelLikeness`, `sameAmountBand`, `feed`, `maxAgeDays`) | A2, A9 |
| B1 Reserve includes yearly pace | done | `normalize.js` (`knownOngoing`) | B1, DEV-3, DEV-4, DEV-5 |
| B2 Yearly commitment stays one | done | `normalize.js` (lumpy commitments keep `social`), `allocate.js` (owed list) | B2, DEV-1, DEV-2 |
| B3 One-off debt stays a debt | done | `normalize.js` (`once`), `allocate.js`, `cashflow.js`, `project.js` | B3, DEV-6, DEV-7 |
| B4 Flat rate from the quoted rate | done | `normalize.js` (quoted rate over the remaining term, `flatMismatch`), `questions.js` (`debt.flat:`) | B4, R-09 |
| B5 Schedule never assumed | done | `intake/resolve.js` (`scheduleWordsIn`, `schedule_not_said`, `schedule_mismatch`, `prov.schedule`), `normalize.js` (held), `questions.js` (`schedule:`, `QUESTION_CADENCE`) | B5, VAL-v6-r1, VAL-v6-r3 |
| B6 A bill due soon is judged on its date | done | `normalize.js` (`steady`, `catchUp`), `allocate.js` (catch-up after lifestyle) | B6, R-01, VAL-v6-bill, VAL-v7 |
| B7 Required items paid in full; run-out date | done | `cashflow.js` (full required outflows, `runsOutOn` over `runOutMonths`) | B7, VAL-v8 |
| B8 Locked savings not reserve | done | `normalize.js` (`locked`), `project.js` (counted from maturity), `questions.js` (`account.matures:`) | B8, VAL-v8 |
| B9 Arabic number words | done | `intake/numbers.js`, `intake/resolve.js` (`needs_readback` on a match, red on a mismatch) | B9 (53 phrases), R-06, VAL-v2 |
| B10 Ordinary costs still asked | done | `questions.js` (`transport.any`, `personal.any`, `bills.other`, `health.any`) | B10, B10-replay (each item in `results/never-asked-r1.md` that these cover is asked in its replay: v1 personal, v2 small bills, v3 transport, v5 personal and health, v7 transport, v8 transport, small bills and health). Not covered: one-off events nobody mentions (v3's birth, v5's ECG) |
| B11 Profile shape | done | `byMonth` seasonal income, `cadence.window`, `maturesOn` and `maturityValue`, `cards[].balance` and `limit` | B11, B8 |
| B12 Hash ignores answered order | done | `plan.js` | B12 |
| B13 Undecided points decided | done | below | B13 |

Every policy number has a basis (R-40); every new one is a product choice.

## Decisions on the points the specification did not decide

`validation/results/RECALC.md` counts eleven differing quantities as "the specification does not decide": v1 starter; v4 starter, fuller, costly extra and costly flag; v7 starter, starter monthly, fuller and fuller monthly; v8 starter and fuller. They all come from two of the nineteen points it lists: D8 (which must-pays the reserve counts) and D13 (flat-rate conversion). All nineteen are decided here.

| # | Point | Decision | Why |
|---|---|---|---|
| D1 | The same fact held twice | Before any write, a record of the same kind with labels at least 80% alike, amounts within 10%, or overlapping slow-to-typical ranges raises "same as this one?" (update, keep, add); bills and known costs are one pool, and a card balance is checked against debts | K4; the overlap rule catches v2's day work (best 3,000, slow 1,000) against the tapped 2,100 |
| D2 | Default version and where lifestyle sits | Default "with the trims you chose"; lifestyle sits right after what must be paid in all three versions; versions differ only by trims | A3 and K1 |
| D3 | Spending with no schedule | Taken as each month and shown for correction, unless commonly yearly or termly, above a quarter of monthly income, or contradicted by the words: then held and asked | K5 |
| D4 | Income with cadence `irregular` | A typical month; its schedule must be in the words or a tap, and month words ("in a slow month") agree with it | B5 |
| D5 | `low` on a yearly income | In the income's own cadence, then divided by twelve (unchanged) | consistent with the stated amount |
| D6 | Months to a due date | Calendar months, less one if the day has not come, at least one (unchanged) | already shared by both calculators |
| D7 | A yearly commitment such as zakat | In the owed list at its steady pace (amount times its frequency); what the date needs on top is a catch-up after lifestyle | B2, B6 |
| D8 | Which must-pays the reserve counts | Needs, scheduled debt payments, circle contributions and monthly commitments to people; not one-off payments; the fuller target adds the ongoing pace of essential yearly costs | a one-off is not an ongoing cost (RECALC agreed for v7); support and zakat continue in a shock |
| D9 | Fuller gap and the starter | Target less the larger of the reserve and the starter, over the horizon (unchanged) | the starter is built first on its own pace, so it is not counted twice |
| D10 | A debt paid in one sum | A debt with its standing, in the owed list at its amount over at least twelve months; the rest is a catch-up; the ledger pays it whole on its date | B3, B6 |
| D11 | A goal with no deadline | Gets money only after dated goals, and its date is asked (unchanged) | an undated wish cannot outrank a dated one |
| D12 | A card with no known rate | Costly, no rate invented, no extra sized until the rate is known; the rate is asked | an extra cannot be sized without a rate |
| D13 | Flat to effective rate | From the quoted flat rate over the payments left (the original term when given); if the stated balance and payment do not fit the rate, the quoted rate is used and the balance is asked | B4; v4 becomes 24.3% and costly |
| D14 | Yearly to monthly rate, and what is compared | Nominal yearly rate on the reducing balance (monthly rate times twelve) against the saving rate as quoted, both nominal | both are quoted that way in Egypt |
| D15 | Goal order | Pass 1 by priority protects what each goal must get now; pass 2 by deadline (unchanged, now written down) | RECALC C5 confirmed it follows section 2 |
| D16 | Rounding of paces | Up, to the minor unit | never a piastre short on the date |
| D17 | Variable basis from the rounded or exact month | From the rounded typical month (unchanged) | at most one minor unit |
| D18 | Which debts take extra | Costly reducing-balance debts only; instalment plans and flat-rate loans follow their contracts; family debts are never costly | early-settlement terms are not modelled |
| D19 | Provenance per record or per field | Per record: the latest source wins and the first words the user said are kept (`prov.firstQuote`) | full per-field provenance is a stage-B schema change |

Other choices made while implementing, for the lead to confirm (1 is now K8; the schedule rule in D3 and choice 2 is now K5):

1. **Seasonal income (B11) is planned on its average month, not its lowest.** A4 speaks of income that varies unpredictably; a stated season is known. The dated ledger pays each month its own amount, so the slow months show as dates. Planning v7 on his lowest month would put a trader with 168,000 a year on 2,000 a month.
2. **Debt and circle payments with no schedule words keep the monthly assumption** with the due day asked (as before). B5 says "a cost"; an instalment is monthly by its nature. A dated one-off cost (`irregular`) is exempt from the schedule check: its date is its schedule.
3. **A guided answer to a question that names its period** ("in a month") carries that schedule (`QUESTION_CADENCE`), so tapped answers are not held.
4. **K2's "whatever the missing answer"** is computed as an upside: a held-out income or an income on an open "same as" card at its amount weekly (`policy.heldIncomeMonthlyFactor`), the gap between a fallback and a typical month, and any line an open answer could remove. A shortfall larger than that is `shortfall`; otherwise `needs_info`.
5. **An owed list of one item** needs no ranking. **A partial ranking** pays the ranked items in order and holds the rest.
6. **"Same as this one?" has three answers**: update it, keep what I have, add it. A choice that creates a record is checked again; a question about one record can remove it ("already counted").
7. **Gold**: a 21 karat value uses the local 21 karat price; the dealer's two sides were not found, so one price is used and labelled. Exchange: income at the bank buy rate, payments at the sell rate, when the planning currency is the pound.

## The eight validation people, from the saved r1 inputs

"Saved inputs" replays `candidates.json` and every `answers-*.json` exactly as saved, through the new intake and engine (`node replay.mjs`), applying an answer only when its question is open, as the harness did. Those answers were given to the old questions, so the new questions (schedules, "same as this one?", debt order) stay open. This is the headline reading.

"New questions answered" adds one answer per new question. **I wrote those answers myself from `validation/people/<id>/truth.md`, after seeing the engine's questions, and adjusted them while the engine changed** (they are in `replay.mjs`, `TRUTH_ANSWERS`, each with its line of truth). It is not an independent player and should be rerun by one.

| Person | Counsellor | Previous engine | New engine, saved inputs, after K5 | Verdict | New engine, new questions answered by me | Verdict |
|---|---|---|---|---|---|---|
| v1 | covered by 8,351 | covered | needs information: nothing held; four "same as" cards (bonus, two accounts, the licence) | none given | covered | matches |
| v2 | short 1,950 | short 1,650 | needs information: food 3,000 held (above a quarter of income) | none given | short 1,450; cash runs out 17 Dec | matches |
| v3 | short 1,668 | **covered, 2,372 free** | needs information: the month is 918 short and cash is short from 1 Dec, but an open card could add a wage; rent 2,200 held | none given (no longer "covered") | short 3,118 | matches |
| v4 | covered by 2,730 AED | covered (needs information) | needs information: a savings account with no amount; cash short 17 Dec | none given | covered; cash short 17 Dec | matches |
| v5 | covered by 70 | covered | needs information: food, electricity and medicine 4,000 held; the gold card open | none given | covered | matches |
| v6 | covered by 400; short on 15 Jan | **short 65,117** | needs information: only the 45,000 school line held (a yearly category); the account card open; cash short 16 Jan | none given | covered; cash short 16 Jan | **matches, date within a day** |
| v7 | short 3,950; runs out about 26 Dec | short 21,483; gap 10 Jan | needs information: 18,483 short, but the 150,000 income and three season months are open; food held | none given | short 21,617 (K6 puts the whole 20,000 a month for the trust receipt before lifestyle); cash runs out 27 Dec | matches; figure far above the counsellor's, who spread it over a year |
| v8 | short 10,280; savings last to about end of March | short 7,450; **no run-out date** | short 7,450; cash runs out 12 May | **matches, with a date** | same | matches |

After K5, records held out on saved inputs fall from 19 to 7. Still one person of eight (v8) gets a verdict on saved inputs, and none gets a wrong one. The other seven are stopped by the "same as this one?" cards and the large or yearly costs, not by ordinary monthly bills. With the new questions answered by me, all eight match; the figures still differ (v3 3,118 against 1,668, v7 21,617 against 3,950, v2 1,450 against 1,950).

## The demonstration people, before and after this round

| Person | After document 17 (previous `CHANGES.md`) | Now | Why it moved |
|---|---|---|---|
| Karim | ok, free 0, usable | timing gap: 409 short on 26 Dec, indicative; five trims suggested (eating out 375 brings the starter reserve from Jan 2028 to Oct 2027) | lifestyle is now funded in full (A3), so cash before pay day is tighter; nothing about his data changed |
| Salma | ok, free 6,916, usable | ok, free 6,867, usable | dollar income at the bank buy rate (A9); two subscription schedules answered (B5) |
| Hassan | ok, free 0, usable | timing gap: 119 short on 9 Dec, indicative | lifestyle in full (A3) |
| Nour | ok, free 0, usable | ok, free 0, usable; three trims suggested | |
| Youssef | shortfall 4,000, indicative | shortfall 4,000, indicative; he ranks what he owes (phone instalment, bank loan, card); cash runs out 15 Dec | A5; the shared-by-balance order is gone |
| Layla | ok, free 3,035, usable | ok, free 3,035, usable | her metro estimate removed; her own 700 asked (A8, B10) |
| Mona (new) | | ok, usable; certificate counted from June; reserve reached Jul 2027 | seasonal income and a certificate (B8, B11). Her opening balance was set to 12,000 so her story is about the season, not a pay-day gap |
| Tamer (new) | | ok, free 4,138, usable; one salary after the "same as Salary" card | A2, B5. Opening balance set to 18,000 for the same reason |

Karim and Hassan were not adjusted: their timing gaps are what full lifestyle does to their cash and are left visible.

## What in document 21 I believe is wrong or costly, with evidence

1. **(Confirmed by K7.) A1 is inert as ruled.** "Shown only when verified" and "seeded only from `market-isolated.md`": the file has one range (three household budgets for groceries) and nothing verified, so no plausibility question can appear. v3's food (about a third of the lowest family figure, document 19 section 6) still passes unchallenged. Test A1 shows the question works once a range is verified.
2. **(Resolved by K5.) B5 read strictly made most saved runs stop.** Typed descriptions rarely say "a month" ("Groceries are around 6,500", "Rent is 11,000 on the 1st" before I added day-of-month words). Every such cost is held and asked: v1 had 4, v6 4, v7 5. With the "same as" cards and K2, seven of eight saved runs end at `needs_info`. It is the safe direction (no false "covered"), but it is a lot of questions; a single "are these all monthly?" card for the held lines would be cheaper.
3. **K4's "labels 80% alike" misses the validation's own duplicates** unless a contained label counts: "Bonus" against "Annual bonus" is 0.47 on character pairs; "Brother" against "Money from brother" 0.56. I count a label wholly contained in the other as alike. v2's day work against "Irregular income" is caught by neither labels nor a 10% band (3,000 against 2,100); it needs the range-overlap rule.
4. **(Confirmed by K8.) A4 for a stated season** (choice 1 above) would plan v7 at 2,000 a month if applied literally.
5. **K2 needs a bound it does not give.** "Whatever the missing answer turns out to be" is undecidable for a held-out income whose schedule is unknown; I bound it at weekly.
6. **(Resolved by K6.) A5 and the B6 catch-up interacted**: with the steady pace in the owed list and the rest after lifestyle, a legal-risk debt due in one sum can be short on its date while lifestyle is funded. The plan shows the date and offers trims, but nothing makes that catch-up a must-pay. That follows B6 as written; the lead may want legal-risk catch-ups placed before lifestyle.

## Previous round

The changes after the adversarial review (document 17) follow, unchanged; their tests (R-ids) still run, adapted where a ruling above changed the behaviour: R-03 (a one-off debt is a debt, B3), R-05 (three answers on a "same as" card), R-07, R-31 and R-31b replaced by A5 (no engine order among debts), R-14 and R-29 (the owed list), R-26 (own rate first), INV10 (local 21 karat), INV11 (bank buy rate).

---

# Previous round: changes after the adversarial review (document 17)

**Final totals: `node check.mjs` 10,148 checks passed (44 named tests, including a 300-profile seeded property test); `node smoke.mjs` 5,625 renders, no crash and no broken value.**

Scope: everything in `simulation/` except `review/`. Every test is named after the defect it covers.

## Defects

| Id | Status | Where | Test in `check.mjs` |
|---|---|---|---|
| R-01 | fixed | `cashflow.js` (known costs are dated must-pays, `sinking` removed from transfers), `normalize.js` (`fromCash`) | R-01 (P4a: gap on 20 Dec, status `timing_gap`, level `indicative`) |
| R-02 | fixed | `normalize.js` (warnings carry `drops`), `questions.js` (`fix:` critical question), `readiness.js` (cap) | R-02 |
| R-03 | fixed | `schedule.js` (`cadenceError`), `normalize.js` (`once` spending and `once` debts become known costs; `irregular` spending is invalid) | R-03 |
| R-04 | fixed | `normalize.js` (`amountError` and field checks at the boundary) | R-04 |
| R-05 | fixed | `intake/resolve.js` (label match; code-built "Update it / Add as another" card; guided path still by key) | R-05 |
| R-06 | partly | `intake/resolve.js` (`guard`) | R-06 (table of 19 quotes plus swapped fields, invented rate, karat, options, own tap) |
| R-07 | fixed | `allocate.js`, `policy.js` (`ladder`, `priorityStandings`, `socialOrder`, `survivalRank`), `catalog.js` (`commitment`) | R-07 |
| R-08 | fixed | `money.js` (`amortising`), `allocate.js`, `project.js` (pace over the months left) | R-08 (both P2 cards clear within 24 months in the roll-forward; no `**` in the engine) |
| R-09 | fixed | `normalize.js` (`rateType: 'flat'`, bisection), `debts.js` (contractual schedule) | R-09 (30.6% effective, costly, 54,008 contractual interest) |
| R-10 | fixed | `normalize.js` (`negAm`, costly), `questions.js` (`debt.rate:` critical) | R-10 |
| R-11 | fixed | `normalize.js` (`aprUnknown` card is costly, no rate invented), `debts.js` (`interestIncluded`), `readiness.js` (cap) | R-11 |
| R-12 | fixed | `normalize.js` (`flags.overlap`), `questions.js` (`allowance.overlap:` critical) | R-12 |
| R-13 | fixed | `normalize.js` (`placeSaved`), `questions.js` (`saved.where:`) | R-13 |
| R-14 | fixed | `normalize.js` (payouts on or after `asOf` only; collected circle) | R-14 |
| R-15 | fixed | `allocate.js` (goals passes), `project.js` (new), `plan.js` (outlooks and `options`) | R-15 (P14 both goals on time; Nour has dates and options) |
| R-16 | fixed | `cashflow.js` (transfers by days) | R-16 |
| R-17 | fixed as ruled | `cashflow.js` (`ledgerLookaheadDays` 62) | R-17 (Q7: shared periods equal at 95 and 100 days) |
| R-18 | fixed | `resolve.js` (`apply` keeps certainty), `readiness.js` (`observed` class; top level needs it) | R-18 (also P6: cheapest path stays a first sketch) |
| R-19 | fixed | `readiness.js` (caps), `plan.js` (`status`) | R-19 |
| R-20 | fixed | `money.js` (`canonical`), `plan.js` (hash of accepted records plus warnings), `normalize.js` (duplicate ids rejected) | R-20 |
| R-21 | partly | `normalize.js` (indexing only in the planning currency, loop power) | R-21 |
| R-22 | fixed (amended ruling) | `normalize.js` (`expected`), `allocate.js` (goals step, ahead of goals), `plan.js` (`late`, `expectedBy`) | R-22 |
| R-23 | fixed | `normalize.js` (ended circle excluded; collected circle is a priority debt) | R-23, R-14 |
| R-24 | fixed | `policy.js` (`starterWeeksWithCostlyDebt`, basis relabelled `choice`) | R-24 |
| R-25 | not addressed | not in the rulings | none |
| R-26 | fixed | `data/snapshot.js` (`liquidRate: null`), `normalize.js` (`threshold` with its basis), `readiness.js` (every field's age) | R-26 |
| R-27 | not addressed | not in the rulings; P3b still shows the reserve months rising from 3 to 5 | none |
| R-28 | fixed | `normalize.js` (`balanceUnknown`), `allocate.js` | R-28 |
| R-29 | partly | `catalog.js` (zakat is a `commitment`), `allocate.js` (social step, user order) | R-29 |
| R-30 | fixed | `normalize.js` (`standing`, default `relational` for family and friend, else asked), `questions.js` (`debt.standing:`) | R-30 |
| R-31 | fixed (amended ruling) | `money.js` (`shareCapped`), `allocate.js` (contract debts by balance first, agreed family debts after) | R-31, R-31b, INV9 |
| R-32 | partly | `check.mjs` (invariant 8 restated as "as answers close the open questions, the level does not fall") | Part 1 |
| R-33 | partly | `policy.js` (`questionPrior`, `questionStake`), `questions.js` (car stake = what it unlocks) | R-33 |
| R-34 | fixed | `schedule.js` (`isDate`), `normalize.js` (past deadline and overdue cost not paced), `questions.js` | R-34 |
| R-35 | fixed | every comparator has an id tie-break (`allocate.js`, `project.js`, `cashflow.js`, `questions.js`, `debts.js`) | R-35 |
| R-36 | fixed | `normalize.js` | R-36 |
| R-37 | fixed as ruled | `cashflow.js` (last day of the month, `undatedIncome` flag) | R-37 |
| R-38 | fixed | `money.js` (`toMinor` from the decimal string) | R-38 |
| R-39 | fixed | `view.js` (`perPay`) | R-39 |
| R-40 | fixed | `policy.js` (section F numbers moved in, each with a basis) | R-40 |

Counts: 33 fixed (two of them "as ruled", see below), 5 partly, 2 not addressed.

What "partly" leaves open:
- R-06: the model does not yet return a character span per value (H item 2); colloquial number words, duals and fractions (ألفين, نص مليون) are not parsed, only routed to `needs_readback`; a year is recognised only after a cue word (since, in, سنة).
- R-21: no index table in the snapshot and no exchange-rate sensitivity for a goal priced in dollars or riyals.
- R-29: zakat is no longer a need, but it is not yet a lunar yearly cost computed from wealth and debts.
- R-32: restated in the test, not yet in document 08.
- R-33: dependency unlocks (H6) are only approximated by the car stake.

## Rulings not implemented, or implemented with a reading the lead should confirm

1. **Goals pass 3 is not coded.** The cap was not stated. Capping each goal at its monthly ask (so undated goals, flexible debts and long term still get money) makes pass 3 a no-op: after pass 2 either every dated goal is at its ask or nothing is left. Topping up to the full remaining amount would starve everything after goals.
2. **Invariant 9 cannot hold with competing dated goals.** Pass 1 depends on G, the money reaching the step: in P14, raising G from 5,000 to 5,500 drops goal A's line from 5,000 to 3,500 (at 5,000 goal B misses its date; at 5,500 both are on time, so the move is right, but the invariant breaks). The test is scoped to the five personas without competing dated goals, and allows a one-piastre rounding move.
3. **Flat-rate loans** are converted and classed costly, but take no extra payment: early-settlement terms are not modelled (review A4).
4. **A red check also needs its own tap**, not only `needs_readback`. My addition: otherwise a card whose quote is not in the utterance would be written by a group "accept".
5. **A family debt planned from an expectation** is a flexible repayment in the goals step, so the ledger treats it as a transfer that waits for spare cash.
6. **Overdue known cost: critical question. Past goal deadline: non-critical.** Product choice; the ruling did not say.
7. **The profile field stays `consequence`** (values `legal`, `priority`, `standard`, `relational`); the engine's normalised field is `standing`. Kind `gold` is gone from the personas.
8. **Persona answers added** so every person can close their questions: Karim (car instalment standing, due days for the car and the circle, card standing), Salma (goal order, trip indexed), Nour (where the 20,000 and 50,000 are kept, goal order, three goals not indexed), Youssef (standing of three debts: the phone instalment is backed by a trust receipt; due days of the loan and the phone), Layla (course not indexed). The 08 spec's claim about the waterfall is not edited (outside this folder); proposed text: "The monthly waterfall is exact for the monthly model; dates come from the month-by-month roll-forward; no solver."
9. **Probes P3 and P10 now stop on their last line**: they read a line the engine now excludes (an invalid rent, an ended circle). The behaviour is what the ruling asks; the probe assumes the old shape.

## Before and after, each person's finished plan (stage s2, recommended)

| Person | Before | After |
|---|---|---|
| Karim | ok, free 0, level detailed; starter reserve 1,601 of 3,689; brother's loan 0 (in goals) | status ok, free 0, level usable; starter reserve 1,253 of 1,253 (target now one week, with the 36% card); extra on the card 348 of 407; brother's loan 0 of 3,000 this month, flagged late (expected Aug 2028, cleared after three years on this plan) |
| Salma | ok, free 6,916, detailed | ok, free 6,916, usable; trip indexed (pound goal), laptop not (dollar goal); both goals on time (Jun and Sep 2027) |
| Hassan | ok, free 0, detailed | ok, free 0, usable; family support now a social commitment, funded in full |
| Nour | ok, free 0, detailed; all three goals "never" | ok, free 0, usable; Umrah May 2028, holiday Oct 2028 (Jan 2028 if put first), car after three years; full reserve by Dec 2028 |
| Youssef | shortfall 2,875, detailed; groceries cut to 5,100 of 6,000 while the card got 480 | shortfall 4,000, indicative; every need paid in full; phone instalment (trust receipt) 600 of 600; bank loan 392 of 3,400 and card 108 of 1,100, shared by balance; gold debt to the sister's husband 0 of 7,735 (goals step, flagged late); cash runs out on 26 Dec |
| Layla | ok, free 3,086, detailed | ok, free 3,035, usable; course on time (May 2027) |

No persona reaches the top level, by design: it needs observed transactions.

## Rulings amended after implementation

- **A family or friend debt with only a stated expectation is not a required payment.** It is funded in the goals step, ahead of every goal by default (`defaultPriority.flexDebt`), at balance over the months to the expected date. The outlook flags it `late`, with the expected date and the date the roll-forward clears it, when the plan cannot meet that date. It does not count toward the shortfall. Reason: as first implemented, sharing step 5 by balance gave Youssef's interest-free gold debt 366 of the 500 left for creditors, while his 28% bank loan got 105 against about 1,870 of monthly interest and grew.
- **In step 5, contract debts (bank, card, shop) are paid first**, sharing by balance; family debts with an agreed schedule share what is then left. Same reason.
- **Invariant 9 stays scoped**, and the test name says why: deadline-ordered goals are not monotone in the money reaching them.
- **Goals pass 3 stays out** (point 1 above).

## Where the rulings may still be wrong

- **Invariant 9** as restated cannot hold together with pass 1 of the goals step (point 2 above).
- **Youssef's bank loan still grows**: 392 a month is below its interest, so it is in negative amortisation while the shortfall lasts. The plan says so; no ladder order can fix a 4,000 shortfall.
- **The costly threshold still uses the term rate** because `liquidRate` is null; until the data exists, the R-26 change does not alter any classification.
