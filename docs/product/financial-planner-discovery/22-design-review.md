# 22. Design review: fun, clear and educational, inside the design system

Status: built in the prototype on 2026-12-01 and 2026-12-02 (see `simulation/UI_NOTES.md`); the new or changed components in section 6 and the three token fixes in `UI_NOTES.md` still need the owner's approval before any production build. Scope is the prototype page (`simulation/`), which is the mockup for the production screens. Nothing under `src/` changes (S5). The owner's instruction: "it need to be more fun, not that boring, and it should be easy to understand and educational throughout the process... review the onboarding and builder to see how it can be improved and enhanced, but stick to the design system and components adjustment or create when necessary. Also, see where we can apply already existing pickers."

Method: the design-critique framework (first impression, usability, hierarchy, consistency, accessibility) applied to the 16 screens as walked in a browser; the UI/UX guidance database for the checks that apply (progress, success feedback, empty states, input modes, touch targets); and a read-only inventory of what the app already has (pickers, sheets, the Buddgy character, celebration and teaching components, tokens and written rules). The inventory is the constraint: reuse first, a new component only where none exists, and each new one is listed in section 6 for approval.

## 1. Overall impression

The journey is correct and honest, and it reads like a form. Every screen is text, a control and a button in one weight; the only colour is the primary button; Buddgy, who is the product's voice, never appears; nothing moves, nothing is revealed, and nothing is celebrated. A beginner is told a great deal and shown very little. The biggest opportunity is to let the plan appear and change in front of the person as they answer, with Buddgy reacting, and to teach each idea at the moment it is used, in one sentence and one picture.

What already works and must stay: one job and one primary action per screen; the person's own words under every card; plain statuses instead of scores; "needed" and "optional" questions; details folded on the plan; nothing saved without a tap; the ranking screen with no engine-chosen order.

## 2. Findings

| # | Finding | Severity | Recommendation |
|---|---|---|---|
| 1 | "Step 9 of 16" tells a beginner there are sixteen steps | High | Four chapters with the app's own `JourneyFrame` (Back, segmented progress, Skip): About you, Your money, A few questions, Your plan. The step count stays in the reviewer's step list only **Moved to the tour (D41) for the chapters About you and Your money; the builder keeps A few questions and Your plan.** |
| 2 | Buddgy is absent | High | `BuddgyHead` beside each screen title with the mood that fits (`BuddgyIcon` moods exist: curious on questions, listening on the words screen, thinking while reading, happy when covered, worried, never alarmed, when short, wink on trims). One short line from Buddgy per screen replaces the paragraph of instructions |
| 3 | No payoff until the plan | High | The app's `RevealScreen` pattern (a real number plus Buddgy's line) at three moments: after Money in ("That is about EGP 1,267 a day"), after the cards are saved (the first picture), and when the plan is built (the status). Today's onboarding already reveals the per-day number after income **Moved to the tour (D41): the per-day reveal after income and the first picture. The status reveal on the plan stays.** |
| 4 | Answers have no visible effect | High | The builder's `FreeCapsule` ("left after what you must pay", amber, green or red) pinned at the top of Questions and Build it yourself; it moves when an answer changes it, with the old and new figure for a moment. This is the single most educational change: every question shows why it was asked |
| 5 | The plan is a list of numbers | High | A stacked bar of "where your money goes" in the category colour tokens (`--color-cat-1..6`), each segment tappable to the same sheet as its row; then "Your next three moves" taken from the dated ledger (pay this on this date, move this much on pay day, keep this much back) |
| 6 | Concepts are explained in paragraphs, once | Medium | The app's `LearningNote` and `CoachCard`: one sentence and a "why" that opens, at the moment the idea is used (safety net, costly debt, a bill with a date, a savings circle, pay dates, prices updated). The wording is document 11's moments E1 to E23, which exist and are not shown today |
| 7 | Plain form controls where the app has pickers | Medium | Section 4: fourteen controls move to existing pickers |
| 8 | Screens are one long card | Medium | The app's row pattern: `PickerRow` (label and value, 52 px) inside a divided `Card`, opening a `PickerSheet`. Shorter screens, one decision per sheet, the same look as the rest of the app |
| 9 | Choices are text chips | Medium | `SelectableCard` tiles with a Lucide outline icon for choices that are things (life events, how to tell me, housing, what support covers). "Selection is never colour alone" is already met by the tick |
| 10 | Nothing marks a finished part | Medium | When a part of the checklist completes: the row ticks with the app's `efPop` (0.22 s) and one `ActionToast` line ("Debts: all there"). The existing `MilestoneCheerSheet` once, when the first plan is built. The goal confetti (`.goal-confetti`) only on "Use this plan" when the month is covered, never on a shortfall |
| 11 | Questions arrive as one undifferentiated queue | Medium | Group by part with a one-line opener ("Three short ones about what you owe") and close each group with the toast above |
| 12 | The first screen asks four things before giving anything | Low | Country, language and currency preselected from the device and shown as three `PickerRow`s; only the name is typed |
| 13 | "Where it lives" asks for a name and a type | Low | `ProviderPickerSheet` (the bank and wallet catalogue with brand tiles): pick the bank, then the balance. Familiar, faster, and it is what the app already does |
| 14 | Amounts are typed into a small field | Low | `AmountHero` (the large amount with the currency as a tappable unit) for a question whose answer is one amount; `AmountField` rows inside lists |
| 15 | Empty and waiting states are bare | Low | `EmptyState` with Buddgy in the illustration slot (sleepy when nothing is entered, thinking while working, offline mood when offline) |

