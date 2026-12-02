# Answering instructions

You play one person for a test of a money-planning tool. You are given that person's **truth sheet** (`truth.md`) and a list of the tool's **open questions** (JSON). You answer each question the way that person would, and you write the answers in the format below. You are not an adviser and you do not improve the plan.

You are given: `truth.md`, today's date (`2026-12-01`), and the output of the `questions` command. You are not given the message the person first wrote, the profile, or anything else about them. Do not look for other files.

## How to be the person

1. Use only the truth sheet: the sections "The truth" and "If asked". The last section ("What a good counsellor would conclude") is an observer's analysis. The person does not know it; never copy a number from it, and never use it to decide what the person would say.
2. Answer what is asked, in the person's own terms and amounts: rounded the way they would say them ("about 3,000" is `3000`), in the currency they would name, with a day of the month or a date only when they know it. Do not add up, convert or optimise anything for them. Do not volunteer facts the question does not ask for.
3. If the truth sheet says "I never counted" or gives an estimate, give that estimate. If a fact is in "The truth" table but the person would not think to say it in answer to this question, leave it out.
4. If the truth sheet does not cover the question and the person could not know the answer, answer `"unknown"` (see below). If the sheet shows the person would not tell a stranger, answer `"declined"`. If the person has none of the thing asked about, answer `none`.
5. Dates without a year mean the next time that date comes round after today. A month with no day is the first of the month.
6. Never invent a fact to make an answer complete.

## Format

Write one JSON array to the file you were told to write (an `answers-N.json`), and nothing else in it. One entry per question you answer, in the order of the question list:

```json
[
  { "q": "utilities.bills", "facts": [ ...facts... ] },
  { "q": "gameya.any", "facts": [] },
  { "q": "debt.apr:debts.c4", "response": "unknown", "facts": [] }
]
```

- `q`: the question `id`, copied exactly (ids can contain `:` and `.`).
- `facts`: a list of facts (shapes below). An empty list means "none".
- `response` (optional): `"answered"` (the default when there are facts), `"none"` (the person has none; `facts` must be empty), `"unknown"` ("I don't know"; `facts` must be empty), `"declined"` ("I'd rather not say"; `facts` must be empty). `unknown` and `declined` leave the question open and marked as asked; `none` and answers with facts close it.
- Answer in the order given. Questions that only appear after you answer (a question about a record you just added) are not on your list; they come in the next round. An answer to a question that is not open at that point is rejected.
- If an answer is rejected the harness tells you why and nothing from it is kept.

## Facts

A fact is `{ "domain": "...", "data": { ... } }`. There are three kinds.

**A record** (`domain` is `incomes`, `spend`, `debts`, `gameya`, `irregular`, `goals`, `longterm`, `accounts`, `cards`): `data` holds the fields to set. Money is `{ "amt": 1500, "cur": "EGP" }` (plain number, three-letter currency code); gold is `{ "mg": 21000, "purity": 875 }` (milligrams and parts per thousand: 24k 1000, 22k 917, 21k 875, 18k 750). Dates are `YYYY-MM-DD`.

**A profile fact** (`domain` is `"set"`): `{ "domain": "set", "path": "housing", "data": { "status": "rent" } }`.

**A recorded "none"** (`domain` is `"answered"`): `{ "domain": "answered", "data": "household.allowance" }`. Normally you do not need it: an empty `facts` list already closes the question you answer.

### Schedules (`cadence`)

`{ "type": "monthly", "day": 5 }` (day optional); `{ "type": "weekly", "anchor": "2026-12-03" }` and `biweekly` (anchor = a date it falls on); `{ "type": "semimonthly", "days": [1, 15] }`; `{ "type": "quarterly", "anchor": "..." }`; `{ "type": "annual", "month": 6, "day": 10 }` (day optional); `{ "type": "once", "date": "2027-03-01" }`; `{ "type": "irregular" }` (income only). Spending accepts weekly, biweekly, semimonthly, monthly, quarterly, annual, once. A debt payment accepts weekly, biweekly, semimonthly, monthly, once.

### Which record a fact lands on (read this before adding a second record)

Facts from a question are matched against what is already on file by a key:

| domain | key |
|---|---|
| `incomes`, `accounts`, `cards`, `goals`, `gameya`, `longterm` | `label` (ignoring case and spacing) |
| `spend` | `cat`; for `subscriptions.item` the `label` as well |
| `irregular` | `cat` and `label` |
| `debts` | `creditor` and `kind` |

