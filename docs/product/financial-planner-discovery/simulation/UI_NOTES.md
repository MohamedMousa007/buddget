# Interface notes

The simulation page is the reference for the interface (document 21, D). Files: `index.html` (layout and the one stylesheet), `app.js` (wiring only), `state.js` (every state change, through `reduce(state, action)`), `model.js` (everything computed from the state, memoised), `ui.js` (the only place controls are written), `copy.js` (the words), `screens/*.js` (one function per screen), `view.js` (phone frame, step list, reviewer panel), `demo-people.js` (Dina, display-only) and `demo-market.js` (invented later prices). Nothing in `engine/`, `intake/`, `market/`, `validation/`, `review/`, `check.mjs` or `data/personas.js` was changed by this work (another session changed `engine/`, `intake/` and `check.mjs` during it; the page was re-checked against their final state). `check.mjs` line 473 asserts the income card's wording ("15,000 each pay, about EGP 30,000 a month"), so that sentence must not change without it.

`index.html` loads one module, `app.js`, which imports: `view.js`, `lab.js` (the reviewer panel), `state.js`, `model.js`, `ui.js`, `copy.js` (the catalogue), `copy.ar.js` (the Arabic draft), `places.js` (countries and currencies), `demo-people.js`, `demo-market.js`, `screens/onboard.js`, `screens/words.js`, `screens/build.js`, `screens/plan.js`, `screens/after.js`, `screens/fields.js`, `screens/kit.js` (the app's pieces reproduced), `screens/pickers.js` (the picker sheets), and from the engine `engine/plan.js`, `engine/allocate.js`, `engine/catalog.js`, `engine/policy.js`, `engine/money.js`, `engine/keys.js`, `engine/explain.js`, `engine/reference.js`, `intake/resolve.js`, `intake/reread.js`, `intake/typed.js`, `data/personas.js`, `data/snapshot.js`, `data/countries.js`, `data/held-rates.js` and everything those import (all of `engine/`, `intake/`, `market/packs.js`). Republish the whole `simulation/` folder except `validation/`, `review/` and the `.mjs` test files. Google Fonts is the only external request; no model is called from the page.

## Screens

Each screen has one job and one primary button. The top bar on every screen shows the step ("Step 9 of 16: Questions"), Back (one screen back, answers intact; on the first screen it opens the leaving sheet) and Close (the leaving sheet).

| # | Screen | Its one job | Primary action |
|---|---|---|---|
| 1 | You | Name; where you live (Egypt, Saudi Arabia, or any country from a list), with a plain line on what the plan will use there (local prices held with their date; proposed and waiting for approval; or none: your own numbers and exchange rates only); the plan currency (the usual one where you live, EGP, USD, SAR, or any of the 141 held currencies from a list). A country suggests its currency and never sets it. The language choice is hidden until the Arabic text exists | Continue |
| 2 | How would you like to tell me? | Talk, type, or just ask me; the AI consent line appears only for talk or type | Agree and continue (talk, type) or Continue (ask me); "Not now, ask me instead" needs no consent |
| 3 | Money in | One card per income: amount, frequency chips, the picker that fits (weekday; next pay date; two days; day of the month; slow month for varying pay; twelve month amounts for seasonal pay); each pay and a month both shown; add another, with a count | Continue |
| 4 | Where it lives | Accounts and cards together, a card under its account or alone, counts in the heading, a locked certificate marked with its date | Continue |
| 5 | The big things | Home, who depends on you, do you owe anyone; each tap is saved as an answer at once | Continue |
| 6 | Your words | The transcript or typed text, right to left when Arabic, kept and reopenable. "Edit my words" makes it editable; "Check my changes" re-reads it with `reread` and shows, with nothing saved: how many cards are unchanged, each changed amount (Update / Keep the old amount), words no longer in the text (Keep the card / Change it / Remove it), each new number as a new card picked from the category library (a suggestion is highlighted but needs a tap) or ignored, and sentences that could not be read with a way to add a line by hand. "Use my changes" applies only what was tapped, through resolve/apply; "Cancel my changes" restores the text | Read my words; in editing, Check my changes, then Use my changes |
| 7 | Here is what I understood | Cards grouped by part of life with the quoted words; "same as this one?" with its choices; a spoken amount and a misheard amount each need their own tap; keep, change the amount, remove; nothing saved until Save | Save these N cards |
| 8 | Your first picture / What Buddgy knows | What comes in, what you must pay, what is left; the checklist with a status in words; what the money rests on as amounts and "about N in every 100"; the level in words. No bar, no score | "Answer N quick questions" (the needed ones, from `questionSummary`), or See my plan when none is needed; a quiet line "M more would make it sharper" |
| 9 | Questions | One question, drawn only from its `fields`: one labelled control per field (amount and count with the currency, rate in % a year, day as a 1 to 31 select, date as a date field, text, choice chips, several where `multi`, list rows with the engine's suggested names as one-tap rows and Add another). "Save my answer" goes through `answerFromFields`; each error shows under its field and nothing typed is lost. Progress as "Needed: 2 of 3", then "Optional: these make the plan sharper". One None per question (a "None" option in the field replaces the button and clears the other choices). "Answer as [name]", Not sure, Later always there | Save my answer while a needed question is open; Build my plan now once none is |
| 10 | When money is short | Needs shown covered or not; one list of everything else owed, legal risk flagged and explained, ordered with Move up and Move down; the plan updates on each move | Use this order, then Continue |
| 11 | Suggested trims | Each trim: what it frees, what that buys, by when; accept or decline; the three versions of the month | See my plan |
| 12 | Your plan | At the top: the headline from the status, a sentence when a family loan gets less than it asks, the level, where the money goes (each step opens a sheet), and Use this plan / Change something / See the pay dates. Below, folded rows with a one-line summary each: every line by kind (each opens its sheet), when your safety net is ready, when each debt is cleared (the two debt orders compared truthfully), goals, bills with a date, money that frees up later, if income or prices move (each row opens a sheet with the steps that get less), what would make it sharper | Use this plan |
| 13 | Pay dates | Each pay period: due items, daily amount, what to move, what to hold back, what is left; the date cash runs short, or the date the money runs out | Back to the plan |
| 14 | Prices updated | The effect of the later prices on the person's own numbers; the plan is never recalculated silently | Make a new version with these prices |
| 15 | Two things that keep the plan true | Message tracking with its disclosure and a real Not now; then reminders as three separate switches | Continue (each decision in turn), then Go to my plan |
| 16 | Build it yourself | The same profile as the guided path: every line already saved (from the words, the answers and onboarding) with its amount editable, lines added from the category library, the running total and the same headline; a custom line asks for a name and a parent group | Use this plan |
| 17 | Leaving (a sheet) | "Your answers are saved. Leave for now?" on Close, on Back from the first screen, and on the step list | Stay |
| - | Screen states (reviewer) | The plan loading, offline, after a failed save (with Try again), and empty (before any income) | Back, or Try again |

## Reuse and new pieces (names from document 12, section 2)

| Screen | Reuses | New, needs the owner's approval |
|---|---|---|
| You | `StepAbout` layout, `OptionChip` | Currency chip row always shown |
| How to tell me | `SelectableCard` | Consent line |
| Money in | `IncomeSheetForm`, `PaydayFormBody`, `AmountField`, `DayOfMonthSheet` | Pay-date picker for weekly and two-weekly pay; twelve-month amounts for seasonal pay |
| Where it lives | `AddAccountSheet` with its card section | Nothing (the "locked until" chip is an existing chip) |
| The big things | `OptionChip`, toggle rows | Nothing |
| Your words | Voice capture from chat (`useChatVoice`), text area | Microphone on this screen |
| What I understood | Buddgy proposal cards (`PreviewModel` batch) | Quote line on the card; the read-back and "not in your words" notes are compositions |
| What Buddgy knows | List rows, chips | Document 12 names an evidence bar. The brief for this round says no bar, so it is built as four list rows (amount and "about N in every 100"); the owner should choose |
| Questions | Studio question cards and controls; proposal card pattern for "looks low" and "same as this one?" | Nothing |
| When money is short | List rows | A reorderable list (move up, move down) |
| Suggested trims | `PlanFlow` review rows | The trim card (a composition) |
| Your plan | `PlanFlow` review, `LineSheet`, `ActivateSheet`, `HeroBand` | Scenario chooser (three `SelectableCard`s); source block in the line sheet; step totals that open a sheet |
| Pay dates | Paydays timeline rows | Period card (a composition) |
| Prices updated | `ModalShell` or a banner row | Nothing |
| Keeping it true | `SmsBrandIntro`, `SmsSetupGuide`, `PushPrePromptSheet` | Reminder switches on the pre-prompt |
| Leaving | `ModalShell`; the leave copy already exists unused | Nothing |
| Build it yourself | Category library (`engine/catalog.js`, document 12 section 3) | The library picker replaces the free name-and-icon sheet; the running total row |
| Every screen | | The top bar with the step label |

## Controls tagged "not part of this demo"

None. Every control does something real and deterministic, or it was removed; the smoke test asserts the list is empty. In this round: country and plan currency work for any country and every held currency; every amount (incomes, added accounts, manual lines, answers; one currency for all rows of a list answer) can be in its own currency, and money in a currency with no held rate is left out and the page says so; "Edit my words" works through `reread`; "Ask Buddgy" is a sheet answering from `topicsFor`, `matchTopic` and `explain` only, stating that it answers from the plan's own numbers. No model is called.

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
| `journeyFrame` (top bar) | `onboarding/JourneyFrame` | Four segments with only the current chapter's name under them (fits at 320 px in both languages); Skip opens the leaving sheet; the Arabic draft mark sits here. The step count lives only in the reviewer's step list |
| `buddgyHead`, `buddgyFace` | `ai/BuddgyIcon` + `onboarding/BuddgyHead` | SVG paths and keyframes ported for ten moods only (awake, listening, thinking, curious, done, happy, wink, worried, sleepy, offline); no `look`, no whole-orb reactions. Mood follows the screen and, on the plan, the status: happy only when everything is covered, worried when short, never alarmed |
| `heroBand` + the reveal screen | `onboarding/RevealScreen`, `hero/HeroBand`, `BandBar` | Band colours mapped to `--flow-band-*` tokens copied from the app; three reveals: per-day after Money in, the first picture after the cards are saved, the status at the top of the plan |
| `capsule` | `budget/builder/FreeCapsule` | Shows "left after what you must pay" (income less needs, dated bills and what is owed) and a one-line "was, now" after an answer that moved it; pinned on the first picture, Questions and Build it yourself; no "to buffer" chip |
| `learningNote` | `budget/LearningNote` and the "why" of `goals/detail/CoachCard` | One sentence plus a "Why" that opens; wording from document 11 (E01, E03, E05, E07, E11, E12, E18, E20, E23) |
| `pickerRow`, `.rows` | `ui/PickerRow` in a divided `Card` | 52 px rows; open the picker sheets below |
| `segmented` | `ui/SegmentedControl` | Used for how often (five options, as the review asks), weekday, yes/no, debit/credit and single choices of up to four |
| `tiles` | `ui/SelectableCard` | Lucide outline icon and the tick; used for how to tell me, housing, life events, what support covers and any several-choice answer |
| `fillBar` | `ui/progress` with two labels | A bill's money set aside and its monthly pace |
| `toast` | `ui/ActionToast` | Stays until dismissed or replaced (no timer, so tests are deterministic) |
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
| Number sheet | `ui/NumberPickerSheet` + the studio stepper | Presets 0 to 12 and one more / one less; children and count answers |
| Option sheet | `ui/OptionSheet` | A single choice of more than four |
| Account sheet | `accounts/AccountPicker` | Which account an income lands in, which account a card is on |
| AmountHero / AmountField | `ui/AmountHero`, `ui/AmountField` | The large amount with its currency as a tappable unit for a one-amount answer and each income; rows elsewhere |
| `dragRow` on "When money is short" | The `Reorder` pattern of `goals/SplitSavingsSheet` | HTML drag and drop for a mouse, pointer events on the grip for touch and pen (same `rankMove`); Move up and Move down kept for keyboards and screen readers |
| Stacked bar, next three moves | New (section 6) | Segments in `--color-cat-1..6`, each opens its step's sheet; moves read from the dated ledger |
| Month grid | New (section 6) | Twelve amount fields in a four-column grid |
| Motion tokens | New (section 6) | `--ease-pop` `cubic-bezier(.22,1,.36,1)`, `--dur-pop` .22 s, `--dur-sheet` .18 s; transforms and opacity only; all off under reduced motion |

Tokens: the page now defines the app's own names (`--color-brand-*`, `--color-cat-1..6`, `--flow-band-*`) for light and dark, and every new rule uses them.

Not done from document 22, and why: the currency sheet has no gold or second currency; Buddgy's line is the screen's existing lead sentence, not a new line per screen.

Polish round: one chapter name under the segments; the income reveal shows nothing for "you must pay" until something is known; the screen after the first-picture reveal is "What Buddgy knows"; a short week, a missing answer and a shortfall use the amber tokens (red is kept for errors: a failed save and a card whose words do not match); the month-only sheet; pointer-event dragging.

## Arabic (decision D37): what is draft and what is held

- **Language toggle.** The app's `LanguageToggle` (a two-option segmented control) on the first screen and in the reviewer panel. `state.lang` is display only: it is not part of the plan key and never reaches the engine; the smoke test checks the input hash is the same in both languages for every person at every stage, and that the engine gives the same plan with the page's language set to Arabic.
- **Right to left.** `dir="rtl"` and `lang="ar"` on the phone frame; logical properties only (checked); chevrons mirrored; the segmented progress, the stacked bar and the timeline follow the frame's direction; amounts, codes and percentages are isolated left to right (U+2066 to U+2069) with Western digits; IBM Plex Sans Arabic by `lang`. The person's own words are shown exactly as said. The step list and the reviewer panel stay in English.
- **Draft.** `copy.ar.js` holds a DRAFT in simple Modern Standard Arabic for every interface key (964 strings), every engine template the people produce (193, by template, which is what the key hashes), and the plain engine strings with no key (options, help lines, checklist parts, Ask Buddgy titles, category and group names, answer-check messages; about 210 by exact text plus about 30 patterns for sentences that carry a name). Counts are written so no agreement is needed ("المتبقي: 3"). Every Arabic screen carries the chip "مسودة للمراجعة" in the top bar. English in `copy.js` is unchanged except where the polish items changed it.
- **Held (O5, O7), not drafted:** 13 interface keys listed in `HELD` in `copy.ar.js` (the AI consent line; the message-tracking disclosure; the reminders lines; the advice disclaimer; the legal-risk sentences on the ranking screen, in a debt's sheet and in a debt's description) and any engine text that names cheques, a trust receipt or legal risk (the standing question, its options, the ranking question's why line, an explanation paragraph). In Arabic they show in English, left to right, followed by "هذا النص ينتظر مراجعة قانونية قبل ترجمته". The smoke test asserts no held key or held engine text has an Arabic string.
- **A missing string is listed, never hidden.** `t()` and `eng()` record every key rendered in Arabic with no draft (`MISSING`); the smoke test renders every screen for every person in three states and every sheet in Arabic, and fails with the list. Two new engine paragraphs from the engine's fix round were caught this way and drafted.
- **Native writer first:** the question and explanation texts (council 3), then the rest. Egyptian colloquial versus Modern Standard Arabic is still a product decision.

## Smoke test totals

From the final run, `node smoke.mjs` then `node check.mjs` back to back, against the engine's state at the end of this round:

- `node smoke.mjs`, about 38 seconds on this laptop (hard limit 55 seconds): 10,266 renders in the sweep; 203 questions answered through their fields, 69 bad values refused and shown; 351 Ask Buddgy answers checked figure by figure; word edits; a seeded random walk of 700 actions per person (6,300); 181 scripted presses; 80 picker sheets opened, chosen and closed; 32 teaching notes; 974 Arabic renders (every screen of every person in three states and three currency and place pairs, checked for English left except the person's own words, names, currency codes, held texts, sources and reviewer notes; every sheet, Ask Buddgy topic and picker checked for undrafted strings); 24,715 renders in all; all 18 screens; all 110 actions offered and used; nothing tagged "not part of this demo".
- Design and polish checks as before, plus: the draft mark on every Arabic screen; the frame right to left; the same plan and input hash in both languages; no held text drafted; no rule fixing a width wider than a 320 px phone (a static check: Node cannot lay out the page, so the real 320 px check in a browser is still to do).
- `node check.mjs`: 34,047 checks passed (136 named tests).
- Known engine issue shown around, not fixed (engine not edited): an explanation paragraph can print "Cash runs short on null." when a short week has no date; the page leaves such a paragraph out, and the plan headline uses an undated sentence.