Tone stays as `docs/COPY_GLOSSARY.md` has it: no exclamation marks, no "Oops", no blame. Fun here means alive, warm and rewarding, not jokes about money. Icons are Lucide outline only; no emoji.

## 3. Journey changes (onboarding and builder)

Update 2026-12-03 (D41): the rows marked "Moved to the tour" belonged to the planner's onboarding, which the app's guided tour replaces (`24-builder-on-new-onboarding.md`). They are kept as history, not as proposals.

| Part | Today in the prototype | Proposed |
|---|---|---|
| About you | Four fields, then a second screen to choose how to tell | One screen: name, three preselected rows, and the three ways to tell me as tiles **Moved to the tour (D41).** |
| Money in | A card with every field open | Amount (`AmountHero`), "how often" (`SegmentedControl`), the day (`DayOfMonthSheet`); then the reveal of the per-day number **Moved to the tour (D41).** |
| Where it lives | Name, type, balance | Bank from the catalogue, balance; a card under its account **Moved to the tour (D41).** |
| The big things | Three questions on one screen | Unchanged in content; tiles with icons; each tap moves the capsule **Moved to the tour (D41).** |
| Your words | Text or voice | Buddgy listening; the edit and re-read flow of D36 **Moved to the tour (D41).** |
| What I understood | Cards in groups | Unchanged; the group heading counts ("3 things you owe"); "Save these" leads to the first-picture reveal **Moved to the tour (D41).** |
| Questions | One queue | Groups with an opener, the capsule pinned, a "why" that opens, the right picker per field |
| When money is short | Move up, Move down | Drag to reorder as in `SplitSavingsSheet`, with the buttons kept for accessibility; Buddgy worried, wording unchanged |
| Suggested trims | Accept or decline | Each trim shows the bar before and after (what it buys), so the trade is seen, not read |
| Your plan | Headline, rows, folded details | Reveal, stacked bar, next three moves, then the folded details |
| Build it yourself | Library groups | The manual builder's own pattern: block by block with suggestion chips, the capsule pinned |
| Keeping it true | Disclosure and switches | Unchanged (legal wording is held for review) |

## 4. Where existing pickers apply