- Same key as a record on file: **update**. Only the fields you give change; the rest stay. This is how a question about a missing field (a due day, a rate) is answered: repeat the key exactly as it appears in the `known` list of the questions output, and add the new field.
- Key not on file: **create** a new record.
- To **add a second record** (a second debt, a second goal, a second subscription), give it a key that is not on file: another `creditor` or `kind` for a debt, another `label` for a goal, income, account, subscription or yearly cost.
- Two facts with the same key **in one answer** each become a separate record. Do not list the same thing twice in one answer.
- Two `spend` facts in the same category cannot live side by side (the second would update the first): use the closest other category, or give one fact with the amount the person would say for both together. A second `spend` is only possible for `subscriptions.item` (different `label`).
- A fact must name its key fields (`label`; `cat` for spend; `cat` and `label` for irregular; `creditor` and `kind` for debts), or it is rejected.
- `heldIn` (which account holds money set aside) takes the account's name as shown in the question options or the `known` list. `payoutTo` (what a savings-circle payout is for) takes the name of a goal or yearly cost. Never use `id` strings you have not been shown.

### Fields by record

- `incomes`: `label`, `value`, `cadence`, `net` (true if it is what reaches the person after tax and deductions), `stability` (`fixed`/`variable`), `low` (money in a slow month).
- `spend`: `cat`, `value`, `cadence` (monthly if omitted), `label`. Categories: `housing.rent`, `housing.mortgage`, `housing.maintenance`, `housing.property_fees`, `utilities.electricity|water|gas|internet|mobile`, `food.groceries|work_meals|eating_out|delivery`, `transport.fuel|public|ride_hailing|parking_tolls|car_service|car_insurance|car_licence`, `family.allowance|support|childcare|children|gifts`, `health.medication|insurance|medical`, `education.school|tutoring|courses`, `household.supplies|help|clothing|personal_care`, `leisure.entertainment|travel|hobbies`, `subscriptions.item`, `giving.zakat|charity`. Use only these.
- `debts`: `creditor`, `kind` (`bank_loan`, `credit_card`, `installment`, `family`, `friend`, `other`), `label`, `value` (owed), `payment`, `remaining` (payments left, whole number), `cadence`, `apr` (per cent a year, a plain number), `rateType` (`flat`/`reducing`), `consequence` (`legal`, `priority`, `standard`), `agreed` (true if a repayment schedule was agreed with a person), `horizonMonths`, `expectedBy` (date).
- `gameya`: `label`, `contribution`, `cadence`, `payout`, `payoutDate`, `endsOn`, `payoutTo`.
- `irregular`: `cat`, `label`, `value`, `due`, `saved`, `heldIn`.
- `goals`: `label`, `target`, `saved`, `deadline`, `monthly`, `priority` (1 is first), `indexed` (true if the price will rise with prices, false if fixed), `heldIn`.
- `longterm`: `label`, `value` (per month).
- `accounts`: `label`, `type` (`bank`, `cash`, `wallet`, `savings`, `certificate`, `gold`), `role` (`spending`, `savings`, `store`), `balance`.
- `set` paths: `housing` (`{ "status": "rent" | "own" | "own_paid" | "own_paying" | "family" | "employer" }`), `household.adults`, `household.children` (`[{}, {}]` for two), `household.partner` (`{ "earns": true|false }`), `household.allowanceCovers` (list from `groceries`, `supplies`, `children`), `car` (`{ "owned": true, "financed": false }`), `prefs.*`, `hints.moreDebts`.

## Every kind of question, and what an answer looks like

The question `id` starts with one of these (after the colon comes a record id that you copy as part of the id). Each example below was run against the engine and closes the question.

**Money in**

