# 04. The financial intake checklist

Status: proposal for owner approval, reconciled on 2026-12-01 with `DECISIONS.md` S1 to S9 and D1 to D35, K1 to K8 (documents 19, 20 and 21). Nothing here changes `src/`, a migration or the live onboarding (S5). Updated 2026-12-03 for D41: the "When collected" column now says `tour` or `builder`. Items the tour records: profile (name, country, currencies, language), accounts, cards, income source and payday, subscriptions, debts, lent money, goals and savings; everything else is the builder's.

This is the definitive list of what the system may hold about a user's financial life. It is a ceiling, not a questionnaire. Most users will never be asked most items: the engine asks only what is missing, in order of value (D7, document 08 step 6).

## How to read this

- One row is one piece of information. Rows are grouped in nine domains, A to I.
- **Item and key.** The plain name, then the field it maps to. A name like `debts.goldKarat` is an existing record field (audit 01 section 5, audit 02 sections 9 and 11). **NEW** marks a field or a `profile_facts` key the design needs that does not exist today. Fact keys use dotted form, for example `household.partner.earns`. A row marked NEW may sit on an existing record (a new column) or in `profile_facts` (D1).
- **Requirement.** `required`: no plan without it. `conditional`: required when the stated condition holds. `recommended`: the plan improves clearly, but it still runs. `optional`: asked only if the user volunteers it or a feature needs it.
- **When collected.** `tour` (the app's guided tour records it in the app's own record; D41, document 24; the builder reads it and never re-asks, and asks only a missing field of that record), `builder` (the builder asks it, from scratch or as a gap; facts with no record go to `financialProfile.budgetProfile`), `just in time` (when a feature needs it), `from data` (derived from transactions or linked records and confirmed, not asked). The column value `onboarding` no longer exists: the planner designs no onboarding. Where the tour records a topic, the question in this row is asked by the builder only when there is no tour record, the tour status is `skipped` or missing, or the record lacks the field.
- **Calculation.** Which engine step in document 08 reads the item: S1 normalise, S2 ladder (named step), S3 dated ledger, S4 outlooks, S5 readiness, S6 next question.
- **Review after.** How long a fact is trusted before a "still true?" check. These periods are proposed product choices, not findings. A shorter period applies when the user says something changed or when linked data contradicts the fact.
- **Zero and "none" are answers.** "No debts", "no car", "no subscriptions" are stored as explicit facts, so the question is not asked again (S1) and the readiness checklist can show "nothing here" (D8).
- **Records and facts.** A fact becomes a record when the user confirms it (D2). Before a record is written, anything held that could be the same thing (same kind, and a similar label or a similar amount) produces a "same as this one?" card (D23), so one thing is recorded once. Every fact and every record carries the provenance attributes below.
- **A schedule is never silently assumed (B5, K5).** A cost with no schedule in the user's words is taken as monthly and shown as "each month" on its card for the user to correct. It is asked before it is planned only when its category is commonly yearly or termly (school fees, insurance, licence, travel, tuition), or its amount is above a quarter of monthly income, or the words named another schedule. A schedule word in the quote ("a year", "a month", "a week", Arabic equivalents) must agree with the stored schedule or the card is flagged.
- **Preferences are kept apart.** Domain I holds choices. A preference never changes a fact, and a fact is never inferred from a preference.
- **Common rules** that apply to every row unless it says otherwise: amounts are stored in the original currency or unit and never replaced by a converted value (S7); an estimate is labelled with source and date and never replaces a user's actual bill with a lower figure (S8); the model may transcribe a number the user said, never originate one (D3).

### The level of each domain (D22)

Every domain mixes the three levels of information. The intake checklist itself holds **personal** facts; the other two levels are shown here so no one asks a user for what is global and no one fills a personal figure from a shared range. The table of shared ranges starts empty (K7): the third column describes the rule, and nothing appears there until a range is verified.

| Domain | Personal (asked, always wins) | Global (never asked; from the snapshot) | Shared range (only to catch a figure that looks wrong, never a plan amount) |
|---|---|---|---|
| A Personal and household | Everything | Nothing | Household size and city group key the shared ranges in F |
| B Income | Every amount, schedule and currency | Exchange rates used to convert | None |
| C Accounts and cards | Balances, limits, statement days | Exchange rates | None |
| D Assets and property | Rent, home status, gold weight and karat | Gold price (local 21-karat price for the side the person pays), exchange rates | Rent looks low or high for a district, once a verified source exists |
| E Debts | Amounts, rates, payments, standing, ranking | Exchange rates; gold price; the comparison rate for "costly" when the user gives none | None |
| F Expenses | Every bill and line | Held tariffs are **not** plan inputs in the first version (D29) | Groceries, transport and similar by city group and household size: "this looks low for a household like yours" |
| G Subscriptions | Every record | Exchange rates for foreign-currency plans | None |
| H Savings and goals | Balances, goals, own saving rate | Inflation range for goal projections; exchange rates; gold price | None |
| I Preferences | Everything | Nothing | None |

### Provenance attributes carried by every stored fact

| Attribute | Meaning |
|---|---|
| Value | The fact itself, in minor units or the stated unit (grams, milligrams of gold). |
| Unit or currency | ISO currency, or gold with purity in parts per thousand (875 is 21 karat). Kept beside any converted value. |
| Original wording | The user's own words or transcript for this fact, from `profile_utterances` (D1). Empty for a tapped answer. |
| Source | `typed`, `voice`, `tapped answer`, `linked data`, `transaction`, `estimate`. |
| Status | The four evidence classes (D17). `estimate`: a figure from a calculator or table, accepted "for now". `stated`: the user gave an approximate or implied figure ("about 40,000"), or it was carried from before this design (`legacy`). `confirmed`: the user saw an **explicit** figure written back and accepted it; it means "the user said so", not "true". `observed`: matched to real transactions over at least three cycles. `rejected` is kept so a wrong proposal is not repeated. The top readiness level needs `observed` data. |
| Captured at | When the fact first entered the profile. |
| Confirmed at | When the user last confirmed it. Empty while stated or estimated. |
| Review after | Date after which a "still true?" check is due (the period in each row). |
| Superseded by | The id of the newer fact or record that replaced this one. The old value is kept, not overwritten. |

## A. Personal and household profile

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| A1 | Name `profiles.name` | Addressing only | optional | tour | No | Text, 1 to 60 characters | None | Nothing | Never |
| A2 | Country `profiles.country` | Picks cost tables, calendar, which products apply | required | tour | Device region (suggested, confirmed) | ISO country code | S1 market data choice | "Which country do you live in?" | 24 months |
| A3 | City or region `profiles.city` | Cost tables and prices differ by area | recommended | builder | Device location, only if the user allows it | From a list; free text allowed | S1 market data choice | "Which city?" | 24 months |
| A4 | Planning currency `settings.baseCurrency` | Every plan figure is shown and added in it | required | tour | Country (suggested) | ISO currency; can differ from income currency | S1 all arithmetic | "Which currency do you want your plan in?" | Per plan |
| A5 | Language `settings.language` | Wording of questions and plan | required | tour | Device language | Supported language code | None (S6 wording) | Nothing; defaults to device | Per plan |
| A6 | Adults in the household `household.adults` **NEW** | One income or several; headcount for reserve reasons | required | builder | Partner and other-adult answers | Integer 1 to 12 | S1 reserve months; S2 essentials | "How many adults live in your household, including you?" | 24 months |
| A7 | Partner or spouse earns `household.partner.earns` **NEW** | Whether the plan rests on one income or two | conditional: adults above 1 and a partner exists | builder | Income records marked as the partner's | yes / no / not now | S1 income; S2 allowance | "Does your partner have income of their own?" | 12 months |
| A8 | Partner income arrangement `household.partner.sharing` **NEW** | Shared costs or kept separate | conditional: partner earns | builder | No | shared / separate / partly | S1 income basis; S2 essentials split | "Do you share costs, or keep money separate?" | 24 months |
| A9 | Children: count, and a school stage only when a school question needs it `household.children[]` **NEW** | School, childcare, tutoring and medical lines | conditional: user has children | builder | School and childcare spend lines | Count 0 to 12; no names, no birth dates | S2 essentials; S1 yearly costs | "Do you have children, and how many?" | 12 months |
| A10 | Other dependants `household.dependants_other` **NEW** | Adds to reserve reasons and headcount | recommended | builder | Support-to-relatives spend line | Count 0 to 10 | S1 reserve months | "Does anyone else depend on your income?" | 24 months |
| A11 | Other adults living in the home `household.other_adults` **NEW** | Shared bills; who pays what | optional | builder | Housing status "with family" | Count and relationship (parent, sibling, other) | S1 allocation of shared bills | "Does anyone else share the bills?" | 24 months |
| A12 | Work status `profile.work_status` **NEW** | Income stability reasons; pay patterns | recommended | builder | Income source types | employed / self-employed / casual or day work / student / retired / not working | S1 reserve months | "What best describes your work?" | 12 months |
| A13 | ~~Age band `profile.age_band`~~ **Dropped** (ruling in document 18, part 3); not collected | None | not collected | n/a | No | n/a | None | Nothing | n/a |
| A14 | Country of residence if different from home country `profile.residence_country` **NEW** | Remittances, foreign income, which tables apply | optional | just in time | Income currency, remittance records | ISO country code | S1 market data; S4 exposure | "Do you live abroad?" | 24 months |
| A15 | Intended number of dependants soon (new baby, marriage) `household.expected_changes[]` **NEW** | Dated future costs and goals | optional | builder | Goals | Event and month | S4 goals and known costs | "Any big change coming in the next year?" | 12 months |

