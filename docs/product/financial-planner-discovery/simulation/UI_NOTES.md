# Interface notes

The simulation page is the reference for the interface (document 21, D). Files: `index.html` (layout and the one stylesheet), `app.js` (wiring only), `state.js` (every state change, through `reduce(state, action)`), `model.js` (everything computed from the state, memoised), `ui.js` (the only place controls are written), `copy.js` (the words), `screens/*.js` (one function per screen), `view.js` (phone frame, step list, reviewer panel), `demo-people.js` (Dina, display-only) and `demo-market.js` (invented later prices). Nothing in `engine/`, `intake/`, `market/`, `validation/`, `review/`, `check.mjs` or `data/personas.js` was changed by this work (another session changed `engine/`, `intake/` and `check.mjs` during it; the page was re-checked against their final state). `check.mjs` line 473 asserts the income card's wording ("15,000 each pay, about EGP 30,000 a month"), so that sentence must not change without it.

`index.html` loads one module, `app.js`, which imports: `view.js`, `state.js`, `model.js`, `ui.js`, `copy.js`, `demo-people.js`, `demo-market.js`, `screens/onboard.js`, `screens/words.js`, `screens/build.js`, `screens/plan.js`, `screens/after.js`, `screens/fields.js`, and from the engine `engine/plan.js`, `engine/allocate.js`, `engine/catalog.js`, `engine/policy.js`, `engine/money.js`, `engine/reference.js`, `intake/resolve.js`, `data/personas.js`, `data/snapshot.js` and everything those import (all of `engine/`, `intake/answers.js`, `intake/numbers.js`). Republish the whole `simulation/` folder except `validation/`, `review/` and the `.mjs` test files. Google Fonts is the only external request.

## Screens

Each screen has one job and one primary button. The top bar on every screen shows the step ("Step 9 of 16: Questions"), Back (one screen back, answers intact; on the first screen it opens the leaving sheet) and Close (the leaving sheet).

| # | Screen | Its one job | Primary action |
|---|---|---|---|
| 1 | You | Name, country, language, planning currency | Continue |
| 2 | How would you like to tell me? | Talk, type, or just ask me; the AI consent line appears only for talk or type | Agree and continue (talk, type) or Continue (ask me); "Not now, ask me instead" needs no consent |
| 3 | Money in | One card per income: amount, frequency chips, the picker that fits (weekday; next pay date; two days; day of the month; slow month for varying pay; twelve month amounts for seasonal pay); each pay and a month both shown; add another, with a count | Continue |
| 4 | Where it lives | Accounts and cards together, a card under its account or alone, counts in the heading, a locked certificate marked with its date | Continue |
| 5 | The big things | Home, who depends on you, do you owe anyone; each tap is saved as an answer at once | Continue |
| 6 | Your words | The transcript or typed text, right to left when Arabic, kept and reopenable | Read my words |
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

Six, each a disabled button with a visible tag, wired to nothing. The smoke test fails on any button without an action that is not both disabled and tagged. Every question is now answerable from its own fields, so no question control is tagged.

| Control | Where | Why |
|---|---|---|
| Another country | You | Market values exist for Egypt only |
| US dollar, Saudi riyal (planning currency) | You | The engine cannot plan in a currency other than the snapshot's base (`buildPlan` with `planCur: 'USD'` throws); money in dollars is still planned, converted to pounds |
| Correct a word / Edit the text | Your words | The words are a recorded model output; editing them would need the model |
| Ask Buddgy | Your plan | The chat is not part of the simulation |

Also held for review: the legal-risk sentence on the ranking screen uses moment E21's wording, and the "looks low" card E22's; both are held for the local reviewer (document 11) before they ship. "This looks low" appears only for Dina, through an invented range marked verified for the demo: no verified range exists (K7).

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

## Smoke test totals

From the final run, `node smoke.mjs` then `node check.mjs` back to back:

- `node smoke.mjs`, about 29 seconds on this laptop, with a hard 55-second limit that fails the run rather than hanging: 13,735 renders in the sweep (every screen, all nine people, after each recorded answer, with and without the words saved, in all three versions of the month, plus every sheet, state, tab and price version); every open question of every person answered through its fields with made-up values (199 answers), each after one bad value that is refused, shown under its field and kept in the form (66); a seeded random walk of 2,000 actions per person (18,000), drawn only from the controls in the rendered HTML and typing adversarial values into every field, restarting every 300 steps from set points in turn, with Back checked from every step; 102 scripted presses for rare paths; 50,204 renders in all; all 17 screens; all 93 actions offered and used; 6 tagged controls.
- After every render: no exception; no `undefined`, `NaN`, `null` or `[object Object]`; no HTML comment; no banned word (obligation, tier, sinking, allocate, waterfall, amortis, liquidity, provenance, snapshot), no exclamation mark and no YYYY-MM-DD date in the phone's text; no section heading repeated on a screen; no duplicate id; exactly one primary button per screen; every `data-act` handled; every button without an action disabled and tagged; funded + held for ranking + not assigned = income. After every walk step the action changed the state, unless it was a pressed chip, an open sheet's own button, a field, a reset, a new error, or a save whose errors are shown.
- Static: no raw `<button`, `<input`, `<select>` or `data-act=` outside `ui.js`; no colour literal outside the `:root` token blocks.
- `node check.mjs`: 29,360 checks passed (101 named tests). It asserts the Money in sentence "15,000 each pay, about EGP 30,000 a month"; keep it.
