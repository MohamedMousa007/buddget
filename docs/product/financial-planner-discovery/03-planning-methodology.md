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

The order below is the default. When money is short (K3), the order that matters is: needs; essential known costs (step 3); then steps 2, 4 and 5 together as one list the user ranks (debts of every standing, savings-circle contributions, committed support, zakat); then lifestyle, in full. "Changes when" lists the conditions that move a step; none is a universal rule.

| Step | Purpose | Evidence | Changes when |
|---|---|---|---|
| 1. Needs, in full | Home, utilities, food, medication, children and school, transport to work, basic communications | Practice (UK money advice, S05, S08) | Never moves and is never trimmed by the engine. A user's own bill is never lowered by an estimate |
| 2. Required payments, with the heaviest consequences flagged | Debts of every standing. Debts with legal exposure (signed cheques, a trust receipt) are flagged as carrying legal risk, and so are debts whose non-payment loses the home, transport or a service | Moderate: the UK "priority debt" standard (S05, re-verified). The Egyptian mapping is **not researched** and is asked of the user, not assumed | The user's answer to "what happens if this is not paid". When income covers everything they are all paid in full and order does not matter; when it does not, the engine chooses no order and the user ranks the one list of everything owed (section 6; K3). A dated payment with legal risk has its whole set-aside funded before lifestyle; if it cannot be, the plan is in shortfall (K6) |
| 3. Known costs with a date | School fees, car licence, insurance, Eid | Moderate: spending spikes are a main source of shock (S09) | Savings already set aside, or a payout on its way, reduce it. A cost with no schedule in the user's words is taken as each month and shown for correction, unless its category is commonly yearly or termly or it is large, in which case the schedule is asked first (K5) |
| 4. Commitments to people | A savings-circle contribution, committed support to family, zakat | Practice and local custom; no outcome evidence | The user ranks these. After a circle's payout is collected, the contribution is a debt to the members and moves to step 2 |
| 5. Other required payments | Contract debts, and family and friend debts with an agreed schedule | Practice (S05; detail recalled, S06). How a shortage is divided between them is the user's choice, not the engine's (D26) | A creditor arrangement changes the minimum |
| 6. Ordinary life, in full | The plan must be liveable. Lifestyle is funded in full; the engine trims nothing by itself (D24) | Practice; budgets that are too tight are not kept (S19 recalled) | Where a step still needs money, the plan offers named trims; the user accepts them one by one |
| 7. A starter reserve | One week of needs while a costly debt exists; three weeks otherwise | Moderate: a small buffer is associated with fewer missed housing payments (S12, re-verified; association only); the US figures are weeks of income (S09, re-verified) | Larger with varying income or dependants; a user may run "as you live now" and see the cost |
| 8. Debt that costs more than saving earns | Stop the most expensive leak. "Costs more than saving earns" means compared with the rate the user says their own savings earn; else a verified liquid rate; else the term rate, labelled as such (D27). Includes any debt whose payment does not cover its interest and a card whose rate is unknown | Contested: finance logic says debt first; the buffer evidence says a small cushion first for vulnerable households (S12) | A user who objects to interest ranks differently |
| 9. A fuller reserve | Months, not weeks | Contested on size. No primary source was found for "3 to 6 months" (S28) | The user's own target; family backstop; insurance |
| 10. Family debts with an expected date but no schedule (first, and flagged if late), then goals with dates | What the user is working toward | Practice (goals-based planning, S22 recalled) | Funded by deadline, protecting priority; a goal may go before step 9 by explicit choice |
| 11. Long term | Retirement and investing the user already does | Practice | Shown as "reached" or not; no amount or product is suggested |

Two things follow from the evidence being thinner than popular advice suggests:

- The engine carries **no rule of thumb as a hidden fact**. Every judgement number is in one policy file, with its basis marked as evidence, practice, product choice or inherited (document 08, section 10), and the user can change it.
- The plan is shown **three ways** (as you live now, recommended, ambitious) so the user chooses the trade-off instead of a formula choosing it for them.

## 3. No percentages

50/30/20 comes from a 2005 book (S17, recalled); no trial was found showing that any fixed split improves outcomes, and the JPMorgan Chase Institute argues a fixed share can leave a family under-buffered (S09). For a household whose essentials are 75% of income the rule is not a plan, it is a reproach.

Buddget therefore never asks "what share do you want to save". It works out what the month can bear after what must be paid, and shows what that achieves and by when. A user who wants to save more is shown what it would take, line by line.

## 4. The reserve