## B. Income

Salary is ONE canonical record: `income_sources`, with `sourceType` salary. The tour and the builder read and write the same record (S1, D41). Neither keeps its own copy of the salary amount, day, frequency or stability. Each field below is listed once and is asked once. Each other income (side work, rent received, pension, support received) is its own record of the same kind.

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| B1 | Source label `income_sources.name` | Tells records apart | required | tour | Source type | Text 1 to 60 | S1 | Nothing; defaults to the type | 12 months |
| B2 | Source type `income_sources.sourceType` | Different treatment for salary, bonus, rental, support | required | tour | Linked deposits | salary, bonus, side_hustle, rental, investment, gift, refund, other | S1 income | "Where does this money come from?" | 12 months |
| B3 | Amount per payment `income_sources.amount` | The base of the plan | required | tour | Matching deposits | Greater than 0; thousands separators accepted ("5,000" is 5000); above 10 times the last confirmed value asks "is that right?" | S1 income basis | "How much do you receive each time?" | 12 months |
| B4 | Take-home or before deductions `income_sources.isNet` **NEW** | A plan built on gross pay overspends by the deductions | required | builder | Deposits matched to the amount | take-home / before tax and insurance | S1 income basis; S6 question | "Is this the amount that reaches you?" | 12 months |
| B5 | Income currency `income_sources.currency` | Currency the money is paid in | required | tour | Receiving account currency (suggested only) | ISO currency or unit | S1 conversion; S4 foreign-currency sensitivity | "What currency are you paid in?" | 12 months |
| B6 | Receiving account `income_sources.paymentMethodId` | Where the money lands; opens the cash model | recommended | tour | Deposits | One of the user's accounts, cash, or wallet | S3 dated ledger | "Where does it land?" | 12 months |
| B7 | Receiving-account currency `payment_methods.currency` of the account in B6 | Differs from B5 when the bank converts on arrival | conditional: B6 set | from data | The account record (C4) | ISO currency; if different from B5 ask what rate the bank gives | S1 conversion | "Does the bank convert it when it arrives?" | 12 months |
| B8 | Planning currency (defined in A4, shown here because it is the third currency) `settings.baseCurrency` | All plan figures | required | tour | See A4 | See A4 | S1 | See A4 | Per plan |
| B9 | Pay frequency `income_sources.recurringFrequency` and `income_sources.irregular` (value `twice_monthly` **NEW**; today "biweekly" is treated as twice a month) | Pay dates drive the ledger | required | tour | Deposit dates | weekly / every two weeks / twice a month / monthly / irregular | S3 pay dates; S1 monthly equivalent (weekly x 52/12, two-weekly x 26/12, twice-monthly x 2) | "How often are you paid?" | 12 months |
| B10 | Pay schedule detail (see the control table below) `income_sources.paydayDays`, `dayOfMonth`, `anchorDate` **NEW**, `weekday` **NEW** | Which date each payment lands | required | tour | Deposit dates; `paydayDriftDays` | Day 1 to 31 (a day above the month's length means the last day); anchor date not in the future by more than one cycle | S3 | "Which day, or which dates?" | 12 months |
| B11 | Payday drift `income_sources.paydayDriftDays` | Salary that lands early or late | optional | from data | Past deposits | Integer, capped at half the gap between pays | S3 | Nothing | 6 months |
| B12 | Steady or varying `income_sources.stability` **NEW** (today `financialProfile.incomeStability`, one value for the whole user) | Sets the basis month and reserve reasons | required | builder | Six months of deposits (varying if the spread is wide) | fixed / varies / seasonal | S1 income basis; reserve months | "Does this change from month to month?" | 12 months |
| B13 | Slow-month amount `income_sources.lowAmount` **NEW** | The plan is built on the lowest month seen in transactions, else the slow month the user gives (D25). With neither, 80% of typical is used, labelled, and the plan's status is "needs information" | conditional: B12 is not fixed | builder | Lowest month in the transactions (preferred), else the lowest of the last six months of deposits | Greater than 0 and not above B3 | S1 income basis; status | "In a slow month, what does it bring in?" | 6 months |
| B13a | Amount by month, for income that differs by month `income_sources.monthAmounts` **NEW** (B11) | Seasonal income (a trader's season, a teacher's summer) cannot be one number; the plan uses the year's average month and the review names the low months (K8) | conditional: B12 is seasonal | builder | Past deposits by month | Twelve amounts, each at least 0, at least one above 0 | S1 income basis; S3 | "What does it bring in each month, roughly?" | 12 months |
| B13b | Pay day that falls in a window `income_sources.payWindow` **NEW** (B11) | Some pay lands "between the 10th and the 15th"; the ledger places it on the first day of the window and says so | optional | builder | Past deposit dates | Two days of the month, the second not before the first | S3 | "Is there a range of days it can land on?" | 12 months |
| B14 | Start and end date `income_sources.effectiveStart`, `effectiveEnd` | Contracts that end; seasonal work | conditional: the income has a known end | builder | No | End after start | S1; S3 | "Does this have an end date?" | 12 months |
| B15 | Months paid, for yearly or seasonal pay `income_sources.paidMonths` **NEW** | Bonuses and annual payments land in named months | conditional: type is bonus or the pay is seasonal | builder | Past deposits | Months 1 to 12 | S3; S4 freed money | "Which months is it paid?" | 12 months |
| B16 | Tax or insurance set aside by the user `income_sources.taxReservePct` **NEW** | Self-employed income is not all spendable | conditional: self-employed and B4 is before deductions | builder | No | 0 to 60 percent of the amount | S1 income basis | "Do you set tax money aside?" | 12 months |
| B17 | Other income records, each its own record (side work, rent received, pension, remittance received, support received) `income_sources.*` | Total money in | recommended | tour | Unmatched deposits | Same rules as B1 to B14 | S1 | "Any other money coming in?" (asked until "no") | 12 months |
| B18 | Allowance received from a household member `income_sources.sourceType` = gift, label "household allowance" | Mirror of F-family allowance; the plan must not count the same money as both | conditional: the user is the one who receives | builder | Recurring transfers from a partner or relative | Greater than 0; same frequency rules as B9 | S1 income; S2 essentials | "Does someone give you a regular amount for the house?" | 12 months |
| B19 | No regular income declared `settings.noIncomeDeclared` | Allows a plan with no income instead of blocking it | conditional: user has none | builder | No | boolean; clearing it keeps any saved source | S1; S2 shortfall mode | Nothing | 6 months |
| B20 | Income actually received `income_events.*` | The only check that the plan matches life | recommended | from data | Linked accounts, SMS, user entry | Matched to a source by amount, date and account | S5 observed class | "Is this deposit your salary?" | Continuous |
| B21 | Pass-through money (received on behalf of someone else) `income_events.exclusion` | Not the user's own income | optional | from data | Transfer pattern | pass_through / own_transfer | S1 excludes it | "Is this yours to spend?" | Per event |

Input control per pay frequency (one canonical income sheet, used by the tour and the builder):

| Frequency | What is asked | Control |
|---|---|---|
| Weekly | Day of the week | Weekday picker (seven buttons) |
| Every two weeks | One known pay date (the anchor), then every 14 days | Date picker for the anchor date |
| Twice a month | Two days of the month | Two day-of-month pickers, with "last day" |
| Monthly | One day of the month | One day-of-month picker, with "last day" |
| Irregular | Typical amount, slow-month amount, usual gap, no date | Amount fields and a choice of gap; no date picker. Treated as undated, flagged, first of the month in the ledger |

## C. Accounts, cards and payment instruments

The user can have any number of accounts and any number of cards. A card is either linked to an account (debit, prepaid) or stands alone (a credit card pays from an account but has its own limit and statement). Wallets and cash are accounts like the rest. After each one the flow asks "another?" until the answer is no.

**We never ask for a full card number, an expiry date, a CVV or CVC, a PIN, an online banking username or password, or a one-time code. A card is identified by a label the user chooses and, optionally, its last four digits. Nothing else about the card number is stored.**

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| C1 | Account name `payment_methods.name`, `label` | Tells accounts apart | required | tour | Provider and type | Text 1 to 40; unique per user | S1 | Nothing; defaults to provider plus type | Never |
| C2 | Type `payment_methods.type` | Cash, bank account, wallet, prepaid card, BNPL account | required | tour | SMS sender | cash, bank_account, wallet, prepaid_card, bnpl, other | S1 cash model | "What kind of account is it?" | 24 months |
| C3 | Provider (bank or wallet name) `payment_methods.provider` **NEW** | Matches SMS and brand; wallet limits | recommended | tour | SMS sender, brand catalogue | From a catalogue; free text allowed | S1 | "Which bank or wallet?" | 24 months |
| C4 | Account currency `payment_methods.currency` | An account holds one currency; the plan converts | required | tour | Provider default (suggested only) | ISO currency | S1 conversion | "What currency does it hold?" | 24 months |
| C5 | Current balance and as-of date `payment_methods.openingBalance`, `openingAt` | Opening cash for the first month | required for spending accounts | tour | Linked balance or transactions | Number, may be negative for an overdraft; as-of date not in the future | S1 opening cash; S3 | "What is the balance today?" | 30 days |
| C6 | Role: spending, savings, or store of value `payment_methods.isSavings`; role `payment_methods.role` **NEW** | Spending accounts open the cash model; savings accounts are reserve | required | tour | Account name, type | spending / savings / store | S1 accounts rule | "Do you spend from it or keep it?" | 24 months |
| C7 | Cash on hand (the system Cash account, always present) `payment_methods` where type is cash | Many households keep real cash | recommended | tour | No | Amount at least 0; currency follows A4 unless changed | S1 opening cash | "How much cash do you keep?" | 30 days |
| C8 | Mobile wallet balance and provider `payment_methods.type` = wallet | Wallets are used for daily spending | conditional: user has a wallet | tour | SMS | As C4 and C5 | S1 opening cash | "Do you use a wallet?" | 30 days |
| C9 | Card type `payment_methods.type` = debit_card, credit_card, prepaid_card | Debit spends the account; credit creates a debt | conditional: user has cards | tour | SMS | debit / credit / prepaid | S1; S2 required payments (credit) | "Which cards do you carry?" | 24 months |
| C10 | Card label and last four digits `payment_methods.label`, `last4` | Matches messages to the card | recommended for credit cards, optional otherwise | builder | SMS | Exactly four digits or empty; any longer entry is refused and cleared | None (matching only) | Nothing | 24 months |
| C11 | Card linked to an account, or standing alone `payment_methods.parentId` (debit, prepaid); `paysFromPaymentMethodId` (credit) | Who pays the card and where the cash moves | conditional: card exists | builder | SMS, statement payment pattern | One of the user's accounts, or none | S3 ledger due dates | "Which account does it pay from?" | 24 months |
| C12 | Credit limit `debts.creditLimit` | Available credit; used to read the balance. May be entered at setup (B11) | conditional: credit card | tour, builder if the record lacks it | Statement SMS | Greater than 0 | S4 debt outlook | "What is the limit?" | 12 months |
| C13 | Statement day and payment due day `debts.paymentDueDay`; statement day `debts.statementDay` **NEW** | When cash must be held | conditional: credit card | builder | Statement SMS | Days 1 to 31 | S3 | "When is the payment due?" | 12 months |
| C14 | Card balance owed, entered at setup (B11) | See E (a credit card is a debt record); the balance and limit can be entered together in the accounts step so a card is not left with no balance | conditional: credit card | tour | Statement SMS | See E | S2 required payments | See E | 30 days |
| C15 | Account shared with another person `payment_methods.sharedWith` **NEW** | Avoids counting a joint balance as wholly the user's | optional | builder | No | none / partner / family / other | S1 opening cash | "Is it a joint account?" | 24 months |
| C16 | Leave out of planning `payment_methods.excluded` | A business or someone else's account | optional | builder | No | boolean | S1 | Nothing | 24 months |
| C17 | Monthly fee or minimum balance `payment_methods.monthlyFee` **NEW** | A small fixed cost and a floor that is not spendable | optional | builder | Debits matched to fees | Fee at least 0; minimum at least 0 | S2 essentials | Nothing | 24 months |
| C18 | SMS tracking for this account `payment_methods.trackSms` | Lets balances and spend come from data | optional | just in time | No | boolean; needs the separate SMS consent (see consent section) | S5 observed class | Offered when the user first wants automatic tracking | Per account |
| C19 | Closed `payment_methods.closedAt` | Keeps history and drops the account from planning | conditional: account closed | builder | Zero balance, no activity | Date not in the future | S1 | Nothing | Never |
| C20 | "Any other accounts or cards?" loop answered `answered: accounts.more` **NEW** | Stops the question being repeated | required | tour | No | yes / no | S5 readiness checklist | Asked until "no" | 12 months |

## D. Assets and property

Domain D holds what the user owns that is not a bank, wallet or cash balance. Money set aside for a purpose is in H.

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| D1 | Home status `housing.status` **NEW** (today `financialProfile.housing`) | Unlocks the rows D2 to D12 | required | builder | Rent debits or an instalment | rent / own and paid / own and paying / with family / provided by work | S2 essentials; S6 | "Where do you live: rented, your own home, with family, or provided by work?" | 24 months |
| D2 | Rent amount and cadence `recurring_expenses.amount` (category housing.rent); today `profiles.monthlyRent` | The largest fixed cost for most renters | conditional: D1 is rent | builder | Rent-like debits | Greater than 0; monthly, quarterly or yearly; above 80 percent of income asks for confirmation and is never rejected | S2 essentials | "How much is the rent, and how often?" | 12 months |
| D3 | Rent due day `recurring_expenses.dayOfMonth` | Cash must be present on that day | conditional: D1 is rent | builder | Past debits | Day 1 to 31 | S3 ledger | "Which day is it due?" | 12 months |
| D4 | Rent includes utilities `housing.rent.includes_utilities` **NEW** | Prevents counting utilities twice | conditional: D1 is rent | builder | Utility bills present | yes / no / some | S2 essentials | "Does the rent include electricity or water?" | 12 months |
| D5 | Lease end or next rent increase `housing.rent.review_date` **NEW** | Dated cost change | optional | builder | No | Date after today | S3; S4 outlook | "Does the rent change soon?" | 12 months |
| D6 | Home instalment | Creates a debt record in E (kind home) with its own fields | conditional: D1 is own and paying | tour | Debits | See E | S2 required payments | "How much is the home instalment, and when is it due?" | 12 months |
| D7 | Building fees, upkeep, property fees or tax | Fixed costs of an owned home; see F housing rows | conditional: D1 is own and paid, or own and paying | builder | Debits | See F | S2 essentials | "Any building fees or property tax?" | 12 months |
| D8 | Contribution to the family home `housing.family.contribution` **NEW** | A fixed commitment, not rent | conditional: D1 is with family | builder | Regular transfers to a relative | At least 0; monthly | S2 essentials | "Do you contribute to the home's costs?" | 12 months |
| D9 | What work provides, and until when `housing.work.covers` **NEW** (rent, utilities, none) and `housing.work.ends` **NEW** | Housing cost that stops when the job does | conditional: D1 is provided by work | builder | No | Multiple choice; end date optional | S2 essentials; S4 freed money | "What does your employer cover, and until when?" | 12 months |
| D10 | Own home or land value `investment_holdings` (assetType property, quantity in square metres) with `unitCost` | Net worth only; never reserve | optional | just in time | No | Greater than 0 | S5 exposure (display) | Nothing | 24 months |
| D11 | Other property, including rented-out units `investment_holdings` (property) | Rental income is a B record | optional | just in time | Rental income record | As D10 | S5 | Nothing | 24 months |
| D12 | Gold: weight, karat or purity, form, purchase date and price `savings_accounts.karat`, quantity in grams (milligrams in the engine); `investment_holdings.goldUnit`, `unitCost`; form (jewellery, coin, bar) **NEW** | Valued at the day's price; spread and making charge matter | conditional: user holds gold | tour | Savings answers | Grams above 0; purity 1 to 999 per thousand (karat 8 to 24 maps to purity); original grams kept beside any pound value | S1 gold valuation; S2 reserve excludes it | "How much gold, and what karat?" | 12 months |
| D13 | Shares, funds, crypto `investment_holdings` (assetType stock or crypto), `quantity`, `symbol` | Net worth and exposure | optional | just in time | Linked broker data | Quantity above 0 | S4 exposure | Nothing | 6 months |
| D14 | Other valuables with a resale value `investment_holdings` (other) **NEW** type | Net worth only | optional | just in time | No | Estimate flag required | S5 | Nothing | 24 months |
| D15 | Car owned `car.owned` **NEW** (today `financialProfile.hasCar`) | Unlocks every car row in F | required | builder | Fuel or garage spend | yes / no | S2 essentials; S6 | "Do you have a car?" | 24 months |
| D16 | Car value, year and fuel type `car.value`, `car.year`, `car.fuel_type` **NEW** | Fuel type sets the fuel line; value is net worth only | conditional: D15 yes (fuel type); optional (value, year) | builder | No | Year 1980 to next year | S2 fuel line | "What does it run on?" | 24 months |
| D17 | Other vehicles (motorbike, tuk-tuk, taxi owned for work) `vehicles[]` **NEW** | Their running costs follow the car rows | optional | builder | No | Each as D16 | S2 | Nothing | 24 months |

## E. Debts and obligations

One record per debt. Credit cards, shop and instalment-app plans, bank loans, car and home finance, student and tax debts, money owed to family or friends, informal arrangements, and debts in gold all use the same record. After each debt the flow asks "is there another?" and stops only at "no". "I owe nothing" is stored as an explicit answer.

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Label `debts.name` | Tells debts apart | required | tour | Creditor and kind | Text 1 to 60 | S1 | Nothing; defaults to creditor plus kind | Never |
| E2 | Direction `debts.direction` | Owed by the user, or owed to the user | required | tour | Wording ("I lent") | i_owe / they_owe | S1; S4 freed money | "Do you owe it, or does someone owe you?" | 12 months |
| E3 | Kind `debts.kind` **NEW** over `debts.debtType` | Cards, bank loans, instalments, family and friends are planned differently | required | tour | Creditor name | credit card / bank loan / car / home / student / tax / shop or instalment app / family / friend / informal / other | S1 standing; S2 | "What kind of debt is it?" | 24 months |
| E4 | Creditor `debts.creditor`, `debts.person` | Names who is owed | required | tour | SMS sender, brand | Text; a person's name is stored as typed | S1 | "Who do you owe?" | Never |
| E5 | Relationship `debts.relationship` | Family and friends are relational, not contractual | conditional: creditor is a person | tour | No | family / friend / colleague / other | S1 standing | "How do you know them?" | Never |
| E6 | Original amount `debts.originalAmount` **NEW** | Shows progress and checks the schedule | recommended | builder | Statement or first payment | Greater than 0; not below remaining | S4 outlook | "How much was it at the start?" | Never (history) |
| E7 | Remaining amount `debts.startingBalance` less `debt_payments` (balance date `debts.balanceAsOf` **NEW**) | The plan pays it down | required | tour | Statement SMS, payments | At least 0; for an instalment stated as "X a month, N left" the balance is X x N, computed by the engine not the model | S1 balance; S2; S4 | "How much is left to pay?" | 30 days |
| E8 | Currency or unit `debts.currency`, `debts.isGold` | The debt may be in pounds, dollars or gold | required | tour | Creditor | ISO currency, or gold | S1 conversion | "In which currency is it owed?" | Never |
| E9 | Gold owed: grams and karat or purity `debts.goldGrams` **NEW** (implied today), `debts.goldKarat`; converted value `debts.convertedValue` **NEW** (with snapshot id) | Value follows the gold price; grams and purity never change | conditional: E8 is gold | builder | No | Grams above 0; karat 8 to 24; original kept beside the converted value (S7) | S1 gold valuation | "How many grams, and which karat?" | 12 months |
| E10 | Interest rate `debts.rate` **NEW** | Decides whether the debt is costly against what the user's own savings earn (D27) | conditional: not interest-free and creditor is a bank, card or lender | builder | Statement | 0 to 100 percent a year; "not known" is allowed | S1 effective rate; S2 costly debt; S4 outlook | "Do you know the interest rate?" | 12 months |
| E11 | Rate basis: flat or reducing balance `debts.rateType` **NEW**; for a flat rate also the original amount (E6) and the term in months | Egyptian consumer loans are often quoted flat. The engine converts the **quoted** flat rate and term to an effective yearly rate before any comparison (B4); it never derives the rate from the balance and the payments left | conditional: E10 given | builder | No | flat / reducing / unknown; term 1 to 600 months | S1 effective rate (document 08, section 5.4) | "Is the rate on the full amount, or on what is left?" | 12 months |
| E12 | Interest-free `debts.interestFree` | Family and shop plans often carry none | recommended | builder | Instalment total equals principal | boolean | S2 costly debt | Nothing | 12 months |
| E13 | Payment schedule: frequency `debts.installmentFrequency` | Dates of required payments. A debt payable once (one sum on a date) is a debt with a one-off payment, **not** a known cost: it keeps its standing and stays in the debt list (B3) | conditional: a schedule exists | tour | Debits | weekly / monthly / quarterly / yearly / once / none | S1; S3 | "How often do you pay, or is it one payment on a date?" | 12 months |
| E14 | Payment amount `debts.installmentAmount` | The required payment | conditional: a schedule exists | tour | Debits | Greater than 0 | S2 required payments | "What is the payment?" | 12 months |
| E15 | Minimum payment `debts.minimumPaymentPercent` or fixed minimum | Floor for card debt | conditional: credit card | builder | Statement | Percent 0 to 100, or amount | S2 required payments | "What is the minimum payment?" | 12 months |
| E16 | Due day `debts.paymentDueDay` | Cash must be present that day | conditional: a schedule exists | tour | Debits | Day 1 to 31 | S3 | "Which day is it due?" | 12 months |
| E17 | Start date `debts.startDate` | Dates the schedule | optional | builder | First payment | Not in the future | S4 | Nothing | Never |
| E18 | End date or instalments left `debts.instalmentsLeft` **NEW**, `debts.installmentCount`, `debts.endDate` **NEW** | When the money is freed | conditional: a schedule exists | tour | Remaining divided by payment | Integer 1 to 600; end after today; cross-check: amount x left near remaining (a gap above 15 percent asks) | S4 freed money | "How many payments are left?" | 12 months |
| E19 | Late consequence `debts.lateConsequence` **NEW** | Decides standing, which is shown to the user when they rank their debts; it does not set an order (D26) | recommended | builder | Kind | fee / higher rate / loss of asset (car, home) / loss of service / legal action (including signed cheques held, or a trust receipt) / strained relationship / none | S2 standing | "What happens if a payment is late?" | 24 months |
| E20 | Early repayment allowed, with any fee `debts.earlyRepayment` **NEW** | Whether extra payments are possible | conditional: user wants to pay faster | just in time | No | yes / yes with a fee (amount or percent) / no / unknown | S2 costly debt; S4 | "Can you pay it off early?" | 24 months |
| E21 | Fixed or flexible `debts.flexibility` **NEW** | A fixed schedule is required; a flexible one can be moved | required | builder | Kind (family defaults to flexible) | fixed / flexible | S2 required payments | "Is the payment fixed, or can it move?" | 12 months |
| E22 | Standing `debts.standing` **NEW** | Legal exposure (signed cheques or a trust receipt), priority (loss of home, transport or service), standard, or relational (family, friends). Standing is information: it flags legal risk on the ranking screen and is never an order the engine applies (D26) | required | builder | Kind and late consequence (suggested, confirmed by the user) | legal / priority / standard / relational | S2 flag; ranking screen | Confirm the suggestion; asked, not assumed | 24 months |
| E23 | Repayment agreed, and when it is expected `debts.agreed` **NEW**, `debts.horizonMonths` **NEW** | A relational debt is a required payment only when a schedule was agreed | conditional: E22 is relational | builder | No | agreed with schedule / agreed without date / not agreed; horizon 1 to 120 months | S2; S1 `informalHorizonMonths` | "When does [name] expect the money back?" | 6 months |
| E24 | Overdue amount `debts.overdueAmount` **NEW** | Arrears are cleared first | conditional: user says a payment was missed | builder | Missed debits | At least 0; not above remaining | S2 required payments | "Is anything overdue?" | 30 days |
| E25 | Paid from account `debts.linkedPaymentMethodId` | Which account the cash leaves | recommended | builder | Debits | One of the user's accounts | S3 | "Which account pays it?" | 12 months |
| E26 | Provider for instalment and BNPL plans `debts.installmentProvider`, item type | Brand and plan matching | conditional: kind is instalment app | builder | SMS sender | From a catalogue; free text | S1 | "Which provider?" | 12 months |
| E27 | Another debt? `answered: debts.more` **NEW**, and none-answer `answered: debts.any` **NEW** | Nothing is left unasked or asked twice | required | tour | Debt records | yes / no | S5; S6 | Asked until "no" | 12 months |
| E28 | Car instalment (car finance) | A debt record of kind car; carries E1 to E27 | conditional: D15 yes and the car is financed | tour | Debits | See E | S2 | "Is the car paid off?" | 12 months |
| E35 | The user's own ranking of their debts `prefs.debt_rank[]` **NEW** (D26) | When needs are funded and money is still short, the engine chooses no order among everything owed after needs and essential known costs (K3); the user ranks that list. Debts with signed cheques or a trust receipt are flagged as carrying legal risk. Until ranked, the money left for debts is shown undistributed and the plan's status is "needs information" | conditional: the plan is in shortfall and there are two or more debts | builder | No | An ordered list of the user's own debt records | S2 shortfall; status | "Which of these would you pay first if you could not pay all?" | Per plan |

Savings circle (gam'eya) is not a debt and not an investment. It is its own record, `savings_circles` **NEW**, with a required monthly contribution and a dated payout. The payout is linked to the goal or cost it is for and counted toward it once (document 08 section 4).

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| E29 | Member of a savings circle `answered: gameya.any` **NEW** | Commitment and a payout already on its way | conditional: country Egypt (asked in any country the user names) | builder | Regular transfers | yes / no | S2 required payments | "Are you in a gam'eya?" | 12 months |
| E30 | Contribution amount, currency, frequency and due day `savings_circles.contribution`, `cadence` **NEW** | A required payment | conditional: E29 yes | builder | Debits | Greater than 0; monthly default | S2; S3 | "How much do you pay, and when?" | 12 months |
| E31 | Payout amount and date `savings_circles.payout`, `payoutDate` **NEW** | Money on its way; counted once | conditional: E29 yes | builder | Members times contribution | Greater than 0; date after today; cross-check: payout near members x contribution | S1; S4 freed money | "How much do you collect, and when?" | 6 months |
| E32 | What the payout is for `savings_circles.payoutTo` **NEW** | Links the payout to a goal or cost so it is not counted twice | recommended | builder | Goal near the payout date | A goal, a dated cost, or "not decided" | S1 earmark counting | "What will you use it for?" | 6 months |
| E33 | Number of members, turn position, end date `savings_circles.members`, `turn`, `endsOn` **NEW** | Checks the payout and tells when payments stop | recommended | builder | No | Integers 2 to 60; end after the payout or equal | S4 freed money | "How many people, and which turn is yours?" | 6 months |
| E34 | Organiser, or digital app used `savings_circles.organiser`, `app` **NEW** | Apps may charge fees or pay less early | optional | builder | No | Text; app from a catalogue | S4 | Nothing | 12 months |

## F. Expenses and lifestyle

Two levels: 11 groups and about 40 categories from the proposed library (`simulation/engine/catalog.js`, D11). Each maps onto the ledger categories that exist today and has a default treatment: fixed bill (funded in full, never trimmed), flexible need (funded in full, never trimmed by the engine), or lifestyle (funded in full; the engine trims nothing by itself, and the plan may offer a named trim the user accepts, D24). The user can add a custom category and must pick a parent group.

Rules for every row in this domain:

- **Key.** A line with a due day is a `recurring_expenses` record (category and `dayOfMonth`). Other lines are `profile_facts` keys `spend.<group>.<category>` **NEW** holding amount, currency, cadence and, for a yearly cost, the month. When a bill record exists, the bill wins over any estimate.
- **Validation (called F-std).** Amount at least 0 (zero is a valid answer); currency required; cadence one of weekly, twice a month, monthly, quarterly, yearly, once, **a missing cadence is taken as monthly, shown as "each month" for correction, and asked first only for a yearly or termly category or a large amount (B5, K5)**; due day 1 to 31 where the cost is fixed; **a spoken amount (including Egyptian Arabic number words) gets a read-back card, not a rejection (B9)**; one line above 50 percent of income asks for confirmation and is never rejected.
- **Calculation.** S1 normalises to a monthly figure; S2 funds it by its default treatment; S3 puts fixed costs on their due dates.
- **When collected.** `builder`, after the question for the group is reached; `from data` once transactions exist. **Review after.** 12 months for fixed bills and yearly costs; 6 months for flexible and lifestyle lines (proposed).
- **If incomplete.** The group-level question in the right-hand column, "roughly" is accepted, and the line is labelled an estimate (S8). We never fill a line with a typical figure and call it the user's.

| # | Item and key (group.category, treatment) | Why it matters | Requirement | Inferred from | If incomplete, ask |
|---|---|---|---|---|---|
| F1 | Housing: rent `housing.rent` (fixed) | See D2 and D3 | conditional: D1 rent | Debits | See D2 |
| F2 | Housing: home instalment `housing.mortgage` (fixed) | See D6 and E | conditional: D1 own and paying | Debits | See E |
| F3 | Housing: building fees and upkeep `housing.maintenance` (fixed) | Fixed cost of owned or shared homes | conditional: D1 own | Debits | "Any building fees or repairs?" |
| F4 | Housing: property fees and tax `housing.property_fees` (fixed) | Yearly bill | conditional: D1 own | Debits | "Any property tax or fees?" |
| F5 | Utilities: electricity `utilities.electricity` (fixed) | Real bills beat a typical figure | conditional: D1 not family and not rent-includes-utilities | Bills, debits | "Your last electricity bill?" |
| F6 | Utilities: water `utilities.water` (fixed) | As F5 | conditional: as F5 | Bills | "Your last water bill?" |
| F7 | Utilities: gas `utilities.gas` (fixed) | As F5 | conditional: as F5 | Bills | "Your last gas bill?" |
| F8 | Utilities: home internet `utilities.internet` (fixed) | Fixed bill | recommended | Bills | "Home internet cost?" |
| F9 | Utilities: mobile `utilities.mobile` (fixed) | Fixed bill, per line | recommended | Bills | "Mobile cost for each line?" |
| F10 | Food: groceries `food.groceries` (flexible need) | Largest flexible cost | required | Transactions | "Roughly how much on food and groceries each month?" |
| F11 | Food: meals at work or school `food.work_meals` (flexible need) | Often forgotten | optional | Transactions | "Do you buy meals at work?" |
| F12 | Food: eating out `food.eating_out` (lifestyle) | A line a named trim may be offered on, never applied without the user | recommended | Transactions | "How much on eating out?" |
| F13 | Food: delivery `food.delivery` (lifestyle) | As F12 | optional | Transactions, apps | "How much on delivery?" |
| F14 | Transport: fuel `transport.fuel` (flexible need) | Car only | conditional: D15 yes | Fuel purchases | "Fuel in a month?" |
| F15 | Transport: public transport `transport.public` (flexible need) | Metro, bus, microbus | recommended | Transactions | "How do you get to work?" |
| F16 | Transport: ride-hailing and taxis `transport.ride_hailing` (lifestyle) | Trimmable | optional | Transactions | "How much on rides?" |
| F17 | Transport: parking and tolls `transport.parking_tolls` (flexible need) | Separate from fuel | conditional: D15 yes | Toll and parking debits | "Parking and tolls in a month?" |
| F18 | Transport: car servicing and repairs `transport.car_service` (flexible need) | Comes in lumps; set aside monthly | conditional: D15 yes | Garage debits | "Servicing and repairs in a year?" |
| F19 | Transport: car insurance `transport.car_insurance` (fixed) | Yearly premium | conditional: D15 yes | Debits | "Car insurance in a year?" |
| F20 | Transport: car licence `transport.car_licence` (fixed) | Yearly renewal with a month | conditional: D15 yes | Debits | "Licence renewal and month?" |
| F21 | Transport: car instalment | Is a debt record, see E28 | conditional: D15 yes and financed | Debits | See E28 |
| F22 | Family: household allowance given `family.allowance` (fixed) | A regular amount for running the home | conditional: the user gives one | Regular transfers | "Do you give a regular amount for running the house?" |
| F23 | What the allowance covers `household.allowance.covers` **NEW** (groceries, household supplies, children, personal spending, utilities) | Prevents counting the same costs twice | conditional: F22 or B18 exists | No | "What does the allowance pay for?" |
| F24 | Family: support to parents or relatives `family.support` (fixed), with recipient, obligation or voluntary `family.support.obligation` **NEW** | A commitment, not leftover money | recommended | Regular transfers | "Do you regularly support parents or other relatives?" |
| F25 | Family: childcare `family.childcare` (fixed) | Nursery, nanny | conditional: A9 has children | Debits | "Childcare costs?" |
| F26 | Family: children's other costs `family.children` (flexible need) | Clothes, activities, medicine | conditional: A9 | Transactions | "Other costs for the children?" |
| F27 | Family: gifts and occasions `family.gifts` (lifestyle) | Weddings, births, Eid gifts | optional | Transactions | "Gifts and occasions in a year?" |
| F28 | Health: regular medication `health.medication` (fixed) | Amount only; no condition is recorded | recommended | Pharmacy debits | "Medicine you buy every month?" |
| F29 | Health: insurance `health.insurance` (fixed) | Premium | recommended | Debits | "Health insurance premium?" |
| F30 | Health: doctors and medical `health.medical` (flexible need) | Visits and tests | recommended | Transactions | "Doctors and tests in a year?" |
| F31 | Education: school fees `education.school` (fixed, usually yearly or termly) | Large dated cost | conditional: A9 has school-age children | Debits | "School fees, and when are they due?" |
| F32 | Education: private tutoring `education.tutoring` (flexible need) | Per child, per subject | conditional: A9 | Transactions | "Tutoring per child each month?" |
| F33 | Education: courses `education.courses` (lifestyle) | Adult learning | optional | Transactions | Nothing |
| F34 | Household: supplies `household.supplies` (flexible need) | Cleaning and basics | recommended | Transactions | "Household supplies each month?" |
| F35 | Household: domestic help `household.help` (lifestyle) | Trimmable | optional | Debits | "Do you pay for help at home?" |
| F36 | Household: clothing `household.clothing` (lifestyle) | Trimmable | recommended | Transactions | "Clothes each month?" |
| F37 | Household: personal care `household.personal_care` (lifestyle) | Trimmable | optional | Transactions | "Personal care each month?" |
| F38 | Leisure: entertainment `leisure.entertainment` (lifestyle) | Trimmable | recommended | Transactions | "Going out and fun each month?" |
| F39 | Leisure: travel `leisure.travel` (lifestyle) | Often dated | optional | Transactions | "Any trips planned?" |
| F40 | Leisure: hobbies `leisure.hobbies` (lifestyle) | Trimmable | optional | Transactions | Nothing |
| F41 | Giving: zakat `giving.zakat` (fixed) | Due on the user's own date; the user's own method and date are used. A yearly or one-off commitment to people stays a commitment (B2); it is never turned into a goal | optional | Prior payments | "Do you pay zakat, and when?" |
| F42 | Giving: charity `giving.charity` (lifestyle) | Regular or occasional | optional | Transactions | Nothing |
| F43 | Subscriptions | Individual records, see G | recommended | Recurring debits | See G |
| F44 | Yearly and seasonal costs (Ramadan, Eid, school start, summer, weddings) `spend.*.cadence` yearly with month **NEW** | A monthly set-aside turns a shock into a plan line; dates follow the user's own date, not a fixed Gregorian date. A due-soon bill is judged in the dated ledger, not as a monthly shortfall (B6) | recommended | Last year's transactions | "Any big costs once or twice a year?" |
| F47 | Ordinary costs nobody mentioned (transport, personal spending, small bills) `answered: spend.<group>` | After a description, the app still asks about any ordinary cost the person did not mention, so a costless line is never silently zero (B10) | required where a group applies | After a description | "You didn't mention getting around. What does a normal month cost?" |
| F45 | Custom category with a parent group `spend.custom.<id>` **NEW** | Lets the user add what the library lacks | optional | No | Must pick a parent group |
| F46 | "None" answers per group `answered: spend.<group>` **NEW** | Zero is an answer; the question is not repeated | required where a group applies | No | Asked once |

Review after (F rows): 12 months for fixed bills and yearly costs; 6 months for flexible and lifestyle lines. Proposed.

## G. Subscriptions and recurring payments

Each subscription is its own record (`subscriptions`). Other regular payments that are not subscriptions (insurance premiums, gym, school transport, standing orders to charity) are `recurring_expenses` records. After each one the flow asks "another?".

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| G1 | Name `subscriptions.name`, `brandKey` | Tells records apart; matches the catalogue | required | tour | Recurring debits, SMS | Text 1 to 60 | S2 lifestyle (in full) | "Which subscriptions do you pay for?" | 12 months |
| G2 | Plan `subscriptions.planName`, `planId`, `catalogRegion` | Prices differ by plan and country | optional | builder | Catalogue match | From catalogue | S1 | Nothing | 12 months |
| G3 | Amount `subscriptions.amount` | A user's actual charge is never replaced by a catalogue price (S8) | required | tour | Debits | Greater than 0 | S1; S2 | "How much is it?" | 6 months |
| G4 | Currency `subscriptions.currency` | Foreign-currency subscriptions move with the rate | required | builder | Catalogue, debits | ISO currency | S1 conversion | "In which currency is it charged?" | 12 months |
| G5 | Billing cycle `subscriptions.billingCycle` | Monthly, yearly, weekly | required | tour | Debits | weekly / monthly / quarterly / yearly | S1 monthly equivalent | "How often is it charged?" | 12 months |
| G6 | Billing day or next billing date `billingDay`, `nextBillingDate` | Cash must be present on the date | required | tour | Debits | Day 1 to 31, or a date after today | S3 | "When is the next charge?" | 6 months |
| G7 | Paid from `subscriptions.paymentMethodId` | Which account or card | recommended | builder | Debits | One of the user's methods | S3 | "Which card pays it?" | 12 months |
| G8 | Status `subscriptions.status`, trial end `trialEnd` | Free trials end; paused plans cost nothing | recommended | builder | Debits stop | active / paused / cancelled; trial end after today | S3; S4 | "Is it a free trial?" | 3 months |
| G9 | Shared with others, and the user's share `sharedWith`, `myShare` | Only the user's share is theirs | optional | builder | No | Share 0 to 100 percent | S1 | "Do you split it?" | 12 months |
| G10 | Start date `subscriptions.startDate` | Dates price history | optional | from data | First debit | Not in the future | None | Nothing | Never |
| G11 | Price history `subscriptions.priceHistory` | Spots increases | optional | from data | Debits | Observed only | S4 | Nothing | Continuous |
| G12 | Other recurring payment (premium, gym, standing order) `recurring_expenses.description`, `category`, `amount`, `currency`, `dayOfMonth`, `paymentMethodId`, `isActive` | Fixed commitments that are not subscriptions | recommended | builder | Recurring debits | As F-std; due day 1 to 31 | S2 | "Any other regular payments?" | 12 months |
| G13 | "Any other subscription?" and none-answer `answered: subs.any` **NEW** | No repeated question | required | builder | Records | yes / no | S5 | Asked until "no" | 12 months |

## H. Savings, reserves, goals and growth

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| H1 | Savings account or pocket `savings_accounts.name`, `type`, `currency`, `currentBalance` | Becomes the reserve | recommended | tour | Account roles | At least 0; type bank, cash, gold, stablecoin, crypto, stocks, real_estate, other, vault | S1 reserve; S2 starter reserve | "Do you have money put aside?" | 30 days |
| H2 | Counts as emergency reserve `savings_accounts.isEmergencyCover` | Gold and long-term products are not reserve unless the user says so | recommended | builder | Type | boolean | S1 reserve | "Could you use this in an emergency?" | 12 months |
| H3 | How fast it can be reached, and any penalty `savings_accounts.accessDays`, `penalty` **NEW**; a locked-until date `savings_accounts.lockedUntil` **NEW** (B11) | A certificate is not cash. A saving that cannot be reached before a date is not counted as reserve until then (B8); it appears as money that frees up on that date | conditional: type is not bank or cash | builder | Type | Days 0 to 3650; penalty as percent | S1 reserve | "How quickly can you get it out?" | 12 months |
| H4 | Certificate or deposit terms `savings_accounts.yearlyReturn`, `maturityDate` (the date must be held by the profile the engine reads, B11); payout frequency **NEW** | Dated release of money. The return the user says their own savings earn is also the rate a debt is compared with (D27) | conditional: user holds a certificate | tour | No | Rate 0 to 100 percent; maturity after today | S4 freed money | "When does it mature?" | 12 months |
| H5 | Money already set aside for a purpose (earmark) `earmarks[]` **NEW**: amount, purpose (goal or dated cost), held in `heldInPaymentMethodId` | Nothing is counted twice: the reserve excludes earmarked money and the goal counts it once | recommended | builder | Savings pocket linked to a goal | Amount not above the holding account's balance; one purpose per earmark | S1 reserve; S2 goal pace | "Is any of this saved for something?" | 6 months |
| H6 | Payout on its way (gam'eya, bonus, refund) linked to a purpose | See E31 and E32 | conditional: payout exists | builder | See E | See E | S1 | See E | 6 months |
| H7 | Goal: name and category `goals.name`, `category` | A goal gets its own line and date | recommended | tour | Priorities | Text 1 to 60 | S2 goals | "Is there something you are saving toward?" | Per plan |
| H8 | Goal: target amount and currency `goals.targetAmount`, `currency` | Sizes the monthly pace | conditional: a goal exists | tour | No | Greater than 0; may be empty for "not sure" | S2 goal pace | "Roughly how much does it need?" | 6 months |
| H9 | Goal: target date `goals.targetDate` and whether it can move `goals.dateFlexibility` **NEW** | Pace is remaining divided by months | conditional: a goal exists | tour | No | Date after today; fixed / flexible | S2; S4 | "When do you want it, and can it move?" | 6 months |
| H10 | Goal: saved so far `goals.manualCurrentAmount` | Remaining is target minus saved | conditional: a goal exists | builder | Linked pockets | At least 0; not above target | S2 goal pace | "How much do you already have for it?" | 30 days |
| H11 | Goal: indexed to prices `goals.indexed` **NEW** | Grows by the snapshot's inflation rate; the second figure is labelled an estimate | optional | builder | No | boolean | S1; S4 | Nothing | Per plan |
| H12 | Goal: funding mode and monthly amount `goals.fundingMode`, `monthlyContribution` | Share, fixed or manual | optional | tour | No | share / fixed / manual | S2 | Nothing | Per plan |
| H13 | Goal: linked pockets and debts `linkedSavingsAccountIds`, `linkedDebtIds` | Links money to its purpose | optional | builder | Earmarks | Existing ids | S1 | Nothing | Per plan |
| H14 | Goal: priority `goals.priority` | Order among goals (this is a choice, see also I4) | recommended | builder | No | Integer rank | S2 | "Which comes first?" | Per plan |
| H15 | What the user already puts into investing or retirement each month `savings.longterm.monthly` **NEW** | The engine funds only what the user already does; it never recommends an amount | optional | builder | Regular transfers | At least 0 | S2 long term | "Do you already invest or save for retirement?" | 12 months |
| H16 | Current saving habit (what is set aside in a normal month) | Baseline for the "as you live now" scenario | recommended | from data | Transfers to savings | Observed over three months | S2 scenario | Nothing | Continuous |
| H17 | Reserve target in months, if the user has one `prefs.reserve_months` | See I3 | optional | builder | See I3 | See I3 | S1 reserve | See I3 | Per plan |
| H18 | None-answers `answered: savings.any`, `answered: goals.any` **NEW** | "I have no savings" and "no goals" are answers | required | tour | No | yes / no | S5 | Asked once | 12 months |

## I. Priorities and preferences

These are choices. They change the order and pace of the plan, never a fact. Each is labelled `preference` in storage and never shown as something the user "has". A preference is reviewed at each new plan.

| # | Item and key | Why it matters | Requirement | When | Inferred from | Validation | Calculation | If incomplete, ask | Review after |
|---|---|---|---|---|---|---|---|---|---|
| I1 | What matters most `financialProfile.priorities` | Orders goals | recommended | builder | No | Up to five from a list | S2 goal order | "What matters most right now?" | Per plan |
| I2 | Planning pace (as you live now, recommended, ambitious) `prefs.scenario` **NEW** | Picks the scenario shown first (D5) | recommended | builder | No | One of three | S2 scenario order | "Which pace do you want to see?" | Per plan |
| I3 | Reserve target in months, and horizon `prefs.reserve_months`, `prefs.reserve_horizon` **NEW** | Replaces the default of three plus stated reasons | optional | builder | No | 1 to 12; horizon 6 to 60 months | S1 reserve | "How many months of cover feels right?" | Per plan |
| I4 | Goals before the full reserve `prefs.goals_before_reserve` **NEW** | The user may; never before the starter reserve | optional | builder | No | boolean | S2 order | "Goals first, or the reserve?" | Per plan |
| I5 | Which debt to clear first (highest rate or smallest balance) `prefs.debt_order` **NEW** | The extra goes to one debt at a time, when money is not short. When money is short the user ranks their debts instead (E35) | conditional: more than one costly debt | builder | No | highest rate / smallest balance | S2 costly debt | "Which debt first?" | Per plan |
| I6 | Trims the user prefers to see first `prefs.cut_first[]` **NEW** | The plan offers named trims one by one; this orders the offers. The engine trims nothing on its own (D24) | optional | builder | No | Category keys from F | S2 suggested trims | "What would you give up first?" | Per plan |
| I7 | Trims the user has accepted or declined `prefs.trims[]` **NEW** | Each accepted trim is the user's own planned amount for that line and is stored as a preference; a declined trim is not offered again for this plan | optional | builder | No | A category key, an amount, accepted or declined | S2 suggested trims | Offered as a card on the review | Per plan |
| I16 | What the user's own savings earn `prefs.own_saving_rate` **NEW** | The rate a debt is compared with to decide whether it is costly (D27); otherwise a verified liquid rate, otherwise the term rate, labelled as such | optional | builder | No | 0 to 100 percent a year, or "not sure" | S2 costly debt | "Roughly what does your money in savings earn a year?" | 12 months |
| I8 | Comfort with risk `financialProfile.securityLean` and interest in investing `investInterest` | Whether to show investing conditions at all | optional | builder | No | scale 0 to 100; boolean | S4 (display only) | Nothing | 12 months |
| I9 | Interest-bearing products acceptable `prefs.interest_ok` **NEW** | A per-user flag, never an app-wide default | optional | just in time | No | yes / no / not sure | S4 (suggestions only) | Asked before any interest product is shown | 24 months |
| I10 | Zakat: whether to plan for it, the user's own date and method `prefs.zakat` **NEW** (today `zakatConfig`) | The app does not choose a school or calculation | optional | just in time | No | The user's date and amount or rate | S2 commitments to people (B2) | Nothing | 12 months |
| I11 | How to tell us: talk, type or tap `prefs.input_mode` **NEW** | Voice is first class (S6); never forced | recommended | builder (open decision 1 of D41) | Device use | voice / type / tap | None (S6 interface) | "How would you like to tell me?" | Per plan |
| I12 | "Tell Buddgy about yourself" used or skipped `prefs.opener_used` **NEW** | It is optional; skipping is never penalised | optional | builder (open decision 1 of D41) | No | boolean | None | Nothing | Per plan |
| I13 | Reminders, set separately: payday, bills, budget alerts, subscription alerts `user_settings` flags | Each is its own switch (D10) | optional | just in time | No | boolean each | None | Asked after value is shown | Per plan |
| I14 | Consents, each separate and withdrawable: SMS reading, sending text or voice to the AI provider, long-term memory, product learning `consents.*` **NEW** | Required by store and local rules (D10; see the consent section) | conditional: a feature using it is turned on | just in time | No | Affirmative action, never pre-selected, withdrawable in Settings | None | Never asked at launch | Per consent |
| I15 | Buddgy memory on or off `buddgyLearning` | Controls long-term memory | optional | just in time | No | boolean | None | Nothing | Per consent |

## What we never collect

- Passwords, PINs, online-banking usernames, one-time codes and security answers.
- A full card number, an expiry date or a CVV or CVC. Only the last four digits of a card, and only if the user chooses to give them.
- National ID number, passport number and tax identification number.
- A bank account number or IBAN. An account is identified by a label the user chooses.
- Medical conditions or diagnoses. Medicine and doctor costs are collected as amounts only.
- Children's names, birth dates or school names. Children are a count, and a school stage only when a school question needs it.
- Raw SMS that is not a financial message. On-device filtering is the only gate to the server (research 04 finding 2).
- Contacts, photos and location, unless a single feature the user turns on needs one, with its own prompt.
- Anything the user did not say or confirm: the model may transcribe a number the user said and may never originate one (D3).

## What is sensitive and needs explicit consent

Taken from `research/04-law-platform-privacy.md` sections A and B. That file is a research briefing, not legal advice, and says several rules are unverified. Nothing below goes beyond it.

| Data or action | What the file says | What the checklist does |
|---|---|---|
| Salary, debts, balances, goals (all of B, C, E, H) | Play Data safety counts salary and debts as "Other financial info"; Apple labels them "Other Financial Info"; retained memory counts as collected (findings 7, 17). Translations of Egypt's Law 151 list financial data as sensitive, with written consent in the regulations. The law text itself was not opened and is flagged for a lawyer (findings 18, 19). | Treated as sensitive. Collected only after the user has seen what is stored and why. Deleted with the account, including memory, extracted facts and voice-derived text (finding 6). |
| SMS reading | Android needs an in-app prominent disclosure immediately before the permission request, with an affirmative action. Personal SMS must not leave the phone (findings 2, 3). | Own consent screen and decline path that leaves the app fully usable (I14, C18). |
| Sending free text or voice to an AI provider | Apple 5.1.2(i): explicit permission after clear disclosure. A policy mention is not enough (finding 11). Voice is "Audio Data" (finding 17). | Explicit consent before the first text or voice, separate from the others (I14). |
| Long-term memory of confirmed facts | Must be deleted on account deletion and withdrawable. Cannot be required for a paid plan (findings 6, 12). | Separate consent, separate switch (I14, I15). |
| Learning from the user's data or comparing with other users | A second purpose that needs its own consent (finding 13). | Separate consent; off until chosen (I14). |
| Notifications | Ask after value is shown, from a user action. No sensitive data in push text (findings 10, 16). | Reminders are separate switches (I13); push text never carries amounts or balances. |
| Children's data | The Egypt regulations include parental consent for children, per a secondary source (finding 18). | We hold a count, and a school stage only when a school question needs it (A9). A lawyer view is needed on whether even that needs a consent step. |
| Cross-border processing (EU host, US AI providers) | Treat as a cross-border transfer needing a permit in Egypt until a lawyer confirms (finding 19, questions F1 to F6). | Open; see below. |

## Open points, and how each was ruled

Rulings are in `18-review-and-rulings.md`, part 3, and `DECISIONS.md` D12 to D33.

| # | Point | Status |
|---|---|---|
| 1 | Review periods | Ruled: accepted as defaults; product choices the owner may change |
| 2 | Savings circle as its own record | Ruled: its own record, `savings_circles` (E29 to E34) |
| 3 | Debt taxonomy | Ruled: a new `kind` column beside `debtType`; `standing` gains a top value, `legal` (E22) |
| 4 | Flat or reducing interest | Ruled: asked (E11); the engine converts the **quoted** flat rate and term to an effective yearly rate (B4, D27) |
| 5 | "Biweekly" today means twice a month | Ruled: existing records map to "twice a month"; "every two weeks" is new with a real date; one confirmation card |
| 6 | Gold in D, not H | Ruled: yes, gold stays in D |
| 7 | Allowance has two sides | Ruled: yes, the receiving side is an income kind (B18) |
| 8 | Support to parents | Ruled: asked as "a commitment" or "when I can"; a commitment is funded with the required payments, otherwise it is a flexible need. A yearly or one-off commitment stays a commitment (B2) |
| 9 | Insurance and protection | Ruled: premiums can be recorded as fixed lines; whether cover is adequate is out of scope. (The audit lists this as a brief item left out; the reason is recorded in document 18.) |
| 10 | Age band (A13) | Ruled: dropped. Row A13 is retained here only as a marker; it is not collected |
| 11 | Category rows in F | 47 rows use a shortened column set; common rules stated once above the table |
| 12 | Children and the consent file | Ruled: a count by default; a school stage only when a school question needs it; no names; added to the lawyer's questions (O5) |
| 13 | Gross pay | Ruled: stored if given; take-home is still asked until the tax tables are verified |
| 14 | **New.** The profile gains four things (B11) | Income that differs by month (B13a); a pay day that falls in a window (B13b); a certificate's maturity date and a locked-until date (H3, H4); a card balance and limit entered at setup (C12, C14) |
| 15 | **New.** The user's own ranking of debts and own saving rate | E35 and I16; the engine chooses no debt order when money is short (D26) |
