# Interface notes

The simulation page is the reference for the interface (document 21, D). Files: `index.html` (layout and the one stylesheet), `app.js` (wiring only), `state.js` (every state change, through `reduce(state, action)`), `model.js` (everything computed from the state, memoised), `ui.js` (the only place controls are written), `copy.js` (the words), `screens/*.js` (one function per screen), `adapter/fromApp.js` (the app's records to the engine's profile), `data/app-records.js` (app-shaped starting states), `view.js` (phone frame, step list, reviewer panel), `demo-people.js` (Dina, display-only) and `demo-market.js` (invented later prices). Nothing in `engine/` (except one display-only `export` of `MISSING_PART` in `engine/readiness.js`, document 25), `intake/`, `market/`, `validation/`, `review/`, `check.mjs` or `data/personas.js` was changed by this work (another session changed `engine/`, `intake/` and `check.mjs` during it; the page was re-checked against their final state). `check.mjs` test R-39 asserts the income record's wording in What I know ("15,000 each pay, about EGP 30,000 a month"), so that sentence must not change without it.

`index.html` loads one module, `app.js`, which imports: `view.js`, `lab.js` (the reviewer panel), `state.js`, `model.js`, `ui.js`, `copy.js` (the catalogue), `copy.ar.js` (the Arabic draft), `places.js` (countries and currencies), `demo-people.js`, `demo-market.js`, `screens/budget.js` (the Budget page's empty state), `screens/question.js` (the question flow, document 25), `screens/build.js` (ranking, trims, Build it yourself), `screens/records.js` (record sheets and What I know), `screens/plan.js`, `screens/after.js`, `screens/fields.js`, `screens/kit.js` (the app's pieces reproduced), `screens/cards.js`, `screens/pickers.js` (the picker sheets), `screens/tester.js`, `adapter/fromApp.js` (app records to the engine's profile), `data/app-records.js` (the app-shaped starting states), and from the engine `engine/plan.js`, `engine/allocate.js`, `engine/catalog.js`, `engine/policy.js`, `engine/money.js`, `engine/keys.js`, `engine/explain.js`, `engine/reference.js`, `intake/resolve.js`, `intake/reread.js`, `intake/typed.js`, `data/personas.js`, `data/snapshot.js`, `data/countries.js`, `data/held-rates.js` and everything those import (all of `engine/`, `intake/`, `market/packs.js`). Republish the whole `simulation/` folder except `validation/`, `review/` and the `.mjs` test files. Google Fonts is the only external request; no model is called from the page.

## Document 24: the builder starts where the new onboarding ends (Round 13)

The onboarding is no longer part of this prototype: a guided tour over the real app (onboarding v5) writes the app's own records, and the builder starts on the Budget page's empty state. Removed, with their code, state, words in both languages and tests: You, How to tell me, Money in, Where it lives, The big things, Your words (as a step), What I understood (as a step), the first-picture reveal, the per-day income reveal, Keeping it true (bank messages and reminders) and the chapters About you and Your money.

- **Entry: the Budget page's empty state** (`CreateChooser` on main, onboarding v5 `60-budget.html` "Arrive"): Buddgy's mark and "Build your budget", the "About 3 minutes" chip, three intent cards (Save more, Plan a big goal, Get out of debt: "Pay off cards and debts in the smartest order.") and "or build it yourself": Blank, Template, Copy a plan. An intent card opens the question card with that intent (section 5.3). "Plan a big goal" shows "Which goal comes first?": the person's goals as SelectableCard rows and "A new goal", which opens the goal sheet (name, target, date) and writes a goal record; the choice is `plan.meta.intentGoal`. With "Get out of debt" the plan says which debt gets the extra and why. Blank is Build it yourself, with no intent. **Template and Copy a plan are the app's own features and out of scope for this builder:** they open a short sheet that says so, with "Back to the starting points" (and Blank); never a dead button.
- **What the builder reads.** Every person starts from app-shaped records (`data/app-records.js`: payment methods with balances and cards under accounts, income sources with payday and the snapped next payday, subscriptions, debts by kind with what each sheet stores, money lent as a debt "owed to me", goals with target, date and monthly, pockets inside accounts, holdings with value and price date, the profile's country and main and secondary currency, `onboarding.tour = { stop, paused, status }`, `budgetProfile`). `adapter/fromApp.js` turns them into the engine's profile with rules 1 to 6 of document 24 section 3; the engine reads no app shape. The earlier invented people were converted to app records through the same adapter (check.mjs proves the plan is unchanged for each), so every person goes through one path.
- **The four starts** are people in the chooser and the lab, each with a one-line tag: Mohamed (A, full tour, the v5 persona), Rana (B, some stops none, some skipped; Savings says none but a gold record exists, and the record wins), Omar (C, no tour: the profile only; "Start empty" starts him), Samir (D, an older user: records and old onboarding answers, no tour status).
- **The question card** keeps the look of today's Studio card: Close, the stage label and bar (You, Home, Life, Debts, Safety, Priorities), "N% known" (D42; "Nothing yet" and the sentence "Nothing to measure yet. Start with what you earn." when there is nothing to measure; "Went down: bills added as an estimate" when it drops), What I know (list-checks), Buddgy's line, the question, "Why I ask: …" and the controls. Buddgy speaks in the onboarding kit's bubble (`.ob-say-av` beside `.ob-say-bub`, content-width, copied from v5 `kit.css` with token names unchanged; the light and dark values are tokens): one speaker, so the question card has no BuddgyHead beside its title.
- **Record sheets (one write path per record).** A question about a record the app has a sheet for (income, account, card, debt, money lent, goal, subscription, savings) shows "Open the Debt sheet" and is answered in that sheet, named after the real sheet; saving writes that record and closes the sheet. Everything else is a planner field answered on the card and stored in `budgetProfile`. A sheet's save is written onto the app record itself (every field it shows; fields the real sheet has no place for yet are kept on the record under `planner`), and What I know and the App records tab show it.
- **What I know** (the Studio's KnownSheet) replaces the old "What Buddgy knows" screen: the "% known" sentence, what could not be placed, every record the tour wrote with Edit (the record's own sheet, to correct its amount), Add an account (ProviderPickerSheet, then the account's sheet), the tour's progress, where you live and the plan currency (CountrySelect and CurrencySheet; a country never sets the currency) with the line on what local prices are held, and the parts of your money with their status. Leaving resumes on the question card.
- **"Tell Buddgy instead" (pending the owner's decision, document 24 section 6.1, option a):** a box on the question card. "Read my words" runs the existing deterministic re-read (`intake/reread.js`): each number found needs a tap and a category (CategoryPickerSheet, a suggestion highlighted), Ignore is one tap, and only gaps are filled: a number for a part of life already held is shown as "Already in your plan" and left as it is. No model is called. It is shown so the owner can decide; it may be dropped from v1.
- **Approval.** "Use this plan" writes `onboarding.tour.status.budget = 'done'` in the app-shaped state (created for a person with no tour status); the plan says "This plan is in use. Budget is marked done in Finish setup." and the reviewer panel's App records tab shows it.
- **The smartest order (D44).** On the plan, "when each debt is cleared" adds "Proposed order, debts that carry legal risk first, then the highest rate: …" beside the two orders compared. When money is short, the ranking screen is pre-filled with that order as Buddgy's suggestion and nothing is paid in it until "Use this order" (these sentences, and "it carries legal risk, so it comes first", are held for legal review in Arabic).
- **Cards (D45, D46).** "Charged to cards, not paid yet: X" sits beside the month on the plan and in the reviewer panel (purchases, interest and fees). Pay dates show an expected repayment of money lent on its date as "X pays you back" (D43), never as income.
- **The word "loan"** is not used anywhere in the app's text (D44); demo labels were renamed ("Money from my brother", "Bank debt"). The smoke test fails on any rendered "loan", and on the Arabic word for it in the catalogue.

## Document 25: the question flow redesigned (one question, one answer)

The owner's verdict on the question card ("3 CTAs in the same page ... the pills for answering everything and the not sure none and later") replaced it with `screens/question.js`. The engine, its questions, rules and numbers are unchanged; `engine/readiness.js` only exports `MISSING_PART` (display: which "% known" estimate belongs to a question; since Round 14 the estimate comes from `estimateFor`). `node check.mjs` passes unchanged and still prints Mohamed's figures.

- **Top bar** (`questionBar`): Back (an icon; undoes the last step on the trail, an answer, a None, a skip or an estimate; with nothing to undo it goes back to the Budget page), five topic segments (Home, Everyday, Debts and cards, Goals and savings, Your plan, from each question's domain; income counts as Home) with the current topic's name, and a quiet Skip (`qLater`, the existing skip path: the question stays open and comes back with "Ask me those again"). Under them, slim: "Left after what you must pay" with the last move as struck-out was and bold now (`data-was`, `data-now`, animated), the Arabic draft chip, and "% known" as a small chip opening What I know.
- **Order.** The page groups the engine's open questions by topic, keeping the engine's order inside each (`queueOf` in `model.js`), so Start C still asks income first.
- **The screen is the question.** A large personal question: templates `ask.<family>` in both catalogues (22 families) with the person's name on the first question of each topic ("Where do you live, Mohamed?"); other families keep the engine's own words (record names included). Families whose text carries legal wording (`debt.standing`) keep the engine text and its hold. One line under it only for an amount: "Against EGP 32,000 coming in each month." (the plan's own income). "Why I ask" and the costly/circle teaching sentences sit behind an info icon; "Tell Buddgy instead" is a keyboard-and-mic icon that opens the existing re-read in a sheet (`tell`).
- **Answers are the controls.** Single choice: SelectableCard tiles, one tap answers and the next question slides in (`app.js` adds `enter` only when the question changes; no animation with reduced motion). Several choices: tiles with ticks, then Continue. Amount (one AmountHero, with its currency) and amount plus day (the day picker row on the same screen): Continue. Lists: suggested rows as tiles that become rows, "Something else", rows with an icon to remove, a short choice inside a row as a SegmentedControl, "Add another" as the quiet action, Continue once a row exists.
- **Old meta-actions mapped.** None is a dashed answer tile only for families with a none meaning (debts, savings, subscriptions, goals, money owed to you, support, children, events, savings circle, yearly costs, health, other bills, transport, personal and everyday spending), through the existing `qNone`. Not sure is the quiet link "Not sure? I'll use about EGP 4,400 for now" on amount screens where Buddgy has an estimate (`qUnsure`, Round 14; see below). Later is Skip in the top bar. "Change my last answer" is Back. "Build my plan now" exists only on the topic-end and end screens.
- **Records.** No indirection card. A record's "do you have any" question shows its kinds as tiles (debts: A bank, A card, A shop or instalment plan, Family or a friend, Someone else, plus "Someone owes me" when that question is open, plus "No debts"; savings by kind; subscriptions by name; goals, money owed, income); a tile opens the record's real sheet with one row preset (`qRecTile`), and saving there writes the record and the flow continues. A record's single missing field (a due day, a rate, a goal's price rule, a card's details) is answered on the card and still written to the record (rule 6, same `answerOrWrite` path).
- **Insight, one line, after an answer**, from the person's own numbers only: "EGP 7,500 a month: 23% of what comes in." when what must be paid grew, "That leaves [left divided by the 31 days of December] a day after what you must pay." when it shrank, the estimate line, "Skipped for now…", or why "% known" went down.
- **Topics.** The first question of a topic opens with Buddgy and one line ("One quick one about your home and pay."; the intent line on the very first). A finished topic checks its segment with a small animation and is announced in the live region; the toast is gone (state, action and component removed).
- **Topic-end screen.** Once `plan.questionSummary.needed` is 0, at the next topic boundary: "Home: done", "That's enough for a solid plan", "Build it now, or keep going to make it sharper: N more.", Build my plan (primary) and Keep going (quiet; that boundary is not offered again). With nothing fresh left: the end screen lists what stays open (Skipped or Estimated), Build my plan, and Ask me those again.
- **Plan a big goal** is its own first screen: the goals as tiles and "A new goal" (the goal sheet); Skip leaves the choice to Buddgy.
- **Test helpers.** The app mockup's "Test helper: fill with [name]'s answer" moved off the card into the Test menu; the lab keeps its Simulation card (dashed helper button).
- **Counts on every question page** (smoke): at most one primary, at most one quiet text action; every other control in the screen is a tile, a segment, a picker row, the amount's currency or an icon; Back and Skip only in the top bar.
- Not done: the day picker opens the existing DayOfMonthSheet from its row rather than a grid drawn inline; the bills list still offers a suggestion that is already held elsewhere (the engine's suggestions).

## Round 14: Buddgy's estimate goes into the plan

- **Question screen.** The quiet link shows the amount before it is taken: "Not sure? I'll use about EGP 4,400 for now" (Arabic: "لست متأكدًا؟ سأستخدم حوالي … مؤقتًا"). One tap writes it and moves on; "left after what you must pay" moves by it (struck-out was, bold now). The insight line: "Added my estimate: about EGP 4,400 a month, about 14% of what comes in, for a household of 1. It counts as unknown until you enter the real amount." With no income: "a fixed starting figure for where you live, for a household of 1, not your own numbers". Where policy has no estimate (rent, debts, cards, income, a savings circle, a car's yearly costs, events, any country but Egypt) the link is not shown; Skip stays in the top bar.
- **Its real amount** ("What do you actually pay for Groceries? I used EGP 4,400 as my estimate.") waits for the end of the pass and is listed there as Estimated; Ask me those again brings it back. Back undoes the estimate and its waiting question together.
- **Plan.** The line shows a "Buddgy's estimate" chip (amber) and the basis on a second line, and an "Enter the real amount" text button under the row (outside the row's tap target). The line sheet repeats the basis and the button. The button opens that amount question first on the question card (`qReal`); the typed amount replaces the estimate on the same line.
- **"% known"** does not move when an estimate is taken (the missing part already weighed the same); it rises once the real amount is entered.

## Screens

Each screen has one job and one primary button (the Budget page waits for a choice and says so). The top bar shows the builder's three parts (Start, A few questions, Your plan), Back (one screen back, answers intact; on the first screen it opens the leaving sheet) and Skip (the leaving sheet).

| # | Screen | Its one job | Primary action |
|---|---|---|---|
| 1 | Budget (empty state) | Three intent cards and "or build it yourself": Blank, Template, Copy a plan | An intent card (none primary: three equal choices) |
| 2 | Questions (document 25) | One question per screen from its `fields`, grouped by topic; tiles, one amount or a list; a record's kinds open its sheet | Continue where an answer needs it (a tile moves on by itself); Build my plan only on the topic-end and end screens |
| 3 | When money is short | Needs shown covered or not; Buddgy's suggested order pre-filled (D44), dragged or moved; applied only on the tap | Use this order, then Continue |
| 4 | Suggested trims | Each trim: what it frees, what that buys, by when; the three versions of the month | See my plan |
| 5 | Your plan | The headline, the intent it was built for, where the money goes, charged to cards and not paid yet, then the details | Use this plan (then See the pay dates) |
| 6 | Pay dates | Each pay period, with money lent coming back on its date | Back to the plan |
| 7 | Prices updated | The effect of the later prices | Make a new version with these prices |
| 8 | Build it yourself (Blank) | Every line already saved, editable, and lines from the category library | Use this plan |
| - | Sheets | What I know, a record's sheet, a record's correction, Template or Copy a plan (outside this builder), leaving, Ask Buddgy, line and step sheets, pickers | Done, Save or Close |
| - | Screen states (reviewer) | Loading, offline, a failed save, empty | Back, or Try again |

## Reuse and new pieces (names from document 12, section 2)

| Screen | Reuses | New, needs the owner's approval |
|---|---|---|
| Budget (empty state) | `CreateChooser` (intent cards, `TintedTile`, the three build-it-yourself buttons) | The "outside this builder" sheet for Template and Copy a plan |
| Questions | `SelectableCard` tiles, `AmountHero`, `SegmentedControl`, `PickerRow`, the onboarding kit's speech bubble, the app's record sheets by name, "% known" and What I know | The topic segments with the slim live figure; the topic-end screen; "Tell Buddgy instead" as an icon and sheet (pending the owner) |
| What I know | `KnownSheet`, `ProviderPickerSheet`, `CountrySelect`, `CurrencySheet` | Edit beside each record (opens its sheet) |
| When money is short | List rows | A reorderable list (move up, move down) |
| Suggested trims | `PlanFlow` review rows | The trim card (a composition) |
| Your plan | `PlanFlow` review, `LineSheet`, `ActivateSheet`, `HeroBand` | Scenario chooser (three `SelectableCard`s); source block in the line sheet; step totals that open a sheet |
| Pay dates | Paydays timeline rows | Period card (a composition) |
| Prices updated | `ModalShell` or a banner row | Nothing |
| Leaving | `ModalShell`; the leave copy already exists unused | Nothing |
| Build it yourself | Category library (`engine/catalog.js`, document 12 section 3) | The library picker replaces the free name-and-icon sheet; the running total row |
| Every screen | | The top bar with the step label |

## Controls tagged "not part of this demo"

None. Every control does something real and deterministic, or it was removed; the smoke test asserts the list is empty. Country and plan currency (in What I know) work for any country and every held currency; every amount typed in an answer or a line added by hand can be in its own currency, and money in a currency with no held rate is left out and the page says so; "Tell Buddgy instead" works through `reread`; "Ask Buddgy" is a sheet answering from `topicsFor`, `matchTopic` and `explain` only, stating that it answers from the plan's own numbers. Template and Copy a plan open a sheet saying they are outside this builder. No model is called.

Cheque, trust-receipt and savings-circle wording follows the country pack (`plan.n.market`): outside Egypt a debt's legal standing is described as "carries legal risk", and the legal-risk flag only appears where the engine sets it.

Also held for review: the legal-risk sentence (E21) and the "looks low" card (E22) for the local reviewer; "This looks low" appears only for Dina, through an invented range.

## Ready for Arabic

Every string the phone shows comes from `copy.js` through `t(key, params)` (about 600 keyed entries, extracted from the screens; the smoke test fails on an English sentence written inline in `screens/*`, `view.js` or `ui.js`, and on markup inside a catalogue string). Engine sentences are shown through `eng(keyed)`, which renders the engine's `{ key, template, params }` and will take a translated template by key. The frame takes `dir` and `lang` from `state.lang` (English only now); amounts can be isolated left to right (`ltr()`, active only in right-to-left); the stylesheet uses logical properties only (checked). The reviewer panel (`lab.js`) stays in English on purpose: it is for reviewers, not the person.

Known limit: the engine's formatter `fmt` prints whole units (KWD 23, not KWD 23.450); the page uses it as asked, so three-decimal currencies show no decimals. Changing it would need the engine, and would also change the Money-in sentence `check.mjs` asserts.

## What a real-device check should look at

The designer could not open a browser. The lead then walked the page in Chromium on 2026-12-01 (desktop width and 375 px, light and dark): no console error; no sideways scroll; Karim's whole path from the words to the plan; a typed answer saved and a bad one refused with its message; typing then tapping a button in one go; the sheet closing on Escape; the ranking screen for Youssef; every later screen opened. Found and fixed there: a garbled tick mark, a tap handler that could swallow the next tap on some browsers, and follow-up fields shown before they applied (`when` on a field). After the fix round the lead checked again: a list question (typing an amount, then tapping a suggested row, kept both), a row left empty refused under its own field, the life-events question through both follow-ups into the plan, dependent fields appearing only after their choice, and Questions, ranking, the plan and pay dates at 375 px with no sideways scroll and no wrapped amount. Not seen on screen: the earmark question (none of the page's nine people has both a goal and unlinked savings; it is covered by test EARMARK and by the smoke test's field answers). Still unchecked: a real iOS or Android device (keyboards, safe areas), a screen reader, reduced motion, 320 px.

- Width 400 px and 320 px: no sideways scroll (long input hashes in the panel, Arabic transcripts, the twelve month fields, the step list).
- The sheet at phone width is fixed to the bottom of the viewport; check it does not cover the primary button for good, that Escape and Back close it, and that focus moves into it and back.
- Text and amount fields commit on change (blur or Enter). Check that iOS and Android keyboards fire it, and that a re-render does not drop focus or the keyboard.
- Tapping a button while a field still has focus: the field's change re-renders first, so `app.js` remembers the button from `pointerdown` and dispatches it after the change. Check that the first tap after typing is neither lost nor doubled, with a mouse, a finger and the keyboard.
- The step list keeps the current step in view by setting its own scroll, never by scrolling the page.
- Focus after a screen change lands on the heading; after a tap it returns to the same control.
- Both themes from the device setting and from the panel's theme switch; contrast of chips, banners and the dashed "not part of this demo" buttons in dark mode.
- Arabic text renders in IBM Plex Sans Arabic, right to left, with Arabic-Indic digits intact; mixed Arabic and digits in quotes.
- Reduced motion: only colour transitions exist; confirm none run when reduced motion is set.
- Safe-area insets on a notched phone (top bar, bottom of the sheet).
- Screen reader: the step label is announced on change; switches announce on and off; pressed chips announce pressed.


## Design pass (document 22): the app's components, reproduced

The page is plain HTML, so each piece reproduces an existing component closely enough that production is a swap. Read-only sources under `src/`; nothing there changed.

| Prototype piece | Reproduces | What differs |
|---|---|---|
| `journeyFrame` (top bar) | `onboarding/JourneyFrame` | The builder's three parts (Start, A few questions, Your plan) with only the current part's name under them; Skip opens the leaving sheet; the Arabic draft mark sits here. The step count lives only in the reviewer's step list |
| `buddgyHead`, `buddgyFace` | `ai/BuddgyIcon` + `onboarding/BuddgyHead` | SVG paths and keyframes ported for ten moods only (awake, listening, thinking, curious, done, happy, wink, worried, sleepy, offline); no `look`, no whole-orb reactions. Mood follows the screen and, on the plan, the status: happy only when everything is covered, worried when short, never alarmed |
| `heroBand` | `hero/HeroBand`, `BandBar` | Band colours mapped to `--flow-band-*` tokens copied from the app; one reveal: the status at the top of the plan (the per-day and first-picture reveals went with the onboarding) |
| `capsule` | `budget/builder/FreeCapsule` | Shows "left after what you must pay" (income less needs, dated bills and what is owed) on Build it yourself; on the question flow the same figure is a slim line in the top bar with was and now |
| `learningNote` | `budget/LearningNote` and the "why" of `goals/detail/CoachCard` | One sentence plus a "Why" that opens; wording from document 11 (E01, E03, E05, E07, E11, E12, E18, E20, E23) |
| `pickerRow`, `.rows` | `ui/PickerRow` in a divided `Card` | 52 px rows; open the picker sheets below |
| `segmented` | `ui/SegmentedControl` | Used for how often (five options, as the review asks), weekday, yes/no, debit/credit and single choices of up to four |
| `tiles` | `ui/SelectableCard` | Lucide outline icon and the tick; used for how to tell me, housing, life events, what support covers and any several-choice answer |
| `fillBar` | `ui/progress` with two labels | A bill's money set aside and its monthly pace |
| `emptyState` | `ui/EmptyState` | Buddgy in the illustration slot: thinking while loading, offline when offline, sleepy when empty |
| `confetti` + `.goal-confetti` | `goals/celebrate` confetti in `globals.css` | Only after "Use this plan" when the plan's status is `ok` (stricter than "covered": a covered month with a short week gets no confetti) |
| `cheerSheet` | `goals/celebrate/MilestoneCheerSheet` | Once, when the first plan is shown with status `ok` |
| Picker sheets (`screens/pickers.js`) inside the sheet frame | `modals/ModalShell` + `V3SheetHeader` + `ui/PickerSheet` | A choice is held in the sheet; Done applies it, Close, Escape or Back discards it; focus moves in and returns to the opener |
| Day sheet | `ui/DayOfMonthSheet` | The 1 to 31 grid and the big ordinal |
| Date sheet | `ui/DatePickerField` + `UnifiedDatePicker` | A month grid with previous and next; a month-only mode (twelve months) for answers where only the month is known |
| Currency sheet | `ui/CurrencySheet` / `CurrencyField` | Search, popular, all held, then currencies with no held rate (said so); no gold or second currency |
| Country sheet | `ui/CountrySelect` | Search, popular (Egypt, Saudi Arabia), every country the browser can name |
| Category sheet | `expenses/CategoryPickerSheet` | Text tiles by group; used for a number found in edited words |
| Provider sheet | `payments/ProviderPickerSheet` | Egyptian banks and wallets as text tiles with an initial, no logos (public link); elsewhere "Type your bank's name" |
| Number sheet | `ui/NumberPickerSheet` + the studio stepper | Presets 0 to 12 and one more / one less; count answers |
| Option sheet | `ui/OptionSheet` | A single choice of more than four |
| AmountHero / AmountField | `ui/AmountHero`, `ui/AmountField` | The large amount with its currency as a tappable unit for a one-amount answer; rows elsewhere |
| `dragRow` on "When money is short" | The `Reorder` pattern of `goals/SplitSavingsSheet` | HTML drag and drop for a mouse, pointer events on the grip for touch and pen (same `rankMove`); Move up and Move down kept for keyboards and screen readers |
| Stacked bar, next three moves | New (section 6) | Segments in `--color-cat-1..6`, each opens its step's sheet; moves read from the dated ledger |
| Month grid | New (section 6) | Twelve amount fields in a four-column grid |
| Motion tokens | New (section 6) | `--ease-pop` `cubic-bezier(.22,1,.36,1)`, `--dur-pop` .22 s, `--dur-sheet` .18 s; transforms and opacity only; all off under reduced motion |

Tokens: the page now defines the app's own names (`--color-brand-*`, `--color-cat-1..6`, `--flow-band-*`) for light and dark, and every new rule uses them.

Not done from document 22, and why: the currency sheet has no gold or second currency; Buddgy's line is the screen's existing lead sentence, not a new line per screen.

Polish round (earlier): one chapter name under the segments; a short week, a missing answer and a shortfall use the amber tokens (red is kept for errors: a failed save and a card whose words do not match); the month-only sheet; pointer-event dragging. Its income-reveal and first-picture items went with the onboarding in Round 13.

## Arabic (decision D37): what is draft and what is held

- **Language toggle.** The app's `LanguageToggle` (a two-option segmented control) on the person chooser, in the Test menu and in the reviewer panel. `state.lang` is display only: it is not part of the plan key and never reaches the engine; the smoke test checks the input hash is the same in both languages for every person at every stage, and that the engine gives the same plan with the page's language set to Arabic.
- **Right to left.** `dir="rtl"` and `lang="ar"` on the phone frame; logical properties only (checked); chevrons mirrored; the segmented progress, the stacked bar and the timeline follow the frame's direction; amounts, codes and percentages are isolated left to right (U+2066 to U+2069) with Western digits; IBM Plex Sans Arabic by `lang`. The person's own words are shown exactly as said. The step list and the reviewer panel stay in English.
- **Draft.** `copy.ar.js` holds a DRAFT in simple Modern Standard Arabic for every interface key that is not held (870 strings after Round 13: the onboarding's strings were removed and the builder's added), every engine template the people produce (by template, which is what the key hashes), and the plain engine strings with no key (options, help lines, suggested rows, checklist parts, Ask Buddgy titles, category and group names, answer-check messages; by exact text plus patterns for sentences that carry a name or a slow-month label). Counts are written so no agreement is needed ("المتبقي: 3"). Every Arabic screen carries the chip "مسودة للمراجعة" in the top bar.
- **Held (O5, O7), not drafted:** 16 interface keys listed in `HELD` in `copy.ar.js`. Round 13 removed the 21 that belonged to the onboarding (the AI consent line and card, the message-tracking disclosure and headings, the reminder lines and labels, the voice-note retention line) with their screens, and added the three legal-risk sentences of the proposed debt order (`plan.proposed_order`, `rank.suggested_why`, `plan.extra_why_legal`). Left: the advice disclaimer, the legal-risk sentences on the ranking screen, in a debt's sheet and in a debt's description, the legal-risk chip and tags, the "speak to the lender" and consequence wording, the shortfall and ranking leads, the shared-ranges sentence and Ask Buddgy's promise; and any engine text that names cheques, a trust receipt or legal risk. In Arabic they show in English inside `<span lang="en" dir="ltr">`, followed by "هذا النص ينتظر مراجعة قانونية قبل ترجمته". The smoke test asserts no held key or held engine text has an Arabic string, that every interface key has a draft or is held, and that no Arabic string is left for a key that no longer exists.
- **A missing string is listed, never hidden.** `t()` and `eng()` record every key rendered in Arabic with no draft (`MISSING`); the smoke test renders every screen for every person in three states and every sheet in Arabic, and fails with the list. Two new engine paragraphs from the engine's fix round were caught this way and drafted.
- **Native writer first:** the question and explanation texts (council 3), then the rest. Egyptian colloquial versus Modern Standard Arabic is still a product decision.

## Accessibility (WCAG 2.1 AA, from the static audit)

All seventeen items are done; the smoke test asserts 1, 4, 5, 6, 8, 10, 12, 13 and 17 on every rendered page (24,715 pages).

1. `app.js` sets `document.documentElement.lang` and `dir` on every render; the header, step list and reviewer panel are pinned with `lang="en" dir="ltr"`. A held English text in Arabic is a `<span lang="en" dir="ltr">`; the word العربية in the English language row is a `<span lang="ar" dir="rtl">` (copy.js marks the run, view.js writes the span in text and an isolate in attributes).
2. `--border-strong` (3:1 or more in both themes, table below) on inputs, selects, text areas, the segmented track and every unselected selectable control (chips, tiles, option cards, the scenario, category, provider and person cards, picker rows, switches); the "free" bar segment and its dot are outlined.
3. The band's second text colour and the chip background are changed (table); every 11 px text is now 12 px (`.hero-chip`, `.hero-cells small`, `.cap-top small`, `.fill-labels small`, `.dow`, `.trim-bars small`, `.draft-chip`, `.tag`).
4. One `<div id="live" role="status" aria-live="polite">` after the page, written by `app.js` with `announce(prev, state, action)` from `view.js` (pure, tested): the live figure's "was, now", a finished topic ("Home: done"), "Moved to position n.", and a refused answer's first error. No `role="status"` or field `role="alert"` is re-created in the phone.
5. The first-plan cheer is found as a sheet: focus moves in, Escape and Back close it (Back sets `cheered`), focus returns to the screen's title.
6. While any sheet is open the top bar and the screen are `inert`.
7. The stacked bar is a picture (`role="img"` naming every part); the rows under it open the step sheets, now including "kept aside" and "left over".
8, 9. One pattern: `role="group"` around `aria-pressed` buttons (language, how often, segmented controls, both day grids, choice fields); a chosen segment shows the tick; segments are 44 px tall.
10. Hints and errors sit outside the `<label>`, with ids, tied by `aria-describedby` (inputs, picker rows, choice groups); a refused field has `aria-invalid="true"`.
11. Month inputs are named in full (Arabic shows the full month name); the name field went with the onboarding.
12. Every `aria-label` starts with the visible text: "Move up: Bank loan", "In EGP: change the currency", a calendar day "5, 5 December 2026"; checked in both languages.
13. The owed list on "Which would you pay first?" is an `<ol>`.
14. The chapter name may wrap; month grids use `repeat(auto-fill, minmax(88px, 1fr))`.
15. `.btn.off` was unused and is removed.
16. Buddgy's idle loops run three times and rest; confetti falls once.
17. `aria-haspopup="dialog"` is set in `ui.js` for every action that opens a sheet; the phone is in a `<main id="main">` with a skip link to it.

### Token fixes proposed to the design system

| Token | Theme | Before | After | Contrast before | Contrast after |
|---|---|---|---|---|---|
| `--border-strong` (new, the app's `border-strong`) | light | `--border` #DDE6E4 | #788B88 | 1.27:1 on card, 1.18:1 on page | 3.59:1 on card, 3.33:1 on page, 3.15:1 on elevated |
| `--border-strong` | dark | `--border` #25302E | #627572 | 1.31:1 on card | 3.66:1 on card, 3.94:1 on page, 3.37:1 on elevated |
| `--flow-band-fg-2` | light | #CDEDE8 | #D6F2ED | 4.49:1 on the band | 4.73:1 |
| `--flow-band-mix` (hero chip) | light | #2C8A7F | #257F75 | 4.16:1 (white text, 11 px) | 4.80:1 (12 px) |

Dark values of the band were already above 4.5:1 (6.58:1 and 10.64:1).

## Final interface round: other changes

- **Held texts (document 23, Part B3):** 21 more keys held at the time; after Round 13 the held list is 16.
- **Slow month (D39):** covered in a usual month but short in a slow one: the headline "Covered in a usual month. In a slow month you would be short by Y on what you need." with the hold-back line when `holdBackPossible`, amber, Buddgy thinking, no cheer or confetti. A shortfall or a dated cash gap adds the slow-month figure as a second sentence. `cashflow.lean` shows as an amber banner on the pay-date screen. "Do your slow months usually come at the same time?" renders from its fields (checked with two varying incomes, both languages).
- **Saudi Arabia:** What I know says "Inflation is held for Saudi Arabia; saving rates and gold are not, so those parts use your own numbers." (from `plan.n.market`).
- **Gold:** a gold line's sheet and the prices screen show the engine's note "Valued at one market price; a dealer's buying price is lower."
- **Reviewer panel:** "Jump to the finished plan", "Start from the beginning" and changing person keep the language and theme.
- **Engine "null":** the final engine prints no "null"; the page no longer hides any Ask Buddgy paragraph and the smoke test asserts it.

## The app mockup (`mockup.html`)

A second entry page that shows only the journey, like the app. It uses the same modules, state and engine as the lab; the difference is `state.mode: 'app'`, set by `app.js` when the page has `[data-app]`. `index.html` (the reviewer lab) is unchanged apart from loading its styles from `styles.css`, which both pages share.

- **Layout:** on a phone (520 px or narrower) the journey fills the screen edge to edge, with safe-area insets on the top bar and on the sticky primary button area. Sheets rise from the bottom. On a wide screen it is one phone-sized frame on a quiet background. There is no lab title, step list, reviewer panel or "Under the hood".
- **"Who would you like to test as?"** comes first:
  - "Start empty: use my own numbers" (the screen's primary button), which is start C (Omar: no tour, the profile only);
  - a card per person, each with a one-line description and a tag (both languages);
  - the language toggle.
- **People offered:** the four starts of document 24 first, each with a tag (Mohamed, start A; Rana, B; Omar, C; Samir, D), then Karim, Salma, Hassan, Nour, Youssef, Layla, Mona, Tamer, Dina (converted to app records), and two more invented people in `demo-people.js`:
  - Faisal, who lives in Riyadh and plans in riyals;
  - Lena, who lives in Berlin and plans in euros, with no local prices held.

  The two extra people are in `APP_PEOPLE`; the lab lists `PEOPLE` (the four starts and the nine earlier people).
- **Inside the journey:** the reviewer lines are gone in this mode (the "X chose Y" note and the "Simulation" card). The recorded answers remain only as a dashed "Test helper: fill with [name]'s answer" chip under a question. A person with no recorded answers (Rana, Omar, Samir) has no helpers.
- **Test menu:** a labelled 44 px button that sits above the primary button area. It opens a sheet with:
  - switch person, restart, and back to the list of people;
  - jump to a stage (Budget, Questions, Your plan, Pay dates, Build it yourself); stages from Your plan on start from the person's recorded answers;
  - language, theme, and plan currency;
  - first income 2,000 lower or higher, and where they live.

  Everything in it is in both languages.
- **Leaving and coming back:** state is kept in memory for the tab's life. Leaving resumes on the question card.
- **Files `mockup.html` loads:** `styles.css` and `app.js`, plus the modules it imports:
  - `view.js`, `state.js`, `model.js`, `ui.js`, `lab.js`;
  - `copy.js`, `copy.ar.js`, `places.js`, `demo-people.js`, `demo-market.js`;
  - `screens/` (after, budget, build, cards, fields, kit, pickers, plan, question, records, tester); `adapter/` (fromApp); `data/app-records.js`;
  - `engine/` (allocate, cashflow, catalog, debts, explain, fields, keys, money, normalize, options, plan, policy, project, questions, readiness, reference, schedule);
  - `intake/` (answers, numbers, reread, resolve, typed);
  - `market/` (guard, packs);
  - `data/` (countries, held-rates, personas, snapshot).

  `index.html` now also loads `styles.css`.

## Credit cards (D40), what could not be placed, Start empty wording, living short

- **Cards:**
  - **What I know:** a credit card is listed under its account as a card; its limit, what is owed and available are on the plan's "Your cards" (the onboarding's "Where it lives" screen is gone).
  - **Card questions:** `card.inFull:`, `card.costs:` and `card.due:` render from their fields. The costs are a multi-choice of the person's own lines, shown by category name, never a key. `card:removed.` is worded by the page ("You removed a card that still carried a balance…") because the engine's sentence names a card it no longer has (it printed "null").
  - **"on [card]" tag:** a line paid by a card carries it in the plan lines, step sheets, its line sheet and Build it yourself. The line sheet says when the money leaves.
  - **Build it yourself:** a "Paid with" picker sheet (cash or account, or a credit card) writes `paidBy`.
  - **"Your cards" on the plan:** limit, owed, available, how it is paid, and the costs on it. `growthText` and `limitText` are amber, red only on a shortfall plan.
  - **Pay dates:** the engine's ledger, so card-paid costs never leave cash on their own day and the card payment sits on its due day (smoke checks both).
  - **Teaching note** (`cards`) where a card is first shown.
  - **Ask Buddgy:** the two card topics are drafted in Arabic.
- **Demo people with cards** (display-only answers appended in `demo-people.js`):
  - Nour pays her card in full: groceries and fuel on it, due on the 25th, limit EGP 60,000.
  - Karim carries a balance: eating out and video streaming on it, EGP 2,250 a month, due on the 5th; the balance grows, shown amber.
- **Not placed:** `plan.notApplied[]`, `paid_by_cleared` and `card_missing` show on What I know and the plan as "I could not place this yet: …", with "Add it to my plan" (to Build it yourself). Lena carries one such answer (fuel, EUR 90).
- **Card options:** "Keep what I have", "already inside", "replace with separate amounts", "None of these" and "another payment" are drafted in Arabic, keyed by template. An option that needs an amount shows its field inline (smoke stub). The "whole year or several payments" question renders its count and months.
- **Start empty** is start C (Omar): no tour, only a country and a currency. The question card asks income first, and "% known" says "Nothing to measure yet. Start with what you earn." until there is something to measure.
- **Living short:** when `verdict.livingShort` > 0 on an `ok` plan, the headline uses the engine's `livingText`, in amber, with Buddgy thinking and a link to the trims.
  - The happy state, the cheer and the confetti follow `verdict.fits`, and also need status `ok`. A dated cash gap arrives with `fits` true (Hassan, Faisal), and a happy face over "cash runs short on…" would contradict the headline.
- **Leaked record ids:** an engine sentence that falls back to a record id ("spend.food.groceries.0 is listed…", `support.overlap`) shows the category's name instead. Smoke fails on any raw category key in visible text.

## Smoke test totals

Round 14 (`node smoke.mjs` then `node check.mjs`, one at a time): smoke about 48 seconds (limit 55), now also accepting Buddgy's estimate on every amount screen the walks reach that has one (26 per run), each checked to move the plan's outgo by exactly the amount the screen showed and never to raise "% known"; all 84 actions offered and used. `node check.mjs` 40,602 checks (179 named tests).

Document 25 round, `node smoke.mjs` then `node check.mjs`, one at a time: smoke about 42 seconds (limit 55; the random walk is now 500 steps a person, was 700): 23 walks to the plan using only tiles, amounts, Continue and Skip, through ranking where needed (all 15 app people in English, the four starts in the app mockup and in Arabic with every step scanned for English), each answer shape used, the document 25 rules on about 8,800 question-flow pages, all 83 actions offered and used, the topic-end screen when Mohamed's needed questions are done, the estimate shown and labelled from the plan's own figure. `node check.mjs`: 40,568 checks, ACCEPT-A prints free to spend EGP 29,199, Dahab EGP 2,143 a month, next payday 24 Dec 2026.

Earlier rounds:

From the final run of Round 13, `node smoke.mjs` then `node check.mjs`, one at a time:

- `node smoke.mjs`, about 44 seconds on this laptop (hard limit 55 seconds): 20,859 renders in all, including 5,769 in the sweep, a 6,300-step walk over 9 people (the four starts and every other earlier person), 116 scripted presses, 343 questions answered through their fields with 114 bad values refused, 448 Ask Buddgy answers checked figure by figure, 84 picker sheets, 1,262 Arabic renders and 428 app-mockup pages; all 77 actions offered and used; accessibility checks on every rendered page; no removed onboarding screen, action or string reachable; each of the four starts reaches a plan; start A asks nothing the tour recorded; start C asks income first; an intent changes only the shared part; every interface string drafted in Arabic or held; no "loan" in any text; nothing tagged "not part of this demo".
- The 320 px check is still a static CSS check (Node cannot lay out a page).
- `node check.mjs`: 40,568 checks passed (176 named tests), including ACCEPT-A, which prints Mohamed's figures.
