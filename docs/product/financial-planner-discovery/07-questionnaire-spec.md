# 07. Dynamic questionnaire specification

Status: proposal for owner approval. The rules below are prototyped in `simulation/engine/questions.js`.

## 1. The one rule

A question exists only while **its fact is missing or due for review, and its condition holds**. It disappears the moment the fact is known from any source: a tour record, a sentence, a voice note, a linked account, a transaction. There is no list to replay; there are only open questions. Onboarding is the app's separate guided tour (D41); the questions in this document are the builder's from-scratch and gap path, asked only where the tour left something unknown.

This replaces today's 91-node graph with its per-run budget of four standard questions, the stake floor that rises with screens shown, and the separate "known" map (audit 02, section 3).

## 2. Anatomy of a question

| Part | Meaning |
|---|---|
| `id` | Stable; per-record questions carry the record id (`debt.payment:<id>`) |
| `domain` | The checklist row it belongs to |
| `when` | Condition on the profile. Only facts, never earlier answers |
| `critical` | The plan cannot be built, or would be wrong in kind, without it |
| `stake` | Money the answer could move in the plan (section 4) |
| `ask`, `why` | One sentence each, templated, both languages. `why` says what the answer changes |
| `control` | The input that fits the fact (section 6) |
| `writes` | The facts or record fields the answer becomes |
| `none` | What "none" or "not sure" does (section 5) |

## 3. Rules and dependencies

### 3.0 Already known (first rule set; document 24, section 3)

These rules run before any rule below. The tour records its answers in the app's own records and in `financialProfile.onboarding.tour` (`stop`, `paused`, `status` per stop: `done`, `none` or `skipped`; added by onboarding phase 1).

1. A record beats a status. If a goal record exists, goals are known, whatever the Goals stop says.
2. `none` closes a topic only when no record exists, and only for topics where none means none: debts, savings, subscriptions, goals.
3. Income `none` means irregular income, not no income: it opens the varying-income questions (D39).
4. `skipped` or a missing status means unknown: ask, in the order of section 4.
5. Nothing the tour wrote is re-asked or overwritten. A gap in a record (a debt with no rate) is asked as that record's field, through the same record.
6. One write path per record: where the app has a sheet for a record (income, account, card, debt, goal, subscription, savings), the builder opens that sheet to add or correct it instead of a planner form. Planner fields exist only for facts with no record; those are written to `financialProfile.budgetProfile`.

The four starts: A, full tour (only the gaps are asked); B, mixed (skipped topics in order of value; nothing for `none` topics without records); C, no tour (everything, from scratch, income first); D, older user (records count as known; topics with no record are asked). Each is a test.

### 3.1 Question rules

Reading: a rule fires only if every fact in "Needs" is known with the stated value and its own fact is missing.

