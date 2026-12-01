# 19. Validation report

Requested by the owner on 2026-12-01, after the package was complete: run new people through the whole flow, compare the results with an isolated live market search, audit how much of the engine is deterministic and how the language model is used, repeat the same case to measure drift, and check the package against the original brief. **Report only. Nothing in the package was changed after these tests.**

The package was frozen first: commit `334261c0`, tag `planner-discovery-frozen`. The flow runs, the recalculation, the determinism audit and the accuracy analysis were all run against that state. One exception: the coverage audit (section 7) was started earlier to save time and read the package about an hour before the freeze, while the engine fixes were still uncommitted; its score describes that slightly earlier state. All test material and raw results are under `simulation/validation/`.

## 1. The short answer

| Question | Answer |
|---|---|
| Is the engine deterministic? | **Yes, completely.** 1,478 lines in 13 files, no model call, no clock, no randomness, no network. The same records gave the same plan in 5,600 of 5,600 repeat builds and in 1,400 of 1,400 builds with the records shuffled |
| Is the engine's arithmetic right? | **Mostly, with real errors.** An independent calculator written from the specification alone agreed on 264 of 286 quantities (253 identical, 11 within two piastres). 22 differ: 7 are the engine departing from its own specification, 11 are places the specification does not decide, 4 were the checker's misreading |
| Is the whole flow accurate against what is true about a person? | **Not yet.** The plan reached the same verdict as a human counsellor (covered or short) for 6 of 8 people, and for 0 of 3 people who run out of cash on a date. The median gap between the engine's and the counsellor's figure was 6% of income; the worst was 255% |
| Does the same person get the same plan twice? | **Only if the model reads their words the same way.** Same person, five runs: one person's plan was stable to 1.8% of income, one moved by 41%, one by 153%. No part of that came from the engine |
| Are the market values right? | **Yes, where the product has them.** Dollar rate, certificate rate and inflation within 0.02%; gold 3.75% low. Missing: a liquid saving rate, and any rate for dirhams or riyals |
| Is everything in the brief covered? | **71% met, 96% met or partly**, by an independent audit of 276 requirements. 10 not met. The largest drift is the lead's own staging decision |

