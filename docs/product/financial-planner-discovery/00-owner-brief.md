<!-- The owner's brief of 2026-12-01, copied by script from the session transcript, unedited. It is the specification this package answers. -->

# Buddget.app — Financial Planning Intelligence, Onboarding & Budget Builder: Master Research, Architecture and Redesign Mission

## 0. START HERE — FABLE 5 IS THE MASTERMIND

**Start with Fable 5. Do not delegate the initial thinking to another model.**

Fable 5 is the chief product strategist, principal financial-planning architect, research director, and final decision-maker for this mission.

Your first responsibility is to deeply understand the problem, the existing Buddget.app product, the intended users, the financial-planning domain, and the difference between a conventional budgeting questionnaire and an intelligent personal financial-planning system.

This is a major product and architectural initiative. Do not treat it as a normal feature implementation, UI improvement, or questionnaire adjustment.

You must first learn, research, challenge assumptions, formulate a sound methodology, and design the target system. Only then should implementation be considered.

### Model allocation and parallel execution

Fable 5 must first create the overall research and execution strategy, then divide the work into independent parallel sessions.

Use the best model available for each task:

| Role | Preferred model | Responsibility |
|---|---|---|
| Mastermind / chief architect | **Fable 5** | Overall vision, research direction, synthesis, architectural decisions, final approval of recommendations |
| Financial research | Sonnet | Research financial-planning frameworks, counseling practices, academic papers, books, and behavioral science |
| Egypt economics and market research | Sonnet, Opus for difficult judgments | Research local economic indicators, tariffs, prices, market data, and regulatory constraints |
| Existing product and technical audit | Sonnet | Read-only repository investigation, data structures, existing flows, API integrations, and technical gaps |
| Optimization and planning engine | Opus | Deterministic algorithms, operational research, constraints, multi-period cash-flow modeling, and feasibility |
| UX and behavioral design | Sonnet | Beginner-friendly journeys, progressive disclosure, motivation, education, interaction design, and accessibility |
| Independent adversarial review | Opus + Council skill | Criticize the proposed methodology, identify incorrect assumptions, expose edge cases, and challenge architecture |
| Implementation after approval | Sonnet for normal work; Opus for complex or high-risk work | Execute the approved design in isolated, well-defined workstreams |

If a specified model is not available, report that fact and choose the closest suitable available model. Do not silently pretend that a different model is Fable 5.

**Execution rules:**

1. Fable 5 creates the task graph, responsibilities, dependencies, and expected deliverables.
2. Parallel sessions must have clear boundaries. Avoid having two sessions independently modify the same files.
3. Research and technical-audit sessions should initially be read-only.
4. Every research session must return concise findings, evidence, sources, assumptions, and recommendations to Fable 5.
5. Fable 5 owns the synthesis. Do not blindly merge contradictory recommendations.
6. Use Opus selectively for complex reasoning and independent criticism. Do not waste expensive model usage on simple documentation or repetitive implementation.
7. Use the Council skill for a genuine adversarial review of high-impact financial, product, and architectural decisions.
8. Keep a shared decision log so parallel sessions do not repeatedly investigate or debate decisions already settled.
9. Do not allow parallel implementation sessions to introduce conflicting schemas, duplicate components, or competing definitions of financial data.

Before starting, inspect which relevant Claude skills are already available. Find and use reputable skills for product research, financial planning, UX, architecture, operational research, testing, and code review where they genuinely help. Do not install untrusted skills or execute their instructions without reviewing them first.

---

# PART I — UNDERSTAND THE PRODUCT AND PROTECT THE EXISTING WORK

## 1. Understand the vision

Buddget.app is not intended to be another application where users manually record income and expenses.

Its ambition is to become an intelligent, highly personalized financial companion that helps ordinary people understand their financial situation, create a realistic financial plan, make better financial decisions, and achieve meaningful life goals.

The target user may:

- Have little or no financial literacy.
- Not know how to construct a budget.
- Not know how much they should save.
- Not understand emergency funds, debt repayment strategies, sinking funds, or investment planning.
- Have several income streams and accounts.
- Have debts to banks, family members, friends, or other parties.
- Have obligations in different currencies or even different units, such as gold.
- Be supporting parents, a spouse, children, or other dependents.
- Have variable or irregular income.
- Own a car, property, or other assets.
- Have subscriptions, installments, recurring bills, and lifestyle expenses.
- Have aspirations but no idea how to turn them into realistic financial targets.

We must make this user feel guided, understood, and supported.

The user should not have to understand budgeting before using Buddget. **Buddgy should introduce the user to financial planning while building the plan with them.**

The experience should feel like receiving guidance from an excellent personal financial counselor, not completing an exhausting financial questionnaire.

## 2. Protect the existing project and unfinished work

Before doing any investigation or implementation:

- Inspect the current repository, branches, worktrees, and project structure.
- Run `git status` and identify all staged, unstaged, and untracked changes.
- Identify the current branch and latest relevant commits.
- Identify existing uncommitted Claude work and avoid overwriting it.
- Identify whether multiple existing worktrees contain separate ongoing work.
- Make a safe backup of relevant work before any potentially disruptive operation.
- Inspect existing architectural conventions, components, data models, migrations, and tests.

**Never** run destructive Git commands, reset branches, clean untracked files, revert changes, or overwrite existing work as a shortcut.

Do not assume that changes outside your assigned scope are disposable.

Do not switch branches or create worktrees until you understand the existing worktree situation and know doing so is safe.

## 3. Audit the current implementation before proposing a redesign

Investigate the actual existing onboarding and Budget Builder implementation, not just screenshots or assumptions.

Trace the full journey:

1. First launch and onboarding.
2. Personal information and financial profile.
3. Accounts and payment cards.
4. Income and salary.
5. SMS and notification permissions.
6. Free-text and voice introduction.
7. Dynamic questionnaire and conditional questions.
8. Budget Builder.
9. Budget review.
10. Budget acceptance and subsequent editing.
11. Data persistence and synchronization.
12. Buddgy's memory and conversational capabilities.
13. Existing AI prompts, services, APIs, and calculations.
14. Existing category taxonomy and market data integrations.

Find the actual source of every relevant behavior.

For each existing flow, document:

- What the user sees.
- What information is collected.
- Where it is stored.
- Which information is lost or ignored.
- Which questions are repeated.
- Which assumptions are made.
- Which calculations are performed.
- Whether calculations are deterministic or generated by AI.
- Which information is used in the final budget.
- Which information is available to Buddgy later.
- What happens if the user skips, edits, leaves, retries, or returns.

Inspect the existing screenshots and evidence supplied with the task, where available. Do not claim to have inspected missing screenshots.

Produce a gap analysis that maps every finding in the user-provided testing report to its root cause, expected behavior, affected components/data, severity, and proposed acceptance criteria.