| Id | Needs | Asks | Critical | Unlocks |
|---|---|---|---|---|
| `income.any` | nothing | What comes in, how often | yes | everything |
| `income.net:<id>` | an income with net/gross unknown | Is this the amount that reaches you | no | |
| `income.low:<id>` | a variable income with no slow month and no transaction history to read one from | What a slow month brings | no | the basis; without it the labelled 80% fallback applies and the plan stays "needs information" (D25) |
| `housing.status` | nothing | Rented, own, with family, provided by work | yes | the four below |
| `housing.paid` | status = own (unspecified) | Fully paid, or instalments left | yes | `housing.cost` |
| `housing.cost` | status = rent or own and paying; no rent or instalment line | Amount and due day | yes | |
| `due:<id>` | a rent or home instalment with no day | Which day it is due | no | the dated ledger |
| `utilities.bills` | status is not "with family"; no utility line | Last electricity, water, gas, internet, mobile bills | no | |
| `food.groceries` | no groceries line and no household allowance | Rough monthly food spend | no | |
| `household.partner` | more than one adult; partner unknown | Does your partner have an income of their own (shares costs / kept separate / not working at the moment) | yes | the two below |
| `household.allowance` | partner does not earn; no allowance line | Do you give a regular amount for running the house | no | `allowance.covers` |
| `allowance.covers` | an allowance line exists | What it pays for (groceries, supplies, children, personal) | no | suppresses `food.groceries` and others it covers |
| `children.costs` | children; no school, childcare or child line | School, childcare, tutoring | no | |
| `support.family` | not answered; no support line | Do you regularly support parents or relatives | no | |
| `car.owned` | unknown | Do you have a car | no | the five below |
| `car.fuel`, `car.car_service`, `car.car_licence`, `car.car_insurance` | car owned; that cost missing | One question per missing cost | no | |
| `car.instalment` | car owned; financing unknown | Paid off, or instalments left | no | a debt record |
| `debts.any` | not answered; no debt | Do you owe money to anyone: a bank, a card, a shop, family or friends | no | per-debt questions |
| `debt.payment:<id>` | a bank, card or shop debt with no payment | Monthly payment and due day | yes | |
| `debt.apr:<id>` | a bank or card debt with no rate | The rate, whether it is flat or on the reducing balance, or "I don't know" | no | costly-debt step; an unknown rate caps the level |
| `saving.rate` | one or more debts with a known rate and no saving rate given | Roughly what your savings earn a year (or "I don't save") | no | the comparison rate for "is this debt costly" (D27) |
| `debt.standing:<id>` | a bank, shop or instalment debt whose consequence is unknown | If this is not paid, could you lose the car or the home, or did you sign cheques or a trust receipt for it | no | its flag on the ranking screen (standing is information, not an order, D26) |
| `debt.rank` | the plan is in shortfall; two or more items on the owed list; no ranking (a list of one needs none) | Which of these would you pay first if you could not pay all of them (debts with cheques or a trust receipt are marked as carrying legal risk) | yes, in shortfall (the plan stays "shortfall" and lists the ranking as missing until answered, K2). The list is everything owed after needs and essential known costs: debts, circle contributions, committed support, zakat (K3) | the money left is applied down the user's ranking; legal-risk items are suggested first, never applied without the user |
| `debt.flat:<id>` | a debt with a flat rate and no term | How many months the flat rate was quoted over | no | the effective rate (B4) |
| `schedule:<id>` | a cost with no schedule in the user's words whose category is commonly yearly or termly, or whose amount is above a quarter of monthly income, or whose quote carries a schedule word that disagrees with the stored one (K5) | How often is this paid: every month, every week, once a year, just once | yes | the cost's pace; held out of the plan until answered (B5, K5) |
| `schedule.check:<line>` | any other cost with no schedule in the user's words: it was taken as each month (K5) | Is this each month? (shown on the card) | no | the cost keeps its monthly pace; a correction replaces it |
| `income.months:<id>` | a seasonal income | What it brings in each month, roughly | no | the basis, the year's average month; the low months are named on the review (B11, K8) |
| `income.window:<id>` | an income whose pay day varies | Is there a range of days it can land on | no | the ledger's pay date (B11) |
| `savings.locked:<id>` | a certificate or deposit with no maturity date | When can you get it out | no | reserve only from that date; freed money (B8, B11) |
| `card.balance:<id>` | a credit card with no balance or limit | The balance and the limit | no | the debt record (B11) |
| `same:<id>` | a new fact that could be the same thing as one held (same kind, and a similar label or amount) | Is this the same as {existing}? | yes (the card must be decided before anything is written) | no double count (D23) |
| `low:<what>` | a figure the user gave that is below a verified shared range for their city group and household size | This looks low for a household like yours; is that right? | no | nothing: the user's figure stays; it only confirms or corrects (D22). The table of ranges starts empty, so this question does not appear until a range is verified (K7) |
| `ordinary:<group>` | after a description, an ordinary cost group nobody mentioned (transport, personal spending, small bills) | What does a normal month cost for this | no | the line (B10) |
| `debt.balance:<id>` | a debt with no amount | How much is still owed | yes | |
| `debt.payment_low:<id>` | a payment that does not cover the interest | At this payment the debt never clears. Is the payment right | yes | |
| `due:<id>` (debts, circles) | a required payment with no due day | Which day it is due | no | the dated ledger; an assumed day caps the level |
| `debt.expectation:<id>` | a family or friend debt with nothing agreed | When they expect it back | no | flexible-debt pace |
| `debt.more` | the user hinted at more debts | Who else | no | repeats per debt |
| `subs.any` | not answered; no subscription | Which subscriptions | no | one record each |
| `savings.any` | not answered; nothing saved recorded | Any money put aside: account, certificates, cash, gold | no | reserve |
| `gameya.any` | country EG; not answered; no circle | Are you in a savings circle | no | `gameya.payout:<id>` |
| `gameya.payout:<id>` | a circle with no payout | How much, when, and what it is for | no | links the payout to a goal or cost |
| `irregular.any` | not answered; no yearly cost | Big costs once or twice a year | no | known-cost step |
| `lifestyle` | not answered; no lifestyle line | Going out, clothes, things you enjoy | no | lifestyle, funded in full (D24) |
| `goals.any` | not answered; no goal | Something you are saving toward | no | `goal.details:<id>` |
| `goal.details:<id>` | a goal missing amount or date | Roughly how much; by when | no | goal pace |
| `estimate.confirm:<line>` | a line that is an estimate | What you actually pay | no | replaces the estimate |
| `double:<what>` | two records that may be the same money (an allowance that covers groceries and a groceries line; saved money with no account named) | Are these the same money | yes | removes a double count |
| `data:<what>` | a record the engine had to leave out (no exchange rate, an impossible amount or date, a schedule missing a field) | The missing piece, in plain words | yes | the record re-enters the plan |
| `past:<id>` | a goal or cost whose date has passed | Has it happened, or is there a new date | no | |
| `unexplained` | planned outgoings well below income | Most of your income has no purpose in this picture. What is missing | no | caps the level until answered |

