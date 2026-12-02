# 09. Currency and market data specification

Status: proposal for owner approval, revised on 2026-12-01 to the owner's adopted decisions D22 to D32 (documents 20 and 21). Follows `DECISIONS.md` (S7, S8, D22 to D32), `08-planning-engine.md` sections 1.1 and 3.1, and `research/03-egypt-market.md`. Research only; nothing under `src/`, no migration (S5).

**What changed from the first draft.** The three "kinds of cost data" of D9 are replaced by three levels of information (D22). Official tariffs and the calculators built on them are no longer plan inputs in the first version (D29); their verified registry rows stay as global facts, held for "a price change is coming" notices. Feed guards (D30), immutable daily snapshots with a "prices updated" behaviour (D31) and approval-only changes for slow values (D32) are added. Inflation becomes a range (D28).

## 1. Principles

1. **Three levels of information, never mixed (D22).**

| Level | What it holds | Where it is used | Rule |
|---|---|---|---|
| **Global** | The same for everyone: exchange rates, gold, the inflation range, official tariffs and fares, policy rates | Kept once in the snapshot. Never asked from a user | Enters a plan only through a versioned, immutable snapshot (section 4). Rates and gold are automatic with guards (section 4.2); slow values change only by approval (section 11) |
| **Shared by people in similar conditions** | A typical range for a cost by city group and household size (for example food for a household of four in Greater Cairo) | Only to catch a figure that looks wrong ("this looks low for a household like yours") and to show context, with its source and date | **Never a plan amount.** Shown only when the range is verified (section 10). Never lowers, caps or replaces the user's figure. **The table of shared ranges starts empty and nothing is shown until a range is verified (K7).** The prototype holds one range from the market research, marked unverified |
| **Personal** | The person's own amounts, bills, debts, rates, savings rate | The plan | **Always wins** (S8). Rent, food, school, tutoring, health and every bill are asked, never filled from a table |

2. **Five price types, never interchangeable.** Each carries its own label to the user.

| Price type | Meaning | Label the user sees |
|---|---|---|
| Official regulated tariff | A price set by a ministry, regulator or committee | "Official tariff" |
| Published provider price | A price list a company publishes | "Provider price list" |
| Observed market price | A price seen in the market (aggregator, listing) | "Market price" |
| Survey-based household estimate | A share or average from a household survey | "Survey average" (context only, never a plan amount) |
| The user's own actual spending | What the user told us or we observed | "Your figure" |

3. **A user's actual figure always wins (S8).** An estimate never replaces it, never lowers it, and is never shown beside it as if equal.
4. **No silent fallback rate.** If a rate or price is missing, the item is left out and reported, and a question is raised.
5. **Every number carries its source and its date.** Plans store the snapshot id (section 4), so any figure can be reproduced later.
6. **A plan is never recalculated silently** (D31). When a global value it used has changed materially, the next open shows "Prices updated on [date]" and the effect on the user's own numbers.

## 2. Currency model

### 2.1 Four independent currencies

| Currency | What it is | Set by | Editable |
|---|---|---|---|
| Planning currency | The currency the plan is computed and shown in | User, at onboarding (D7) | Yes; the plan is recomputed |
| Income currency | The currency each income source is paid in | Per income source | Yes |
| Account currency | The currency each account is held in | Per account | Yes |
| Debt currency or unit | Currency, or a unit such as grams of gold, in which a debt is owed | Per debt | Yes |

They are independent. A user can plan in EGP, be paid in USD, hold a SAR account and owe grams of gold.

### 2.2 Rules

- **Original always kept.** Every converted value is stored as `{ minor, orig: { amt, cur } | { mg, purity }, via: { kind, rate or price, asOf, src } }` (engine spec section 3). The original is never overwritten.
- **Conversion only through a dated snapshot rate.** No other path. The rate used, its date and its source travel with the value.
- **No rate, no number.** The item is left out of totals, listed under "not included" with the reason, and a question is raised ("We have no rate for SAR. Add one or remove this account from the plan."). It is never added at face value.
- **Rounding.** All arithmetic is in integer minor units of the planning currency. Floats are never summed. Splits that must add up (a shortage shared between creditors, a bill divided across months) use the largest-remainder method, so parts sum exactly to the total (`splitExact` in `simulation/engine/money.js`).
- **Mid-market versus bank rates (D30).** The only rate feed read in research is a daily mid-market aggregator rate (S09), not a CBE or bank buy or sell rate. The official buy and sell rate is unverified (U02). The snapshot holds the bank buy and sell rates **beside** the mid-market rate once a source for them is read; until then every converted plan states "mid-market rate, [date]", and says that a real transfer or exchange will use the bank's buy or sell rate and cost more or return less. When a bank rate is held, the plan names which one it used. Other currencies (dirham, riyal and more) use the same feed and the same guards; validation found none held for the dirham or riyal in the product (document 19 section 6).
- **Exposure and sensitivity.** The plan shows the share of income in a currency other than the planning currency, and anything owed in gold. A sensitivity line shows what a 10% move in the rate or gold price does to those items. The 10% is a display choice, not a forecast, and is stated as such.

### 2.3 Gold

