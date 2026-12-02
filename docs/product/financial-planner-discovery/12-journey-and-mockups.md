# 12. Journey and mockups

Status: proposal for owner approval. The mockups are live in two pages. The app mockup shows the journey as it would look in the app, with a person chooser and "Start empty": https://claude.ai/artifact/CMdEfrxVDEGLnt7bCUkRJk (source `simulation/mockup.html`). The reviewer lab shows the same journey beside a reviewer panel: https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv (source `simulation/index.html`, `view.js`). Both links are in `16-simulation.md`; the screen list in sections 1 and 2 below is the earlier sixteen-step version, and section 6 says how the journey is now built. Each proposed screen there is filled by the prototype engine from an invented person. The page was rebuilt for beginners after the rulings of document 21; its screen list is in `simulation/UI_NOTES.md`, and where it and this document differ, this document governs.

**On "before".** "Before" screenshots of today's app were not taken, and none are described here. They need signed-in browser runs on the dev site (dev.buddget.app), which this project runs only on the owner's word; and the owner's own screenshots were not supplied (DECISIONS O1). The "today" column below is how the current code behaves, read from source in the two audits, not seen on a screen. The simulation's "Today and proposed" tab carries the same table. A set of before screenshots is a named step for when the owner asks for a dev-site run; until then no "before" image exists and the "after" screens exist only on the simulation page (the coverage audit lists this as gap 8).

## 1. The journey

```
 sign in
   |
 1 You (name, country, language, planning currency)
   |
 2 How would you like to tell me?  ---- Talk / Type ----> [AI consent] -> 4 your words -> 5 what I understood
   |                                                                                      |
   +---- Just ask me ------------------------------------------------------------------+ |
   |                                                                                    | |
 3 Money in  ->  Where it lives  ->  the big fixed things   (shown filled if 5 already covered them)
   |
 6 What Buddgy knows (checklist, level)  <----------------------------- reachable from anywhere, any time
   |            \
   |             7 Questions (open ones only)  --answers-->  back to 6
   |
 8 Your plan (review)  <->  9 Pay dates
   |
 accept  ->  10 two things that keep the plan true (message tracking, reminders)
   |
 the plan page: month view, pay-date view, checklist, "what you told me", Ask Buddgy
```

Onboarding is 1 to 6 with a first picture; the builder is 6 to 9. Leaving at any point lands on the plan page with the checklist, and returning continues from the next open question.

## 2. Screen by screen

"Reuses" names existing components or patterns from the audits. "New" marks anything that does not exist today and so needs the owner's approval under the design-system rule before it is built.