- **Starter:** one week of needs and required payments while a costly debt exists, three weeks otherwise. This is a product choice informed by S09 and S12 (US data, and S09 measures weeks of income, not of spending); the independent review corrected an earlier label that called it evidence. Built over six months by default.
- **Fuller:** shown as a number of months with its reasons spelled out: a steady single income 3; varying income +2; dependants +1; one income for more than one adult +1; capped at 9; or the user's own figure. The review says this is a convention.
- **What counts:** savings the user can reach, less anything already set aside for a goal or a known cost. Gold and other stores of value are listed beside it, not inside it, because of price swings and the cost of selling.
- **Family as a backstop:** the Findex Egypt microdata the research saw (sample counts only, S27) suggests family is the most common source of emergency money. The profile records it as a fact the user states; it lowers urgency, it does not replace a cushion.
- **Inflation:** with headline inflation at 12.7% and a safe certificate paying 18.75% (research 03), where a reserve is held matters. Buddget says so as information and names no product. Inflation is used as a range (low, base, high), for goal projections and one explanatory line, and is never one precise input (D28).

## 5. Debt

1. **Consequence is information, not an order.** What happens if it is not paid is asked and shown, and debts with signed cheques or a trust receipt are flagged as carrying legal risk. When money is short the engine does not turn that into an order (D26): the user ranks their debts.
2. **Then cost.** When money is not short, extra money goes to a debt that is costly (section 2, step 8), to the one with the highest effective rate by default.
3. **"Smallest first" is the user's choice**, shown with its cost in money and the date of the first debt cleared. The behavioural evidence for it is observational or from the lab (S14, S16) and the user is better placed to know whether a quick win matters to them.
4. **Family and friends.** No interest does not mean no priority. The plan asks what was agreed. With a schedule it is a required payment; without one it is planned over a horizon the user sets, after the starter reserve.
5. **Gold.** A debt in gold stays in grams and karat. Its pound value is an estimate at a dated price; the plan shows what a 10% rise in gold does to it.
6. **A payment that does not cover the interest** is said plainly: at this payment the debt never clears.
7. **Rates.** A rate the user does not know is asked for, never invented. A flat rate is converted to its effective yearly rate from the quoted rate and term before any comparison (18% flat over three years is about 31% effective); the rate is never derived from the balance and the payments left (B4). A card whose rate is unknown is treated as costly, and its projection says interest is not included.
8. **Legal exposure.** Whether a debt is backed by signed cheques or a trust receipt is asked, because that can outrank everything but the household's needs. This is an unverified point about Egyptian practice raised in review; it needs local expertise.

## 6. When the money does not cover everything

This is a mode of the plan, not an error.

1. Needs are funded first and in full; if income cannot cover even those, by order of survival.
2. Essential known costs come next, earliest due first (K3). Everything else that is owed (debts of every standing, savings-circle contributions, committed support, zakat) is **one list**, and the engine **chooses no order within it** (D26). The money left is shown **undistributed**, and the plan's status stays "shortfall" with the ranking listed as missing (K2), until the user ranks the list. Items with signed cheques or a trust receipt are **flagged as carrying legal risk** and shown first as a suggestion, never applied without the user. (The earlier draft shared the shortage between lenders in proportion to balance, following UK pro-rata practice; that is withdrawn because the Egyptian mapping is not researched and an order that looks like advice must not be chosen by the engine.)
3. Once the debts are ranked, the money left goes down the user's ranking. The wording, the legal-risk flag and the ranking screen must be reviewed locally before they ship (DECISIONS O7).
4. The plan names the gap, the first payment that cannot be met (once ranked), and the date the cash runs out.
5. It lists the levers, each computed by the same engine: named trims the user may accept one by one and what each frees; a due date that could move; a creditor to contact before the due date; money that frees up on a known date (an instalment ending); income that could be added.
6. It does not show goals or savings as funded, and it does not look balanced.

The research could not find the detail of how Egyptian lenders handle hardship; that is a question for local expertise before the wording ships.

## 7. Timing

The US Financial Diaries (S21) found that for households on tight or irregular incomes, when money arrives matters as much as how much. A weekly earner with rent on the first has a different problem from a monthly earner with the same income. The plan therefore has two views of the same numbers: the month, and pay date by pay date with what to hold back.

Variable income is planned on a month the user can count on: the lowest month seen in their transactions, else the slow month they give. With neither, 80% of a typical month is used as a labelled assumption and the plan's status is "needs information" (D25). The rest is named as extra with a suggested first use.

Income that follows a known season is different: it is planned on the year's average month, the dated ledger shows the months that run short, and the review names the low months (K8).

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
| Zakat | A commitment the user sets and ranks; the app does not compute a religious obligation, and it is not placed ahead of debts by default |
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