Do not start fixing individual issues yet. Understand the system behind them.

---

# PART II — DEEP FINANCIAL RESEARCH

## 4. Learn how professional financial planning actually works

Do not begin by designing questions.

First understand how good financial planners, financial counselors, and personal-finance experts assess an individual's financial life and construct a realistic financial plan.

Research:

- Financial counseling practices and intake methodologies.
- Household financial planning.
- Cash-flow analysis and budgeting.
- Financial well-being.
- Debt assessment and repayment prioritization.
- Emergency fund design.
- Goal-based saving.
- Sinking funds and irregular expenses.
- Financial resilience.
- Income volatility and liquidity management.
- Household financial responsibilities.
- Retirement and long-term financial security.
- Investment readiness and risk.
- Life-stage planning.
- Behavioral finance and financial decision-making.
- Financial education for beginners.
- The psychology of spending, saving, debt, and goal achievement.

Understand the difference between:

1. A budget.
2. A cash-flow plan.
3. A household financial plan.
4. A debt-repayment plan.
5. A savings plan.
6. A financial resilience plan.
7. An investment or wealth-growth plan.

Buddget should integrate these appropriately without overwhelming the user or pretending they are all the same thing.

### Required research sources

Use a combination of:

**Academic and institutional research**

- Peer-reviewed research on financial literacy and financial capability, including work by Annamaria Lusardi and Olivia Mitchell.
- Consumer Financial Protection Bureau (CFPB) research on financial well-being, financial education, and financial coaching.
- OECD and OECD/INFE publications on financial literacy and financial inclusion.
- World Bank research on household finance, financial inclusion, and financial resilience.
- Relevant university research and credible economic institutions.
- Research on behavioral economics, scarcity, present bias, mental accounting, commitment devices, and habit formation.

**Books and established frameworks**

Investigate relevant works such as:

- *Scarcity* — Sendhil Mullainathan and Eldar Shafir.
- *Nudge* — Richard Thaler and Cass Sunstein.
- *Misbehaving* — Richard Thaler.
- *Thinking, Fast and Slow* — Daniel Kahneman.
- Relevant personal-finance and financial-counseling textbooks.
- Credible books and manuals about household budgeting, debt management, and financial planning.

Do not assume a popular book is scientifically correct simply because it is popular. Distinguish between empirical evidence, professional practice, and an author's personal methodology.

**Professional and educational sources**

Investigate relevant methodologies from recognized financial counselors and educational providers, including CFPB financial tools, reputable nonprofit financial counseling organizations, and professional financial-planning organizations.

Research real examples of successful educational onboarding and financial coaching, including YNAB.

Do not simply copy a competitor. Understand what works, why it works, and whether it fits Buddget's users.

### Research quality requirements

Create an evidence register containing:

- Research question.
- Source title.
- Author or institution.
- Publication date.
- Source type.
- URL or accessible reference.
- Main finding.
- Methodology, where applicable.
- Limitations.
- Applicability to Buddget.
- Product decision that the evidence supports.

Prioritize peer-reviewed evidence and primary institutional research.

Do not fabricate papers, books, citations, quotations, statistics, or findings.

Prefer original sources over articles discussing original sources.

For books, use legitimate access, publisher information, reviews, previews, and available excerpts. Do not download pirated books or reproduce copyrighted chapters.

Where research disagrees, explain the disagreement rather than presenting a false consensus.

## 5. Research the actual financial goals of a sound household plan

We need to understand what the end goal of a financially sound personal plan should be.

Do not start with simplistic percentages such as 50/30/20 or asking users to choose a savings percentage.

Investigate how financial experts determine and prioritize:

- Essential living expenses.
- Minimum contractual payments.
- Debt repayment.
- Emergency reserves.
- Irregular expenses.
- Short-term savings.
- Medium-term goals.
- Long-term goals.
- Retirement.
- Insurance and protection.
- Household responsibilities.
- Discretionary spending.
- Investments and wealth growth.

Determine how to balance immediate quality of life with future financial security.

For example, a person with high-interest debt, no emergency savings, and an upcoming child may need a very different strategy from a person with stable income, no debt, and substantial savings.

Find the appropriate order of operations and the circumstances that change that order.

Do not create rigid universal rules. Explain the conditions under which a strategy is appropriate, inappropriate, or requires user confirmation.

Investigate how to help users who cannot currently afford every recommended financial priority. The product must provide a realistic next-best plan, not an impossible ideal budget.

## 6. Research Egypt first, while designing for international use

Egypt is Buddget's initial target market. Research must be genuinely localized, not a generic foreign budget methodology translated into Egyptian pounds.

Research reliable, current sources for:

- Inflation and consumer prices.
- Exchange rates.
- Interest rates and relevant borrowing costs.
- Gold prices.
- Petrol and fuel prices.
- Electricity tariffs.
- Natural gas.
- Water.
- Internet packages.
- Mobile phone packages.
- Transportation.
- Groceries and food.
- Childcare and education.
- Healthcare and medication-related household expenditure.
- Vehicle servicing and maintenance.
- Common insurance and housing costs.
- Relevant financial products and payment methods.

Prioritize appropriate official sources, such as CAPMAS, the Central Bank of Egypt, relevant ministries, utility providers, telecom providers, and other credible primary data sources.

For each market-data source, record:

- What it measures.
- Geographic applicability.
- Whether it is an official tariff, advertised price, observed market price, or estimate.
- Publication or collection date.
- Update frequency.
- Whether an API or structured dataset exists.
- Licensing and usage restrictions.
- Reliability and limitations.
- How Buddget should consume it.

Do not assume that a single national average represents every Egyptian household.

Determine how geography, household size, city, lifestyle, dependents, housing situation, vehicle ownership, and other conditions affect relevant costs.

Investigate the practical availability of live or periodically refreshed market data. Do not invent live APIs or claim real-time coverage where none exists.

If no reliable external price is available, provide an explicit fallback:

1. Ask the user for their actual expense.
2. Offer a clearly labeled estimate only when defensible.
3. Show the estimate's source and date.
4. Let the user correct it.
5. Recalculate the plan using the confirmed amount.

Never quietly invent a user's utility, food, transportation, or lifestyle costs.

Design the underlying product for multiple countries and currencies even though Egypt comes first.

## 7. Research laws, platform policies, and privacy requirements

Research current, authoritative requirements relevant to:

- SMS access and transaction-message reading.
- Android permissions and Google Play policies.
- iOS capabilities and App Store policies.
- Notification permission handling.
- Financial-data storage and processing.
- Consent and sensitive personal data.
- AI processing and retention.
- Third-party data sharing.
- Data deletion and export.
- Market-data licensing.
- Applicable Egyptian requirements and any relevant international obligations for future markets.

Distinguish what is technically possible from what is permitted by the platform or applicable law.