| # | Screen | Today (from code) | Proposed | Reuses | New |
|---|---|---|---|---|---|
| 1 | You | Name, country chips, language; currency is a static caption, changeable only by picking "Other" | Same fields; currency is a visible, editable choice; system Cash follows it | `StepAbout` layout, `OptionChip` | Currency chip row always shown |
| 2 | How to tell me | Not offered in onboarding. In the builder the free text is the first screen whenever online, with skip only after a failure | Three equal choices; consent line for the AI service; "just ask me" needs none | `SelectableCard` | Consent line |
| 3 | Money in | One monthly salary in base currency; four day chips; no account, no second source | One sheet per income: amount and currency, frequency chips, a picker that fits (a day, or a window of days), receiving account, take-home or not, steady, varying or seasonal (an amount by month); "add another" with a count | `IncomeSheetForm`, `PaydayFormBody`, `AmountField`, `DayOfMonthSheet` | A pay-date picker for weekly and two-weekly pay (today both use a day-of-month grid) |
| 3b | Where it lives | Three chips; the sheet closes after each save; no cards; count only on the reveal | Accounts and cards in one list; a card under its account or alone; "add another account", "add a card"; count in the heading | `AddAccountSheet` with its existing card section switched on | Nothing |
| 3c | The big fixed things | Not asked in onboarding | Home, who depends on you, do you owe anyone | `OptionChip`, toggle rows | Nothing |
| 4 | Your words | Builder only; 12 to 1,000 characters; no microphone; text deleted after a successful read | Voice or text; transcript shown for correction; kept and reopenable | Voice capture from chat (`useChatVoice`), text area | Microphone on this screen |
| 5 | What I understood | An "understood" list of matched question answers with edit; conflicts one at a time; profile fields are written before the user confirms | Cards grouped by part of life, each with the quoted words, new or update or already known, a "which one?" choice where the words are ambiguous, a "please check" on any amount not readable in the quote, "each month" shown on a cost whose schedule was not said, for the user to correct (K5); nothing saved until "Save" | Buddgy's proposal cards (`PreviewModel` batch with `missing` and `guessed`) | Quote line on the card |
| 6 | What Buddgy knows | A progress percent during questions; a five-row setup checklist on Flow | Rows per part of life with status; money by evidence; level in words; "what you told me" | List rows, chips | The evidence bar (small component) |
| 7 | Questions | A 91-node graph, four standard questions per run, back kept only in memory | Open questions only, by importance, each with why and "none", "not sure", "later" | Studio question cards and controls | Nothing |
| 8 | Your plan | Segment list with an "estimated" count; rationale only inside the line sheet; plan reasons and risks never shown; activation blocked while over income | A plain headline from the plan's status (something is still needed; short by how much and what is missed first; cash runs out on a date; or covered); level; three versions of the month (K1): "as you live now" (no trims), "with the trims you chose", "if you accepted every suggested trim"; where the income goes; every line with its source chip; safety net, debts, goals, known costs, money that frees up later, what changes if income or prices move, what would sharpen it; accept, change, ask Buddgy, pay dates | `PlanFlow` review, `LineSheet`, `ActivateSheet`, `HeroBand` | Scenario chooser (three `SelectableCard`s); the outlook cards are compositions of existing rows |
| 8a | A line | Amount, due day, essential, lock; rationale sentence | The reason in plain words; source, the user's own words, the calculation behind an estimate, the original amount and rate for anything converted, the step in the plan. On a lifestyle line, a **named trim** where one is offered ("trim eating out by 600 and the starter reserve is reached in March"), with Accept and Not now; nothing is trimmed until the user accepts (D24) | `LineSheet` | Source block; the trim card (a composition of existing rows and buttons) |
| 8b | Suggested trims | Not present | On the review, below the steps that still need money: what each step still needs, then the trims on offer one by one with their effect on the date; a declined trim is not offered again | `PlanFlow` review rows | Nothing new beyond 8a's card |
| 8c | Rank your debts (shown only in shortfall) | Not present | Needs and essential known costs are shown paid first. Then "Which would you pay first?": one reorderable list of everything else that is owed (debts, circle contributions, committed support, zakat; K3), with items that carry legal risk (signed cheques or a trust receipt) marked and suggested first, never applied without the user. Until ranked, the money left is shown as "not yet shared out"; the plan status stays "shortfall" and the list is named as something missing (K2). Held for the local reviewer before it ships to anyone but testers (DECISIONS O7) | List rows | A reorderable list (a recomposition of list rows) |
| 8d | "This looks low for a household like yours" | Not present | A card on a figure the user gave when it is below a verified range for their city group and household size: the range with its source and date, "Is that right?"; the user's figure is never changed (D22). Shown only when a verified range exists; the table of ranges starts empty, so the card does not appear until then (K7) | Proposal card pattern | Nothing new |
| 8e | Prices updated | Not present | A notice at the top of a plan opened after a material change: "Prices updated on [date]", the effect on the user's own numbers, "Keep this version" or "Make a new one"; never an automatic recalculation (D31) | `ModalShell` or a banner row | Nothing new |
| 8f | Same as this one? | Not present | A card shown before a record is written when something already held could be the same (D23): the candidates, "a different one", and the original words | Proposal card pattern | Nothing new |
| 9 | Pay dates | Not present. Flow shows balance divided by days to payday | Each pay period: what is due and when, the daily amount, what to move to savings, what to hold back for bills after the next pay, what is left; the date cash runs out, if it does | Paydays timeline rows | Period card (composition) |
| 10 | Keeping it true | One screen with two cards and a footer button; "Not now" on messages skips reminders too; Android denial shows nothing | One decision each, after the plan; message tracking with its disclosure and a real "Not now"; reminders as separate switches | `SmsBrandIntro`, `SmsSetupGuide`, `PushPrePromptSheet` | Reminder switches on the pre-prompt |
| - | Leaving | Skip leaves onboarding with no confirmation; device back exits the builder | One sheet: "Your answers are saved. Leave for now?" | `ModalShell`; the leave copy already exists unused | Nothing |

New pieces in total: a pay-date picker variant, the evidence bar, a source block in the line sheet, a quote line on proposal cards, reminder switches, a scenario chooser composed of existing cards, a reorderable debt list (8c). The trim card, the look-low card, the prices-updated notice and the same-as-this-one card are compositions of existing parts. Everything else is a recomposition. If the owner prefers, the scenario chooser and evidence bar can ship as plain rows first.

## 3. The category library

Replaces the free name-and-icon sheet as the first step of adding a line, in both guided and manual building.