The brief's examples, as they now behave:

| Situation | Behaviour |
|---|---|
| "I own my home" | `housing.paid` asks "fully paid, or instalments left?". No mortgage question unless the answer is "instalments" |
| A partner | Options include "not working at the moment"; that unlocks the allowance question, worded neutrally |
| A household allowance | "What does it pay for?" so groceries are not counted twice |
| A car | Fuel, servicing, licence and insurance are four separate lines, each asked only if missing; instalments become a debt |
| Several debts | One record per debt, each with its own follow-ups; "anyone else?" until the user says no |
| Subscriptions | Each is a record |
| A goal mentioned in passing | A goal record is proposed on a card; only amount and date are asked |
| No savings | The plan shows what a starter reserve would take and when. No percentage is asked |

## 4. Order: value of information

Sort open questions by:

1. `critical` first.
2. `stake`, largest first: the amount in the plan that could change. A question that unlocks others ("do you have a car?") carries the weight of what it unlocks, so it is asked before them.
   - Known amount, uncertain detail: a share of it (an estimate is worth 30% of its amount; an unknown rate about 2% of the balance a month; an unknown net/gross about 15% of the income).
   - Unknown amount: a prior share of income for that part of life. Used for ordering only, never shown, never a plan amount.
3. `id`, so the order is stable.

Stop rule: Buddgy stops asking on its own initiative when no open question is critical and the largest remaining stake is small against income (proposed: under 2%, a product choice). "Build my plan now" is available as soon as income is known; the plan then carries its open questions on the review screen instead of blocking.

Grouping: questions in the same domain that are open together share a screen (the four car costs; the utility bills), one decision per field.

## 5. "None", "not sure", "later"

