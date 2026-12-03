# 14. Finding-to-solution traceability matrix

Status: proposal for owner approval, reconciled on 2026-12-01 with `DECISIONS.md` and documents 19, 20 and 21. Research and design only (DECISIONS S5): nothing here changes `src/`, a migration or the live onboarding or builder.

Decisions referred to (D41, 2026-12-03, supersedes the onboarding parts of D1, D7, D10, D12 and D16; see Part 5 note): S1-S9 (settled by the owner), D1-D21 (proposed by the lead and amended after review), D22-D33 (adopted by the owner on 2026-12-01) and D34-D40 (product choices and councils 3 and 4, and the credit-card ruling), all in `DECISIONS.md`. Engine sections are sections of `08-planning-engine.md` (written "08 §n"). Where a row below names a decision that a later decision amended, the later one governs (for example D18 by D26, D19 by D23).

## Part 1. Sources and honesty note

Four sources of findings, each row labelled with one (the fourth, `validation`, is described in Theme 15):

| Source | Ids | What it is | Count |
|---|---|---|---|
| `brief` | B01-B30 | Findings stated or implied in the owner's brief, written down in `audit/00-findings-from-brief.md` | 30 |
| `qa` | Q-P1-01 to Q-P1-12, Q-P2-01 to Q-P2-33, Q-P3-01 to Q-P3-07, Q-OQ-01 to Q-OQ-11 | The QA campaign of 2026-12-01 (`REPORT.md`, branch `claude/qa-test-suite-45min-2cd48d`, another session's paused work, read only). The report numbers only its section 2 rows (1-12). Its section 3 table (P2), section 4 (P3 and the reruns) and section 6 (owner questions) have no numbers, so I number them by order of appearance: Q-P2-nn is the nth row of section 3, Q-P3-nn the nth item of section 4 (the five listed items, then L2-1, S3-1, stale tests), Q-OQ-nn is question nn of section 6. Q-P1-nn is the report's section 2 row nn | 63 |
| `audit` | A-1 to A-5, E-1 to E-14 | A-n: the five structural problems in `audit/01-onboarding.md` section 1. E-n: structural findings in `audit/02-builder-engine-ai.md` section 13 | 19 |
| `validation` | V-01 to V-14 | Findings of the independent validation of 2026-12-01 (document 19, section 5, and `validation/results/`), each with the fix from document 21 section B and an acceptance criterion | 14 |

Honesty note.

- The owner's original testing report and screenshots were not available (DECISIONS O1). No row describes a screenshot. The `brief` rows are what the brief's wording implies, not what the owner saw on a screen.
- The audits were code reading only. Nothing was run. "Confirmed" in the column "Verified in code?" means the audit read the code and found the cause. It never means the app was run and the behaviour seen.
- `qa` rows keep the report's own claims. The report says its code-audit findings are "code-traced" and its L1, L2, L4, S1, S2, S3 findings were reproduced in a browser or against the API. This matrix only repeats that. Where the discovery audits re-read the code and agreed, the verdict is "confirmed"; otherwise "not re-verified".
- Verdict words: confirmed, partial, not reproduced, not re-verified.
- Severity (for the redesign): blocker = the redesign fails its purpose if this survives; major; minor. Rows outside the redesign scope get "n/a".
- Coverage words in "Proposed change": the decision or engine section that resolves it; "partly" = the design resolves one half and says nothing on the other; "not covered" = nothing in the proposed design resolves it (listed in Part 4).

Legend.

- Depends on (roadmap workstream): DM data model; EX extraction and memory; IA income and accounts; DT debts; EC expenses and categories; EN engine; MD market data; QO questionnaire and onboarding; BR builder and review; PM permissions; BU Buddgy.
- Test type, by the risk rule (deep technical = automated; UI-only = mockup approval and screenshot, no test): U unit; I integration; PW Playwright journey; N native device; M manual review (mockup approval, then screenshot); H the validation harness (document 19: independent people with a truth table and a counsellor's hand answer, fresh runs, an independent recalculation), which is the release gate for every stage (D33).

## Part 2. The matrix

Columns: Id (source) | Finding | Verified in code? | Root cause | Severity | Proposed change | Acceptance criterion | Depends on | Test.

### Theme 1. Single source of truth

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| A-1 (audit) | The journey writes almost nothing the builder or Buddgy can reason over | confirmed, audit 01 §1.1, §4 persistence map | Answers land in `profiles` columns, a jsonb and settings with no provenance or confirm time; only accounts and one salary become records | blocker | D1, D2, D7 | Given any answer given in onboarding, when the builder or Buddgy asks for it, then it is read from a record or `profile_facts` row that carries source and confirm time | DM, QO | I |
| E-3 (audit) | Records are created at plan build, lossily, and only when none exist; discarded drafts leave records | confirmed, audit 02 §13, studioEntities.ts:81,111,122,126-127; StudioPage.tsx:219-230 | Creation is tied to plan building, with a lossy mapping from answers | blocker | D2 (record on confirm, idempotent by natural key) | Given a debt with an interest rate confirmed in the builder, when the plan is discarded, then the debt record still exists with its rate and balance and is not duplicated on a second confirm | DM, DT | I |
| E-8 (audit) | Per-plan decisions are saved in `budgetProfile` and silently re-applied to the next plan | confirmed, audit 02 §13, toFacts.ts:30, studioPreview.ts:28, known.ts:6 | Plan choices live in the shared answer bag, not on a plan | major | D2 (plan = view plus accepted snapshot), D5 (paces chosen per scenario), D1 retires the bag | Given a user who chose "cut first: dining" in plan A, when plan B is created, then the choice is not applied and is asked or shown as a default to confirm | DM, BR | I |
| B01 (brief) | Salary asked in onboarding and again in the builder | partial, audit 02 §14: amount is shown as "confirm", but type, frequency and pay day are asked again (nodes.ts:21-30, known.ts:19) | Onboarding sets only amount and day; the builder's known-set has no frequency or payday | blocker | D2, D7 (one canonical income sheet, builder opens on what is known) | Given a salary entered in onboarding, when the builder opens, then no income amount, frequency or pay day question is shown and the income record has not changed | IA, QO | PW |
| Q-P1-05 (qa) | "It varies" is dropped once Salary is picked in the Studio | confirmed, audit 01 §3.4 and §8 (toFacts.ts:49 defaults to fixed) | Stability is a profile key the Studio overwrites, not a fact on the income | major | D1, D2; 08 §4 (variable income basis) | Given "it varies" in onboarding, when a plan is built, then the plan is sized on the slow month, not on full income | IA, EN | I |
| Q-P1-07 (qa) | Income corrected in the Studio is never stored; plan built on new number, measured on old | not re-verified (cited by audit 01 §6, audit 02 §13 E-3; studioEntities.ts:81) | Build-time record creation skips an existing source | major | D2 | Given income corrected in the builder, when the user confirms, then the income record holds the new amount and activation is not blocked | DM, IA | I |
| Q-P1-08 (qa) | Studio goal loses "already saved" and gets a later date | not re-verified (cited by audit 02 §14 B17; studioEntities.ts:126) | Lossy answer-to-record mapping | major | D2, 08 §4 (goal target, saved, pace) | Given a goal with 5,000 saved and a chosen date, when confirmed, then the goal record shows 5,000 saved and the chosen date | DM | U |
| Q-P2-13 (qa) | Studio debts and goals get no row in some states (cleared, owed-to-you, achieved, paused) | not re-verified (studioEntities.ts:111) | Same lossy build-time mapping | major | D2 | Given a debt that someone owes the user, when confirmed, then a record with direction "they owe me" exists | DM, DT | I |
| Q-P2-15 (qa) | A goal target changed in the Known sheet is ignored after "lower" or "extend" | not re-verified (toFacts.ts:193) | Answers and records can disagree; the answer bag wins | major | D3 (requests become typed changes to the user's own facts), D2 | Given a changed goal target, when the plan re-runs, then it uses the new target and shows the diff | DM, EN | I |
| Q-P2-16 (qa) | Earlier plan decisions are applied to a new plan that never asks them | confirmed via E-8 (audit 02 §13; studioPreview.ts:28) | See E-8 | major | D2, D5 | See E-8 | DM, BR | I |
| Q-P2-20 (qa) | A balance-0 debt is planned but never created, so the debt-free month comes too early | not re-verified (studioEntities.ts:112) | Record creation skipped for a zero-balance answer | minor | D2 (idempotent write by creditor and kind) | Given a debt with balance 0 and a monthly payment, when confirmed, then a record exists and the debt-free month counts it | DT | U |
| Q-P2-24 (qa) | Buddgy chat hand-off is dropped when the Studio is already open | not re-verified (BudgetPlanPage.tsx:130) | Hand-off is a transient payload, not shared state | minor | D7 (builder and Buddgy read the same facts; no payload) | Given the builder open, when the user opens Buddgy and returns, then what Buddgy learned appears in the checklist | BR, BU | PW |
| Q-OQ-07 (qa) | Leaving the Studio after "Build my budget" then returning shows the generic chooser, not the hand-off | not re-verified (question to owner) | Hand-off depends on a one-time device flag | minor | D7 (builder opens on the checklist of what Buddgy knows) | Given an unfinished builder, when the user returns, then the checklist of known and open items is shown | BR | PW |
| A-3 (audit) | Onboarding goals are mostly discarded; `see` and `budget` map to nothing; goals never become Goal records | confirmed, audit 01 §3.2, steps.ts:22-28 | Goals stored only as priorities in a jsonb | major | D2 (goal confirmed becomes a Goal record) | Given a goal picked in onboarding with a name and target, when onboarding ends, then a Goal record exists | DM | I |
| B17 (brief) | A goal the user mentions does not become a goal record | partial, audit 02 §14: created only if none exist, with saved and date wrong (studioEntities.ts:122-135) | See E-3 | major | D2 | Given a goal described in free text and accepted on the card, when the card is confirmed, then a goal record exists with target, saved and date | DM, EX | I |
| Q-OQ-02 (qa) | Goals picked in onboarding become priorities only; Goals page shows empty | not re-verified (question) | See A-3 | minor | D2 | Given a goal picked in onboarding, when the Goals page opens, then it is listed | DM | PW |

### Theme 2. Income and pay schedule

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| A-2 (audit) | Onboarding income is one monthly salary in base currency: no frequency, receiving account, currency, second source | confirmed, audit 01 §3.4, StepIncome.tsx:47-50,118 | The journey uses a thin form, not the full income sheet | major | D7 (one canonical income sheet used by onboarding, builder and Add Income) | Given onboarding, when income is entered, then the same sheet as Add Income is used and offers frequency, currency, receiving account and several sources | IA, QO | PW |
| B02 (brief) | Weekly and biweekly income gets a day-of-month grid; dates not editable with the app's pickers | confirmed (not in onboarding), audit 01 §6, PaydayFormBody.tsx:157-162, paydaySchedule.ts:57-70 | Pay schedule is stored as days of the month; no weekday or "every 14 days" anchor | major | D7; 08 §6 (weekly and two-weekly from an anchor date) | Given weekly pay, when income is added, then a weekday is asked; given pay every 14 days, then an anchor date is asked with the app's date picker | IA, EN | PW |
| E-4 (audit) | Engine takes a single income number, single currency, monthly only | confirmed, audit 02 §13, factsFromStore.ts:163, facts.ts:7-13 | Facts collapse income to one monthly figure | blocker | 08 §3-4 (integer minor units, per-source pay dates), 08 §6 | Given weekly income in USD and monthly income in EGP, when the plan builds, then both enter the ledger on their own dates and currencies | EN, IA | U |
| Q-P2-01 (qa) | Flow's setup card and Paydays disagree on the next payday (no weekend rule in onboarding) | confirmed, audit 01 §3.4 (payday.ts has no weekend rule) | Two payday calculations | minor | 08 §6 replaces `dailyAllowance`; weekend rule is not in 08 (open point 4) | Given a payday on a weekend, when two screens show it, then they show the same date | IA, EN | U |
| Q-P2-03 (qa) | "No regular income" after saving a salary keeps the salary everywhere | confirmed, audit 01 §3.4 and §8 (StepIncome.tsx:62) | The flag and the record are independent | major | D7 (one income sheet; "nothing here" is a state of the record set) | Given a saved salary, when the user declares no regular income, then the user is asked what to do with the salary and no page shows it as income | IA | I |
| Q-P2-04 (qa) | A no-income user can never finish setup | confirmed, audit 01 §3.4 and §8 (useSetupProgress.ts:53) | Setup requires a recurring source | minor | D8, 08 §8 (checklist state "nothing here") | Given a user with no income, when the checklist shows, then income is "nothing here" and setup can finish | QO | U |
| Q-P2-05 (qa) | Typing "5,000" in the income amount gives 5 | confirmed, audit 01 §3.4 (parseFloat, StepIncome.tsx:42) | A bare `parseFloat` on a localised string | minor | D7 (shared amount field) partly; the parser fix itself is an ordinary bug | Given "5,000" or "٥٬٠٠٠" typed, when saved, then the amount is 5000 | IA | U |
| Q-P2-09 (qa) | Flow's first per-day card ignores weekly, biweekly and irregular paydays | not re-verified (FlowSetupState.tsx:35) | Same single-payday shortcut | minor | 08 §6 (dated ledger replaces balance divided by days to payday) | Given weekly pay, when the first per-day figure shows, then it counts days to the next weekly pay | EN | U |
| Q-OQ-03 (qa) | No-income user's Budget card says "Income 18,392" (the spending basis) | not re-verified (question) | One label for two meanings | minor | partly D8, 08 §5 (income basis and free money shown apart); label wording not specified | Given no income, when the budget card shows, then it does not call spending money "income" | BR | M |
| Q-OQ-08 (qa) | "It varies" is stored but Paydays shows no sign | not re-verified (question) | The variable flag is not on the income | minor | partly 08 §4; the Paydays display is not specified | Given variable income, when Paydays opens, then it says the amount varies and which month the plan uses | IA | M |

### Theme 3. Accounts and cards

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B04 (brief) | Not obvious that several accounts can be added | confirmed as UX only, audit 01 §6, StepAccounts.tsx:83-100 | The sheet closes after each save, no "Add another" or count | minor | D7 ("accounts and cards together" step) | Given one account added, when the step is shown, then "Add another account" and the running count are visible | QO, IA | M |
| B05 (brief) | Cards cannot be added in the same step; account-to-card link unclear | confirmed, audit 01 §6, AddAccountSheet.tsx (`canCard` false), kinds.ts:10 | The card section needs props the journey does not pass | major | D7 | Given a bank account added, when the user adds a card, then it is stored with the account as parent in the same step | IA, QO | PW |

### Theme 4. Currencies and units

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B03 (brief) | Income, receiving-account and planning currency not kept apart; prefilled currency not clearly editable | confirmed, audit 01 §6, StepIncome.tsx:48,118, StepAbout.tsx:74-82 | Income is fixed to base; no receiving account asked | major | D7 (planning currency set first; income sheet has currency and receiving account) | Given USD income into an EGP account with an EGP plan, when entered, then three currencies are shown as three fields and each is editable | IA, QO | PW |
| A-5 (audit) | Base-currency choice bypasses the app's currency-switch logic, so system Cash keeps EGP | confirmed, audit 01 §1.5, StepAbout.tsx:38-42 vs useBaseCurrencySwitch.ts | Two code paths set the base currency | major | partly D7 (planning currency one setter); fix also stays on QA plan | Given a USD user, when onboarding ends, then Cash is in USD | DM, QO | U |
| Q-P1-02 (qa) | System Cash is EGP for non-Egypt users; cash typed in onboarding counts in EGP | confirmed, audit 01 §3.1 and §8; QA reproduced it in a browser (L1, Other plus USD user) | See A-5 | major | partly D7; same fix as A-5 | See A-5 | DM | U |
| Q-P1-11 (qa) | Adjust-by-text writes main-currency amounts into lines kept in another currency | not re-verified (AdjustSheet.tsx:68) | Edit path does not carry the line's original currency | major | D3 (typed changes to facts), 08 §3 (original value always kept beside converted) | Given a line in USD, when the user types "make it 300", then 300 is read as USD and the original is kept | EN, BR | U |
| E-10 (audit) | Silent currency fallbacks: hard-coded rates, raw amount returned, plan rows with no rate count 0 | confirmed, audit 02 §13, currency.ts:11-17,136-141; budgetPlans.ts:48 | Conversion never fails | major | 08 §3 (no rate: left out and reported); D9 (snapshot id on the plan) | Given no rate for a currency, when a plan builds, then that amount is left out and listed as missing, never added at face value | MD, EN | U |
| Q-P2-12 (qa) | Subscription catalogue ignores the onboarding country (UAE and Saudi users get Egyptian plans in EGP) | not re-verified (subscriptionCatalog.ts:78) | Catalogue region hard-wired | minor | not covered (D9 and S7 state the principle, not the catalogue) | Given a UAE user, when the subscription catalogue opens, then plans are in AED for the UAE | MD | I |

### Theme 5. Free text, voice and understanding

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B08 (brief) | "Tell Buddgy about yourself" is mandatory | confirmed, audit 01 §6, OpenerStep.tsx:31,106-115 | Continue needs minimum text; skip only after a failure | blocker | S6, D7 (talk, type or tap; the free-text step is optional) | Given the builder, when the user taps "Skip, I will answer questions", then the builder continues without any text | QO, BR | PW |
| B09 (brief) | Free text is cut to a few answers; debts, balances, subscriptions, goals, car, household discarded | confirmed, audit 02 §14, situationAi.ts:14-63 | Extraction targets 50 fixed answer ids | blocker | D1, H3 (typed candidate facts matched to records, confirmed as cards) | Given "I owe my brother 20,000 and pay Netflix", when the cards show, then a family debt and a subscription each appear as a card | EX, DM | I |
| B10 (brief) | User cannot see, edit or reject what was understood; original text disappears | partial, audit 02 §14: edit screen exists, text cleared, no reject-all, profile written before confirm (OpenerStep.tsx:64; StudioPage.tsx:121) | Text is not kept; writes precede confirmation | blocker | D1 (`profile_utterances` keeps original words), D2, S6 | Given a described situation, when the cards show, then each can be edited or rejected, the original words stay viewable, and nothing is written until confirmed | EX, DM | PW |
| B11 (brief) | Voice is not a first-class input | confirmed, audit 02 §14 (no mic in OpenerStep) | Voice exists only in expense capture and chat | major | D7 (how the user wants to tell us: talk, type, tap), D10 (voice sent to AI is a separate consent) | Given the free-text step, when the user taps the mic, then the speech is transcribed, shown, and processed like typed text | EX, PM | N |
| E-7 (audit) | Opener loses information: 50 ids, holdings extracted then ignored, text not retained, profile written before confirm | confirmed, audit 02 §13, situationAi.ts:14-20, StudioPage.tsx:121 | See B09, B10 | blocker | D1, D2, D3 (every extracted amount must be readable in the quoted words or flagged, 08 §11 inv. 13) | Given a stated amount not present in the quoted words, when the card shows, then it says "please check" | EX | U |

### Theme 6. Questionnaire logic

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B12 (brief) | "I own my home" leads to an irrelevant mortgage question | not reproduced, audit 02 §14: studio asks "Do you still pay a mortgage?" with paid-off option (nodes.ts:34,39-41) | Possibly another surface (see notes) | minor | D7; document 07 question rules | Given "I own my home", when the next question shows, then it asks "paid off or still paying?" and mortgage fields only if still paying | QO | PW |
| B13 (brief) | No "partner does not work"; no household allowance (masroof) or family support | partial, audit 02 §14: `no_income`, `shares`, `supportsOthers` exist but only `shares` changes sizing (toFacts.ts:61) | Household is a flat answer, not facts that reach the plan | major | D1 (household facts), H5; 08 §4 | Given "partner does not work" and a masroof of 3,000, when the plan builds, then both appear as household facts and the allowance is funded | DM, QO | I |
| B14 (brief) | Car owners are not asked separately about fuel, servicing, insurance, licence, instalments | confirmed, audit 02 §14, nodes.ts:58-61,127; benchmarks.ts:190 | One Transport figure | major | D11 (car lines under a Transport group), D7 | Given a car owner, when the car questions show, then fuel, servicing, insurance, licence and instalment are separate lines | QO, EC | PW |
| B15 (brief) | Several debts cannot be entered one by one; family, friend and gold debts unsupported | confirmed, audit 02 §14, toFacts.ts:167-189, studioEntities.ts:111-119 | One balance and payment per debt kind | major | D1, D2; 08 §4 (standing, informal, gold in mg with purity) | Given three debts including 50 g of 21k gold owed to a relative, when entered, then three records exist and the gold keeps grams and purity | DT, DM | I |
| B16 (brief) | Subscriptions left out of the journey | confirmed, audit 01 §6 and audit 02 §14 (derive.ts:57, nodes.ts:57) | No subscription question | major | D1, D7 (subscriptions are records) | Given the builder, when the user reaches bills, then subscriptions are asked and become subscription records | QO, EC | PW |
| Q-P2-14 (qa) | With tracked debts, "Anything else you owe? No" still forces "What else do you owe?" | not re-verified (flow.ts:26) | Question asked regardless of answer | minor | D7, 08 §9 (a question exists only while the answer is missing) | Given "No" to more debts, when the flow continues, then it moves on | QO | U |

### Theme 7. Navigation and resume

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B19 (brief) | Cannot go back to earlier questions or the free text; answers lost | partial, audit 01 §6, StudioPage.tsx:86,293,353 | Back trail is in memory; opener cannot reopen once done | major | partly D2 (confirmed facts persist so nothing is lost); back and reopen behaviour not covered | Given the user went back to the free text, when they edit it, then new cards appear and confirmed facts remain | BR, QO | PW |
| B20 (brief) | Device back abandons the journey silently; no save or resume | partial, audit 01 §6, OnboardingJourney.tsx:53-61, useBudgetTakeover.ts:58-70 | One back guard; leaving writes `skippedAt` with no dialog | major | partly D2 (nothing lost); back and resume contract not covered | Given the device back button at the first step, when pressed, then a "leave or stay" choice shows and progress is kept | QO | N |
| A-4 (audit) | Navigation and consent are loose: header Skip abandons everything; leave dialog copy never shown; two buttons do the same | confirmed, audit 01 §1.4, OnboardingJourney.tsx:64, StepAutomate.tsx:66,101-102 | No navigation contract | major | partly D10 (consent); navigation not covered | Given Skip pressed, when the screen responds, then it asks to confirm and says what is kept | QO | PW |
| Q-P2-06 (qa) | Android back or iOS swipe skips past an open sheet or reveal | confirmed by structure, audit 01 §4 and §8 (OnboardingJourney.tsx:53) | Reveal is not a registered step | major | not covered | Given an open sheet, when back is pressed, then only the sheet closes | QO | N |
| Q-P2-07 (qa) | Double tap on Continue can skip a step or end onboarding with no income | partial, by structure, audit 01 §4 (plausible; needs a device) | `next()` not idempotent (JourneyFrame.tsx:50) | minor | not covered | Given two quick taps on Continue, when the screen settles, then exactly one step advanced | QO | N |
| Q-OQ-01 (qa) | Users who added accounts "later" still see "Continue setup" on Flow | not re-verified (question) | Setup progress counts only what exists | minor | D8 (a checklist row can be "a question left"), D7 | Given accounts postponed, when Flow shows, then the checklist names accounts as open, not as "Continue setup" | QO | M |
| Q-OQ-06 (qa) | In Arabic, Flow's setup checklist and the resume card share one label | not re-verified (question, L2-Q2) | Same copy key | minor | partly D7; wording not specified | Given Arabic, when both appear, then the labels differ | QO | M |

### Theme 8. Permissions

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B06 (brief) | SMS step easy to overlook; two buttons do the same; consent assumed; no explicit "Later" | partial, audit 01 §6: duplicate calls to action confirmed; consent not assumed; Android denial silent (StepAutomate.tsx:66,101-102,140) | One screen, two cards, shared "Not now" | major | D10 (SMS reading consent separate; Android prominent disclosure; permissions asked in context) | Given the SMS step, when shown, then it has one "Turn on" and one "Later", neither is preselected, and "Later" leaves reminders untouched | PM | N |
| B07 (brief) | Payday and bill reminders not offered as separate, explained choices | confirmed, audit 01 §3.5 | One generic reminder card | major | D10 (payday and bill reminders separate switches, asked after value shown) | Given the notification step, when shown, then payday reminders and bill reminders are two switches with a sentence each | PM | N |
| Q-P2-08 (qa) | Android SMS denial gives no feedback; after a permanent deny "Turn on" does nothing | confirmed by structure, audit 01 §3.5 and §8 (StepAutomate.tsx:42,140) | Error passed only to the iOS guide | major | partly D10; denial feedback not specified | Given SMS permission denied, when the sheet closes, then a message says it is off and how to turn it on in settings | PM | N |

### Theme 9. Engine and calculation

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| E-1 (audit) | The model can change amounts (plus or minus 25% in `build`; any unlocked line in `adjust`) | confirmed, audit 02 §13, budgetAi.ts:8,135; ops.ts:56-59 | AI refinement sits after the engine | blocker | D3 (25% nudge removed; requests become typed changes, engine re-runs, user sees diff), S2 | Given any model response, when a plan is built, then no plan amount is taken from model output; an amount appears only from the engine | EN, EX | U |
| B28 (brief) | Budget amounts produced or altered by the model | confirmed (bounded), audit 02 §14 | See E-1 | blocker | D3, 08 §1 (pure function, no model call) | Given the same profile, snapshot, policy, date and scenario, when the engine runs twice, then the plan and its hash are identical | EN | U |
| B22 (brief) | Plan proposes less than an actual bill the user gave | not reproduced as stated, audit 02 §14 (`fixedLines` uses the bill amount; `isFlexible` blocks model edits); reproducible by other paths (notes) | Several side paths cut or drop a bill | blocker | D4, 08 §11 invariant 4 (a confirmed fixed bill is never cut unless shortfall), D3 | Given a confirmed 1,200 rent bill, when any plan is built, then the rent line is at least 1,200 unless the plan is flagged shortfall | EN | U |
| B18 (brief) | With no savings the user is given or asked an arbitrary savings percentage | confirmed for intent `save`, audit 02 §14, nodes.ts:96-98; toFacts.ts:11,142-144 | `saveTarget` question and fixed shares | blocker | D5 (three scenarios; question removed), S4, 08 §5 | Given a user with no savings, when the plan builds, then no percentage question is asked and the three scenarios show dates | EN, QO | I |
| E-5 (audit) | Debt realism: no interest on tracked debts, loans without schedule give 0, gold debts vanish with no price, snowball only | confirmed, audit 02 §13, liveLinks.ts:145-150, calculations.ts:977-979, debtPayoff.ts:11-14 | Debt facts lack rate and schedule | major | 08 §4, §7 (debts outlook, both orders, never-clears flag); 08 §3 for gold | Given a debt whose payment is below its monthly interest, when the outlook shows, then it says the debt never clears | DT, EN | U |
| E-14 (audit) | "Smallest balance first" sentence shown even for avalanche or costly-APR targets | confirmed, audit 02 §13, engine.ts:676 | Hard-coded sentence | minor | 08 §7 (both orders side by side with money cost) | Given avalanche chosen, when the explanation shows, then it names highest rate first | EN | U |
| Q-P1-12 (qa) | Health is budgeted twice for users with Health history (ENG-09) | not re-verified (engine.ts:241) | Tracked spend and estimate both counted | major | D4 plus a new invariant proposed in open point 7 | Given tracked Health spending, when a plan builds, then Health appears once | EN | U |
| Q-P2-17 (qa) | Fixed costs 1 below income drop every essential and show a balanced plan (ENG-23 cliff) | not re-verified; audit 02 §12 saw the cliff as reported (engine.ts:239) | `minimum` rule with a threshold | major | D6, 08 §5 (ladder, shortfall mode), 08 §11 invariant 3 | Given fixed costs of income minus 1, when the plan builds, then essentials are funded in rank order and free money is exactly the remainder | EN | U |
| Q-P2-18 (qa) | Partner share applies to typed utilities but not the benchmark utilities line | not re-verified (engine.ts:121) | Share applied per line, not per household | minor | partly D4 and 08 §4; shared-cost share is not specified (open point 9) | Given a partner who pays half of utilities, when the plan builds, then the line is half whether typed or estimated | EN | U |
| Q-OQ-04 (qa) | Flow shows two per-day figures (budget pace and balance to payday) | not re-verified (question) | Two calculations | minor | 08 §6 (one daily amount per period, with the hold-for-bills amount) | Given Flow, when it shows the daily figure, then there is one and it accounts for bills due before payday | EN | U |
| Q-OQ-05 (qa) | An onboarding hand-off plan at 274% of income builds without a stop | not re-verified (question S2-Q1) | No shortfall stop | major | D6 (shortfall is a mode), 08 §5 | Given rent above income, when the plan builds, then mode is shortfall, needs are funded first, the money left is shown undistributed until the user ranks what is owed (D26, K3), the first unpayable payment is named once they have, and no balanced plan shows | EN, BR | U |

### Theme 10. Review and explanation

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B21 (brief) | Review shows numbers with no explanation of origin or what the plan achieves | partial, audit 02 §14: per-line reason exists only in a line sheet; plan reasons never rendered (LineSheet.tsx:172-178) | See E-2 | blocker | D8, 08 §7-8 (outlooks, estimates with source and date), D4 trace | Given the review page, when a line is tapped, then its source (bill, user figure or estimate with source and date) and the rule that set it show | BR, EN | PW |
| E-2 (audit) | Plan reasons and risks are generated, stored and never shown; a model refinement can replace the engine's risks | confirmed, audit 02 §13, engine.ts:593-635; budgetAi.ts:146-147 | No component renders them; model overwrites | major | D4 (trace output), D8; model only explains from the plan's own trace (08 §1) | Given a plan with a deficit warning, when the review opens, then the warning is visible and cannot be overwritten by model text | EN, BR | PW |
| B24 (brief) | Next action after review unclear: no accept, edit, discuss or alternative scenario | partial, audit 02 §14, PlanFlow.tsx:245-259, reviewState.ts:56 | One sticky button that flips meaning | major | D5 (three scenarios, user picks paces), D3 (adjust shows a diff) | Given the review, when shown, then Accept, Edit, Ask Buddgy and Compare scenarios are all visible and Accept is disabled only with a stated reason | BR | M |
| E-9 (audit) | Benchmarks, line names and rationales are English in the Arabic UI | confirmed, audit 02 §13, engine.ts:54-63,593+ | Engine produces sentences | major | 08 §12 (output as code plus parameters, translated by a copy table) | Given Arabic, when a plan shows, then every line name and reason is Arabic | EN, BR | U |
| Q-P3-01 (qa) | In Arabic, "Dining out", "Fun", "Safety net", "Buffer" stay English; Cash named "Cash" | not re-verified (L2-1; ar.ts near line 887) | See E-9 | minor | 08 §12, D11 (category names in a library with translations) | See E-9 | EC | U |

### Theme 11. Categories and manual mode

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B23 (brief) | No real category and subcategory breakdown | confirmed, audit 02 §14, engine.ts:114-128,54-63 | One Utilities line, one Transport line; flat enum | major | D11 (11 groups, about 40 categories) | Given a plan, when opened, then internet, mobile, electricity, gas, water, groceries, eating out, fuel and maintenance are separate lines under their groups | EC, BR | PW |
| B25 (brief) | Category creation is a name and icon; no default library | confirmed, audit 02 §14, AddLineSheet.tsx:38-49 | Closed flat set; no suggestions | major | D11 (custom allowed but must pick a parent group) | Given a custom category, when saved, then it requires a parent group and appears under it | EC | PW |
| B26 (brief) | Manual mode gives no guidance (no suggestions, benchmarks, totals, feasibility) | confirmed, audit 02 §14, PlanFlow.tsx:136-153,203-209 | Blank or "use my data" only | major | D14 (manual building uses the same engine, library and warnings), D11 (suggested categories), D8 (feasibility apart), D22 (a shared range only to flag a figure that looks wrong); screen content in document 12 §3 | Given manual mode, when a line is added, then suggestions, a running total and a feasibility line show | EC, BR | M |
| E-13 (audit) | Custom or AI lines have no ledger mapping; category set closed and flat | confirmed, audit 02 §13, AddLineSheet.tsx:92; lineSpend.ts:98-104 | No mapping between plan lines and the 22 ledger categories | major | D11 (map onto the 22 existing categories; default treatment per category) | Given a custom category mapped to a parent group, when expenses are logged, then they count against its plan line | EC, DM | I |
| Q-P2-21 (qa) | Remittance spending never reaches the Family line or bill | not re-verified (engine.ts:61) | Category mapping gap | minor | D11 | Given a remittance, when the month is measured, then it counts under Family | EC | U |
| Q-P2-02 (qa) | A plan built by hand with no income can never be activated (ENG-21 covered only the Studio) | not re-verified (PlanFlow.tsx:149) | Activation rule not shared by both paths | major | D13 (a plan can be accepted at any readiness level and in shortfall, labelled as what it is; a hand-built plan with no income is a stabilising plan) | Given a hand-built plan with no income, when the user activates it, then either it activates as spending-only or the reason is shown | BR | I |

### Theme 12. Memory and Buddgy

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B27 (brief) | What the user told the builder is not available to Buddgy later | confirmed (mostly), audit 02 §14, context.ts:95-130; buddgyMemory.ts:54 | Builder answers live in a bag only the voice path reads | blocker | D1 (profile facts read by Buddgy), D10 (long-term memory consent) | Given a fact confirmed in the builder, when the user asks Buddgy about it in a new chat, then Buddgy answers from the profile | BU, DM | I |
| E-11 (audit) | Buddgy chat cannot read most builder answers | confirmed, audit 02 §13 | See B27 | blocker | D1 | See B27 | BU, DM | I |

### Theme 13. Plan quality

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| B29 (brief) | Estimates shown without source, date or "estimate" label; not localised by city, household or lifestyle | partial, audit 02 §14: "estimated" flag exists, no source, date or city (LineSheet.tsx:177) | Country-level benchmarks, unversioned | blocker | D22 (three levels), D31 (immutable snapshots, snapshot id on the plan), S8, 08 §8 | Given an estimated line, when viewed, then it shows "estimate", source and date; given a user's own bill lower than an estimate, then the bill is used | MD, BR | I |
| B30 (brief) | Plan quality not reported honestly: no split of confirmed, estimated, missing | confirmed, audit 02 §14, flow.ts:144-152 | A stake-weighted progress percent | blocker | D8, S3, 08 §8 (checklist, money by evidence, market-data age, feasibility apart, level) | Given any plan, when the readiness view opens, then confirmed, estimated, missing and price dates are shown and no single score appears | EN, BR | U |
| E-6 (audit) | Benchmarks are unversioned, undated, mostly unsourced, country-only; fall back to share-of-income ratios | confirmed, audit 02 §13, benchmarks.ts:8,49-64 | Hard-coded tables | major | D22 (three levels: global values by snapshot, a shared range only to flag a figure that looks wrong and only when verified, the person's own figure always winning), D29 (tariffs held, not plan inputs), D32 (slow values by approval only) | Given a cost table, when used, then it carries version, source and review date, and a missing table yields a question, not a ratio | MD | I |

### Theme 14. Data integrity bugs and other ordinary defects (QA fix plan; not part of this redesign)

All rows here: severity n/a for the redesign; "Proposed change" is "out of scope: stays on the QA fix plan" unless stated. Verified: "not re-verified" (the QA report's own claim) unless stated. Test types are for the QA fix plan.

| Id | Finding | Verified in code? | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| Q-P1-01 (qa) | Two-step sign-in bypass: a password-only session can mark itself verified and switch two-step off | not re-verified (two-factor/route.ts:37) | Missing session check | n/a | out of scope; PR #125 covers the screen, the route fix stays on QA plan | Given a password-only session, when it posts to the two-factor route, then it is refused | PM | I |
| Q-P1-03 (qa) | After a failed first pull nothing the user enters is uploaded | not re-verified (SupabaseFinanceSync.ts:403) | Sync baseline | n/a | out of scope (sync) | Given a failed first pull, when the user adds data, then it uploads after the next successful pull | DM | I |
| Q-P1-04 (qa) | `stampEdits` re-stamps pulled rows so server pocket moves are ignored | not re-verified (SupabaseFinanceSync.ts:557) | Sync stamping | n/a | out of scope (sync) | Given a server-side pocket move, when the device pulls, then the balance updates | DM | I |
| Q-P1-06 (qa) | New user told "Salary is N days late" for a payday before the account existed | not re-verified (incomeOccurrences.ts:170) | Occurrence logic ignores account start | n/a | out of scope | Given a new account, when Paydays opens, then no payday before sign-up is late | IA | U |
| Q-P1-09 (qa) | Studio path skips the plan limit; the third plan never reaches the server | not re-verified (BudgetPlanPage.tsx:163) | Entitlement check in one path | n/a | out of scope; retest on the new builder | Given the plan limit, when a third plan is made, then it is refused with a reason | BR | I |
| Q-P1-10 (qa) | Plan-limit trigger blocks every edit above the limit | not re-verified (migration 0298:283) | Trigger runs on every upsert | n/a | out of scope (migration) | Given a user above the limit, when editing a plan, then the edit saves | DM | I |
| Q-P2-10 (qa) | Focus drops to the page body after every Continue | not re-verified (StudioPage.tsx:460) | No focus management | n/a | out of scope; carry as a rule for new screens (Part 4) | Given Continue pressed, when the next step shows, then focus is on its heading | QO | M |
| Q-P2-11 (qa) | Joining after this month's payday shows it late, then missed, and counts it in expected income | not re-verified (incomeOccurrences.ts:170) | See Q-P1-06 | n/a | out of scope | See Q-P1-06 | IA | U |
| Q-P2-19 (qa) | Two devices switching plan in one cycle: second activation parked forever | not re-verified (activations.ts:66) | Activation conflict rule | n/a | out of scope | Given two devices, when both activate, then the later one wins | DM | I |
| Q-P2-22 (qa) | Month close runs for a cycle the active plan never governed | not re-verified (useMonthClose.ts:56) | Close logic | n/a | out of scope | Given a plan activated mid-month, when the month closes, then earlier cycles are not closed against it | BR | U |
| Q-P2-23 (qa) | Days left off by one (30 on Dec 1, Flow says 31); 0 a day on the last day | not re-verified (monthSummary.ts:29) | Day counting | n/a | out of scope (08 §6 sets the new daily rule) | Given Dec 1, when days left show, then 31 | BR | U |
| Q-P2-25 (qa) | "Ask Buddgy" in the plans sheet edits the active plan, not the selected one | not re-verified (BudgetPlanPage.tsx:317) | Wrong plan id | n/a | out of scope; retest under D3 | Given plan B selected, when Ask Buddgy edits, then plan B changes | BR | I |
| Q-P2-26 (qa) | Month stats cache freezes days left and daily budget | not re-verified (monthlyStatsShared.ts:17) | Memo key | n/a | out of scope | Given midnight passes, when stats show, then they update | BR | U |
| Q-P2-27 (qa) | Net worth converts debts 1:1 when a rate is missing, accounts fail closed | not re-verified (calculations.ts:981) | Fallback | n/a | out of scope (08 §3 states the principle for the plan only) | Given no rate for a debt, when net worth shows, then the debt is reported, not converted 1:1 | MD | U |
| Q-P2-28 (qa) | Server plan resolver ignores the store grace period | not re-verified (entitlements/server.ts:21) | Entitlements | n/a | out of scope | Given a past-due subscriber inside grace, when resolved, then Pro stays | PM | I |
| Q-P2-29 (qa) | Forged tool-hop request bypasses AI credit caps | not re-verified (migration 0338:144) | Security | n/a | out of scope | Given a forged request, when sent, then it is refused | PM | I |
| Q-P2-30 (qa) | `/api/ai` charges a failed call the full max output tokens | not re-verified (api/ai/route.ts:181) | Billing | n/a | out of scope | Given a failed call, when charged, then only used tokens count | PM | I |
| Q-P2-31 (qa) | Failed delta pull after a flush moves the baseline; edit in debounce never sent | not re-verified (SupabaseFinanceSync.ts:545) | Sync | n/a | out of scope (sync) | Given a failed pull, when an edit is pending, then it is sent | DM | I |
| Q-P2-32 (qa) | App stayed on "Loading..." for 60 s after a profile change (seen once) | not re-verified (stu-1-intents I3) | Unknown | n/a | out of scope | Given a server profile change, when reloaded, then the app loads in normal time | DM | PW |
| Q-P2-33 (qa) | Email 2-step code was a pop-up over the app (owner report, Android) | not re-verified; marked fixed in PR #125 | Sign-in gate | n/a | out of scope; already fixed, awaits merge and native build | Given sign-in, when a code is needed, then a full screen blocks the app | PM | N |
| Q-P3-02 (qa) | "0 days to payday" on payday | not re-verified (report section 4, unverified list) | Day count | n/a | out of scope | Given payday today, when shown, then copy says today | IA | M |
| Q-P3-03 (qa) | Buddgy orb covers content at 390 px | not re-verified | Layout | n/a | out of scope | Given 390 px, when any page shows, then the orb hides no control | BU | M |
| Q-P3-04 (qa) | An emoji-only name shows blank | not re-verified | Name rendering | n/a | out of scope | Given an emoji-only name, when shown, then it renders | QO | U |
| Q-P3-05 (qa) | SMS calls to action appear on the web | not re-verified | Platform gating | n/a | out of scope (related to B06, D10) | Given web, when onboarding shows, then no SMS call to action | PM | M |
| Q-P3-06 (qa) | `deposit_to_savings_v2` with 1e20 says "must be positive" not "too large" | not re-verified (S3-1) | Error wording | n/a | out of scope | Given 1e20, when posted, then "too large" | DM | U |
| Q-P3-07 (qa) | Stale tests (`nan-probe.mjs`, `money-rpc.mjs`) | not re-verified | Test debt | n/a | out of scope | Given the suites, when run, then they match the schema | DM | U |
| Q-OQ-09 (qa) | Local store keeps a `pm_default_cash` row next to the server's Cash | not re-verified (question) | Local seed | n/a | out of scope (check against D1 data model once approved) | Given a user, when stores are compared, then one Cash exists | DM | I |
| Q-OQ-10 (qa) | Insights copy is Egyptian colloquial; the rest is formal Arabic | not re-verified (question) | Copy | n/a | out of scope | Given Arabic, when Insights shows, then register matches the app | BR | M |
| Q-OQ-11 (qa) | `POST /api/feedback` answers 503 on dev (no `LINEAR_API_KEY`) | not re-verified (question) | Config | n/a | out of scope | Given dev, when feedback is sent, then it is accepted or refused with a clear message | PM | I |
| E-12 (audit) | Stale docs: CLAUDE_CONTEXT lists a deleted stress test; `INTENT_PRIORITIES` appears unused | confirmed, audit 02 §13, docs/ARCHIVED_FEATURES.md:12 | Docs drift | n/a | not covered (housekeeping) | Given the docs, when read, then they match the code | BR | M |

### Theme 15. Validation findings (document 19, section 5; owner's adoption, document 21)

Source `validation`. Ids V-01 to V-14. "Verified" means reproduced by the independent recalculation or the harness runs (document 19), not by the code audits. The "B" numbers are the fixes in document 21 section B. Persona ids (v1 to v8) are under `simulation/validation/personas/`. Severity is the editor's: V-01 to V-04 are the four failures that produced a wrong verdict for a person (document 19 section 4).

| Id | Finding | Verified | Root cause | Sev | Proposed change | Acceptance criterion | Depends | Test |
|---|---|---|---|---|---|---|---|---|
| V-01 | Something said twice is counted twice: a wage entered at setup and mentioned again was planned as double income; the plan showed 2,372 left over for a man who is short 1,668 (v3) | Harness, 5 runs; document 19 §5 item 1 | Matching updated only on an exact label; a slightly different label became a second income | blocker | B (A2) and D23: a possible match (same kind and a similar label or amount) produces a "same as this one?" card; 08 §13.2; duplicate-free writing is stage A and stage B's exit gate | Given a wage held under one label and mentioned again under another, when the cards are confirmed, then one income record exists and v3's plan reports a shortfall, not money left over; over real tester records, no income is counted twice | EX, DM, IA | I, H (v3), run over real records |
| V-02 | "45,000 a year" became 45,000 a month in 3 of 5 runs; shortfall 65,117 against 25,450 (v6) | Harness; §5 item 2 | The model dropped "a year"; a cost with no schedule is treated as monthly; no check compares the quote's schedule word with the stored schedule | blocker | B5: never assume monthly, ask the schedule; a schedule word in the quote (a year, a month, a week, Arabic equivalents) must agree with the stored schedule or the card is flagged; 08 §4; document 10 validators | Given the words "45,000 a year", when extraction returns a monthly schedule or none, then the card is flagged or asks; a cost with no schedule is never planned as monthly; v6's plan never shows 65,117 | EX, EN | U, H (v6) |
| V-03 | A known cost due soon turns a month that adds up into a shortfall of tens of thousands; the true result is a tight date in January (v6) | Recalculation; §5 item 3 | A bill due soon is paced into this month's required payments | blocker | B6: the month is judged on what the month must pay; the bill is judged in the dated ledger, giving "cash runs short on [date]"; 08 §5.3, §6 | Given one month left to a known cost and a month that otherwise adds up, when the plan builds, then the status is "cash runs short on [date]", not shortfall | EN | U, H (v6) |
| V-04 | With no income the plan never shows the money running out; a certificate that cannot be broken is counted as reserve (v8) | Recalculation; §5 item 4 | The ledger scales outflows by funding; no notion of a locked saving | blocker | B7 (the ledger pays required items in full whether or not the plan could fund them) and B8 (a saving locked until a date is not reserve until then); 08 §4, §6 | Given no income and savings, when the plan builds, then the date cash runs out is shown (v8: savings last to about the end of March); a certificate is not in the reserve before its maturity date | EN | U, H (v8) |
| V-05 | Egyptian number words are refused; every spoken amount in the Arabic voice note was rejected in every run, and several costs were then never asked about (v2) | Harness; §5 item 5 | No Arabic number-word parser; the question list has no question for personal spending, transport or small bills once a description exists | major | B9 (parse Egyptian Arabic number words; a spoken amount gets a read-back card, not a rejection) and B10 (after a description, ask about any ordinary cost nobody mentioned); document 10 validators; 04 F47 | Given the v2 voice note, when it is read, then each spoken amount appears on a read-back card with its digits and none is rejected; transport, personal spending and small bills are asked | EX, QO | U, H (v2) |
| V-06 | A flat-rate loan is valued at 0.6% a year instead of about 27%, so it is not treated as costly (v4) | Recalculation; §5 item 6 | The rate is derived from balance and payments left instead of converting the quoted flat rate | major | B4 and D27: the effective rate comes from the quoted flat rate and term; a contradiction between quoted rate, balance and payments left raises a question; 08 §4, §5.4, §13.5 | Given a quoted flat rate and term, when the plan builds, then the effective rate is about 27% for v4's loan and the debt is costly; a contradiction is asked, not hidden | DT, EN | U, H (v4) |
| V-07 | A debt backed by a trust receipt, payable once, is filed with known costs and leaves the debt list (v7) | Recalculation; §5 item 7 | A one-off debt payment is converted to a known cost and loses its standing | major | B3: a one-off debt payment keeps its standing and stays in the debt list; D26 (flagged as carrying legal risk on the ranking screen); 08 §4 | Given a one-off debt with a trust receipt, when the plan builds, then it appears in the debt outlook with standing "legal" and the legal-risk flag | DT, EN | U, H (v7) |
| V-08 | Yearly zakat was moved below lifestyle and given nothing (v1) | Recalculation; §5 item 8 | A yearly commitment is turned into a known cost and loses its place among commitments to people | major | B2: a yearly or one-off commitment stays a commitment; 08 §4 | Given a yearly zakat commitment, when the plan builds, then it is funded among the commitments, ahead of lifestyle and goals | EN | U, H (v1) |
| V-09 | The reserve target is understated by leaving out the ongoing pace of yearly costs (up to 120,000 for one person, part of it a genuine ambiguity) | Recalculation; §5 item 9 | Engine departed from its own specification | major | B1 and B13: the target includes the ongoing pace of essential yearly costs; 08 §4.1, §4.2 | Given yearly costs of 1,150 a month and a four-month reserve (v6), when the target is computed, then it includes the 4,600; the independent recalculation finds no difference of kind "engine departs from its own specification" | EN | U, H |
| V-10 | The profile cannot hold seasonal income, a pay day that falls in a window, a certificate's maturity date, a card balance or a card limit (v7 and others) | Harness; §5 item 10 | The profile shape | major | B11: the profile holds income that differs by month, a pay window, a maturity date, and a card balance and limit entered at setup; 04 B13a, B13b, H3, H4, C12, C14; 06 §4 | Given a seasonal trader, when his income is entered by month, then the run-out date matches the counsellor's (about 26 December, not 10 January); each of the four items can be entered and is read by the engine | IA, DM | I, H (v7) |
| V-11 | The input hash changes when the list of answered question ids is shuffled, though the plan is identical | Determinism audit; §3 | The hash includes the order of the ids | minor | B12; 08 §13.9 | Given the same inputs with the answered-question ids in another order, when the engine runs, then the hash is identical | EN | U |
| V-12 | Eleven places where the specification did not decide, and the prototype chose for itself (reserve base, rounding, the flat-rate method and others) | Recalculation; §1 | The specification was silent | major | B13: each decided in 08 §4.2 | Given the eleven quantities in `RECALC.md`, when the independent calculator and the engine are compared, then no difference is of kind "specification ambiguous" | EN | U, H |
| V-13 | The automated checks fail in both directions: all 25 flagged cards were correct facts wrongly rejected; 17 of 22 really wrong cards were accepted with no flag | Harness; §3 | The amount check has no number-word parser and no schedule check; a group "looks right" | major | B5, B9 and D3: read-back for spoken amounts, schedule-word agreement, every other card confirmed on its own; document 10 | Given the validation set, when cards are checked, then no correct Arabic amount is rejected and every wrong card carries a flag or a read-back | EX | U, H |
| V-14 | The same person gets a different plan on a repeat: one person's plans moved by 1.8%, 41.3% and 152.6% of income across five runs, all from the model's reading | Harness; §3 | Variance upstream of the engine: how a sentence is split, labelled and scheduled | major | D33: the validation harness is the release gate for every stage; the description and voice path is not scheduled until matching, schedule checking and number-word parsing pass the harness (document 19 §8.4) | Given five extraction runs of one description, when cards are shown, then every fact whose amount or schedule differs between runs is flagged, and the plan built from the accepted cards matches the counsellor's verdict | EX, EN | H (all personas) |

**Status in the prototype after the engine round.** The validation rows whose fix is now implemented in `simulation/`, with the test that `simulation/CHANGES.md` names. "Implemented" means the prototype's own checks pass; the release gate is still the harness run by someone other than the engine's author (D33), so every Test cell above is unchanged.

| Row | Status in the prototype | Test named in CHANGES.md |
|---|---|---|
| V-01 | Partly implemented. Not caught: two records split from one sentence in the same message when the amount arrives later in an answer (v3's phantom "Instalment" 2,500 beside the trader's cheques) | A2, VAL-v3, VAL-v2, R-05 |
| V-02 | Implemented, as ruled by K5 (taken as each month and shown for correction; asked first for yearly or termly categories, large amounts, or words that name another schedule) | B5, K5, VAL-v6-r1, VAL-v6-r3 |
| V-03 | Implemented | B6, R-01, VAL-v6-bill, VAL-v7 |
| V-04 | Implemented (ledger pays required items in full with a run-out date; locked savings counted from maturity) | B7, B8, VAL-v8 |
| V-05 | Implemented (53 phrases parsed; ordinary costs asked). Not covered: one-off events nobody mentions (a birth, a medical test) | B9, R-06, VAL-v2; B10, B10-replay |
| V-06 | Implemented | B4, R-09 |
| V-07 | Implemented | B3, DEV-6, DEV-7 |
| V-08 | Implemented | B2, DEV-1, DEV-2 |
| V-09 | Implemented | B1, DEV-3, DEV-4, DEV-5 |
| V-10 | Implemented (seasonal income by month, a pay window, a maturity date and value, a card balance and limit) | B11, B8 |
| V-11 | Implemented | B12 |
| V-12 | Implemented as decisions; no named test (CHANGES.md D1 to D19, recorded in 08 section 4.2) | none named |
| V-13 | The two causes named (no number-word parser, no schedule check) are addressed by V-02 and V-05; the rate of wrong cards is not re-measured | none named |
| V-14 | Not implemented here: the variance is upstream of the engine and needs fresh independent extraction runs | none |

### Notes by id

- B12. Audit 02 §14 did not reproduce it in the builder: an owner gets "Do you still pay a mortgage?" with paid-off and mortgage answers, and mortgage fields only if still paying (nodes.ts:34,39-41). `hasDebts` has a mortgage-worded variant (nodes.ts:73). Audit 01 §6 found housing is not asked in onboarding at all. It may refer to another surface (old stepper behind a flag) or a screenshot we have not seen.
- B22. The engine uses the stated bill amount, and `isFlexible` blocks model edits. It can still end lower through: `adjust` `set` on unlinked bills (ops.ts:57); loans without a schedule contributing 0 (liveLinks.ts:145-150); a gold debt dropped with no price; the "records" choice in `rentCheck`; AI-created lines in another currency; Health double budgeting (Q-P1-12).
- B06. Consent is not assumed (OS prompt and explicit taps exist); the finding as worded is partly confirmed (duplicate calls to action) and partly not (consent assumed).
- A-5 and Q-P1-02 are the same defect (the QA report found it three ways).
- Q-P2-16 and E-8 are the same finding from two sources; E-3 and Q-P1-07, Q-P1-08, Q-P2-13, Q-P2-20 share one cause (build-time record creation). B09 and E-7 share one cause. B27 and E-11 are the same finding. B28 and E-1 are the same finding. B21 and E-2 are the same finding. Rows are kept separate so each source is traceable; the unique issue count is lower than the row count.
- Q-P2-02 and Q-OQ-05 are two halves of one gap: what a plan does when income is missing or too small. D6 (as amended by D26) handles shortfall in the engine; D13 says such a plan may be accepted, labelled as what it is.
- Q-P2-01. 08 §6 replaces `dailyAllowance`; weekend and holiday pay dates follow the same function as the Paydays page (ruling in document 18, part 3; 08 §4).

## Part 3. Coverage summary

All counts are by row. 126 rows. 96 are in the redesign scope; 30 are ordinary defects that stay on the QA fix plan (Theme 14). The 14 validation rows (Theme 15) were added on 2026-12-01; the earlier 112 rows are unchanged.

By source.

| Source | Rows | In redesign scope | QA plan only |
|---|---|---|---|
| brief | 30 | 30 | 0 |
| qa | 63 | 34 | 29 |
| audit | 19 | 18 | 1 (E-12, docs) |
| validation | 14 | 14 | 0 |
| Total | 126 | 96 | 30 |

By verdict (all 126). For `validation` rows "confirmed" means reproduced by the independent recalculation or the harness runs (document 19), not by reading code.

| Verdict | brief | qa | audit | validation | Total |
|---|---|---|---|---|---|
| confirmed | 18 | 8 | 19 | 14 | 59 |
| partial | 10 | 2 | 0 | 0 | 12 |
| not reproduced | 2 | 0 | 0 | 0 | 2 |
| not re-verified | 0 | 53 | 0 | 0 | 53 |

The 8 confirmed qa rows are those the discovery audits re-read (Q-P1-02, Q-P1-05, Q-P2-01, 03, 04, 05, 08, 16). The 2 partial qa rows (Q-P2-06, 07) are "by structure only". Nothing was run.

By severity (96 in-scope rows; the 30 QA-plan rows are "n/a").

| Severity | brief | qa | audit | validation | Total |
|---|---|---|---|---|---|
| blocker | 11 | 0 | 6 | 4 | 21 |
| major | 17 | 15 | 11 | 9 | 52 |
| minor | 2 | 19 | 1 | 1 | 23 |

Blockers: B01, B08, B09, B10, B18, B21, B22, B27, B28, B29, B30, A-1, E-1, E-3, E-4, E-7, E-11, V-01, V-02, V-03, V-04. Marking B08, B22 and B29 as blockers is my judgement: each breaches a settled decision (S6, S8).

By coverage (97 rows with a resolution: the 96 in scope plus E-12). Updated for decisions D12 to D14 (navigation, accepting a shortfall plan, manual mode) and D22 to D35.

| Coverage | Rows |
|---|---|
| resolved by a decision or engine section | 87 (66 before, plus 7 now resolved, plus the 14 validation rows) |
| partly resolved | 8 |
| not covered | 2 (Q-P2-12, E-12) |

Partly resolved: A-5, Q-P1-02, Q-P2-05, Q-P2-08, Q-P2-18, Q-OQ-03, Q-OQ-06, Q-OQ-08. The design states the principle for each; the specific behaviour is for the questionnaire and review documents (Part 4).

Resolved since the first draft (7 rows, from the earlier "partly" and "not covered" lists): B19, B20 and A-4 by D12; B26 by D14 and document 12 §3; Q-P2-02 by D13; Q-P2-06 and Q-P2-07 by D12.

By primary resolving decision (83 rows; each row counted once under its main decision, secondary decisions not counted).

| Decision | Rows | | Decision | Rows |
|---|---|---|---|---|
| D1 profile records and facts | 9 | | D7 onboarding and builder split | 16 |
| D2 confirm becomes record | 14 | | D8 readiness checklist | 6 |
| D3 model never originates a number | 4 | | D9 cost data kinds | 2 |
| D4 engine v3 (incl. 08 sections) | 14 | | D10 consent | 4 |
| D5 scenarios | 2 | | D11 category library | 6 |
| D6 shortfall mode | 1 | | none (not covered) | 5 |

This table is the first draft's count of 83 rows by D1 to D11 and is kept as history; the rows resolved by D12 to D14 since, and the 14 validation rows (resolved under B1 to B13 of document 21, with D23, D26, D27 and D33), are not re-counted here. D7 and D2 carry the most rows; if D7 is not approved, 16 rows lose their resolution.

Findings the audits could not reproduce.

- B12 (own home leads to a mortgage question). What the code does: in the builder an owner is asked "Do you still pay a mortgage?" with "mortgage" and "paid off", and mortgage fields only for "mortgage" (nodes.ts:34,39-41). `hasDebts` has a mortgage-worded variant (nodes.ts:73). Onboarding never asks about housing (audit 01 §6). Question for the owner: did this come from the old stepper (behind a flag), from the debts question, or from a screen not in the builder? The acceptance criterion in B12 is written so it passes either way.
- B22 (plan lower than a stated bill). What the code does: stated and tracked bills enter the engine at their own amount and the model cannot edit a flexible-only line (engine.ts:129-142, validate.ts:37). It is reproducible only by the side paths in the notes. Question for the owner: was the lower amount on a bill, a loan payment, a gold debt or an AI-added line?
- Partly reproduced: B01 (amount not re-asked, but type, frequency and day are), B06 (consent is not assumed), B10, B13, B17, B19, B20, B21, B24, B29.

## Part 4. Gaps

A. Findings no proposed decision covered in the first draft, and where each now stands.

| Id | Gap | Where it stands |
|---|---|---|
| Q-P2-06, Q-P2-07, A-4 (navigation half), B19, B20 (back half) | Back button, swipe-back, reveal as a step, double tap, leave dialog, reopening free text | **Resolved by D12** (one navigation and resume contract; document 07 section 7) |
| Q-P2-02 with Q-OQ-05 | Whether a plan with no or too little income may be activated | **Resolved by D13** (accepted at any readiness level and in shortfall, labelled as what it is) |
| Q-P2-12 | Subscription catalogue by country | Open: belongs with market data (workstream W4); not a plan input in the first version (D29) |
| B26 | Manual mode screen content (suggestions, running total, feasibility) | **Resolved by D14** and document 12 section 3 |
| E-12 | Stale docs | Housekeeping with the migration |
| Q-P2-05, Q-P2-08, Q-P2-18, A-5 / Q-P1-02, Q-OQ-03, Q-OQ-06, Q-OQ-08 | Partly covered: the design states the principle, not the specific behaviour (see Part 2) | Spec in the questionnaire and review documents; still partly open |

B. QA campaign defects that are ordinary bugs unrelated to the redesign. They stay on the QA fix plan; the rows are in Theme 14 and are not counted as "not covered".

- Security and sign-in: Q-P1-01 (two-step bypass), Q-P2-28, Q-P2-29, Q-P2-30, Q-P2-33, Q-OQ-11.
- Sync and data loss: Q-P1-03, Q-P1-04, Q-P2-19, Q-P2-31, Q-P2-32.
- Plan limits and entitlement: Q-P1-09, Q-P1-10.
- Income date display: Q-P1-06, Q-P2-11, Q-P3-02.
- Budget screens and stats: Q-P2-22, Q-P2-23, Q-P2-25, Q-P2-26, Q-P2-27.
- Interface and wording: Q-P2-10, Q-P3-03, Q-P3-04, Q-P3-05, Q-OQ-10.
- Tests and data: Q-P3-06, Q-P3-07, Q-OQ-09.

Five of these touch screens the redesign replaces (Q-P1-09, Q-P2-25, Q-P2-22, Q-P2-10, Q-P3-05). Each must be retested on the new screens; the redesign must not carry them forward silently.

## Part 5. The acceptance criteria that matter most (sign-off checklist)

**Note, 2026-12-03 (D41):** criteria about onboarding screens are superseded by D41; the tour's own acceptance is on the onboarding branch, and they are kept as history, not as gates. Superseded: **2** (a salary entered in onboarding; now read as a tour record, document 24 section 3), **7** (skipping the free-text step; there is no such step), **16** (the income step), **17** (the accounts step) and **18** (the SMS step; now a tour stop). Amended: **1** reads from the app's records plus `budgetProfile` through an adapter, not `profile_facts` (deferred). Criteria **8, 9, 25, 39** and **53** concern describing a situation in words; they stand only if the owner keeps that path (D41, open decision 1).

1. [ ] Given any answer given in onboarding, when the builder or Buddgy needs it, then it is read from a record or `profile_facts` row with source and confirm time (A-1, D1).
2. [ ] Given a salary entered in onboarding, when the builder opens, then no income amount, frequency or pay day question is shown and the income record has not changed (B01, D7).
3. [ ] Given a fact confirmed in the builder, when the plan is discarded, then the fact and its record remain and are not duplicated on a second confirm (E-3, D2).
4. [ ] Given any model response, when a plan is built or adjusted, then no plan amount comes from model output; only the engine produces amounts and the user sees a diff (E-1, B28, D3).
5. [ ] Given the same profile, snapshot, policy, date and scenario, when the engine runs twice or with records in another order, then the plan and its hash are identical (B28, 08 §1, §11 inv. 7).
6. [ ] Given a confirmed fixed bill, when any plan except shortfall is built, then that line is never below the bill (B22, 08 §11 inv. 4).
7. [ ] Given the builder, when the user skips the free-text step, then everything else works and nothing is lost (B08, S6).
8. [ ] Given a described situation, when the understanding cards show, then each can be edited or rejected, the original words stay viewable and nothing is stored before confirmation (B10, D1).
9. [ ] Given free text naming two debts, a subscription and a goal, when cards are confirmed, then each exists as its own record, including a debt owed to family and a debt in grams of gold (B09, B15, B16, B17).
10. [ ] Given a user with no savings, when the plan builds, then no savings-percentage question is asked and three scenarios with dates are shown (B18, D5, S4).
11. [ ] Given the review, when any line is tapped, then it shows whether it is a bill, the user's figure or an estimate, with source and date for an estimate (B21, B29, D8, D22).
12. [ ] Given any plan, when the readiness view opens, then confirmed, estimated and missing money, market-data dates and feasibility are shown apart and there is no accuracy score (B30, S3, D8).
13. [ ] Given essentials and required payments above income, when the plan builds, then mode is shortfall, needs are funded first, the money left is shown undistributed until the user ranks what is owed, the status stays "shortfall" with the ranking listed as missing, signed-cheque and trust-receipt debts are flagged as carrying legal risk and suggested first (never applied without the user), and no balanced-looking plan appears (Q-OQ-05, Q-P2-17, D6, D26).
14. [ ] Given weekly or every-14-days pay in a foreign currency, when the plan builds, then each income enters the dated ledger on its own dates and currency (B02, E-4, 08 §6).
15. [ ] Given a value with no exchange rate, when a plan builds, then it is left out and listed as missing, never added at face value; given gold owed, then grams and purity are kept and only the value moves with the price (E-10, 08 §3).
16. [ ] Given the income step, when completed, then income currency, receiving-account currency and planning currency are three separate editable fields, and system Cash follows the planning currency (B03, A-5).
17. [ ] Given the accounts step, when one account is added, then "Add another" and a count show, and a card can be added under the account in the same step (B04, B05).
18. [ ] Given the SMS step, when shown, then SMS is a separate choice with "Turn on" and "Later" neither preselected, payday and bill reminders are separate switches, and a denial shows a message (B06, B07, Q-P2-08, D10).
19. [ ] Given a fact confirmed in the builder, when the user asks Buddgy in a new chat, then Buddgy answers from the profile (B27, E-11).
20. [ ] Given the review in manual mode, when a line is added, then categories come from the library with a parent group, and suggestions, a running total and feasibility show (B23, B25, B26, D11, D14).

Added by the validation (document 19) and the owner's adoption; each is a release gate through the harness (D33). Full criteria are in Theme 15.

21. [ ] Given a wage entered at setup and mentioned again under another label, when the cards are confirmed, then one income exists and a household that is short is shown as short (V-01, D23).
22. [ ] Given a cost described "a year" or with no schedule, when the plan builds, then it is never monthly without a flag or a question (V-02, B5).
23. [ ] Given a month that adds up and one bill due soon, when the plan builds, then the result is "cash runs short on [date]", not a shortfall (V-03, B6).
24. [ ] Given no income, when the plan builds, then the date the money runs out is shown, and a locked saving is not reserve before its date (V-04, B7, B8).
25. [ ] Given spoken Egyptian Arabic amounts, when they are read, then each gets a read-back card, none is rejected, and ordinary costs nobody mentioned are asked (V-05, B9, B10).
26. [ ] Given a flat-rate loan, when the plan builds, then the effective rate comes from the quoted rate and term; given a one-off debt with a trust receipt, then it stays in the debt list with its standing; given yearly zakat, then it stays a commitment (V-06, V-07, V-08).
27. [ ] Given a plan in shortfall, when it builds, then needs and essential known costs are funded first; everything else owed (debts, circle contributions, support, zakat) is one list the engine does not order; the money left is shown undistributed until the user ranks it; legal-risk items are flagged and suggested first, never applied without the user; and the status stays "shortfall", with the ranking listed as missing (D26, K2, K3).
28. [ ] Given "recommended", when the plan builds, then nothing the user spends is trimmed; trims are offered by name and applied only when accepted (D24).
29. [ ] Given a new snapshot, when a plan is opened whose values changed materially (one of the user's own figures moves by at least 1% of the income the plan is built on, or the status changes, D35), then "Prices updated on [date]" shows the effect on the user's own numbers and the plan is not recalculated until the user taps (D31).
30. [ ] Given a cost with no schedule in the user's words, when the plan builds, then it is shown as "each month" for correction; given a school fee, a licence or a cost above a quarter of monthly income, then its schedule is asked before it is planned (K5).
31. [ ] Given a dated payment with legal risk that the month cannot fund, when the plan builds, then lifestyle is not funded ahead of it and the status is shortfall (K6).
32. [ ] Given the table of shared ranges is empty, when any plan is built, then no "looks low" card and no range is shown (K7).
33. [ ] Given a seasonal income, when the plan builds, then it is planned on the year's average month, the ledger shows the months that run short, and the review names the low months (K8).
34. [ ] Given any person, when the questions begin, then "is anything big coming up in the next year" is asked once, and each event chosen becomes a dated cost, a goal or a future income after one follow-up (07, section 9; test EVENTS in `check.mjs`).
35. [ ] Given money sent to family that already pays a cost on file, when the person says so, then that cost is planned once, not twice (07, section 9; test SUPPORT).
36. [ ] Given a goal and savings the person says are already put aside for it, when the plan builds, then that money counts toward the goal and not toward the safety net (07, section 9; test EARMARK).
37. [ ] Given any open question for any person, when the person types their own answer in the fields the question describes, then it is accepted and the question closes or opens its follow-up; a bad value is refused with a message under its field and nothing typed is lost (tests FIELDS, FIELDS-BAD, FIELDS-WHEN; `smoke.mjs` answers 199 questions this way).
38. [ ] Given a person who built part of a plan with guidance, when they switch to "Build it yourself", then every saved record is already there as a line: one profile, two ways to edit it.

Added after criterion 38 (decisions D36 to D40 and the defects found by the independent re-runs n2, n4, n5 and n6; tests are named as in `simulation/CHANGES.md`; all are release gates through the harness, D33).

39. [ ] Given words edited after the cards were made, when "Check my changes" runs, then each card is reported unchanged, amount changed or words gone, a new number becomes a card the person names, a sentence with no number is listed as not read, no model is called and nothing saved changes without a tap (D36; test REREAD).
40. [ ] Given the same person, when the page is in Arabic or English, then the plan and its input hash are identical, digits in any script read to the same amount, no Arabic screen shows an undrafted string, and the held legal, consent and disclaimer texts show in English with a note (D37; tests NUM-TYPED, KEYS and the Arabic sweep in `smoke.mjs`).
41. [ ] Given any plan currency with a held rate, when the plan builds, then amounts use that currency's own minor units and display digits, a value in a currency with no held rate is left out and reported (never added at face value), and two plan currencies give the same status within the coarser currency's unit (tests CUR-1, CUR-NORATE, CUR-SAME, CUR-DEC, DISPLAY, LIST-CUR).
42. [ ] Given a resident of a country with no approved pack, when any question or sentence is produced, then no Egyptian price, cheque wording, zakat default, circle question or 21-karat price appears and the plan says "no local prices held"; given a Saudi resident, inflation is held and saving rates and gold are reported as not held (D38; tests CTRY-LEAK, CUR-RESIDENTS, DATA-SA, DATA-GOLD, RATES-HELD).
43. [ ] Given varying incomes, when the plan builds, then it is sized on the usual month, the lean month decides whether it may say "covered", a hold-back is shown only when the usual month has room, and the question about slow months together is critical only when its answer decides whether needs are paid (D39; tests D39-1 to D39-7).
44. [ ] Given a cost paid by credit card, when the plan builds, then it is spending in its month but not cash on its own day, a full payer pays last statement's spending on the due day, a carrier's balance grows with new spending and interest, a year's cash out equals spending plus interest minus the change in balance, and removing a card clears its paid-by links with a warning (D40; tests D40-4 to D40-9, N5-1).
45. [ ] Given the same records in any order, including removal entries that share an id, when the engine runs, then the plan and hash are identical (test N2-1; determinism 200/200 and 50/50 in every re-run).
46. [ ] Given a spoken card debt that matches a card tapped at setup, when the cards show, then it is one thing asked once as an update of the card, with no chained ids and no second card payment (test N2-2).
47. [ ] Given a debt whose balance never falls, when the plan builds, then no interest total is printed (test N2-3); given a short week the person's own un-earmarked savings cover, then the status is `ok` with a note and not `timing_gap` (test N4-8).
48. [ ] Given any option a card or question offers, when the person picks it, then it applies as offered: the card's own figure is checked per option against the words, an option lacking a figure takes it from the card or says what is missing, and every option of every open card names an existing category and leaves no money out (tests N2-5, N2-6, N4-1, N4-3, N6-1 and the `cardsResolve` property check).
49. [ ] Given "same as this one?", when the card shows, then it offers in order Keep what I have, Use the new one, keep both, "already inside" and "replace" where one may contain the other, "another payment" for a term, and always "None of these: I will add it myself", and a rename keeps the person's own label (tests N4-2, N4-9, N2-7).
50. [ ] Given a card rejected or left untapped that carried an amount, when the plan builds, then it asks what the amount is and warns until answered, and a date that is not in the words is asked (tests N4-1, N4-5).
51. [ ] Given a cost paid several times a year, when the plan builds, then each dated payment is planned and set aside for by its own date and the year is their sum (test N4-4); given a payment that is one of several, the option carries its category and label (test N6-1).
52. [ ] Given a slow month above the usual amount, when it is answered, then it is refused with a question back (test N2-8); given a yearly cost said with yearly words, then it is a known cost and not a goal (test N2-9).
53. [ ] Given an answer that matches no open question, when it is sent, then it is kept with its figures, shown to the person and tried first next time, never dropped (test N5-2).
54. [ ] Given any plan, when its sentences, options, warnings and explanations are read, then none shows null, undefined, NaN or a raw category key, including after a removed unnamed card, an overlap on an unnamed record and a cost whose card is gone (tests NULLTEXT, N6-2, N6-4, the `rawKeys` check).
55. [ ] Given lifestyle the "as you live now" month cannot fund, when the plan is not a shortfall, then the headline says what is short, `verdict.fits` is false and `covered` stays about what must be paid (test N6-3).

## Open points, and how each was ruled

Rulings are in `18-review-and-rulings.md`, part 3, and `DECISIONS.md` D12 to D40 and K1 to K8.

| # | Point | Status |
|---|---|---|
| 1 | The owner's report and screenshots are missing (O1) | **Closed as a gate (row 11).** Earlier wording: remains. The owner proceeds without the report and confirms rows B01 to B30 when convenient; that confirmation gates only B12 and B22, which the code does not reproduce |
| 2 | Navigation, back button, resume and double tap | **Ruled: D12** |
| 3 | Manual mode (B26) screen specification | **Ruled: D14**; content in document 12 section 3 |
| 4 | No weekend or bank-holiday payday rule in 08 | Ruled: the ledger uses the same pay-date function as the Paydays page (document 18, part 3; 08 §4) |
| 5 | Whether a shortfall or no-income plan can be activated | **Ruled: D13** |
| 6 | D1 retires `budgetProfile`; existing users' answers need a migration plan | Specified in document 06 section 9 and document 13 section 3 (M6) |
| 7 | A 14th invariant: a tracked bill and an estimate for the same line never both count | Ruled and applied (08 §11, invariant 14) |
| 8 | Subscription catalogue by country (Q-P2-12) | Open: belongs with market data (W4) |
| 9 | Shared-cost share (partner pays half) | Ruled: a per-line share; listed as a known limit of the prototype (08 §12) |
| 10 | Severity of B08, B22 and B29 as blockers | Ruled: kept as blockers |
| 11 | O1: the testing report and rows B01 to B30 | **Closed as a gate by council 5 (2026-12-01).** 18 confirmed in code, 8 partly, 2 not reproduced (B12, B22; kept as tests), 2 need a device run (B06, B20). The report stays welcome; row 1 above is superseded |
| 12 | O5 (lawyer) and O7 (local debt-practice reviewer) | Open: owner and outside people; the questions and drafts are in `23-legal-and-arabic-review-pack.md` |
| 13 | O8: monthly inflation series and local gold source | (a) verified 2026-12-01 (IMF monthly series, October 2026 at 12.70%); (b) closed on the owner's word: the app's price table, one price, no buy and sell (`09` section 13). The approver of slow values and the Arabic writer are still to be named |
| 14 | D40 credit cards | Applied to the prototype in Round 11; the live app's card logic is a separate production pull request (#130), outside this package |
| 11 | Five QA-plan bugs on screens the redesign replaces | Ruled: retested on the new screens during release QA; not carried forward silently |
| 12 | The "not re-verified" qa rows rest on the QA report alone | Open: no discovery audit checked them |
| 13 | **New.** Severity of the validation rows (V-01 to V-04 as blockers) | The editor's rating; the owner may change it |
