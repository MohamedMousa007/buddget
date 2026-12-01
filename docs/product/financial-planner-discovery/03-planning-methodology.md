# 03. Financial-planning methodology

Status: proposal for owner approval. Evidence is in `research/01-financial-planning.md`; source ids (S01 and so on) refer to its register. Where the research could only recall a source and not open it, that is said. The method below is what the engine in document 08 implements.

## 1. Seven things that are not the same

| Artefact | What it is | Where it lives in Buddget |
|---|---|---|
| Budget | Income assigned to categories for a period | The monthly view of the plan |
| Cash-flow plan | Dated money in and out, checked for running dry | The pay-date view (the dated ledger) |
| Debt-repayment plan | Debts ordered by consequence, then cost, with dates | The debts outlook |
| Savings plan | Named amounts by named dates | Goals and known costs |
| Resilience plan | What stands between the household and a shock | The reserve: starter, then fuller |
| Household financial plan | All of the above, tied to the household's circumstances and goals, reviewed over time | The plan as a whole, with its review dates |
| Investment plan | Long-horizon money by goal and risk | Not offered. The plan shows whether the conditions for it are met |

A professional does not start with the budget. The CFP Board's process (recalled, S04) and counselling intake both start with circumstances and goals, then obligations and assets, then cash flow, and only then recommendations, with a review loop. Buddget's order of questions follows that.

## 2. What a sound plan does, in order

The order below is the default. "Changes when" lists the conditions that move a step; none is a universal rule.

| Step | Purpose | Evidence | Changes when |
|---|---|---|---|
| 1. Essential living costs | Home, utilities, food, medication, children's essentials, transport to work | Practice (UK money advice, S05, S08) | Never moves. A user's own bill is never lowered by an estimate |
| 2. Required payments, by consequence | Payments whose non-payment costs the home, transport or a service first; then other contracted minimums; then agreed family repayments; savings-circle contributions | Moderate: the UK "priority and non-priority debt" standard (S05 fetched). No outcome trial | A family debt ranks by what was agreed, not by interest. A creditor arrangement changes the minimum |
| 3. Known costs with a date | School fees, car licence, insurance, Eid | Moderate: spending spikes are a main source of shock (S09) | Savings already set aside, or a payout on its way, reduce it |
| 4. A protected part of ordinary life | The plan must be liveable | Practice; budgets that are too tight are not kept (S19 recalled) | The user chooses what to protect |
| 5. A starter reserve | A first cushion of a few weeks | Moderate: a small buffer is associated with fewer missed housing payments (S12 fetched, association only); about 2.6 to 2.8 weeks of income covers one shock in US bank data (S09 fetched) | Larger with varying income or dependants; a user may run "as you live now" and see the cost |
| 6. Debt that costs more than saving earns | Stop the most expensive leak | Contested: finance logic says debt first; the buffer evidence says a small cushion first for vulnerable households (S12) | A user who objects to interest ranks differently; a user with no cushion and varying income keeps step 5 first |
| 7. A fuller reserve | Months, not weeks | Contested on size. No primary source was found for "3 to 6 months" (S28) | The user's own target; family backstop; insurance |
| 8. Goals with dates, and family debts with no schedule | What the user is working toward | Practice (goals-based planning, S22 recalled) | The user's priority order; a goal may go before step 7 by explicit choice |
| 9. Long term | Retirement and investing the user already does | Practice | Shown as "reached" or not; no amount or product is suggested |

Two things follow from the evidence being thinner than popular advice suggests:

- The engine carries **no rule of thumb as a hidden fact**. Every judgement number is in one policy file, with its basis marked as evidence, practice, product choice or inherited (document 08, section 10), and the user can change it.
- The plan is shown **three ways** (as you live now, recommended, ambitious) so the user chooses the trade-off instead of a formula choosing it for them.

## 3. No percentages

50/30/20 comes from a 2005 book (S17, recalled); no trial was found showing that any fixed split improves outcomes, and the JPMorgan Chase Institute argues a fixed share can leave a family under-buffered (S09). For a household whose essentials are 75% of income the rule is not a plan, it is a reproach.

Buddget therefore never asks "what share do you want to save". It works out what the month can bear after what must be paid, and shows what that achieves and by when. A user who wants to save more is shown what it would take, line by line.

## 4. The reserve