| Answer | Effect |
|---|---|
| A value | Becomes a fact or record, `confirmed` |
| "None" | An explicit fact (`answered.<domain> = none`), trusted for a stated time, so it is not asked again and the checklist row reads "nothing here" |
| "Not sure" on an amount | The question stays open and the plan says what is missing. No figure is invented. (Calculators that could offer a labelled estimate are held for later versions, D29 and document 09 section 6.) |
| "Later" | The question stays open, moves to the end of this session, and is listed on the checklist |

## 6. Controls

| Fact | Control (existing component first) |
|---|---|
| Amount | Amount field with a currency picker shown whenever the user holds more than one currency |
| Pay schedule | Frequency chips, then the picker that fits: weekly and every two weeks pick a date ("your next pay day"), twice a month picks two days, monthly picks one day with the existing day sheet, irregular asks for a typical and a slow month |
| Due day | The existing day-of-month sheet; a date picker for a one-off |
| Choice | Chips, one or several |
| Yes / no / not sure | Three chips; never a default |
| Gold | Grams and karat, with the pound value shown underneath as an estimate with its date |
| A list (debts, subscriptions, accounts, cards) | A list with "Add another" always visible and a count in the heading |

Every value shown back is editable in place by tapping it.

## 7. Navigation, saving and leaving

| Event | Behaviour |
|---|---|
| Any answer | Saved at once as a fact. There is no "draft" that can be lost: the profile is the progress |
| Back (on screen or device) | Goes to the previous screen of this session with its answer shown and editable. It never leaves the journey from the middle |
| Back on the first screen, or the close button | One sheet: "Your answers are saved. Leave for now?" with Stay and Leave. Leaving returns to where the user came from |
| Returning later, on any device | Opens on the checklist. Whatever is known is known; the next open question is offered |
| Editing an earlier answer | From the checklist or the review, any fact opens its own question. Changing it re-evaluates conditions: questions that no longer apply close, new ones open, records created by the old answer are offered for removal, never deleted silently |
| The free text | Reachable from the checklist at any time ("What you told me"): view, add to, or remove; adding runs the same understanding step on the new part only |
| Double tap on Continue | The transition is keyed to the screen it came from, so a second tap does nothing |

Today: device back exits the Studio to the chooser, the trail is lost on resume, the opener cannot be reopened, and Skip in the old onboarding abandoned the whole journey without the confirmation that was written but never wired (audit 01 section 4, audit 02 section 3).

## 8. What the registry guarantees

- No question about something that does not apply (no car, no car questions).
- No question whose answer is already a fact (a salary the tour recorded is never asked for again; the builder may show it for confirmation only when it is past its review date).
- No answer that lives only in the questionnaire.
- The same questions, in the same order, for the same profile, on any device.

The prototype checks the last three for six invented people at three stages each.

## 9. Additions after the prototype rounds of 2026-12-01

These came from the validation people and from walking the rebuilt page in a browser. They are implemented in the prototype (`simulation/engine/questions.js`, `engine/fields.js`, `intake/answers.js`) and tested in `simulation/check.mjs`.