Do not design a permission flow that depends on a permission Buddget cannot legitimately request or use.

All legal and platform-policy claims must be supported by current primary sources, dated and linked.

---

# PART III — DEFINE THE FINANCIAL DATA MODEL AND INPUT CRITERIA

## 8. Create the definitive financial intake checklist

Before designing questions, create a comprehensive financial-data inventory.

For every information item, define:

- What it is.
- Why it matters.
- Whether it is required, conditionally required, recommended, or optional.
- When it should be collected.
- Whether it can be inferred from other user-provided information.
- How it should be validated.
- How it is stored.
- How it affects calculations.
- What information must be collected if the answer is incomplete.
- How the user can edit it later.

Organize it into domains.

### A. Personal and household profile

Consider:

- Country and selected geographic area.
- Planning currency.
- Age or age range, only where justified.
- Employment situation.
- Relationship or household status.
- Dependents and children.
- Expected life changes.
- Housing situation.
- Living arrangements.
- Household members contributing financially.
- People the user financially supports.
- Financial responsibilities toward parents or family.
- Other relevant household circumstances.

Be culturally aware without stereotyping.

For Egypt and other relevant markets, professionally investigate household financial practices such as spouse allowances or household spending money (sometimes called *masroof*), contributions from a non-working spouse, and financial support between family members.

Present such topics neutrally and inclusively. Never assume the user's gender, marital arrangement, or financial roles.

### B. Income

Collect a full income profile, not just a salary amount.

Consider:

- Salary and employer.
- Net versus gross income.
- Weekly, biweekly, twice-monthly, monthly, or irregular frequency.
- Payday or payment schedule.
- Bonus and commissions.
- Freelance income.
- Business income.
- Rental income.
- Government or other benefits.
- Family or household contributions.
- Multiple income streams.
- Income currency.
- Receiving account and account currency.
- Reliability and variability.
- Expected income changes.

A salary paid in one currency and received into an account with a different currency must be supported.

Keep income currency, receiving account currency, and planning currency distinct.

Design salary as one canonical financial record. If complete information is already stored from onboarding, Budget Builder must reuse it and only ask for missing information.

### C. Accounts, cards, and payment instruments

Distinguish clearly between:

- Bank accounts.
- Cash accounts.
- Debit cards.
- Credit cards.
- Prepaid cards.
- Digital wallets.
- Payment services.
- Other financial instruments.

Support adding multiple accounts and multiple cards. Allow a card to be associated with an account where appropriate, or to exist independently.

Do not assume one person has only one account or one card.

Identify the information that materially changes the budget, such as balances, currencies, available funds, credit liabilities, and relevant payment schedules.

Avoid asking for sensitive credentials, PINs, or full payment-card details.

### D. Assets and property

Consider:

- Cash and savings.
- Bank balances.
- Investments.
- Gold.
- Vehicles.
- Property.
- Other meaningful assets.

Distinguish between assets, available cash, and money that is already committed or reserved for another purpose.

Do not count the same money twice.

### E. Debts and financial obligations

Support multiple debts with separate creditor records.

Consider:

- Bank loans.
- Credit cards.
- Car installments.
- Mortgage or property installments.
- Personal loans.
- Family debts.
- Friends' debts.
- Informal obligations.
- Gold-denominated obligations.
- Other contractual or recurring liabilities.

For each debt, investigate which details are needed for a correct plan:

- Creditor.
- Original amount.
- Remaining amount.
- Currency or unit.
- Interest or applicable charges.
- Repayment schedule.
- Minimum payment.
- Due date.
- End date or remaining installments.
- Late-payment consequences.
- Whether early repayment is allowed.
- Whether the debt is flexible or fixed.
- Priority or personal importance.

For a gold-denominated debt, retain the original denomination and purity (for example, grams of 24-karat gold). A current currency valuation may be useful for planning, but it must never erase the original obligation.

Support multiple debts to the same general category of creditor. Ask whether another debt exists when a user indicates multiple obligations.

### F. Expenses and lifestyle

Investigate a detailed but adaptive expense taxonomy.

At minimum, evaluate these categories and their relevant subcategories:

**Housing**
- Rent.
- Mortgage.
- Maintenance.
- Property fees.

**Utilities and communications**
- Electricity.
- Water.
- Gas.
- Internet.
- Mobile packages.
- Other communications.

**Food**
- Groceries.
- Eating out.
- Delivery.
- Work meals.
- Other relevant food costs.

**Transportation**
- Fuel.
- Public transportation.
- Ride-hailing.
- Parking.
- Tolls.
- Car servicing.
- Maintenance.
- Insurance.
- Licensing.
- Installments.

**Personal and household**
- Medical and healthcare.
- Education.
- Child-related expenses.
- Clothing.
- Personal care.
- Household supplies.
- Family support.
- Leisure and entertainment.
- Gifts and occasions.
- Travel.

**Financial**
- Debt repayments.
- Subscriptions.
- Savings.
- Insurance.
- Emergency reserve.
- Goal contributions.
- Investments.

Not every user needs every category. The system must decide which are relevant based on the user's circumstances and allow adjustment.

### G. Subscriptions and recurring payments

Explicitly capture subscriptions. Do not omit them from the journey.

Consider frequency, billing date, amount, currency, renewal, annual versus monthly billing, and whether the subscription is essential or discretionary.

### H. Savings, reserves, goals, and growth

Capture existing savings and their purpose.

Consider:

- Emergency fund.
- Short-term goals.
- Medium-term goals.
- Long-term goals.
- Upcoming life expenses.
- Education.
- Housing.
- Vehicle purchase.
- Travel.
- Child-related needs.
- Retirement.
- Investment and wealth growth.

Users may not know how much they should save. Do not force them to choose a percentage or an unrealistic amount.

Buddgy should calculate feasible options, explain trade-offs, and help the user choose.

### I. Financial priorities and preferences

Understand what matters most to the user:

- Financial security.
- Debt freedom.
- Family responsibilities.
- Lifestyle.
- Saving for a goal.
- Building assets.
- Reducing financial anxiety.
- Increasing disposable income.
- Preparing for life changes.

Capture constraints and preferences separately from financial facts.

---

# PART IV — BUILD THE INTELLIGENT USER UNDERSTANDING AND MEMORY SYSTEM

## 9. Free-text and voice must understand the user's entire financial life

This is one of the most important differentiators.

A user must be able to describe their situation naturally, in their own words, without having to know which questionnaire category each fact belongs to.

For example, a user could describe their household, income, spouse, family obligations, car, installments, debts, lack of savings, spending habits, and future plans in one message.

The system must not reduce that information to three simplistic answers because those happen to match existing questions.

### Required extraction architecture

Investigate a structured extraction and entity-resolution pipeline.

The process should be:

1. Receive user text or a voice transcription.
2. Understand the entire description.
3. Extract separate facts, events, entities, obligations, goals, and preferences.
4. Classify them into the correct financial and personal domains.
5. Identify missing information for each entity.
6. Detect contradictions or ambiguities.
7. Propose additions or updates to the user's financial profile.
8. Show the user what has been understood.
9. Allow correction, rejection, and editing.
10. Persist confirmed information in the correct domain.
11. Make confirmed information available to the planning engine and future Buddgy conversations.
12. Ask targeted follow-up questions only where necessary.

For example:

- A stated family debt belongs in the debt records, not just an answer to a generic question.
- A stated bank balance belongs in the relevant account.
- A stated subscription belongs in subscriptions.
- A stated savings goal belongs in goals.
- A stated car and installment belong in assets and liabilities as appropriate.
- A stated household responsibility belongs in the household financial profile.
- A stated spending habit should inform relevant expense estimates, subject to verification.

Do not force every extracted fact into an existing questionnaire answer.

### Fact quality and provenance

For every stored fact, design a structure that can preserve:

- Value.
- Domain and entity.
- Currency or unit.
- Original user wording where appropriate.
- Source: typed text, voice, user confirmation, linked data, transaction, or external estimate.
- Confidence or extraction certainty.
- Date captured.
- Last confirmed date.
- Whether it was explicitly confirmed.
- Whether it is estimated or exact.
- Relevant permissions and consent.
- Update history.

AI must never silently convert an ambiguous statement into a precise financial obligation.

Where information is ambiguous, present a concise clarification rather than guessing.

Where information is sufficiently clear, prepare it in the correct domain and make it easy to confirm.

### Memory architecture

Design Buddgy's long-term financial memory as a user-scoped, structured, auditable system.

Memory should allow Buddgy to understand each individual user's financial circumstances, goals, constraints, preferences, and history over time.

It must be:

- Isolated between users.
- Structured rather than only a growing text summary.
- Updated when confirmed facts change.
- Traceable to its source.
- Correctable by the user.
- Deletable by the user, subject to applicable retention requirements.
- Accessible to the relevant financial-planning services only with proper authorization.
- Protected from cross-user leakage.
- Designed with clear consent and privacy rules.

Distinguish permanent facts, temporary circumstances, assumptions, and preferences.

A user should not have to explain their financial situation from scratch in every Buddgy conversation.

However, memory must not treat old information as permanently true. It must recognize when a fact requires reconfirmation.

### Voice

Investigate voice input as a first-class way to provide information.

A user should be able to speak naturally, review the transcription and extracted facts, correct mistakes, and continue the journey.

Design for Egyptian Arabic and other supported languages where technically feasible. Preserve original amounts, currencies, units, names, and financial expressions accurately.

---

# PART V — DESIGN THE DETERMINISTIC FINANCIAL-PLANNING ENGINE

## 10. This must not be an LLM guessing a budget

The financial plan should not be generated by asking an LLM to invent plausible numbers.

The AI conversation layer and the financial calculation engine must have clear responsibilities.

### AI is responsible for:

- Understanding natural language.
- Extracting financial information.
- Classifying facts and entities.
- Detecting missing or contradictory information.
- Selecting relevant follow-up questions.
- Explaining financial concepts.
- Understanding user preferences.
- Presenting alternatives in simple language.
- Helping the user discuss and revise the plan.
- Maintaining appropriate conversational context.

### The deterministic planning engine is responsible for:

- Validating financial inputs.
- Normalizing recurring income and expenses.
- Handling currencies and conversion data.
- Scheduling income and payment events.
- Calculating cash-flow availability.
- Accounting for debt obligations.
- Calculating goal feasibility.
- Allocating available funds according to explicit rules and priorities.
- Checking affordability and liquidity.
- Evaluating constraints.
- Producing an explainable budget.
- Comparing alternative scenarios.
- Recalculating consistently when user inputs change.

An LLM may propose structured inputs or explain outputs, but it must not override financial calculations or invent a result.

## 11. Investigate operations research and optimization methodologies

Fable 5 must lead a serious investigation into appropriate methodologies, with Opus independently reviewing the mathematical design.

Investigate suitable techniques, including:

- Linear programming.
- Mixed-integer linear programming where genuinely needed.
- Constraint programming.
- Multi-period cash-flow optimization.
- Multi-objective optimization.
- Goal programming.
- Robust optimization.
- Scenario analysis.
- Sensitivity analysis.
- Deterministic forecasting.
- Debt amortization and repayment scheduling.
- Liquidity and reserve constraints.

Do not select an algorithm merely because it sounds sophisticated.

Compare alternatives based on:

- Financial correctness.
- Explainability.
- Computational complexity.
- Predictability.
- Handling of incomplete information.
- Handling of uncertain prices and income.
- Ease of testing.
- Ability to support different countries.
- User transparency.
- Maintainability.

### Planning principles

The planner must respect hard financial constraints and distinguish them from preferences.

Examples of hard constraints:

- The user cannot spend money that is not available.
- Required contractual payments must be considered.
- Income and expenses must have compatible currencies or validated conversion.
- Payments must be scheduled on appropriate dates.
- Allocations cannot exceed available funds.
- The same money cannot be allocated to multiple purposes.
- A goal contribution must be consistent with its timeline and cost.
- Essential liquidity requirements must be visible.

Examples of preferences:

- How aggressively to repay debts.
- How much discretionary spending to preserve.
- The importance of particular goals.
- Comfort with reducing lifestyle expenses.
- Desired emergency reserve timeline.

Define how conflicts between constraints and preferences are resolved.

### Do not force arbitrary percentages

Do not automatically prescribe fixed savings percentages or use a popular budget ratio as the financial engine.

Instead, determine what the household can realistically afford after considering its circumstances and priorities.

If a user's chosen target is impossible, explain:

- Why it is infeasible.
- Which constraints create the problem.
- What alternatives exist.
- How long each alternative would take.
- What the user would need to change.

### Multi-period planning

Investigate how to plan not only one monthly total, but the timing of money throughout the month and beyond.

Support weekly, biweekly, twice-monthly, monthly, and irregular income.

A user paid weekly may have a different liquidity problem from someone paid monthly, even if their normalized monthly income is similar.

Consider:

- Payday.
- Bill due dates.
- Installment dates.
- Debt schedules.
- Irregular expenses.
- Savings milestones.
- Seasonal costs.
- Upcoming life events.

Use a multi-period cash-flow model where appropriate.

### Emergency reserves

Investigate evidence-based reserve recommendations and how they should vary with factors such as income stability, household responsibilities, debt, dependents, employment, and essential living costs.

Do not present one universal emergency-fund target as mandatory.

Help the user understand why it matters and build a staged, realistic reserve plan.

### Debt strategy