- **Starter:** 3 weeks of essentials and required payments (the top of the 1 to 3 week range in S09 and S12, which are US data). Built over six months by default.
- **Fuller:** shown as a number of months with its reasons spelled out: a steady single income 3; varying income +2; dependants +1; one income for more than one adult +1; capped at 9; or the user's own figure. The review says this is a convention.
- **What counts:** savings the user can reach, less anything already set aside for a goal or a known cost. Gold and other stores of value are listed beside it, not inside it, because of price swings and the cost of selling.
- **Family as a backstop:** the Findex Egypt microdata the research saw (sample counts only, S27) suggests family is the most common source of emergency money. The profile records it as a fact the user states; it lowers urgency, it does not replace a cushion.
- **Inflation:** with headline inflation at 12.7% and a safe certificate paying 18.75% (research 03), where a reserve is held matters. Buddget says so as information and names no product.

## 5. Debt

1. **Consequence first.** What happens if it is not paid decides the order before cost does.
2. **Then cost.** Among debts of the same standing, extra money goes to the one with the highest rate by default.
3. **"Smallest first" is the user's choice**, shown with its cost in money and the date of the first debt cleared. The behavioural evidence for it is observational or from the lab (S14, S16) and the user is better placed to know whether a quick win matters to them.
4. **Family and friends.** No interest does not mean no priority. The plan asks what was agreed. With a schedule it is a required payment; without one it is planned over a horizon the user sets, after the starter reserve.
5. **Gold.** A debt in gold stays in grams and karat. Its pound value is an estimate at a dated price; the plan shows what a 10% rise in gold does to it.
6. **A payment that does not cover the interest** is said plainly: at this payment the debt never clears.
7. **Rates.** A rate the user does not know is asked for, not assumed. Without it, the debt is not treated as costly and the plan says the rate is missing.

## 6. When the money does not cover everything

This is a mode of the plan, not an error.

1. Essentials are funded first, in order of survival.
2. Required payments next: those with the heaviest consequences in full; the rest share what is left in proportion to what each is owed this month. This is the pro-rata practice of UK money advice (S05; token-payment detail recalled, S06).
3. The plan names the gap, the first payment that cannot be met, and the date the cash runs out.
4. It lists the levers, each computed by the same engine: lines that could be trimmed and what that frees; a due date that could move; a creditor to contact before the due date; money that frees up on a known date (an instalment ending); income that could be added.
5. It does not show goals or savings as funded, and it does not look balanced.

The research could not find the detail of how Egyptian lenders handle hardship; that is a question for local expertise before the wording ships.

## 7. Timing

The US Financial Diaries (S21) found that for households on tight or irregular incomes, when money arrives matters as much as how much. A weekly earner with rent on the first has a different problem from a monthly earner with the same income. The plan therefore has two views of the same numbers: the month, and pay date by pay date with what to hold back.

Variable income is planned on a month the user can count on (the slow month they give, or a conservative share of a typical month until there is history), and the rest is named as extra with a suggested first use.

## 8. Egypt-specific practice the plan carries

From `research/03-egypt-market.md`, part 4; several items there rest on press or are marked unverified, and the list below is what the model can record, not a claim about how common each is.

| Practice | How it is modelled |
|---|---|
| Savings circle (gam'eya) | A commitment with a contribution, an end date and a payout linked to what it is for |
| Household allowance | A fixed line, with "what does it cover" so groceries are not counted twice. Wording is neutral about who gives and who receives |
| Support to parents or relatives | A line the user marks as fixed or flexible |
| Gold as savings or as a debt | Grams and karat, valued at a dated price, shown apart from cash |
| Instalment and pay-later plans | One debt record each, with payments left and an end date that frees money |
| Private tutoring, school fees | A monthly need and a dated yearly cost |
| Ramadan, Eid, school start | Dated known costs, offered as suggestions in the yearly-costs question |
| Zakat | A line the user sets; the app does not compute a religious obligation |
| Objection to interest | A preference that changes how debts are ranked and what is mentioned |

## 9. What the method deliberately does not do

- It does not recommend products, investments or lenders.
- It does not estimate a household's rent, food, school or health costs from averages. Those are asked.
- It does not turn gross pay into take-home pay until the tax and insurance tables are verified from a primary source.
- It does not claim that following the plan produces any particular outcome.

## 10. Open questions for expertise outside this project

1. How Egyptian banks and consumer-finance companies treat missed payments and hardship requests, so that "standing" and the shortfall wording match local reality.
2. Whether flat-rate quoting is the norm for consumer loans here, and how early settlement is priced.
3. A verified Egyptian source for household spending by household type, licensed for product use.
4. Local wording for the concepts in document 11, written by a native Arabic financial writer.