| Group | Categories (default treatment) |
|---|---|
| Housing | Rent, home instalment, building fees and upkeep, property fees (all fixed) |
| Utilities and communications | Electricity, water, gas, home internet, mobile (fixed) |
| Food | Groceries, meals at work (needs); eating out, delivery (lifestyle) |
| Transport | Fuel, public transport, parking and tolls, car servicing (needs); car insurance, car licence (fixed); ride-hailing (lifestyle) |
| Family and children | Household allowance, family support, childcare (fixed); children (need); gifts and occasions (lifestyle) |
| Health | Regular medication, health insurance (fixed); doctors and medical (need) |
| Education | School fees (fixed); private tutoring (need); courses (lifestyle) |
| Household and personal | Household supplies (need); domestic help, clothing, personal care (lifestyle) |
| Leisure | Entertainment, travel, hobbies (lifestyle) |
| Subscriptions | One line per subscription (lifestyle unless the user marks it essential) |
| Giving | Zakat (fixed, the user's own figure); charity (lifestyle) |

Picking a category sets its treatment, its icon and which ledger categories feed it; the user can change the treatment per line. A custom category asks for a name and a parent group, so it still maps to the ledger and to reports. The library is `simulation/engine/catalog.js`; each entry maps to one or more of the 22 ledger categories that exist today, so no transaction is orphaned.

In manual mode the user sees, as they add lines: the running total against income, the same headline the guided plan shows (covered, or short by how much), the starter reserve the month could carry, "this looks low for a household like yours" where a verified range exists (D22), and the same warnings. Calculators that could offer a labelled estimate are held for later versions (D29). Suggestions can be accepted or ignored.

## 4. States every screen needs

| State | Rule |
|---|---|
| Loading | The screen's skeleton with real headings; never a blank page |
| Offline | Guided questions and the plan work fully (the engine runs on the device). The description is kept and read when the connection returns, and the screen says so |
| AI unavailable or over quota | Same as offline for the description; a plain sentence, no error code |
| Error on save | The answer stays on screen with "Could not save. Try again"; nothing is lost |
| Empty | The checklist and plan say what would appear and offer the first question |
| Arabic | Right to left, Arabic numerals as the user's device sets, IBM Plex Sans Arabic; engine text comes from a copy table, not from English strings |
| Accessibility | 44 pt targets, visible focus, one decision per screen, labels on every control, status chips never colour alone |

## 5. What the owner is asked to look at in the simulation

1. Pick **Karim**, press "Start from the beginning", and walk the ten steps. On step 5 remove a card, or tamper nothing and save; on step 7 give answers one at a time and watch the checklist and the level move.
2. On **Your plan**, switch between the three versions of the month; open "Eating out" and read the named trim, if one is offered (nothing is trimmed until you accept it); open "Credit card payment" to see its source.
3. Pick **Hassan** and open **Pay dates**: weekly pay, rent on the first, and what to hold back.
4. Pick **Youssef**: income does not cover the required payments. Read the headline, the ranking of debts (the engine chooses no order; the trust-receipt debt is flagged), the gold debt in grams.
5. Pick **Nour**: three goals that cannot all be met, and what the yearly bills' first-year catch-up does.
6. Pick **Salma**: dollar income planned on a slow month, with the rate and date behind every converted line.
7. Pick **Layla**, start from the beginning: no description, her own transport cost asked (no fare estimate is used), a first-sketch plan.
   Pick **Mona**: seasonal pay planned on the year's average month, the low months named, a certificate counted only from June (K8, B8). Pick **Tamer**: his pay was said twice and a "same as Salary?" card keeps it to one; his yearly club fee has its schedule checked.
8. In "Try a change", lower the first income by 2,000 a few times and watch which steps lose funding first.

## 6. The journey as now built (after the design review, document 22)

The prototype was rebuilt after `22-design-review.md`, which remains a proposal for owner approval; the screen-by-screen record is `simulation/UI_NOTES.md`. This section lists only what changed and does not repeat either file.

- **Four chapters, not sixteen steps.** The app's journey frame shows four segments: About you, Your money, A few questions, Your plan. The step count survives only in the reviewer's step list.
- **Buddgy on every screen**, with a mood that follows the screen and, on the plan, the status: happy only when everything fits, worried when short, never alarmed.
- **Three reveals**: the per-day figure after income, the first picture after the cards are saved, and the status at the top of the plan.
- **The capsule** ("left after what you must pay") is pinned on the first picture, on Questions and on Build it yourself, and shows the old and new figure when an answer moves it.
- **The money bar and the next three moves**: a stacked bar of where the money goes, each segment opening the same sheet as its row, then three moves read from the dated ledger.
- **Cards (D40)**: a card shows its limit, what is owed, what is available and how it is paid; costs paid by card carry an "on [card]" tag; "Build it yourself" has a "Paid with" picker; the plan has a "Your cards" block. Answers the engine could not place are shown as "I could not place this yet" with a way to add them by hand.
- **Start empty and the Test menu** (app mockup only): a person chooser with "Start empty: use my own numbers"; a Test menu to switch person, jump to a stage, change language, theme, plan currency, the first income or the country.
- **Arabic draft with held texts (D37)**: right to left, a draft mark on every Arabic screen, the interface and question texts drafted; 34 interface keys (consent, disclosure, disclaimer and legal-risk wording) are held in English until the lawyer and the native writer have reviewed them (`23-legal-and-arabic-review-pack.md`, O5, O7).
- **Slow-month and "fits as lived" headlines (D39, Round 12)**: amber, with Buddgy thinking, no cheer and no confetti unless the status is `ok` and the month fits.
- **Where the design review and the build differ**: the currency sheet has no gold or second currency, and Buddgy's line on a screen is the screen's existing lead sentence, not a new line per screen (`UI_NOTES.md`).