| Need in the journey | Today in the prototype | Existing component |
|---|---|---|
| Day of the month (pay day, a bill's day) | A 31-option select | `ui/DayOfMonthSheet` (the 1 to 31 grid) |
| A date (a bill's due date, an event, "expects it back") | Native date input | `ui/DatePickerField` with `UnifiedDatePicker`; `mode: 'month'` where only the month is known |
| Plan currency and the currency of an amount | Chips and a select | `ui/CurrencySheet` and `CurrencyField` (search, gold, a second currency) |
| Country | Chips and a list | `ui/CountrySelect` (localised, searchable) |
| Language | Two chips | `ui/LanguageToggle` |
| What a found number is; adding a line by hand | A list of groups | `features/expenses/CategoryPickerSheet` (tiles) |
| How often | Chips | `ui/SegmentedControl` for two to four choices, `ui/OptionSheet` beyond that |
| One amount | Text input | `ui/AmountHero` in a sheet, `ui/AmountField` in a row |
| Bank or wallet | Name and type | `features/payments/ProviderPickerSheet` |
| Which account money lands in | Not asked visibly | `features/accounts/AccountPicker` |
| Payments left, number of children | Text input, chips | `ui/NumberPickerSheet` (presets), the stepper from `studio/QuestionControl` |
| Several of a list (what support covers, life events) | Chips | `ui/OptionSheet` with `multiple`, or `SelectableCard` tiles |
| Yes or no | Two chips | `ui/SegmentedControl` |
| A label and its value on a form | Open fields | `ui/PickerRow` in a divided `Card` |
| Any sheet | The prototype's own sheet | `modals/ModalShell` with `V3SheetHeader` and `PickerSheet` |
| Reorder what is owed | Move up, Move down | The `Reorder` pattern in `features/goals/SplitSavingsSheet` (not a shared primitive yet) |
| Twelve month amounts for seasonal pay | Twelve fields | None exists |

## 5. Teaching through the journey

One idea per moment, shown where it is used, in one sentence, with a "why" that opens. Wording comes from document 11.

| Moment | The idea | How it is shown |
|---|---|---|
| After income | A month is also a number of days | The per-day reveal **Moved to the tour (D41).** |
| First picture | What must be paid comes before everything else | Three figures and the capsule's colour **Moved to the tour (D41).** |
| A debt question | A debt that costs more than savings earn is paid down first | A `LearningNote` on the rate field |
| A bill with a date | A yearly bill is a small monthly amount if started early | A small fill bar: saved so far against the bill, and the monthly pace |
| Savings circle | A payout still to come is money with a job | A note on the payout question |
| Safety net | A first, small one comes before paying extra on debt | The bar segment and its sheet |
| Trims | Every trim buys something specific by a date | Before and after bars |
| Pay dates | A month can add up and still run dry before pay day | The timeline with the lowest day marked |
| Prices updated | A plan is a photograph of prices on a date | The dated notice |

## 6. New or changed components (for the owner's approval)

Everything else in this review is an existing component used as it is.

| Piece | Kind | Why nothing existing fits |
|---|---|---|
| Chapter progress with four named chapters | A use of `JourneyFrame` with labels | It has segments today, not names |
| `FreeCapsule` pinned on Questions | A second place for an existing component, with a one-line "was, now" | Today it lives in the manual builder only |
| "Where your money goes" stacked bar | New | The app has rings and charts for history, not a one-month split by plan step |
| "Your next three moves" | New (a composition of list rows) | Nothing lists dated actions from a plan |
| Bill fill bar | A use of `ui/progress` with two labels | A composition |
| Reorderable owed list | New primitive taken from `SplitSavingsSheet` | The pattern exists in one feature only |
| Month-by-month amounts | New | No month grid for typing twelve amounts |
| Quote line on a card, and the re-read cards of D36 | New (compositions of the proposal card) | Listed before in `UI_NOTES.md` |
| A shared motion token set (the `efPop` easing and two durations) | New tokens | The inventory found no motion tokens, only ad-hoc values |

## 7. What is not proposed

Streaks, points, badges or levels for entering money data: they reward activity, not a sound plan, and the package's research (document 02) found no support for them in a planning task. Sound. Confetti on anything except accepting a covered plan. A percentage "completeness" ring: the brief asked for a measurable plan and not a made-up score, so the checklist keeps words and a count of parts.