What this means in one paragraph: the calculation core does what the owner demanded, a documented, reproducible engine and not a model guessing numbers, and it can be trusted to give the same answer every time. But a plan is only as good as the records that reach the engine, and the steps that produce those records (the model's reading of a description, the matching of what was said to what is already known, the automated checks, the follow-up questions, the default treatment of a cost with no schedule) are where every large error in this test came from. The prototype of those steps is not accurate enough to put in front of users.

## 2. How the test was done

| Piece | Who | Kept independent by |
|---|---|---|
| Eight new people (`validation/personas/v1` to `v8`) | A Sonnet agent | It was forbidden to read anything in the repository. Each person has their message, their onboarding taps, a full truth table including what they did not say, follow-up answers, and a counsellor's conclusion with hand arithmetic |
| Blind market search (`validation/market-isolated.md`) | A Sonnet agent | Forbidden to read any file; live web only |
| Harness (`validation/harness.mjs`) | A Sonnet agent | Built against the frozen code; changes nothing outside `validation/` |
| Extraction, 27 runs | A fresh Sonnet agent per run | Shown only the extraction instructions and the person's message |
| Playing the person, 20 full runs | A fresh Sonnet agent per run | Shown only that person's truth sheet and the app's questions; told never to volunteer |
| Card decisions | Fixed rule in the harness | Reject any card with a red check; leave "which one?" cards open; accept the rest |
| Recalculation and determinism audit (`results/RECALC.md`, `DETERMINISM.md`) | Opus | Wrote its own calculator from the specification before opening the engine's code or output |
| Accuracy against truth and market (`results/ACCURACY.md`) | Opus | |
| Coverage against the brief (`validation/coverage-audit.md`) | Opus | Worked from `00-owner-brief.md`, the brief copied unedited from the session |

28 runs in all: a full flow for each of the eight people; four more full flows for three of them; two more extraction-only runs for four others. None failed.

The eight people were written to be unlike the six in the simulation: a village mother on daily cash work who speaks in Arabic number words; a weekly wage earner with a pregnant wife and cheques held by a lender; an accountant in Dubai paid in dirhams with a flat-rate loan; a pensioner who owes gold; a woman paid twice a month who contradicts herself; a seasonal trader with a trust receipt; a woman just laid off who types nothing; a comfortable single professional with a yearly bonus and a goal in dollars.

## 3. Determinism and the model's role

**By code.** All 1,478 lines on the path from records to plan are deterministic. No model call exists in `engine/` or `intake/`. The only flagged item is a fixed-locale number format used for display.

**By content.** Across the eight plans, 83.9% of the numbers were computed by the engine, 2.4% are policy constants, 0.8% market data and 12.9% inputs (2.5% transcribed by the model). **By money** the picture is different: 33.1% of the money in the plans rests on records the model transcribed from a description, 58.5% on tapped or answered records, and 8.4% is set by the engine alone.

**By decisions.** Of 24 decision points from first screen to accepted plan, fixed code makes 15, the user 6, the model 3. The model's three: what a description means, how it is split into separate facts, and which words it quotes as evidence.

**Repeatability at three levels.**

| Level | Result |
|---|---|
| Same records into the engine | Identical to the last piastre, 7,000 of 7,000 builds |
| Same message into extraction (27 runs) | The share of facts that appeared identically in every run of a person: 100% for one person, 30% to 56% for the other six. Amounts were exact when extracted (98.6%); what varied was how a sentence was split, labelled and scheduled |
| Same person through the whole flow (three people, five runs each) | Plan differences of 1.8%, 41.3% and 152.6% of income |

One reproducibility defect in the engine's stamp, not its results: shuffling the list of answered question ids changes the input hash although the plan is identical.

**What stands between the model and a record.** The automated checks flagged 25 cards. All 25 were correct facts wrongly rejected (every one an Arabic amount spoken in words). Of 22 cards that really were wrong, 17 were accepted with no flag. The checks, as built, fail in both directions.

## 4. Accuracy against what is true

**Extraction.** Precision 90.5% on average (worst run 60%), recall 85.6% (worst 42.9%), exact amount 98.6%.

**Profile at the end of the flow, by money.** 76.3% of what was true reached the profile correctly when a duplicated record counts as wrong (worst run 32.5%); 91.4% if duplicates are ignored.

**Plan against the counsellor**, first run of each person:

| Person | Counsellor, by hand | Engine | Same verdict? |
|---|---|---|---|
| v1 comfortable professional | Covered by 8,351 | Covered; 7,533 like for like | Yes (1.9% of income apart) |
| v2 village mother, daily cash | Short 1,950 | Short; cash gap on 23 December | Yes (0.0% apart in the first run; 41% spread across five) |
| v3 weekly wage, cheques held | Short 1,668 | **Shows 2,372 left over**, while flagging that information is still needed | **No.** His wage was recorded twice |
| v4 Dubai accountant | Surplus 2,730 AED | No shortfall, 3,388 like for like; status "information needed" (one record was invalid) | Yes (6.0% apart) |
| v5 pensioner, owes gold | Covered by 70 | Covered by 20 | Yes (1.0% apart) |
| v6 paid twice a month | Covered by 400 a month; short 4,958 on 15 January | **Short 65,117** | **No** (255% of income apart) |
| v7 seasonal trader | Short 3,950 a month; cash runs out about 26 December | Short 21,483; gap on 10 January | Short yes, date no. Partly the test's fault: his onboarding record put the season a month late |
| v8 laid off, no income | Short 10,280; savings last to about end of March | Short 7,450; **no cash gap shown** | Short yes, run-out date no |

## 5. What went wrong, in order of harm to a real user

| # | What happens | Where it comes from |
|---|---|---|
| 1 | **Something said twice is counted twice.** A man who entered his wage at setup and mentioned it again in his message was planned on double his income, and shown money left over while actually short | Matching. After the review fix (decision D19) a record is updated only on an exact label match, so the same wage under a slightly different label became a second income. The first prototype overwrote; this one duplicates |
| 2 | **"45,000 a year" became 45,000 a month** in three of five runs for one person. Shortfall 65,117 against 25,450 | The model dropped "a year"; the engine treats a cost with no schedule as monthly; no check compares a schedule with the words |
| 3 | **Upcoming bills are loaded into this month.** A household whose month adds up, with one tight date in January, is told it is short by tens of thousands | A known cost due soon is paced over the months remaining; with one month left the whole bill lands in this month's required payments and the status becomes shortfall instead of a cash gap on a date |
| 4 | **With no income, the plan never shows the money running out.** The ledger pays each cost only as far as the plan funds it, so an unfunded cost never leaves cash; a certificate that cannot be broken today is counted as reserve | The dated ledger scales outflows by funding; no notion of a locked saving |
| 5 | **Egyptian number words are refused.** Every spoken amount in the Arabic voice note was rejected in every run, and several of those costs were then never asked about | The amount check has no Arabic number-word parser; the harness rule rejected red-flagged cards; the question list has no question for personal spending, transport or small bills once a description exists |
| 6 | **A flat-rate loan is valued at 0.6% a year instead of about 27%**, so it is not treated as costly | The engine derives the rate from balance and payments left instead of converting the quoted flat rate |
| 7 | **A debt backed by a trust receipt, payable once, is filed with known costs**, not with debts carrying legal exposure, and leaves the debt list | A one-off debt payment is converted to a known cost and loses its standing |
| 8 | **Yearly zakat was moved below lifestyle and given nothing** for one person, against the specification | A yearly commitment is turned into a known cost and loses its place among commitments to people |
| 9 | **The reserve target is understated** by leaving out the ongoing pace of yearly costs, which the specification includes (up to 120,000 for one person, part of it a genuine ambiguity) | Engine against its own specification |
| 10 | **Things the profile cannot hold:** seasonal income, a pay day that falls in a window, a certificate's maturity date, a card balance entered at setup, a card limit | The profile shape |

Seven of the 22 recalculation differences are the engine departing from its own written specification: items 7, 8 and 9 above and their knock-on effects. Item 6 is a place where the specification is silent, and the engine's choice gives a wrong plan. They were found by the independent calculator, not by the 10,148 checks in the prototype's own suite, which were all passing. Passing its own tests did not make it right.

## 6. Market accuracy

| Value | Product | Blind search | Difference |
|---|---|---|---|
| Dollar | 54.41 | 54.42 (central bank board mid) | 0.02% |
| Gold, 24 karat per gram | 6,365 | 6,613 | 3.75% low |
| Three-year certificate | 18.75% | 18.75% | none |
| Urban inflation | 12.7% | 12.7% | none |
| Liquid saving rate | missing | not found | missing in both |
| Dirham, riyal | missing | found, dated 12 November | missing in the product |

The gold difference moved one person's debt from 83,541 to 87,150 pounds and changed no verdict. The dirham rate used for the Dubai resident came from the blind search itself, so it proves nothing about the product.

Against real-life costs the comparison is thin, and that is itself a finding: the blind search could not find defensible current figures for Cairo, Alexandria or provincial rents, groceries for one or two people, car running costs or medication. Where it did (a family of four's food, a household's utilities), one test person's stated food spending was about a third of the lowest family figure found, as he was written to be, and another's was 29% below it. The product flagged neither. It has no plausibility check. The one calculator the product has, the metro fare, matched the blind search.

This supports decision D9 (ask the user; do not plan on averages) and also shows its cost: with no reference range, an implausibly low figure passes unchallenged.

## 7. Coverage against the brief

An Opus audit broke the brief into 276 checkable requirements. 183 met, 64 partly, 10 not met, 13 belong to the phase after approval, 6 could not be checked. **71.2% met; 96.1% met or partly.** The audit read the package shortly before the freeze (see the note at the top). Two of the things it marks down were closed by the freeze itself: the fixed prototype is now committed, and document 16 quotes the current test counts. Everything else in its list stands. Its own reading: the high figures come from the parts that ask for design content on paper; where the brief asks for proof (research read at source, legal certainty, process records) the verdicts are mostly "partly".

The gaps it ranks highest:

1. **One source of truth is deferred.** The staged approval (decision D16) puts the single profile in stage C behind a go or no-go. That is the first of the owner's three watched decisions, and the audit calls it the clearest case of drift.
2. **Specification and prototype disagree**, and the specification has no pseudocode and no ten-criterion comparison of methods, both of which the brief asked for by name.
3. **Four drafted documents (04, 09, 11, 14) contradict later decisions** in places; a banner says the decisions govern, which is a patch, not a reconciliation.
4. **The legal basis is unread**: the AI providers' terms, the text of Egyptian law, one Apple clause.
5. **Egyptian debt practice is unresearched**, yet it sets the order in which debts are paid when money is short.
6. The owner's testing report is still missing; the traceability matrix rests on inferred findings.
7. Named foundational research (Lusardi and Mitchell, OECD, the four books, CFP Board, NFCC) was recalled, not read.
8. **No "before" mockups**; the "after" screens exist only on the simulation page.
9. Left out without a stated reason: behavioural personas for personalisation, card order from user comprehension, category merging, insurance and protection.
10. No written process record (git state, worktrees, skills inventory).

Things the package added that nobody asked for, which the audit judged: the staged approval (partly justified, and it reshapes the owner's decision); ordinary QA defects listed in the traceability matrix (weakly); legal prerequisites tracked as work (yes); the savings-circle record, legal standing and observed evidence class (yes); a working engine and probes (yes).

The audit's one unresolved caveat, a changed test file under `src/`, was checked by the lead: no commit on this branch touches `src/` or `supabase/`.

## 8. The lead's reading for the approval decision

Nothing here was fixed; these are judgements for the owner.

1. **The owner's second watched decision holds.** The calculation is a documented engine with reproducible results and tests, and the model does not produce plan amounts. This test confirms it by measurement.
2. **The third largely held.** Plans report confirmed, stated and estimated money apart, no plan reached the top level, and the three plans that were furthest from the truth in the first runs were all labelled "a first sketch". The label was right; the numbers under it were not, and a first sketch that shows money left over to a household that is short can still mislead. In two repeat runs of one person a plan with a 25,450 shortfall, against a true surplus of 400, read "most of your money is in the picture".
3. **The first is where the package is weakest**, on two counts: it is staged late, and the write path that is supposed to make one profile trustworthy (matching what was said to what is known) is what produced the worst error in the test.
4. **The evidence supports the council's staging more strongly than the lead's original plan did.** Stage B, engine v3 over records users have already entered and can see, involves no model in the loop and is the part this test shows to be sound, once the seven deviations from the specification are corrected. The description and voice path is not ready and should not be scheduled until matching, schedule checking and number-word parsing pass a test like this one.
5. **This test design should become the acceptance test.** Independent people with a truth table and a counsellor's hand answer, fresh runs, an independent recalculation. The prototype's own suite passed while the plan was wrong for two of eight people.

## 9. Limits of this validation

- The extraction model was a Sonnet agent standing in for the production model. Absolute accuracy figures will differ with another model; the kinds of error should not.
- The people were played by model agents, not by people. Real users will be less consistent, not more.
- Eight people and 28 runs show what can go wrong, not how often it will.
- The card rule (reject every red flag) is stricter than a real user, who would probably read back and accept a correct amount. Under a lenient rule finding 5 shrinks and finding 1 does not.
- One person's onboarding record was built wrongly by the harness (the seasonal trader), which distorts his figures; this is the test's error, and it also shows the profile has no way to hold seasonal income.
- Real-life cost comparison was limited by what a live search could find in one session.
- The harness's own self-test and scratch runs (`runs/*/selftest`, `runs/*/scratch`) are in the folder; they are not results and no figure here uses them.

## 10. Where everything is

| File | Content |
|---|---|
| `simulation/validation/personas/` | The eight people as written |
| `simulation/validation/market-isolated.md` | The blind market search with sources |
| `simulation/validation/harness.mjs`, `README.md`, `EXTRACTOR.md`, `ANSWERER.md` | The harness and what testers were told |
| `simulation/validation/runs/` | Every run: extracted cards, decisions, questions, answers, final profile, plan |
| `simulation/validation/results/RUNS.md`, `drift.md`, `summary.md` | Run table and drift tables |
| `simulation/validation/results/ACCURACY.md` | Accuracy against truth and market, per run |
| `simulation/validation/results/RECALC.md` | The independent recalculation, quantity by quantity |
| `simulation/validation/results/DETERMINISM.md` | The determinism and model-use audit |
| `simulation/validation/coverage-audit.md` | The brief, requirement by requirement |
| `00-owner-brief.md` | The brief, unedited |