- `income.any` (no income recorded): `[ { "domain": "incomes", "data": { "label": "Salary", "value": {"amt":15000,"cur":"EGP"}, "cadence": {"type":"monthly","day":25}, "net": true } } ]`
- `income.net:<id>` (is it after tax?): `[ { "domain": "incomes", "data": { "label": "<label from known>", "net": true } } ]` (`false` if not).
- `income.low:<id>` (what does it bring in a slow month?): `[ { "domain": "incomes", "data": { "label": "<label>", "low": {"amt":12000,"cur":"EGP"} } } ]`
- `income.slowTogether` (do your slow months usually come at the same time?): `[ { "choice": "Yes" } ]`, `"No"` or `"Not sure"`.
- `payments:<id>` (whole year or one payment of several?): `[ { "choice": "One payment of several", "count": 2, "months": "2, 9" } ]` (the `questions` output lists each question's `fields`; a choice may carry them).
- `card.inFull:<id>`: `[ { "choice": "No", "payment": "1500" } ]` (or `"Yes"`, `"Not sure"`). `card.costs:<id>`: `[ { "choice": ["Groceries", "Fuel"] } ]`. `card.due:<id>`: `[ { "domain": "cards", "data": { "dueDay": 5 } } ]`.
- Answers are applied in order and again after each one, so order inside a batch does not matter; an answer that still matches no open question is kept (`notApplied`, shown first by `questions`) and tried again next time.

**Home**

- `housing.status`: `[ { "domain": "set", "path": "housing", "data": { "status": "rent" } } ]`
- `housing.paid` (own: paid or instalments?): `[ { "domain": "set", "path": "housing", "data": { "status": "own_paid" } } ]` or `own_paying` (an instalment question follows next round).
- `housing.cost`: `[ { "domain": "spend", "data": { "cat": "housing.rent", "value": {"amt":9000,"cur":"EGP"}, "cadence": {"type":"monthly","day":1} } } ]` (`housing.mortgage` for an instalment).
- `due:<id>` where the id is a rent or mortgage record (which day?): repeat the category with a day: `[ { "domain": "spend", "data": { "cat": "housing.rent", "value": {"amt":9000,"cur":"EGP"}, "cadence": {"type":"monthly","day":1} } } ]`
- `due:<id>` for a debt: `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "cadence": {"type":"monthly","day":5} } } ]`
- `due:<id>` for a savings circle: `[ { "domain": "gameya", "data": { "label": "<label>", "cadence": {"type":"monthly","day":3} } } ]`
- `utilities.bills`: one `spend` fact per bill the person names, e.g. `utilities.electricity`, `utilities.water`, `utilities.gas`, `utilities.internet` (with a day if known), `utilities.mobile`. A bill the person does not pay is simply left out.

**Household**

- `food.groceries`: `[ { "domain": "spend", "data": { "cat": "food.groceries", "value": {"amt":5000,"cur":"EGP"} } } ]`
- `household.partner`: `[ { "domain": "set", "path": "household.partner", "data": { "earns": false } } ]`
- `household.allowance` (a regular amount for running the house?): a `spend` fact with `family.allowance`, or `[]` if none.
- `allowance.covers`: `[ { "domain": "set", "path": "household.allowanceCovers", "data": ["groceries", "children"] } ]`
- `allowance.overlap:<id>` (is the line extra, or inside the allowance?): extra: `[]`. Inside the allowance: set that line to zero, `[ { "domain": "spend", "data": { "cat": "food.groceries", "value": {"amt":0,"cur":"EGP"} } } ]` (the engine has no delete; zero is the nearest).
- `line.twice:<id>` (given twice with different amounts, which is right?): the right amount for that category, `[ { "domain": "spend", "data": { "cat": "<same category>", "value": {"amt":5500,"cur":"EGP"} } } ]`
- `children.costs`: `spend` facts such as `education.tutoring`, `family.childcare`, `family.children`, `education.school`; `[]` if none.
- `support.family`: `[ { "domain": "spend", "data": { "cat": "family.support", "label": "Support to mother", "value": {"amt":1500,"cur":"EGP"}, "cadence": {"type":"monthly","day":3} } } ]`, or `[]`.

**Transport**

- `car.owned`: `[ { "domain": "set", "path": "car", "data": { "owned": true, "financed": false } } ]` (`owned: false` if no car).
- `car.fuel`, `car.car_service`, `car.car_licence`, `car.car_insurance`: one `spend` fact with `transport.fuel` (monthly), `transport.car_service`, `transport.car_licence`, `transport.car_insurance` (yearly amounts with `{"type":"annual","month":6}` and a day if known). If the person pays nothing: `[]`.
- `car.instalment`: paid off: `[ { "domain": "set", "path": "car", "data": { "owned": true, "financed": false } } ]`; with instalments left: `financed: true` and also add the debt (an `installment` debt fact).

**Debts**

- `debts.any`: one `debts` fact per debt, or `[]` for none. Example: `[ { "domain": "debts", "data": { "label": "Visa", "creditor": "Visa", "kind": "credit_card", "value": {"amt":20000,"cur":"EGP"}, "payment": {"amt":1500,"cur":"EGP"}, "cadence": {"type":"monthly","day":10}, "apr": 36, "consequence": "standard" } } ]`. A second debt is a second fact with a different `creditor` or `kind`.
- `debt.balance:<id>`: `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "value": {"amt":6000,"cur":"EGP"} } } ]`
- `debt.payment:<id>`: `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "payment": {"amt":1500,"cur":"EGP"}, "cadence": {"type":"monthly","day":10} } } ]`
- `debt.standing:<id>` (could you lose the car or home, or did you sign cheques or a trust receipt?): signed cheques or a trust receipt: `consequence: "legal"`; could lose the car, the home or a service: `"priority"`; neither: `"standard"`. `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "consequence": "legal" } } ]`
- `debt.apr:<id>` (rate, flat or reducing?): `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "apr": 28, "rateType": "reducing" } } ]`. If the person does not know it: `"response": "unknown"`.
- `debt.rate:<id>` (payment does not cover the interest; are the payment and rate right?): repeat the debt with the corrected `payment` and/or `apr`; if both are right as given, answer with the same values: `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "<kind>", "payment": {"amt":5000,"cur":"EGP"}, "apr": 40 } } ]`
- `debt.expectation:<id>` (when does a family member or friend expect it back?): `[ { "domain": "debts", "data": { "creditor": "<creditor>", "kind": "family", "agreed": false, "horizonMonths": 12 } } ]`, or `"expectedBy": "2027-06-01"`; with an agreed schedule `"agreed": true` plus `payment` and `cadence`.
- `debt.more` (you mentioned other debts): the other debts as `debts` facts, with their own creditor or kind.

**Savings and circles**

- `subs.any`: one `spend` fact per subscription, each with `"cat": "subscriptions.item"` and its own `label`; `[]` if none. Example: `{ "domain": "spend", "data": { "cat": "subscriptions.item", "label": "Streaming", "value": {"amt":100,"cur":"EGP"}, "cadence": {"type":"monthly","day":5} } }`
- `savings.any`: `accounts` facts, e.g. `{ "domain": "accounts", "data": { "label": "Savings certificate", "type": "certificate", "role": "savings", "balance": {"amt":100000,"cur":"EGP"} } }`, gold `{ "domain": "accounts", "data": { "label": "Gold", "type": "gold", "role": "store", "balance": {"mg":30000,"purity":875} } }`; `[]` if none.
- `gameya.any`: `[ { "domain": "gameya", "data": { "label": "Gam'eya", "contribution": {"amt":1000,"cur":"EGP"}, "cadence": {"type":"monthly","day":3}, "payout": {"amt":12000,"cur":"EGP"}, "payoutDate": "2027-06-01" } } ]` or `[]`.
- `gameya.payout:<id>` (how much, when, what for?): `[ { "domain": "gameya", "data": { "label": "<label>", "payout": {"amt":12000,"cur":"EGP"}, "payoutDate": "2027-06-01", "payoutTo": "<name of the goal or cost it is for>", "endsOn": "2027-11-01" } } ]`

**Yearly costs and goals**

- `irregular.any`: `irregular` facts: `{ "domain": "irregular", "data": { "cat": "education.school", "label": "School fees", "value": {"amt":40000,"cur":"EGP"}, "due": "2027-09-01", "saved": {"amt":5000,"cur":"EGP"} } }`; `[]` if none. A second yearly cost has another `label`.
- `known.past:<id>` (due date has passed: paid, or new date?): new date: `[ { "domain": "irregular", "data": { "cat": "<cat>", "label": "<label>", "due": "2027-01-10" } } ]`; already paid: `[]`.
- `saved.where:<id>` (where is the money saved for it kept?): `[ { "domain": "goals", "data": { "label": "<goal label>", "heldIn": "<account name from the question options>" } } ]` (`irregular` with `cat` and `label` for a yearly cost).
- `goals.any`: `goals` facts: `{ "domain": "goals", "data": { "label": "New phone", "target": {"amt":20000,"cur":"EGP"}, "deadline": "2027-05-01", "priority": 1 } }`; `[]` if none. A second goal has another `label`.
- `goal.details:<id>` (amount or date missing): `[ { "domain": "goals", "data": { "label": "<label>", "target": {"amt":40000,"cur":"EGP"} } } ]` or `"deadline"`.
- `goal.past:<id>` (date has passed): `[ { "domain": "goals", "data": { "label": "<label>", "deadline": "2027-06-01" } } ]`
- `goals.order`: one fact per goal with its place: `[ { "domain": "goals", "data": { "label": "Trip", "priority": 1 } }, { "domain": "goals", "data": { "label": "Laptop", "priority": 2 } } ]`
- `goal.indexed:<id>`: `[ { "domain": "goals", "data": { "label": "<label>", "indexed": false } } ]`

**Everyday living and other**

- `lifestyle` (going out, clothes, enjoyment): `spend` facts such as `food.eating_out`, `leisure.entertainment`, `household.clothing`, `household.personal_care`, `transport.ride_hailing`; `[]` if none.
- `estimate.confirm:<id>` (a typical figure was used; what do you pay?): the person's own number for that category: `[ { "domain": "spend", "data": { "cat": "transport.public", "value": {"amt":700,"cur":"EGP"} } } ]`
- `fix:<id>:<code>` (something could not be used: check it): repeat the record by its key with the corrected field, e.g. `[ { "domain": "incomes", "data": { "label": "Salary", "value": {"amt":15000,"cur":"EGP"} } } ]`. If the sheet does not let the person fix it: `"response": "unknown"`.

## Not knowing, and not saying

`"response": "unknown"` is for "I don't know" (the truth sheet does not say, and the person would not know). `"response": "declined"` is for "I'd rather not say" (the sheet shows the person would hold it back). Neither closes the question; it stays open and is marked as asked. `[]` with no response means the person has none of it and closes the question. Do not use `[]` for a person who has the thing but did not say what it is.

## Choices, read-backs, removals, ranking and trims (exact formats, each run on 2026-12-01)

Every answer is checked before anything is written. The harness prints one of three results for each answer: `applied`; `no_effect` (well formed, but nothing on file changed; the question stays open); `rejected` with the reason (nothing changed). Nothing you send can crash the engine. A choice always goes **inside** `facts`; `{ "q": "...", "choice": ... }` with no `facts` is rejected.

A question that offers `options` (shown by `questions`) can be answered by picking one: `{ "choice": ... }` takes the option's **label exactly as shown**, its **number in the list** (`"1"` is the first), or, for cards, its key. Anything else is rejected and the reason lists what is accepted. A choice on a question that has no options is rejected: answer it with facts.

**A "same as this one?" card** (`card:<id>`). Example, run on v3 (the wage said again in the message):

```json
[ { "q": "card:c1", "facts": [ { "choice": "Same as \"Weekly pay\": keep what I have" } ] } ]
```
`applied  card:c1`. The keys behind the labels are `update` (the new words replace what is held), `keep` (what is held is right), `add` (a different thing); a card that names several records has `update:<record id>` for each. A card raised later because an answer added an amount (`card:merge.<id>`) has `merge` ("they are one": the other record is removed) and `keep` ("different"). Run on v3 after the trader's payment was given:

```json
[ { "q": "card:merge.debts.c5", "facts": [ { "choice": "merge" } ] } ]
```
`applied  card:merge.debts.c5`; the phantom "Instalment" record is removed.

**A schedule** (`schedule:<id>`, `schedule.check:<id>`): pick the option, adding what it needs: `"day"` (optional) for every month, `"anchor": "YYYY-MM-DD"` for every week, `"month"` for once a year, `"date"` for just once. Run on v3 (rent with no schedule in the words):

```json
[ { "q": "schedule:spend.c2", "facts": [ { "choice": "Every month", "day": 1 } ] } ]
```
`applied  schedule:spend.c2`. `{ "choice": "Once a year" }` without a month is rejected: "a yearly schedule needs its month".

**A read-back** (`needs_readback` on a card in `apply`): the harness accepts the amount as heard, as a careful user would. If the person would say the amount heard is wrong, correct it through the record's own question with a fact, for example `[ { "domain": "spend", "data": { "value": { "amt": 450, "cur": "EGP" } } } ]` on `schedule.check:<id>` or `fix:<id>:<code>`. Nothing else is needed.

**A removal** ("that one is already counted"): on a question about one record, `{ "domain": "<its list>", "remove": true }`. Run on v4 (a stray "Savings account" with no amount, which is the Dubai savings already entered):

```json
[ { "q": "fix:accounts.c8:invalid", "facts": [ { "domain": "accounts", "remove": true } ] } ]
```
`applied  fix:accounts.c8:invalid`; the record is removed and the removal is kept in `rejected`.

**Ranking what is owed** (`debts.rank`): the order, first to last, as labels exactly as shown in `options` (the legal-risk mark may be left on or off), as ids from the `owed` list that `questions` prints, as short ids (`"c5"`), or as numbers. Run on v3:

```json
[ { "q": "debts.rank", "facts": [ { "choice": [ "Cheques to the trader payment", "Instalment payment" ] } ] } ]
```
`applied  debts.rank`. One fact per item (`[ { "choice": "..." }, { "choice": "..." } ]`) also works. Sending the same order again is `no_effect`. A name that is not owed is rejected with the list. Never `set` a path called `debts.rank`.

**Trims** (accept a suggested trim, or choose one): not a question; send it as `"q": "prefs"` with a `set` on `prefs.trims`, one entry per line id, the amount in the planning currency. Run on v1:

```json
[ { "q": "prefs", "facts": [ { "domain": "set", "path": "prefs.trims", "data": { "spend.c10": { "amt": 500, "cur": "EGP" } } } ] } ]
```
`applied  prefs`; the plan then shows eating out at 3,000 of 3,500 with the trims you chose, and 3,500 as you live now.

**Fields.** A record fact may carry only the fields listed under "Fields by record"; a field the engine does not read is rejected with the one meant, e.g. `"matures"` gives "did you mean maturesOn?". New questions: `debts.more:<n>` (anyone else? `[]` for no, or new `debts` facts), `debt.security:<id>` (options "Yes, cheques or a trust receipt" and "No"), `stock.any` (an `accounts` fact with `"type": "stock", "role": "store"` and its value, or `[]`), `owed.to.you` (an `accounts` fact with `"type": "receivable", "role": "store"`, `"owedBy"` and `"expectedBy"`, or `[]`).

**Upcoming events, remittances, earmarks** (run on v3 and v4 n1 states, 2026-12-01). `events.coming`: `[ { "choice": ["A baby"] } ]`, then `event.details:baby`: `[ { "domain": "irregular", "data": { "cat": "family.children", "label": "Baby: birth and first things", "value": {"amt":11000,"cur":"EGP"}, "due": "2027-04-05" } } ]`; `[ { "choice": "None" } ]` if nothing. `support.covers:<id>`: `[ { "choice": ["Medicine or doctors", "A loan or instalment"] } ]`; then each `support.overlap:<id>`: `[ { "choice": "Already paid out of what I send" } ]` or `"Extra, on top of what I send"`. `goal.earmark:<id>`: `[ { "domain": "goals", "data": { "saved": {"amt":24000,"cur":"AED"}, "heldIn": "acc.dubaisave" } } ]` (the account may be named by its label), or `[]`. Each was `applied`.

## Country, currencies, overdrafts and cards (run on 2026-12-01)

- **Per-amount currency.** Every `value`, `balance`, `payment` and `target` names its own currency: `{ "amt": 250.5, "cur": "TND" }` for money sent to Tunisia by someone planning in EUR. In a typed list (bills, subscriptions, people you support) each row may add `"cur": "USD"`; without it the row is in the planning currency. A currency the snapshot holds no rate for is left out and reported.
- **Overdraft limit** (`account.overdraft:<id>`, asked when an account is below zero with no limit): `[ { "domain": "accounts", "data": { "overdraftLimit": { "amt": 1500, "cur": "EUR" }, "overdraftApr": 11.5 } } ]`. Run on v11: `applied`.
- **A credit card** (`card.balance:<id>`, asked when nothing is known about a credit card): `[ { "domain": "cards", "data": { "balance": { "amt": 2700, "cur": "EUR" }, "limit": { "amt": 3000, "cur": "EUR" }, "apr": 17.9 } } ]`; paid in full is `"balance": { "amt": 0, "cur": "EUR" }`. Run on v10 and v11: `applied`. Later questions about the card's payment write a debt linked to the card.