| Addition | Rule |
|---|---|
| **What is coming up** (`events.coming`) | Asked once, of everyone: "Is anything big coming up in the next year: a baby, a wedding, a move, a new job, a child starting school?" Several can be chosen; None is an answer. Each event chosen gets one follow-up for a rough amount and a date, and becomes a dated cost, a goal, or a future income (intake item A15). A big event is planned for by its date, not discovered on it |
| **What money sent to family already pays** (`support.covers`) | When the person sends or gives money to family, ask what it covers (medicine, a loan or instalment, school, rent, bills, food, none). If a cost of that kind is also on file, ask "extra, on top of what I send" or "already paid out of what I send"; a cost already paid from it is not planned twice, and a debt paid from it stays listed |
| **Savings already put aside for a goal** (`goal.earmark`) | When a goal and a savings balance both exist and nothing links them, ask "is any of this already put aside for [goal]?" What the person names is counted toward the goal and no longer toward the safety net |
| **One question about what a debt carries** | "If [debt] is not paid, could you lose the car or the home, or did you sign cheques or a trust receipt for it?" takes more than one answer, so the separate cheque question is asked only where the first was not |
| **Every question names its subject** | A question never says "it" for a record: it names the record, or its category when the record has no name |
| **Every question describes its own answer** (`fields`) | Each question carries the ordered list of what the person fills in: amount, day of the month, date, rate, count, name, choice (one or several), or a list of rows with suggested names. A field can depend on another (`when`): the date of a one-off payment appears only after "Just once" is chosen. The page draws the form from this list alone and sends it back through one function (`answerFromFields`), which refuses a bad value with a message under its field and never loses what was typed. So any question can be answered by typing, by tapping, or with None, Not sure, Later |
| **Needed and optional** (`questionSummary`) | The plan reports how many open questions it needs before it can say whether the month is covered, and how many would only sharpen it. The page says "Answer 1 quick question" and "24 more would make it sharper: answer them any time", never "25 open" |

### 9.1 Additions from the validation re-runs (rounds 8 to 12, `simulation/CHANGES.md`)

| Addition | Rule |
|---|---|
| **Slow months together** (`income.slowTogether`) | With two or more varying incomes: "Do your slow months usually come at the same time?" (Yes, No, Not sure). Yes or Not sure, and until asked, mean all slow at once; No means the usual month less the single biggest drop. It is critical only when its answer decides whether needs are paid in a slow month (D39). A slow month above the usual amount is refused with a question back |
| **Card questions** | Asked once per card: `card.inFull:<id>` ("Do you usually pay this card in full each month?", Yes / No / Not sure, with the payment when No), `card.costs:<id>` ("Which of your costs go on this card?", the person's own spending lines by name, with "None of them") and `card.due:<id>` ("Which day is the card's payment due?"). `card.balance:<id>` asks a credit card's balance, limit and rate when nothing is known. Not sure is treated as carrying a balance and `card.inFull` stays critical. Removing a card raises `card:removed.<id>` ("Keep it as a plain debt" or "Remove its debt too") (D40) |
| **Several payments of one cost** (`payments:<id>`) | "Is EGP 24,000 the whole year or one payment of several?" with how many payments and which months; the months named win over the count when they disagree. Not critical; without months they are spaced evenly and the date is asked |
| **"Same as this one?" options** | Always in this order: "Keep what I have"; "Use the new one" (one per lookalike); "They are two different things: keep both"; when one record may contain the other, "The new one is already inside ..." and "Replace ... with separate amounts"; "Another payment of ..." for a term or part; and always last "None of these: I will add it myself". The option says when it would drop a figure the person gave. "Keep what I have" fills any figure the held record lacks from the new one and never overwrites or renames |
| **A rejected figure always leaves a question** | A card rejected, refused or left untapped with a red check that carried an amount is kept, and the plan asks `mentioned:<id>` ("You mentioned ... What is the amount, and how often?", critical; "Yes, add it" or "No, leave it out"), with the warning `mentioned_not_planned` until answered |
| **A date not in the words is asked** | A date whose month, year or relative word is not in the person's words is stored as assumed and asked: `date.when:<id>` ("When is ... due?") and `goal.when:<id>` ("By when do you want ...?"), both critical; a goal from words also asks `goal.price:<id>` ("Is ... the full price, or what you need to save?"), not critical |
| **Answers that match no open question** | Kept in `plan.notApplied` with their figures, tried first next time and shown to the person ("I could not place this yet"), never dropped |
| **Other** | `account.overdraft:<id>` asks the limit of an overdrawn account; "anyone else you owe?" is asked at most twice and never after "no"; a goal said with yearly words asks "yearly cost or goal?"; Egyptian cheque and trust-receipt questions appear only for Egypt (D38) |