Research and model appropriate debt-repayment strategies, including relevant comparisons between avalanche, snowball, contractual minimums, liquidity protection, and other approaches.

Do not recommend a strategy solely because it produces the largest mathematical saving if it ignores critical household constraints or the user's circumstances.

Support family and informal debts, including debts denominated in commodities such as gold.

### Determinism and uncertainty

Aim for a deterministic plan whenever the inputs and assumptions permit it.

When uncertainty genuinely exists, do not disguise it as precision.

Use explicit scenarios, ranges, assumptions, and sensitivity analysis.

For a given set of validated inputs, planning rules, and market-data snapshots, the same calculation should produce the same result.

Document which elements are deterministic and which depend on uncertain external data or user behavior.

Produce a formal specification and pseudocode for the calculation engine before implementation.

---

# PART VI — LIVE PRICES, GEOGRAPHY AND BENCHMARKS

## 12. Design a reliable localized cost and market-data system

The plan must reflect realistic costs for the user's geographical area and lifestyle.

Investigate the feasibility of external market-data integration and a maintained price-source registry.

For each supported cost type, define:

- Source.
- Geographic coverage.
- Price type.
- Retrieval method.
- Date collected.
- Update frequency.
- Currency and units.
- Confidence or reliability.
- Applicable user conditions.
- Fallback if data is unavailable.

Distinguish:

1. Official regulated tariffs.
2. Published provider prices.
3. Observed market prices.
4. Research-based household estimates.
5. User-reported actual spending.

These are not interchangeable.

Where helpful, show a reasonable range or benchmark rather than a single supposedly universal number.

Benchmarks must account for relevant differences such as household composition, city, property type, vehicle ownership, and lifestyle.

Never imply that a national average is a recommended personal budget.

### Currency handling

Design correct multi-currency financial calculations.

Support:

- User-selectable planning currency.
- Editable prefilled currency.
- Income in a different currency from the receiving account.
- Account currency independent of planning currency.
- Debts in different currencies.
- Gold-denominated debts.
- Original amount preservation.
- Conversion rates with source and timestamp.
- Appropriate rounding and precision.

Never sum different currencies without a valid conversion.

Always preserve original amounts alongside normalized planning values.

### Benchmarks and explanations

For each benchmark displayed to a user, explain:

- What it measures.
- Why it applies.
- Geographic scope.
- Data date.
- Whether it is an average, median, range, or official tariff.
- Limitations.

Do not create a comparison merely to make the product look intelligent.

---

# PART VII — REBUILD THE JOURNEY AROUND THE USER

## 13. Define what belongs in onboarding and what belongs in Budget Builder

Do not simply move existing questions between screens.

Design a coherent journey in which each stage has a clear purpose and collects information at the appropriate level of detail.

### Onboarding: understand the user's financial identity and establish the foundation

Onboarding should be short, approachable, progressive, and high-value.

It should capture enough information to establish a meaningful financial profile and create a starting point without forcing a lengthy financial interview.

Investigate the right balance between:

- Personal and household context.
- Planning currency and geography.
- Main income and payment schedule.
- Accounts and cards.
- Essential recurring obligations.
- Major debts.
- Existing savings.
- Main goals and priorities.
- Relevant permissions.
- User's willingness to provide more detail.

Do not force every user through every question.

Do not ask for the same information again in Budget Builder.

### Budget Builder: complete and validate the financial plan

Budget Builder should deepen the financial profile where necessary.

It should use existing information to decide what still needs to be collected.

It should dynamically investigate missing information rather than replaying a static list.

It should also explain what it is asking, why it matters, and how the answer affects the user's plan.

Define clear entry and exit criteria for both stages.

## 14. Design a financial completeness checklist

Implement the concept of a financial profile checklist that shows what Buddgy knows, what has been confirmed, and what is still required.

This should not become an intimidating form.

It should be a motivating, easy-to-understand representation of the user's progress.

For each domain, consider statuses such as:

- Captured.
- Confirmed.
- Needs clarification.
- Estimated.
- Optional.
- Not yet provided.

The checklist should reflect the actual user's circumstances and should not demand irrelevant information.

For example, a user who does not own a car should not be forced to complete car-related questions.

Show progress based on meaningful financial coverage, not just the number of questions answered.

## 15. Make the free-text introduction optional and genuinely useful

"Tell Buddgy about yourself" must not be mandatory.

Users who do not want to type should be able to proceed directly to guided questions.

Users who prefer voice should be able to speak.

Users who provide information should be able to:

- See what Buddgy understood.
- Edit extracted facts.
- Remove incorrect interpretations.
- Add missing details.
- Return to their original description.
- Continue the questionnaire using already captured information.

The original description must not disappear.

Questions must adapt to facts already captured.

## 16. Design salary and income collection properly

There must be one canonical place to establish salary information.

Do not ask about salary in onboarding and then request the same salary again in Budget Builder.

Research and define the proper interaction for:

- Weekly.
- Every two weeks.
- Twice monthly.
- Monthly.
- Irregular income.

For recurring income, provide the appropriate schedule picker.

Monthly income can use a selectable/editable day-of-month picker.

Weekly and biweekly income need a suitable schedule or anchor-date selector, not a monthly day picker that does not apply.

Users must be able to edit a date or value directly using the existing app's established picker interaction patterns.

Support multiple income sources and different currencies.

## 17. Accounts and cards

Make it unmistakably clear that users can add multiple accounts.

Show an obvious "Add another account" action and an appropriate count or visual indication.

Allow users to add cards in the same relevant financial setup journey.

Investigate whether cards should appear before, after, or alongside accounts based on real user comprehension.

Do not assume that accounts are more important than cards for every user.

Make the account/card relationship clear, support multiple cards per account, and handle standalone cards and wallets appropriately.

Keep account currency independent from income currency.

## 18. SMS and notification permissions

Redesign this interaction based on actual platform capabilities and policies.

The current interaction is too easy to overlook.

The user must understand the value of automatic transaction detection and make an explicit decision.

Investigate an appropriate flow in which:

- The value of SMS-based transaction tracking is explained clearly.
- There is one prominent, understandable next action.
- The operating-system permission is requested only at the appropriate point and only where permitted.
- The user can explicitly choose "Later" or skip.
- The journey does not silently assume consent.
- Continuing without permission remains possible where the product's functionality allows it.

Do not create two confusing CTAs that appear to perform the same action.

Payday and bill reminders are separate from SMS transaction tracking.

Investigate a permission experience that explains notification value and lets the user choose payday and bill reminders through clear, sensible default selections.

Do not assume an operating-system notification permission can be granted automatically or without user consent.

## 19. Questionnaire logic must be genuinely adaptive

Create a dependency graph and conditional-question specification.

Examples:

- If the user says they own their home, do not ask an irrelevant mortgage question without clarification. Ask naturally whether the property is fully paid off or has outstanding payments.
- If the user says they have a partner, offer appropriate partner-related options, including a partner who does not work.
- Investigate respectful household contribution and allowance questions, without assuming gender roles.
- If the user owns a car, distinguish fuel, servicing, maintenance, insurance, installments, and other relevant costs.
- If the user has multiple debts, allow a detailed breakdown of each debt.
- If the user has subscriptions, capture the actual subscriptions.
- If the user mentions a goal, create the relevant goal record and ask only for the information needed to make it actionable.
- If the user has no savings, investigate the implications for financial resilience rather than assigning a random savings percentage.

Build a question-selection methodology based on information value, financial impact, risk, and missing-data dependencies.

Questions must be relevant to what the system already knows.

## 20. Make navigation safe and predictable

Users must be able to:

- Go back to previous questions.
- Edit their original free-text description.
- Review extracted information.
- Edit existing answers.
- Return to a previous step without losing data.
- Resume an unfinished journey.

Pressing the device back button must not silently abandon the financial planning journey.

Design an appropriate confirmation and save/resume strategy for exit, interruption, and navigation.

Avoid trapping users in a flow or creating unnecessary confirmations for harmless actions.

---

# PART VIII — MAKE THE EXPERIENCE EDUCATIONAL, MOTIVATING AND EASY

## 21. Buddgy should teach while building the financial plan

The user is not expected to know financial terminology.

The system must explain concepts at the point they become relevant, using ordinary language.

Create an educational content framework for:

- Why we need to understand income and expenses.
- Why recurring expenses matter.
- Why subscriptions should be reviewed.
- What an emergency fund is.
- Why emergency reserves matter.
- Why debt repayment strategy matters.
- How to prioritize multiple financial goals.
- Why saving a fixed percentage may be inappropriate for some people.
- How irregular expenses affect a monthly budget.
- How to plan for vehicle maintenance and other non-monthly costs.
- How income timing affects cash flow.
- How investment readiness differs from simply having money left at the end of the month.

Keep explanations brief and relevant. Offer optional deeper explanations for people who want to learn more.

Create a library of short educational moments, examples, and contextual explanations.

Avoid lecture-like screens or a long mandatory financial course.

## 22. Motivation, retention and emotional design

Research the behavioral mechanisms that make financial planning feel achievable and encourage people to return.

Investigate appropriate use of:

- Meaningful progress indicators.
- Small achievable milestones.
- Goal visualization.
- Positive reinforcement.
- Implementation intentions.
- Progress feedback.
- Reminders.
- Habit formation.
- Scenario comparisons.
- Celebrating meaningful improvements.
- User-controlled challenges.

Do not use shame, guilt, fear, manipulative streaks, or misleading financial promises.

The user should feel that Buddget is helping them take control, not judging their financial situation.

### Case studies and social proof

Research legitimate YNAB success stories and other credible financial education case studies.

Use only verified stories with accessible sources and accurate attribution.

Do not invent success stories, statistics, testimonials, or quotations.

Explain what the person did and what can reasonably be learned from their experience.

Make clear that individual outcomes are not guaranteed or necessarily representative.

## 23. Make the final budget review meaningful

The review page must not simply display numbers without explaining them.

A beginner should understand:

- What the proposed plan is.
- What it is intended to achieve.
- Where each number came from.
- Which numbers came from their actual entries.
- Which numbers came from existing app data.
- Which numbers were estimated.
- Which numbers came from market benchmarks.
- What assumptions remain.
- What needs confirmation.
- How the plan treats debt.
- How it treats subscriptions.
- How much is allocated to essentials.
- How much is flexible.
- What is allocated to savings and emergency reserves.
- What goals are achievable.
- What is currently infeasible.
- What happens next.

Every important number must be traceable to its source, calculation, or assumption.

If the app proposes an expense amount that conflicts with an actual bill already supplied by the user, the actual bill must not be silently replaced by a lower estimate.

Use a clear category and subcategory breakdown.

Display relevant categories such as internet, mobile packages, electricity, gas, water, food, groceries, eating out, fuel, maintenance, car installments, subscriptions, medical expenses, household needs, entertainment, debt repayment, emergency savings, goals, and other relevant categories.

Do not show irrelevant categories just to make the plan appear comprehensive.

The review should explain how the user moves from the initial financial situation to the proposed plan.

Make the next action obvious.

Provide an understandable route to accept, edit, discuss with Buddgy, or generate an alternative scenario.

---

# PART IX — BUDGET CATEGORIES, FLEXIBILITY AND MANUAL BUILDING

## 24. Create a real category system

The current free-text name and icon approach is insufficient as the primary category creation experience.

Design a comprehensive default category and subcategory library.

Users should be able to select common categories quickly.

They should be able to create custom categories for genuinely individual needs.

Investigate:

- Category taxonomy.
- Localization.
- Category icons.
- Category ordering.
- User-defined categories.
- Category merging and migration.
- Recurring versus one-off expenses.
- Essential versus discretionary classification.
- Budget allocation and actual transaction mapping.

Avoid duplicated or confusing categories.

Keep the category model compatible with future analytics, reports, transaction categorization, and AI planning.

## 25. Manual budgeting must still guide the user

Manual mode is not permission to provide a poor or unsupported financial experience.

It must be flexible, but Buddgy should still guide the user.

Provide:

- Recommended common categories.
- Helpful subcategories.
- Explanations.
- Relevant benchmarks.
- Calculated totals.
- Cash-flow and affordability feedback.
- Warnings for contradictory or infeasible inputs.
- Suggestions that can be accepted or ignored.
- The ability to customize categories and amounts.

The user remains in control.

AI-generated and manual plans should use the same underlying financial validation and deterministic calculation engine.

---

# PART X — LEARNING FROM PLANS AND USER FEEDBACK

## 26. Design a continuous improvement system

Buddget should become better at understanding users and producing useful plans over time.

Investigate a safe, measurable learning architecture.

Potential feedback sources include:

- User corrections.
- Rejected extracted facts.
- Adjusted budget amounts.
- Accepted or rejected recommendations.
- Actual spending versus planned spending.
- Changes in income.
- Changes in goals.
- Conversations with Buddgy.
- Financial-plan revisions.
- Whether a plan was feasible in practice.
- Which questions were repeatedly misunderstood or skipped.

The system should use these signals to improve:

- Fact extraction.
- Question relevance.
- Question ordering.
- Conditional logic.
- Price estimates.
- Budget recommendations.
- Educational explanations.
- Scenario generation.
- Plan evaluation.

Do not create a system that silently changes financial recommendations without traceability.

### User-specific personalization

Investigate behavioral and financial personas as a way to improve relevance.

Examples of useful internal patterns could include:

- Variable-income household.
- Multiple-debt household.
- New parent or growing household.
- Vehicle-dependent household.
- First-time budgeter.
- Household supporting family members.
- High fixed-cost household.
- Goal-focused saver.

These must be inferred only from relevant, user-provided or properly authorized data.

Do not use sensitive traits to create unfair or stereotyped financial treatment.

Personas should be dynamic and revisable, not permanent labels.

They must not replace an individual's actual data.

### Privacy and model learning

Distinguish between:

1. Personalization for the individual user.
2. Aggregate product learning across users.
3. Model training or provider-side data usage.

Require appropriate consent, privacy controls, security, and compliance for each.

Do not use one user's financial information in another user's conversations or recommendations.

Do not assume user feedback automatically authorizes use of personal financial data to train models.

Design evaluation and improvement pipelines using appropriately protected, minimized, and where suitable anonymized or synthetic data.

---

# PART XI — MEASURE PLAN QUALITY HONESTLY

## 27. Define meaningful quality and confidence metrics

We need to measure how well the plan is supported by data and whether it is financially feasible.

Do not invent an arbitrary "98% accurate plan" score.

Define separate, explainable metrics such as:

- Input completeness.
- Confirmed versus estimated data coverage.
- Missing critical financial information.
- Income and expense confidence.
- Market-data freshness.
- Currency-conversion quality.
- Debt-detail completeness.
- Cash-flow feasibility.
- Goal feasibility.
- Scenario sensitivity.
- Number of assumptions still requiring confirmation.

Investigate whether these should form one user-facing indicator or several smaller indicators.

A plan must not be described as accurate simply because the questionnaire is complete.

The product should explain what is known, what is estimated, and what would materially improve the plan.

Create a clear readiness model that determines when Buddgy has enough information to generate:

- An initial indicative plan.
- A usable personalized plan.
- A detailed plan with stronger confidence.
- A plan requiring further clarification.

Do not block users unnecessarily, but do not hide important uncertainty.

---

# PART XII — REQUIRED DELIVERABLES BEFORE IMPLEMENTATION

## 28. Research and preparation package

Fable 5 must synthesize the parallel work into a cohesive, repo-specific product and technical package.

Create a dedicated discovery document set without overwriting existing user work.

Use an appropriate documentation location after inspecting the repository. Suggested organization:

`docs/product/financial-planner-discovery/`

Deliver at least the following:

### 1. Product vision and principles

A clear definition of what Buddget is becoming, who it serves, and how it differs from ordinary budgeting apps.

### 2. Research dossier

The evidence register, annotated bibliography, relevant books and papers, institutional findings, Egypt-specific research, competitor observations, and source limitations.

### 3. Financial-planning methodology

The evidence-supported methodology for a sound household financial plan, including debt, savings, resilience, life goals, investments, and prioritization.

### 4. Financial intake checklist

The complete domain inventory with required, conditional, recommended, and optional information.

### 5. Onboarding versus Budget Builder specification

A clear division of responsibilities, information ownership, data collection, progression, and completion conditions.

### 6. Data and memory architecture

The proposed entities, relationships, fact provenance, user confirmation, memory, versioning, permissions, and privacy boundaries.

### 7. Dynamic questionnaire specification

The dependency graph, conditional rules, question-selection method, missing-information logic, back navigation, and resume behavior.

### 8. Deterministic planning-engine specification

The mathematical model, constraints, objectives, rules, algorithms, pseudocode, scenario logic, and explainability model.

### 9. Currency and market-data architecture

Data-source registry, geographic rules, pricing strategy, FX handling, freshness, fallback behavior, and confidence methodology.

### 10. Buddgy AI architecture

Responsibilities of LLMs, structured extraction, entity resolution, memory, voice, conversation, planning-engine integration, and feedback learning.

### 11. Educational and motivational content strategy

Educational moments, explanations, case-study strategy, motivational mechanisms, and user-controlled engagement.

### 12. UX journey and wireframes

Full flow maps and proposed before/after wireframes or mockups for the redesigned onboarding, Budget Builder, and final review.

Use existing Buddget design conventions and inspect reusable components before proposing new ones.

### 13. Technical implementation blueprint

Services, APIs, schemas, database changes, migrations, integrations, caching, background jobs, performance implications, observability, security, and testing.

### 14. Finding-to-solution traceability matrix

Map every reported user finding to the proposed change, root cause, acceptance criterion, and implementation dependency.

### 15. Implementation roadmap

Prioritized epics, tasks, dependencies, sequencing, risk, complexity, model allocation, and test strategy.

### 16. Proof of concept and simulation

Create a realistic end-to-end simulation of the proposed journey and planning engine using synthetic user data.

It must demonstrate:

- Natural-language and voice information capture.
- Structured financial facts.
- Multiple accounts and cards.
- Multiple income streams.
- Income frequencies and different currencies.
- Debts and installments.
- Informal and family debts.
- Gold-denominated obligations.
- Household and dependent considerations.
- Subscriptions.
- Existing savings or no savings.
- Emergency reserves.
- Goals.
- Relevant expense categories.
- Market-data estimates and their provenance.
- Missing-information questions.
- Deterministic allocation and constraint validation.
- An understandable final budget review.
- User edits and scenario recalculation.

Include cases where the available money is insufficient to satisfy all goals. Demonstrate how the engine handles infeasibility without inventing money.

Use synthetic data. Do not expose actual users' private financial records in documentation or test fixtures.

---

# PART XIII — PROTOTYPE, DESIGN REVIEW AND APPROVAL GATE

## 29. Do not immediately start modifying production flows

This is a deliberate research-and-design gate.

Before implementation, Fable 5 must present:

1. What was discovered in the current code.
2. What research supports the proposed methodology.
3. What is wrong with the current architecture and experience.
4. The proposed new architecture.
5. The exact division between onboarding and Budget Builder.
6. The complete financial input and missing-information checklist.
7. The proposed deterministic engine.
8. The memory and AI design.
9. The proposed user journey.
10. Before-and-after UI mockups.
11. The end-to-end simulation.
12. The implementation roadmap and risks.

Then request approval for the implementation direction.

**Do not start a broad rebuild or modify existing onboarding and Budget Builder production components before I approve this package.**

Minor read-only investigation and preparation documents are allowed. Do not interpret this as permission to make unrelated code changes.

The deliverables must be sufficiently detailed that implementation can begin without another round of conceptual discovery.

---

# PART XIV — IMPLEMENTATION AFTER APPROVAL

Once the research, design, and prototype are approved, continue using the approved architecture. Do not restart the discovery exercise or discard its outputs.

## 30. Plan implementation as controlled parallel workstreams

Fable 5 creates a detailed dependency graph and assigns implementation tasks to independent sessions.

Potential workstreams:

1. Financial data model and profile foundation.
2. Fact extraction, entity resolution, and memory.
3. Income, salary, currencies, accounts, and cards.
4. Debt and obligations.
5. Expenses, subscriptions, goals, and assets.
6. Deterministic planning engine.
7. Market data and benchmarks.
8. Dynamic questionnaire and onboarding.
9. Budget Builder and final review.
10. Voice, Buddgy conversations, and education.
11. Feedback, personalization, and evaluation.
12. Integration, security, QA, and release readiness.

Do not split work merely to maximize the number of sessions. Split where interfaces are stable and responsibilities are genuinely independent.

Define shared contracts first.

Use separate worktrees where appropriate and safe. Establish clear ownership of each file and module. Never have two sessions overwrite the same files.

Fable 5 owns final integration and consistency.

## 31. UI/UX implementation standards

Before changing a UI flow:

- Inspect the current screen and reusable components.
- Confirm the existing design conventions.
- Reuse suitable components.
- Do not create duplicate components without a clear reason.
- Prepare before-and-proposed-after mockups for review.
- Use the approved prototype as the design reference.
- Keep onboarding approachable and progressive.
- Avoid dense, overwhelming screens.
- Ensure accessibility and responsive behavior.
- Ensure loading, empty, error, retry, and offline states are designed.
- Preserve entered information when moving between steps.

Do not make unapproved visual changes simply because they seem easier to implement.

## 32. Engineering and quality standards

Use the existing Buddget architecture and conventions unless the audit demonstrates a reason to change them.

Review:

- Database relationships and constraints.
- Indexes and query patterns.
- N+1 queries.
- Pagination.
- Caching and invalidation.
- Background processing.
- Data freshness.
- Currency precision.
- Financial rounding.
- Idempotency.
- Concurrent updates.
- Offline and retry behavior.
- Security and authorization.
- User-data isolation.
- Logging and observability.
- Migration safety.
- Backwards compatibility.

Do not implement theoretical infrastructure such as sharding or replication without measurable architectural justification.

### Testing requirements

Use Playwright and appropriate automated tests for meaningful risk scenarios, financial calculations, workflow dependencies, persistence, permissions, navigation, and data consistency.

Do not add tests merely for trivial visual changes that can be verified during normal UI review.

Critical financial calculations require deterministic unit tests and independent test fixtures.

The planning engine must have tests for:

- Different pay frequencies.
- Irregular income.
- Multiple income streams.
- Different currencies.
- Currency conversion and rounding.
- Multiple debts.
- Different debt denominations.
- Contractual payments.
- Household obligations.
- Expenses and subscriptions.
- Emergency reserves.
- Goals and conflicting priorities.
- Insufficient income.
- Infeasible goals.
- Irregular expenses.
- Missing information.
- Changes in user inputs.
- Repeated calculations with identical inputs.
- No double-counting of money.
- No allocation beyond available resources.

Use synthetic fixtures and edge cases.

Have Opus or the Council skill independently challenge the financial-planning engine and its test coverage before considering it complete.

---

# PART XV — ACCEPTANCE CRITERIA

## 33. What success looks like

The project is not complete merely because the new questionnaire works or the UI looks better.

The redesigned system must demonstrate the following:

**Understanding**
- It can understand a user's financial life from natural language and voice.
- It does not discard facts because they do not fit existing questions.
- It creates correctly structured profile information.
- It recognizes what it does not know.
- It asks relevant follow-up questions.

**Personalization**
- It does not create a generic, fixed budget for everyone.
- It accounts for household circumstances, income, debt, assets, lifestyle, geography, and goals.
- It remembers confirmed information appropriately.
- It updates its understanding when user circumstances change.

**Financial correctness**
- The calculations are explainable and reproducible.
- Financial constraints are respected.
- Currency and debt denominations are handled correctly.
- No money is double-counted.
- Estimates are distinguished from actual amounts.
- It can explain and handle infeasible plans.

**Education**
- A beginner understands what is happening and why.
- Financial concepts are explained at the relevant moment.
- The user knows how the proposed plan helps them.
- The journey does not feel like an exam or an accounting exercise.

**Usability**
- The journey is concise where possible and detailed where necessary.
- The user can skip optional steps, go back, edit, and resume.
- Existing information is not collected repeatedly.
- Users understand what to do at every stage.
- Common categories and actions are easy to access.

**Value**
- The plan shows how to cover living costs, meet obligations, build resilience, make progress toward goals, and improve financial well-being.
- The final result is actionable.
- Users can adjust the plan and understand the consequences.
- Buddgy can support the user after plan creation, not just during onboarding.

**Continuous improvement**
- Corrections and outcomes can improve future experiences through a governed feedback system.
- Personalization remains user-specific and privacy-protected.
- Quality is measured through meaningful metrics rather than fabricated accuracy scores.

---

# FINAL INSTRUCTION TO FABLE 5

Think like a combination of:

- A chief product officer.
- A professional financial-planning architect.
- A financial counselor.
- A behavioral economist.
- An operations-research specialist.
- A data and AI architect.
- A world-class UX researcher.
- A skeptical independent reviewer.

Do not optimize for the easiest implementation.

Do not preserve a flawed questionnaire merely because it already exists.

Do not assume that adding more questions makes the plan more accurate.

Do not assume that AI-generated numbers are financially correct.

Do not prioritize visual polish over financial correctness.

Do not build a fixed 50/30/20-style budget and call it personalization.

Do not turn the onboarding into a long, exhausting interview.

The real challenge is to identify the smallest appropriate set of questions at each stage, understand the user deeply, collect the right evidence, calculate a financially feasible plan, and guide the user through it in a way that feels simple and valuable.

**The product should do the complicated financial reasoning so that the user does not have to.**

Start with Fable 5. Build the research team. Understand the existing product. Learn the financial-planning domain. Research Egypt's actual market. Define the data and decision criteria. Design the deterministic engine. Design the full journey. Simulate real-world users. Challenge the result independently.

Then present the complete research and design package for approval.

Only after approval should the implementation work begin.

---

# Second pasted note (same message)

I'd also pay attention to three particularly important decisions when Claude presents its findings:

1. One financial source of truth: onboarding, Budget Builder, Buddgy's memory, accounts, debts, goals, and the final plan must all work from the same confirmed financial profile. No repeated salary questions or information trapped in questionnaire answers.

2. AI plus deterministic planning: don't accept a proposal where the LLM simply receives the user's information and returns a list of plausible monthly amounts. Demand a documented calculation engine with constraints, source-backed assumptions, reproducible results, and tests.

3. A measurable plan, not a made-up accuracy score: require Claude to distinguish confirmed data, estimates, missing information, price freshness, and financial feasibility. A plan with incomplete data should clearly say what is still needed.

The first milestone should be the complete research dossier, financial criteria, architecture, journey mockups, and working simulation.