- Stored in milligrams with purity in parts per thousand, as the engine does. Value = grams x purity x price of 24 karat at the snapshot.
- Karat to purity table (lead's decision):

| Karat | Purity (parts per thousand) |
|---|---|
| 24k | 999 or 1000 (one value is chosen and fixed in the registry; see open points) |
| 22k | 916 |
| 21k | 875 |
| 18k | 750 |

- The gold pound is 8 g of 21k (research, S07).
- **Which price (D30).** Egyptians price gold in local 21-karat grams, which can differ from international spot. The snapshot holds the **local 21-karat price for the side the person pays** (buy side for what they buy, sell side for what they would sell), not only the international 24-karat price. Validation found the product's 24-karat figure 3.75% below a blind search (document 19 section 6). Whether a reliable local 21-karat feed exists beyond what the app already uses was settled on 2026-12-01 (DECISIONS O8 (b), section 13 below): the app's own price table is the source and the plan labels the price. The prototype uses one 21-karat price and says so, because the dealer's two sides were not found.
- The price is a reference price. It does not include the dealer's making charge or the buy-sell spread. One aggregator shows a 21k bid and ask (S08), which proves the spread exists. Any gold value is labelled "reference price, before dealer charges and spread", and a gold-backed plan item never counts as an emergency fund (research Part 4).
- Gold with no price in the snapshot is left out and reported. It is never counted as zero.

### 2.4 Defects in today's code this replaces

| Defect | Where | Audit ref |
|---|---|---|
| Hard-coded `DEFAULT_RATES` used silently when a live rate is missing (EGP_AED 0.0731 is about 13.7 EGP per AED and can be stale) | `currency.ts:11-17` | E-10, audit 02 section 4.5 |
| `convertCurrency` returns the raw amount when no path exists, so a foreign amount is added as if it were the plan currency | `currency.ts:136-141` | E-10 |
| Plan rows with no rate count as 0 | `budgetPlans.ts:48` | E-10 |
| Gold debt with no gold price: balance 0 and the debt is dropped from the plan | `liveLinks.ts:144`, `calculations.ts:969-982` | audit 02 section 4.3 |
| Gold savings unpriced: counted as 0 | `liveLinks.ts:286` | audit 02 section 4.3 |
| Gold treated as 0 when the price is unavailable, not as an unknown | `/api/gold` consumer, `goldPriceAvailable` | audit 02 section 4.5 |
| Benchmarks hard-coded, unversioned, undated, mostly unsourced, country-only; fallback to fixed share-of-income ratios | `benchmarks.ts:8,49-64` | E-6, audit 02 section 4.4 |

Kept and reused: `/api/rates` and its plausibility bands, `/api/gold`, the `asset_prices` cache and its staleness windows (gold and crypto 6 h, fx 12 h). These become inputs to the snapshot builder, not a second source of truth.

## 3. Source registry

### 3.1 Table design

| Column | Meaning |
|---|---|
| `source_id` | Stable id, for example `EG-FUEL-PETROL` |
| `topic` | What it prices |
| `publisher` | Who issues the value (the original authority, not the news outlet) |
| `url` | Page the value was read from, and the original source page where known |
| `price_type` | One of the five types in section 1, or `statistic` for non-price data |
| `geography` | `national`, `city_group`, or `district` |
| `unit` | EGP per litre, EGP per kWh, percent, and so on |
| `effective_date` | The date the value takes effect, or `announced` if the effective date is not stated |
| `fetched_at` | When a person or job last read it |
| `update_cadence` | How often it changes or must be re-read |
| `licence_note` | What the page said about reuse; "not checked" is a valid entry and blocks automated ingest |
| `retrieval_method` | `scheduled_fetch`, `manual_table`, `ask_user`, `context_only` |
| `reviewer` | Named person, with date of last review |
| `status` | `verified` (value read from an opened page) or `unverified` (no value held) |

### 3.2 Egypt registry

Level and use. Every row below is a **global** fact (D22) unless its type says survey. Under D29, the official tariff rows (M05, M07, M09, M10, M11, M12, M13, M14, M16) are **not plan inputs in the first version**: they are kept, with their sources, so that a later "a price change is coming" notice can be built on them. Rows M01 to M04 and M15 feed the snapshot (M01 as the inflation range, D28; M03 and M04 under the guards of section 4.2; M15 as the term rate of the costly-debt comparison, D27).

Conventions. All verified rows were read on 2026-12-01 (`fetched_at`). Where the figure was read through a news report of an official release, the row says so; CBE and CAPMAS pages refused automated fetch. `reviewer` is unassigned for every row until the lead names the reviewer role (section 11). Values are in section 3.3 and only restate research Part 2. An unverified row carries no number. Source ids S01 to S27 and U01 to U24 refer to the research file.

Verified rows (value read from an opened page):

| Id | Topic | Publisher (via) | Price type | Geo | Unit | Effective | Cadence | Licence | Retrieval | Research ids |
|---|---|---|---|---|---|---|---|---|---|---|
| M01 | Urban inflation, headline and core, and three groups (food, transport, housing and utilities) | CAPMAS and CBE (via Arab News, Enterprise) | statistic | national | % y/y | Oct 2026, released 2026-11-09 | monthly | not checked | manual_table | S01, S02, S03 |
| M02 | Policy rates | CBE MPC (via Daily News Egypt) | statistic | national | % | 2026-10-29 | about 8 meetings a year | not checked | manual_table | S04 |
| M03 | FX, mid-market | ExchangeRate-API open endpoint | observed market | global | EGP per unit | 2026-12-01 00:02 UTC | daily | terms link seen, not read | scheduled_fetch after terms read | S09 |
| M04 | Gold, per gram by karat, and gold pound | goldpricedata.com, goldpricez.com | observed market | national | EGP per gram | 2026-12-01 | intraday | goldpricez: "informational purposes only", terms not read | scheduled_fetch if licensed, else manual_table | S07, S08 |
| M05 | Fuel: petrol 80, 92, 95, diesel | Automatic Fuel Pricing Committee (via Ahram Online) | official tariff | national | EGP per litre | in force since 2026-03-10, freeze to end Dec 2026 | committee, quarterly or ad hoc | not checked | manual_table | S05 |
| M07 | Residential electricity, seven bands | Electricity Ministry (via Enterprise) | official tariff | national | EGP per kWh | announced 2026-07-31, effective date not stated | 1 to 2 revisions a year | not checked | manual_table | S10, S12 |
| M09 | Cairo Metro Lines 1 to 3, single ride by number of stations | Ministry of Transport (via Egyptian Streets) | official tariff | city_group: Greater Cairo | EGP | 2026-03-27 | on announcement | not checked | manual_table | S17 |
| M10 | Home internet, WE fixed packages (price before 14% VAT) | WE (via Al-Ain) | provider price | national | EGP per month | 2026-05-19 | per NTRA approval | not checked | manual_table | S16 |
| M11 | Entry prices: fixed internet and mobile data (NTRA approval) | NTRA (via Ahram Online) | official tariff | national | EGP | article 2026-05-06, effective dates not stated | ad hoc | not checked | manual_table | S21 |
| M12 | Minimum wage, public and private | government decision (via Masrawy, The National) | official tariff | national | EGP per month | public from July 2026; private from 2027-01-01 | about annual | not checked | manual_table | S13, S11 |
| M13 | Income tax brackets | Tax Authority, secondary (PwC) | official tariff | national | % of annual income | reviewed 2026-08-17 | annual | not stated | manual_table | S14 |
| M14 | Social insurance rates and insurable wage limits | NOSI, secondary (PwC) | official tariff | national | % and EGP per month | 2026 | annual (January) | not stated | manual_table | S15 |
| M15 | Bank certificate rates (NBE fixed 3-year) | NBE, via Banky aggregator | published provider price | national | % per year | listing last checked 2026-11-19 | resets after each MPC | not checked | manual_table | S19 |
| M16 | Vehicle licence fee cuts (cuts only) | government announcement (via Ahram Online) | official tariff | national | EGP reduction | 2026-09-30 | ad hoc | not checked | manual_table | S22 |
| M19 | Household spending shares, HIECS 2013/14 | CAPMAS (via Ahram Online) | survey-based | national | % of spending | survey 2013/14, published 2016 | none (12 years old) | not checked | context_only | S27 |

Unverified rows (no value held; the row names what is missing):

| Id | Topic | Intended primary source | What is missing | Retrieval | Research ids |
|---|---|---|---|---|---|
| X01 | CPI, 12 divisions and weights | CAPMAS monthly release | page unreadable by fetch | manual_table monthly | U01 |
| X02 | Official FX, buy and sell | CBE exchange-rate page, NBE, Banque Misr | CBE page "Request Rejected" | manual_table, or scheduled_fetch if reachable | U02 |
| X03 | Credit-card and personal-loan rates | bank tariff sheets, CBE | no source opened | ask_user (the user's own card) | U04 |
| X04 | Water and wastewater bands | Holding Company for Water and Wastewater, Official Gazette | no confirmed band table or effective date | ask_user, manual_table later | U08 |
| X05 | CNG price | Ministry of Petroleum | search summary only | manual_table | U05 |
| X06 | Mobile bundles by operator | operator pages, NTRA | operator pages empty or not opened | manual_table | U09 |
| X07 | Home internet, competitors | te.eg, Vodafone, Orange, e& | not opened | manual_table | U10 |
| X08 | Metro student subscription; Alexandria and other city transport | Cairo Governorate, Ministry of Transport | page connection failed | manual_table | U11 |
| X09 | Buses, microbus, ride-hailing | governorate tariff decisions, apps | no source opened | ask_user | U12 |
| X10 | Food prices, basket | CAPMAS average retail prices, WFP, Ministry of Supply | no source opened | ask_user | U13 |
| X11 | Rent, market level by district | aggregators, CAPMAS housing | one weak single point only, not a market level | ask_user | U14 |
| X12 | Old-rent law rules | Official Gazette, law text | page returned 403 | ask_user | U14 |
| X13 | School fees, levels | Ministry of Education circulars, school lists | only fee-increase caps and weak annual averages found | ask_user | U15 |
| X14 | Private tutoring | none | press session prices only, no per-child monthly total | ask_user | U15, S36 |
| X15 | Childcare | nursery operators, Ministry of Social Solidarity | no source opened | ask_user | U16 |
| X16 | Healthcare out-of-pocket and medicine | HIECS, Egyptian Drug Authority | no source opened | ask_user | U17 |
| X17 | Car costs: licence fee levels, compulsory and comprehensive insurance | Traffic Dept, FRA, insurers | fee levels not read | ask_user | U18 |
| X18 | Wallet, InstaPay and Meeza limits and fees | CBE payment rules, providers | search results only, 403 on pages | manual_table | U20 |
| X19 | BNPL rates and fees | providers, FRA | no rate stated in any opened source | ask_user (the user's contract) | U21 |
| X20 | T-bill yields and money-market funds | CBE auctions, FRA, bank factsheets | all results undated or pre-2026 | manual_table | U22 |
| X21 | Zakat nisab | Dar al-Ifta, Ministry of Awqaf | page not opened | compute from gold once the rule is confirmed | U23 |
| X22 | Household spending shares, latest survey (HIECS 2021/22) | ERF Data Portal | licence is research-only, commercial use prohibited; shares not opened | not usable as a feed | S28 |

Downgraded to unverified by the lead's ruling (`18-review-and-rulings.md`, part 3): a value was read, but confidence is low, so it is used by nothing until confirmed. The values stay in section 3.3 as read.

| Id | Topic | Why downgraded | Research ids |
|---|---|---|---|
| M06 | LPG 12.5 kg cylinder (Automatic Fuel Pricing Committee, via Ahram Online) | Old-to-new direction of the price change not confirmed | S05 |
| M08 | Household piped gas, three bands (Ministry of Petroleum, via Enterprise) | November 2024; 13 months stale | S18 |
| M17 | Private-school fee increase caps (Ministry of Education, via Enterprise) | News only; binding decision still expected | S23 |
| M18 | Takaful and Karama transfers (Ministry of Social Solidarity, via Ahram Online) | News only; period not confirmed | S24 |

Tally: **15 verified rows** (M01 to M05, M07, M09 to M16, M19), **26 unverified rows** (the 22 X rows and the four downgraded rows). Of the 15, only M03 and M04 are live feeds; M01, M02 and M15 are approved values; nine are held global tariff facts (D29); M19 is context only.

### 3.3 Registry values (verified rows only, as read)

| Id | Value as read |
|---|---|
| M01 | Urban headline 12.7% y/y and 0.7% m/m (Oct 2026); core 13.1%; food and beverages 7.1%; transport 25.8%; housing and utilities 24.5%. Nationwide headline 12.0% |
| M02 | Overnight deposit 20.0%, overnight lending 21.0%, main operation and discount 20.5% each. Target 7% plus or minus 2 points, on average in Q4 2027 |
| M03 | 54.407195 EGP per USD (snapshot rounds to 54.41); EUR 59.25, SAR 14.51, AED 14.81, GBP 70.96 (derived from the same cross rates) |
| M04 | 24k 6,360.42 (S07) and 6,370.62 (S08); 21k 5,565.36 and 5,574.29 (S08 bid 5,518.55, ask 5,630.03); 18k 4,770.31 and 4,777.97; gold pound 44,522.91 (S07 only). The prototype snapshot uses 6,365 for 24k, the mean of the two |
| M05 | Petrol 80: 20.75; 92: 22.25; 95: 24.00; diesel 20.50 |
| M06 | 275 (listed as "225 to 275", treated as old to new, direction not confirmed) |
| M07 | 0 to 50 kWh 0.68; 51 to 100 0.87 (was 0.78); 101 to 200 1.06 (0.95); 201 to 350 1.74 (1.55); 351 to 650 2.18 (1.95); 651 to 1,000 2.35 (2.10); above 1,000 2.89 (2.58). Fixed monthly service charge not given |
| M08 | Up to 30 m3 at 3.00; 31 to 60 m3 at 4.00; above 60 m3 at 5.00 EGP per m3 |
| M09 | Up to 9 stations 10; up to 16 stations 12; up to 23 stations 15; 24 to 39 stations 20 EGP |
| M10 | 50 GB 150; 150 GB 260; 200 GB 330; 250 GB 395; 300 GB 460; 400 GB 580; 500 GB 660; 750 GB 925; 1,500 GB 1,650 EGP per month, before 14% VAT |
| M11 | Entry fixed plan from 150 (replaces 210); entry mobile data package 5 (replaces about 13); other services up 9 to 15% including taxes |
| M12 | Public 8,000 per month from July 2026; private 7,000 until 2026-12-31, 8,500 from 2027-01-01 |
| M13 | Annual brackets in EGP: 0 to 40,000 at 0%; 40,000 to 55,000 at 10%; 55,000 to 70,000 at 15%; 70,000 to 200,000 at 20%; 200,000 to 400,000 at 22.5%; 400,000 to 1,200,000 at 25%; above 1,200,000 at 27.5%. A 20,000 salary exemption exists; how it combines with the 0% band is not explained, so it is not applied |
| M14 | Employee 11%, employer 18.75%; insurable wage 2,700 to 16,700 per month (2026) |
| M15 | NBE "Triple Platinum" fixed 3-year: 18.75% monthly payout, 18.85% quarterly; minimum 1,000. The June 2026 rates (17.75%) are before the 29 Oct hike and are stale |
| M16 | Private car licence cut by 400 to 600; private driving licence cut by up to 500; new fee levels not read |
| M17 | International schools 7% to 15% (statement), private schools ceiling expected 10% to 35%; binding decision not yet published |
| M18 | Average support 900 per family within 700 to 4,000; period not stated |
| M19 | Food and beverages 34.4%; household 17.5%; health 10%; transport 6.3%; clothing 5.6%; education 4.8%. Context only, never a plan amount |

## 4. Snapshot

### 4.1 Contents

A snapshot is one immutable row set, built from the registry at a point in time:

- `id`, for example `EG-2026-12-01` (country, date, and a counter if more than one is built that day);
- `country`, `base_currency`, `built_at`;
- `fx`: one entry per currency, `{ per_unit, as_of, source_id }`, always as units of the base currency, with the bank buy and sell rate beside the mid-market rate where a source is held (section 2.2);
- `gold`: `{ per_gram_21k_local_buy, per_gram_21k_local_sell, per_gram_24k_reference, as_of, source_id }` (section 2.3);
- `inflation`: `{ low, base, high, as_of, source_id }`, a range and never one figure (D28);
- `tables`: the approved global values of every held table (fuel, electricity bands, metro fares, tax, and so on), each with its `source_id`, `effective_date` and `reviewed_at`. In the first version they feed notices only, not plan amounts (D29);
- `stale`: for each value, whether the last good value is being kept because a guard held the new one (section 4.2);
- `max_age_days` per data kind (section 4.4);
- `content_hash`, the stable hash of the above (`hash()` in `money.js`), so identical content is detectable.

This is the shape the prototype now uses (`simulation/data/snapshot.js`: global values only, with the inflation range `low`, `base`, `high` and `latest`, bank buy and sell rates, the local 21-karat gold price, `tariffs`, and `maxAgeDays`; the guards and the daily cut are in `simulation/market/guard.js`). Fields with no verified value, for example `typicalCardApr`, are `null`, and the engine asks the user instead of assuming.

### 4.2 How it is built

1. A scheduled job reads the live feeds (`/api/rates`, `/api/gold`, the `asset_prices` cache) and passes each value through the **feed guards** below. The plausibility bands already in the code stay as a first filter.
2. It joins the latest approved value of every held table. A table value enters only by approval (section 11); there is no unattended write and no "two sources agree" auto-accept (D32; Egyptian outlets republish one wire story, so agreement is not independence).
3. **A new snapshot is cut once a day, or when an approved change lands** (D31), never on every feed tick. A snapshot is immutable: it is never edited, and it is never deleted while a plan references it.
4. A value that fails a guard is not written. The snapshot carries the last good value with its true `as_of`, labelled stale, and the alert in section 11 fires.

**Feed guards (D30).** A fetched exchange rate or gold price enters a snapshot only if **all four** hold:

| Guard | Rule | Band |
|---|---|---|
| Two sources agree | The value from the primary source and from a second source (for exchange rates, including a bank buy and sell rate) differ by no more than a band | Within 1.5% (K4; a product choice in the policy file) |
| No jump | The value has not moved more than 5% from the last snapshot; a larger move is held | 5% (K4) |
| Not frozen | The value is not identical to the last digit over six fetches (the worst failure is a feed that freezes while looking fresh) | Six fetches (K4) |
| Young enough | The value is younger than its maximum age (section 4.4) | 24 hours for exchange rates and gold (K4) |

If any guard fails the last good value is kept and labelled stale, and the user sees its date. Other currencies are added on the same feed with the same guards.

### 4.3 How a plan uses it

- A plan stores the snapshot id it was computed on, and the original amounts (section 2). The same inputs and the same snapshot always give the same plan.
- A plan keeps its snapshot id and is **never recalculated silently** (D31), in the background or otherwise.
- On the next open, if a value the plan used has changed **materially**, the plan shows "Prices updated on [date]" with what changed: which rate or range, old and new value, and the effect on the user's own numbers in money (for example "Exchange rate USD: 54.41 to 55.20. Your USD income is worth 400 EGP more per month"). The user can keep the older plan or make a new version with one tap. A change is material when it moves one of the user's own figures by at least 1% of the income the plan is built on, or changes the plan's status (D35, a product choice the owner can change).
- When actual inflation leaves the snapshot's range (D28), a re-plan prompt appears in the same place.
- A user's own figure is never touched by an update.

### 4.4 Maximum ages before data is called stale

The prototype's values (`maxAgeDays` in its policy file) are `fx` 1 day, `gold` 1 day, term and liquid saving rates 92 days and inflation 62 days; they are product choices, not research findings. This specification proposes the following, with the table row's own `review_by` date taking precedence over the table-wide default.

| Data | Stale after | Basis |
|---|---|---|
| FX and gold | 24 hours (K4, replacing the prototype's 3 days); the cache already treats gold older than 6 h and FX older than 12 h as unavailable for display of a "live" value | prototype; `prices/freshness.ts` |
| Held global tariffs (fuel, electricity, metro, telecom, minimum wage) | the row's `review_by`, set from the cadence in the registry; never longer than 365 days | prototype default; cadence in registry |
| Tax and social insurance | 365 days, and flagged on 1 January | annual (S14, S15) |
| Policy rates and certificate rates | after the next MPC date; one approval after each scheduled central bank meeting, if kept for information | resets after each MPC (S04, S19); council 2 |
| Inflation range | the next monthly release; if only the annual figure is available, one approval a month | Council 2; the monthly IMF series is verified (O8 (a)); the owner still approves it as a feed |

A stale value is still shown, with "out of date: last checked [date]". It is never silently replaced and never hidden.

## 5. What is used, by level

| Topic | Level | Use in the first version | Why (research) |
|---|---|---|---|
| Exchange rates (mid-market), and bank buy and sell | Global | **Automatic, with guards** (section 4.2); other currencies added on the same feed | Documented free endpoint exists (S09); terms not yet read |
| Gold, local 21-karat price for the side the person pays | Global | **Automatic, with guards** | Aggregators publish; API terms and licence not read (S07, S08); local feed unverified (O8) |
| Inflation | Global | **A range** (low, base, high) for goal projections and one explanatory line; automatic if the monthly series is confirmed (O8), else the annual figure or one approval a month | CAPMAS page unreadable; council 2 |
| Policy rates, certificate rates | Global | Held for information. **No longer the yardstick** for "is this debt costly": the plan uses the user's own saving rate, else a verified liquid rate, else the term rate labelled as such (D27). One approval after each scheduled central bank meeting | No official feed read |
| Fuel, LPG, electricity bands, household gas, water, metro and city fares, home internet and telecom entry prices, income tax, social insurance, minimum wage | Global | **Held for later versions; not plan inputs** (D29). The user's own bills set the amounts. Kept as facts for "a price change is coming" notices | Press reports and secondary sources (S05, S10, S12, S13 to S18, S21); no feed |
| A typical range for food, transport and similar by city group and household size | Shared | Only to flag a figure that looks wrong and to show context; only when verified (section 10) | No verified range exists today; validation found none defensible |
| Rent, groceries and food, school fees, tutoring, healthcare, childcare, car running costs, BNPL terms, credit-card terms, and every bill | Personal | **Asked from the user, always** | No defensible source (see below) |
| Household survey shares | Shared | **Context only**, never a plan amount | Newest readable shares are 2013/14 |

Plain statements the product must keep:

- **There is no defensible live source for rent, groceries, school fees, tutoring or healthcare.** They are always asked. No "typical" amount is placed in a plan for them.
- The official CBE and CAPMAS sites refused automated fetch on 2026-12-01. No scheduled scrape of either is planned until a fetch route is tested from the production environment.
- The newest household-survey shares read are from 2013/14. The 2021/22 microdata is licensed for research only, with commercial use prohibited, so it can never be ingested.
- **Survey shares are never a plan amount.** At most they explain which categories households usually have, labelled "Survey average, 2013/14, context only".

## 6. Calculators: held for later versions; not plan inputs in the first

**Under D29 no calculator in this section ships in the first version.** The user's own bills set every amount. The table and rules below are kept, with the verified registry rows behind them, because a later version may use them (and because they show how an estimate would be labelled). Nothing here may place a figure in a plan until the owner lifts the hold, the reviewer is named (O4) and the open points about electricity and VAT are closed.

Where an official unit price exists and the user can give a quantity, a later version may compute an estimate from the unit price and label it. The estimate would be a starting point; the user's actual figure replaces it at once.

| Calculator | Inputs | Formula | Label the user sees |
|---|---|---|---|
| Metro | Number of stations on the usual trip, trips per day, working days a month | fare for the station tier (M09) x trips x working days | "Estimate: 15 EGP fare x 2 trips x 22 working days. Fares in force from 27 March 2026 (the 10 and 12 pound fares changed that day; 15 and 20 did not), read through a press report of the Ministry of Transport's decision." (The first draft credited the Ministry directly and dated the 15 pound fare to 27 March; the research shows the fare was read through Egyptian Streets and was unchanged.) |
| Fuel | Litres a month, fuel grade | price per litre (M05) x litres | "Estimate: 22.25 EGP per litre x 60 litres. Petrol 92 price set by the Fuel Pricing Committee, 10 March 2026, frozen to the end of December 2026." |
| Electricity | kWh a month, if the user knows it | cost of the kWh under the band table (M07) | "Estimate: 250 kWh at the household tariff announced 31 July 2026. Excludes any fixed service charge. Your bill is the real figure." |
| Home internet | Chosen package | price from the package list (M10), no arithmetic beyond selection | "Estimate: 330 EGP a month for the 200 GB package, before VAT. WE price list, 19 May 2026." |

Rules that apply to all four:

- A calculator is offered only when the user can supply the quantity. It is never run on a guessed quantity.
- The label always names the unit price, the quantity the user gave, the publisher and the date of the price.
- If the unit price is stale (section 4.4) the label says "price last checked [date]".
- The bill the user enters afterwards always wins, and the calculator's estimate is discarded, not averaged.

The electricity calculator needs a fact the research did not establish: whether each band's price applies only to the kWh inside that band, or to the whole consumption once a band is reached. The research also gives no fixed monthly service charge. The electricity calculator therefore ships only after that is confirmed (open point 2). Likewise the home internet price list is before VAT; whether the label should add 14% is open point 3.

## 7. Fallback ladder

When nothing reliable exists for an item, in this order:

1. **Ask for the actual amount** (a bill, a receipt, "about how much a month?"). Always first.
2. **In the first version there is no calculator step** (D29, section 6). A later version may offer a labelled estimate where a calculator applies, with the user's quantity.
3. **Show source and date** next to any estimate that exists: "Estimate, [publisher], [date]".
4. **Let the user correct it**, one tap, with the correction stored as "Your figure".
5. **Recalculate** the plan at once and show what moved.

A shared range (section 10) never fills a gap; it can only raise "this looks low for a household like yours" about a figure the user gave.

If no calculator applies, there is no estimate and no default amount. The item is shown as "needed" in the readiness checklist (engine spec section 8), and the plan says what is missing. The plan never pads the gap with a survey average or a fixed ratio (S4, S8).

## 8. Geography

The smallest model the research supports:

| Layer | Used for | Evidence |
|---|---|---|
| National | Fuel, electricity, gas, income tax, social insurance, minimum wage, WE home internet prices, CBE policy rates | Confirmed national (research Part 5) |
| City group, chosen by the user: Greater Cairo, Alexandria, other cities, rural | The few things that vary: metro and city transport (the metro exists only in Cairo and Alexandria; only Cairo Lines 1 to 3 fares were read), and any future table for rent, transport and school-fee ranges | The urban-rural gap is evidenced (HIECS 2013/14 urban about 25% above rural; unemployment urban 9.0% vs rural 3.7%) but no governorate-level price source was found |
| District | Rent only, once a rent source with stated terms is confirmed | One weak data point (El Marg) is not a source; no aggregator terms were assessed (U14) |

Until a rent source exists, there is no district layer. The user chooses the city group once; it is stored as a profile fact and read everywhere. A shared range (section 10) is keyed by city group and household size; the household size is the adult and child counts already held (document 04, domain A).

## 9. Multi-country design

| Per country (data) | Shared (code) |
|---|---|
| Registry rows (sources, topics, licence notes) | The engine and its policy file |
| Planning currency, currency list | The snapshot shape and builder |
| Held global tariff tables (fuel, electricity, transport, telecom, tax); not plan inputs in the first version (D29) | Money, conversion and rounding rules |
| Calculators (formula plus table reference), held for later | The registry, the feed guards and the approval workflow |
| Geography layers and city groups | The label wording rules |
| Holidays and seasonal calendar (separate document) | The staleness rules |

Adding a country means adding registry rows, held tables, shared ranges once verified, and a currency. No engine change. The research file lists the following equivalents, as names only, none opened or verified:

| Topic | UAE | Saudi Arabia |
|---|---|---|
| Statistics | Federal Competitiveness and Statistics Centre (FCSC); Dubai Statistics Center | General Authority for Statistics (GASTAT) |
| Central bank, rates | Central Bank of the UAE | Saudi Central Bank (SAMA) |
| Fuel | Ministry of Energy fuel price committee | Aramco retail fuel prices |
| Electricity and water | DEWA, ADDC/AADC, SEWA | Saudi Electricity Company; Ministry of Environment, Water and Agriculture |
| Telecom | TDRA | CST |
| Payments | Aani | mada, sarie |

Until each is read and verified, the UAE and Saudi registries start empty and every item there is ask-the-user only. The existing `benchmarks.ts` figures for AE and SA stay out of the new system (they have no recorded source, E-6).

## 10. Shared ranges shown to users (the second level)

A shared range is a typical range for a cost, by city group and household size. It exists for one job: to catch a figure that looks wrong ("this looks low for a household like yours; is that right?") and to show context. **It is never a plan amount** and never lowers, caps or replaces the user's figure (S8, D22). The validation found a stated food figure about a third of the lowest family figure a blind search could find, and the product flagged nothing (document 19 section 6); this level exists to close that gap without putting a table's number into a plan.

**Rule for showing a range at all.** A range is shown only when all of these hold:

1. **A verified source**: a registry row with status `verified`, read from an opened page (section 11's reading rule), with its publisher and link;
2. **A date**: the range is dated, and not stale (section 4.4);
3. its price type is not "survey-based" unless the screen is clearly labelled context;
4. the user's own figure is shown first, and the range is never used to lower, cap or replace it;
5. it applies to the user's city group and household size (section 8).

**The app's own anonymised totals.** Once the app has enough users in a group, the app's own anonymised totals may be used as a shared range, only when all of these also hold:

6. a **minimum group size** of 30 people in the same group (D34, a product choice the owner can change), below which no total is shown and nothing is computed;
7. **consent**: the totals use only content from users who have given the separate "product learning" consent (D10); they are aggregates, never a person's figure, and never shown as a target;
8. the same date and source labelling as an outside range ("From households using Buddget, [month]").

If any condition fails, nothing is shown. There is no fallback to a share-of-income ratio.

**The table starts empty (K7).** No verified range exists yet. The rule stands; until the first range passes the five conditions above, the app shows no shared range anywhere, and the intake check "this looks low for a household like yours" cannot appear. Document 16 says the same of the prototype.

**The six things every benchmark states:**

| Item | Example wording |
|---|---|
| What it measures | "Official tariff for household electricity, per kWh" |
| Why it applies to this user | "You said you live in a flat on the household tariff" |
| Scope | "Egypt, national" or "Greater Cairo" |
| Date | "Announced 31 July 2026" |
| Average, median, range or tariff | "Tariff" (or "Average", "Median", "Range" for statistics) |
| Limits | "Excludes any fixed service charge. Your own bill is the real figure." |

No benchmark is shown as a target, a score or a pass or fail. This retires the unversioned, unsourced `benchmarks.ts` values (E-6).

## 11. Operations

| Item | Specification |
|---|---|
| Reviewer | One named approver (the owner names one person; one approver is enough before launch and the approval is recorded). Until named, status stays "unassigned" and no held value is marked approved |
| Review frequency | Per the registry cadence: monthly (inflation range if no monthly feed); after each scheduled central bank meeting (policy and certificate rates, if kept); each January (tax, social insurance, minimum wage); on every announcement of a held tariff. About ten approvals a year (council 2) |
| **Approval only (D32)** | A slow global value changes **only by approval**. The approver sees: the old value, the new value, the quoted source and its link. There are **no unattended writes**, and no "two sources agree" auto-accept: Egyptian outlets republish one wire story, so agreement is not independence. A job may *propose* a change (it fetches and drafts the approval card); it may not write one |
| Admin screen | Lists every registry row with value, source link, effective date, `fetched_at`, `review_by`, status. The approver enters or accepts a proposed value, pastes the original source link, picks the effective date, and submits. Every change is kept as a new row, never an overwrite |
| Alerts | (a) a live feed fails a guard (disagreement, jump, frozen, too old; section 4.2), (b) a feed value is older than its maximum age, (c) a held table passes its `review_by` date, (d) a fuel freeze or announced change date arrives (for example the freeze to end December 2026), (e) a build of the snapshot fails, (f) actual inflation leaves the range. Alerts go to the admin portal's existing queue (the one that already receives missing-rate reports) and to the approver |
| Reading rule | A value is entered only from an opened page. A figure from memory or a search snippet is never entered |

Short risk list:

| Risk | Control |
|---|---|
| Licensing: aggregator terms (CC BY-NC-ND on one page; the others unread) may bar commercial use | Read terms before ingest; use aggregators for cross-check only until licensed (S06); prefer the authority's own page |
| Scraping: CBE and CAPMAS refuse automated fetch | No scheduled scrape; manual table; test the fetch route from production before any change |
| Stale data: announcement-driven tariffs change with no notice | `review_by` dates, stale labels, alerts, and the user's own figure as the authority |
| Secondary sources: figures read through news or a tax-advice site | Link the original release; replace when the original page is readable |
| Wrong value entered by hand | Old and new value and the source link shown at approval, history kept, plausibility checks on entry |
| A frozen feed that looks fresh | The frozen guard (section 4.2) |
| Currency confusion: mid-market shown as if a bank rate | Every converted plan names the rate type (section 2.2) |
| The user's own figure entered wrongly (moving rates and bills onto users shifts the risk to them; council 2 dissent) | Read-back cards, the schedule-word check (document 10), and the shared-range question "this looks low for a household like yours" |

## 12. Data model sketch

Four new tables, plus a relationship to the existing `asset_prices`. This is a sketch for review, not a migration. `shared_ranges` (below) is the only addition for the second level; the others hold the global level.

**`market_sources`** (one row per registry topic)

| Column | Type | Notes |
|---|---|---|
| `source_id` | text, primary key | for example `EG-FUEL-PETROL` |
| `country` | text, not null | ISO code |
| `topic`, `publisher`, `url` | text | |
| `price_type` | text, check in the five types plus `statistic` | |
| `geography` | text, check in `national`, `city_group`, `district` | |
| `unit` | text | |
| `update_cadence` | text | |
| `licence_note` | text | "not checked" allowed |
| `retrieval_method` | text, check in `scheduled_fetch`, `manual_table`, `ask_user`, `context_only` | |
| `reviewer` | uuid, nullable | |
| `status` | text, check in `verified`, `unverified` | |
| `review_by` | date | |

**`market_values`** (one row per value version; append-only)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid, primary key | |
| `source_id` | text, references `market_sources` | index |
| `key` | text | for example `petrol_92`, `band_201_350` |
| `value` | numeric, not null | |
| `unit` | text | |
| `effective_date` | date, nullable | null means "announced" |
| `fetched_at` | timestamptz | |
| `source_url` | text, not null | original page the value was read from |
| `entered_by`, `approved_by` | uuid | approval before use |
| `state` | text, check in `draft`, `approved`, `superseded` | |

Unique on (`source_id`, `key`, `effective_date`, `state` where `approved`). An unverified source has no `market_values` row, which enforces "no number".

**`market_snapshots`** (one row per snapshot)

| Column | Type | Notes |
|---|---|---|
| `id` | text, primary key | for example `EG-2026-12-01` |
| `country`, `base_currency` | text | |
| `built_at` | timestamptz | |
| `content` | jsonb | the snapshot shape in section 4.1, including `fx`, `gold`, `tables`, `max_age_days` |
| `content_hash` | text | |

Plans store `snapshot_id` as a foreign key to this table. Snapshots are immutable (no update path exists for a written row) and never deleted while a plan references them. One row is written per country per day, or on an approved change (D31).

**`shared_ranges`** (one row per range version; append-only)

| Column | Type | Notes |
|---|---|---|
| `id` | uuid, primary key | |
| `country`, `city_group`, `household_size` | text, text, integer | the key of the range |
| `topic` | text | for example `food_groceries` |
| `low`, `high` | numeric, not null | in the country's currency, per month |
| `source_id` | text, references `market_sources`, null for the app's own totals | a verified source |
| `kind` | text, check in `outside`, `app_totals` | |
| `group_size` | integer, null | for `app_totals`: the count behind the range; a row exists only at or above the policy minimum |
| `as_of` | date, not null | |
| `approved_by` | uuid | approval before use |

No row is shown to a user unless its source is verified and its date is not stale (section 10).

**Relation to `asset_prices`.** `asset_prices` (migration 0099, public read 0103) stays the server cache of live symbols (gold karats, FX rates, crypto, stocks) with its `source`, `confidence` and staleness windows. The snapshot builder reads from it for `fx` and `gold`; it does not copy it into `market_values`. `market_values` holds only maintained-table values that have no live feed. The dead `live_market_data` table (3 rows, no reader) should be removed when the migration is written, subject to the lead's approval.

**Row-level security.** All three tables: public read (the plan screen needs source and date), writes by `service_role` only. The admin screen writes through a server route that checks the admin session. No grants for `anon` beyond select. New functions get explicit grants per the project's function-lockdown rule.

**Expected size.** Tiny: about 40 registry rows per country, a few hundred value versions a year, one snapshot a day. Under 10,000 rows a year in total. No new heavy query; reads are by primary key.

## Open points, and how each was ruled

Rulings are in `18-review-and-rulings.md`, part 3, and `DECISIONS.md` D22 to D32.

| # | Point | Status |
|---|---|---|
| 1 | 24k purity | Ruled: purity is the karat over 24 against the quoted 24 karat price, so 24k is 1000 and 21k is 875 |
| 2 | Electricity calculator (do bands apply to the kWh inside each band, or to the whole bill; fixed charge) | Moot for the first version (D29, calculators held). To be read from the regulator before any later calculator |
| 3 | VAT on internet prices | Ruled: the label says "before VAT" until the VAT treatment is confirmed. Moot for the first version (D29) |
| 4 | Table maximum age | Ruled: each row's own review date governs; exchange rate and gold 24 hours (K4) |
| 5 | Reviewer role | Ruled: the owner names one person; one approver is enough before launch; the approval is recorded. Still to be named (DECISIONS O8) |
| 6 | Aggregator licensing | Ruled: the app keeps its current rate and gold providers; the aggregators found in research are cross-checks until their terms are read |
| 7 | Weak rows counted as verified | Ruled and applied: M06, M08, M17 and M18 are downgraded to unverified (section 3.2); the tally is corrected |
| 8 | Mid-market as default | Ruled: labelled mid-market until a bank buy and sell source is found (X02); once held, kept beside it (D30) |
| 9 | **New.** A monthly IMF inflation series | **Verified 2026-12-01** (`research/05-country-values.md`, section C; DECISIONS O8 (a)): readable by a job with no key; October 2026 at 12.70% year on year, matching the held value. The owner still approves it as a feed (D32). The lag is stated as about a month in DECISIONS and about three weeks in the research file (section 13 below) |
| 10 | **New.** A local 21-karat gold feed | **Closed on the owner's word** (DECISIONS O8 (b)): the app's own price table is the source; see section 13 |
| 11 | **New.** Policy values for the guard bands, the "material change" threshold and the minimum group size | Set: the guard bands by K4 (1.5%, 5%, six fetches, 24 hours); the minimum group size is 30 (D34); a material change is one of the user's own figures moving by at least 1% of the income the plan is built on, or a change of status (D35). The last two are product choices the owner can change; the prototype applies the same rule |

## 13. Added on 2026-12-01 and 2026-12-02: held rates, Egypt's gold, Saudi Arabia, open item O8

Sources: `research/05-country-values.md`, `research/06-saudi-verification.md`, `simulation/CHANGES.md` (Rounds 6, 7 and 9), DECISIONS D38 and O8. If one of them is newer than this section, it governs.

**Held exchange rates.** The two-source check (open.er-api.com and the fawazahmed0 currency API, with the ECB daily rates crossed through USD as a third where it publishes the currency; kept only when every available pair is within 1.5 percent) passed 142 currencies in the research file. After the prototype's guards, 141 rates are held (`data/held-rates.js`); 24 were refused: 10 that failed the two-source check (AFN, AOA, BWP, ILS, IRR, LBP, SDG, SSP, SYP, UGX), 1 with a single source (CLF) and 13 with no active ISO decimals. The plan currency may be any held currency. The 142 and the 141 are not reconciled in the sources (CONSISTENCY, pass 4).

**A currency that is not held.** It is never converted: money in it is left out of the plan and listed with the warning `no_conversion`; a plan currency with no held rate cannot be chosen, and the currency sheet names the currencies with no held rate. Display digits and minor units per currency are in `08`, section 14.1.

**Egypt's gold.** The source is the app's own price table (`asset_prices`: XAU_24K, XAU_21K, XAU_18K, EGP per gram), computed from the international spot price, a local market dollar rate and purity (O8 (b)). The prototype holds the 21 karat value with its date as a snapshot of it and derives 24 karat (6,640) and 18 karat (4,980) from the same base by purity, labelled derived. It is one price: no separate buy and sell price is held, so the plan cannot value gold for the side the person pays (A9) until a spread is held, and every gold record carries "Valued at one market price; a dealer's buying price is lower." The job runs once a day while a gold price counts as stale after six hours, so the price can be marked stale between runs. The published Banky price (21 karat buy 5,740, sell 5,790, 2026-12-01) is within 1.5 percent of the held value and is a cross-check only. The owner still approves any of it as a feed (D32).

**Saudi Arabia (D38).** The second check (`research/06-saudi-verification.md`) confirmed inflation (October 1.7, September 1.9, August 1.8 percent; low 1.7, base 1.8, high 1.9), the Friday and Saturday weekend, the 3.75 peg and the SAMA repo and reverse repo rates (4.50 and 4.00, announced 2026-09-17). The prototype's pack is approved for inflation and the weekend; the repo rates are held as information and never used as a saver rate. Saving rates (savings account, 12-month deposit) and local gold are not held (not verified), so a Saudi resident's plan uses the person's own numbers for those and says so. DECISIONS D38 still reads "may be shown as proposed, awaiting the owner's approval"; the prototype treats the pack as approved from the owner's instruction of 2026-12-01 conditional on the second check (CONSISTENCY, pass 4). UAE, Kuwait and the United States have no pack.

**O8, status.** (a) The IMF monthly consumer price series for Egypt is verified. (b) The gold source is closed on the owner's word. Still open: the person who approves slow values and the native Arabic financial writer.
