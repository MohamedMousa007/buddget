# 03 - Egypt market data: source registry and snapshot

Prepared 2026-12-01. STATUS: PARTIAL, two passes done. About half of the requested topics were fetched from an opened page today; the rest are marked `unverified` and carry no number. Nothing here was filled from memory. Registry rows U03, U05-U07, U11, U15, U16, U18, U19, U20, U22 were partly resolved in the second pass: read the Part 2 "Added in the second pass" table and the "Still not verified" paragraph, which override the Part 1b leads. Remaining gaps are listed at the end of the file.

Conventions
- `fetched = yes`: the page was opened with WebFetch on 2026-12-01 and the value read from it.
- `fetched = no`: only seen in a search-result snippet, or the page was blocked. No value is given in the snapshot; any lead is in the notes column and must be re-verified.
- Source type: OFF-REG official regulated tariff; PROV published provider price; MKT observed market price; SURV survey-based household estimate; STAT official statistic; NEWS reputable news reporting an official decision; AGG market aggregator.
- Official sites that refused automated fetch today: CBE (cbe.org.eg, "Request Rejected" on key-rates and exchange-rates pages), CAPMAS (page returned only the agency title), Cairo governorate metro page (connection refused), Ahram/Egypt Independent partial (Egypt Independent 403). So CBE and CAPMAS figures below come from NEWS reports of the official release. This is a finding in itself: do not plan a scheduled scrape of cbe.org.eg or capmas.gov.eg without testing from the production fetch environment.

## Part 1. Source registry

Opened-today sources first (IDs S01-S22), then topics not verified (U01-U40) with the intended primary source, URL where known, and what is still to check. Columns are condensed: "API / licence" gives what was seen on the page, else "not checked".

### 1a. Sources opened and read today

| ID | Topic | Source | URL | Measures | Type | Coverage | Latest value date | Frequency | API / licence | Reliability and limits | Consume as | Refresh |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S01 | Headline and core inflation | Arab News, citing CAPMAS (headline) and CBE (core), published 2026-11-10 | https://www.arabnews.com/business/egypts-annual-urban-inflation-eases-to-127-in-october-3010895 | Urban CPI annual and monthly; CBE core | NEWS of STAT | Egypt urban; no division detail | Oct 2026 (release 2026-11-09) | Monthly, about the 10th | No API seen; licence not checked | Secondary; CAPMAS page itself not readable today | Manual table reviewed monthly; link original CAPMAS release | Monthly |
| S02 | Inflation by group | Enterprise (enterpriseam.com), 2026-11-10 | https://enterpriseam.com/egypt/2026/11/10/egypts-urban-inflation-slowed-to-12-7-in-october-despite-non-food-momentum/ | Food and beverages, transport, housing and utilities, sub-items | NEWS of STAT | Urban | Oct 2026 | Monthly | None seen; paywall status not checked | Only 3 divisions reported; not the full 12-division CPI table | Manual; replace with CAPMAS table once readable | Monthly |
| S03 | Nationwide inflation | Arab Finance headline, CAPMAS cited | https://www.arabfinance.com/en/news/newdetails/egypt-annual-headline-inflation-in-october-2026 | Nationwide annual headline | NEWS of STAT | National | Oct 2026 | Monthly | None seen | Headline only, release date not shown | Manual | Monthly |
| S04 | Policy rates | Daily News Egypt, 2026-10-31, reporting MPC decision | https://www.dailynewsegypt.com/2026/10/31/cbe-rate-hike-aims-to-sustain-disinflation-ensure-2027-inflation-target-is-met/ | Overnight deposit and lending, main operation and discount rates; inflation target | NEWS of OFF | National | MPC 2026-10-29 | About 8 meetings per year | None seen | Decision date not printed in article (Arab News S01 gives 2026-10-29); next meeting date not found | Manual table, event-driven | After each MPC |
| S05 | Fuel | Ahram Online, 2026-10-15, Automatic Fuel Pricing Committee | https://english.ahram.org.eg/News/580080.aspx | Petrol 80/92/95, diesel, LPG 12.5 kg, freeze to end Dec 2026 | NEWS of OFF-REG | National | Prices set 2026-03-10; freeze announced 2026-10-15 | Committee quarterly or ad hoc | None seen | Article shows "from-to" ranges; the "to" values match S06 | Manual table, committee-driven | Check 1 Jan 2027 and monthly |
| S06 | Fuel (aggregator) | GlobalPetrolPrices.com | https://www.globalpetrolprices.com/Egypt/ | Retail petrol 95, diesel, kerosene; household electricity and gas per kWh | AGG | National | Fuel 2026-11-23; household energy 2026-03-01 | Weekly (fuel) | Page links an API/data-access page (globalpetrolprices.com/data_access.php, not read) and a CSV electricity download. Page states Creative Commons BY-NC-ND 3.0 (non-commercial, no derivatives) | Licence bars commercial reuse as shown; household energy price is stale (March) and a per-kWh average, not tariff bands | Cross-check only; do not ingest | Cross-check monthly |
| S07 | Gold | goldpricedata.com | https://www.goldpricedata.com/de/gold-rates/egypt | 24k/21k/18k per gram, gold pound | AGG | National | 2026-12-01 06:29 (zone not stated) | Intraday | Not checked | Single reference price; no dealer making charge or buy-sell spread | Scheduled fetch if licensed; else manual | Daily |
| S08 | Gold | goldpricez.com | https://goldpricez.com/eg/21k/gram | 24/22/21/18/14/10k per gram, bid and ask for 21k | AGG | National | 2026-12-01 10:11 Cairo | Intraday | Page links an API page (goldpricez.com/about/api, not read) and Terms of Service (not read); page says "informational purposes only" | Spread shown; does not list gold pound | Licensed API candidate; read terms first | Daily |
| S09 | FX | ExchangeRate-API open endpoint | https://open.er-api.com/v6/latest/USD | USD base cross rates | AGG | Global | 2026-12-01 00:02 UTC | Daily | Yes, documented free endpoint (docs https://www.exchangerate-api.com/docs/free); terms at https://www.exchangerate-api.com/terms (link seen, not read) | Mid-market daily rate, not CBE or bank buy/sell; attribution terms not read | Scheduled fetch after reading terms | Daily |
| S10 | Electricity tariff | Enterprise, 2026-08-02, citing Electricity Ministry statement of 2026-07-31 | https://enterpriseam.com/egypt/2026/08/02/household-electricity-tariffs-hiked-by-an-average-of-12/ | Seven residential bands, old and new EGP/kWh | NEWS of OFF-REG | National | Announced 2026-07-31; effective date not stated | Revised about 1-2 per year (April and August 2026) | None seen | Corroborated for top band by S11 (2.58 to 2.89) and bands 1 by Ahram 573852 (first band unchanged). Fixed monthly service charge not given | Manual table; confirm on EgyptERA / ministry site | On each announcement; review quarterly |
| S11 | Household utility bills | Masrawy, 2026-08-05 | https://www.masrawy.com/news/news_economy/details/2026/8/5/3028390 | Typical monthly electricity, water, gas, internet for a 4-person family at minimum-wage level; payroll deductions at 8,000 | NEWS (journalist estimate) | National | 2026-08-05 | Ad hoc | None | Derived estimate, method not shown; Arabic | Context only | n/a |
| S12 | Electricity subsidy shares | Ahram Online, 2026-08-01 | https://english.ahram.org.eg/News/573852.aspx | Consumer share of bill by kWh level; confirms band 1 unchanged, others +12% | NEWS of OFF | National | 2026-07-31 | Ad hoc | None | No per-kWh prices in article | Context | n/a |
| S13 | Minimum wage | The National, 2026-11-18 | https://thenationalnews.com/business/economy/2026/11/18/egypt-raises-minimum-wage-but-millions-of-workers-tell-a-different-story | Private minimum 8,500 from 1 Jan 2027 (was 7,000); informal share; private-sector coverage | NEWS of OFF | National | Decision 2026-11-15 | Annual-ish | None | Public minimum not stated in this article (see S11: 8,000) | Manual | Annual |
| S14 | Income tax brackets | PwC Worldwide Tax Summaries | https://taxsummaries.pwc.com/egypt/individual/taxes-on-personal-income | Resident income tax brackets, EGP 20,000 salary exemption | Secondary professional | National | Page reviewed 2026-08-17 | Annual | Not stated | Not the Tax Authority; confirm against Law 175/2023 text and ETA | Manual table, review annually | Annual (Jan) |
| S15 | Social insurance | PwC Worldwide Tax Summaries | https://taxsummaries.pwc.com/egypt/individual/other-taxes | Employee 11%, employer 18.75%, 2026 min 2,700 and max 16,700 insurable monthly wage | Secondary professional | National | Page reviewed 2026-08-17 | Annual (Jan) | Not stated | Confirm against NOSI | Manual | Annual (Jan) |
| S16 | Home internet | Al-Ain, 2026-05-19 | https://al-ain.com/article/landline-internet-package-prices-egypt-2026 | WE fixed internet packages by quota, ex-VAT | NEWS of PROV | National | 2026-05-19 | Per NTRA approval | None | Arabic; WE own page not fetched; operator-neutral speeds not given | Manual; verify on te.eg | Quarterly |

### 1b. Topics not verified today (no value given)

All rows: type, coverage and licence not checked. "Intended primary" is where the next pass should look first; URLs not opened are not guaranteed live.

| ID | Topic | Intended primary source | Lead from search snippet only (unverified) | Still to establish | Consume as (recommended) | Refresh |
|---|---|---|---|---|---|---|
| U01 | CPI by division, core detail | CAPMAS monthly press release (capmas.gov.eg); CBE inflation page | CAPMAS page unreadable by fetch | 12-division weights and monthly indices; API/dataset | Manual monthly | Monthly |
| U02 | Official FX buy/sell | CBE exchange-rate page (blocked); NBE, Banque Misr rate pages | CBE page returned "Request Rejected" | Official CBE rate and bank buy/sell | Scheduled fetch if reachable, else manual | Daily |
| U03 | Deposit, lending, CD rates at big public banks | NBE and Banque Misr product pages; CBE deposit/lending statistics | Aggregator Banky and press mention NBE 3-year fixed 17.75% and floating 20.5% (page "last checked 2 Nov 2026") | Current NBE/Banque Misr certificate rates after the 29 Oct hike | Manual table | After each MPC, monthly |
| U04 | Credit card and personal-loan rates | Bank tariff sheets (NBE, Banque Misr, CIB); CBE | none | Typical APR, fees | Manual, ask user for own card | Quarterly |
| U05 | CNG price | Ministry of Petroleum | Press said CNG rose to 13 EGP/m3 in March 2026 | Confirm CNG per m3 | Manual | With fuel committee |
| U06 | LPG cylinder 12.5 kg | Ministry of Petroleum | S05 shows 225 to 275 in a "from-to" listing; direction (old to new) not confirmed on the page | Confirm retail 12.5 kg price and 25 kg | Manual | With fuel committee |
| U07 | Residential natural gas bands | Ministry of Petroleum / distribution companies (Town Gas) | Press: household gas up to 30 m3 at 3 EGP/m3 after Nov 2024, top band about 5; no 2026 household change reported | Full band table and meter/connection fees | Manual; ask user for bill | Annual |
| U08 | Water and wastewater bands | Holding Company for Water and Wastewater; Official Gazette | Press lead: residential 0.65 to 3.15 EGP/m3 (from 0.45 to 2.15), undated, unconfirmed; S11 puts a typical family bill at about 145 EGP/month | Official bands and effective date | Manual; ask user for bill | Annual |
| U09 | Mobile bundles | Vodafone, Orange, e&, WE price pages; NTRA | Press: NTRA approved 9-15% rises on some packages, entry fixed plan 150 EGP (May 2026) | Current prepaid and postpaid plans | Manual table | Quarterly |
| U10 | Home internet, competitors | te.eg, Vodafone, Orange, e& pages | S16 only (WE) | Competitor prices, fibre vs ADSL | Manual | Quarterly |
| U11 | Cairo Metro fares | Ministry of Transport / NAT / cairo.gov.eg metro tickets page | Press: 10/12/15/20 EGP by stations from 2026-03-27 (page fetch failed) | Confirm tiers and monthly subscription prices | Manual | On announcement |
| U12 | Buses, microbus, ride-hailing | Governorate tariff decisions; Uber, Careem, inDrive apps | none | Typical fares per km, Cairo Transport Authority tariffs | Ask user; coarse manual table | Semi-annual |
| U13 | Food prices, basket | CAPMAS average retail prices; WFP Egypt market monitor; Ministry of Supply | none | Item-level average prices | Manual | Monthly |
| U14 | Rent (market and old-rent law) | Aggregators (Aqarmap, Property Finder); CAPMAS housing; Law 164/2025 text | S13 only: median rent in El Marg 3,500 EGP (single data point, no date) | District-level rent, old-rent law rules | Ask user; district table later | Quarterly |
| U15 | Education fees | Ministry of Education fee circulars; school fee lists; tutoring spend in HIECS | none | Public fees, private/international ranges | Ask user | Annual (Aug) |
| U16 | Childcare | Nursery operators; Ministry of Social Solidarity | none | Typical nursery monthly fees | Ask user | Annual |
| U17 | Healthcare out-of-pocket, medicine | HIECS health share; Egyptian Drug Authority price lists; Universal Health Insurance | none | OOP share; pricing | Ask user | Annual |
| U18 | Car costs | Traffic Dept licence fees; FRA/insurers compulsory insurance; dealers | none | Licence renewal, compulsory insurance, comprehensive rate | Ask user | Annual |
| U19 | Takaful and Karama, other transfers | Ministry of Social Solidarity | none | Monthly amounts, eligibility | Manual | Annual |
| U20 | InstaPay, Meeza, wallets limits and fees | CBE payment rules; InstaPay; wallet provider fee pages | none | Limits per transaction/day/month; fees | Manual | Semi-annual |
| U21 | BNPL (valU, Sympl, Souhoola, Contact) | Provider sites; FRA | none | Rates, admin fees | Ask user (actual contract) | Semi-annual |
| U22 | Money-market funds, T-bills for individuals | FRA; CBE auction results; bank MMF factsheets | Press snippets mention 91-day and 364-day EGP yields of undated vintage; none usable | Latest auction yields; individual access route | Manual | Per auction |
| U23 | Zakat nisab | Dar al-Ifta (dar-alifta.org); Ministry of Awqaf | Snippet: Dar al-Ifta uses 21k gold, nisab 85 g pure gold. Not opened | Official EGP nisab; Dar al-Ifta publishes yearly | Compute from live gold price once rule confirmed | Daily (gold-linked) |
| U24 | Household budget structure | CAPMAS HIECS reports | not opened | See Part 3 | n/a | n/a |

Next-pass priority order: U02, U01, U03, U11, U07, U08, U15, U18, U20, U21, U22, then Parts 3 to 5 sources.

## Part 2. Snapshot of values fetched today

Only rows with `fetched = yes`. Unit is EGP unless stated. All with source id from Part 1.

| Topic | Item | Value | Unit | Effective / as-of | Source | Type | Fetched |
|---|---|---|---|---|---|---|---|
| Inflation | Urban headline, annual | 12.7% (Sep 13.9%) | % y/y | Oct 2026, released 2026-11-09 | S01, S02 | STAT via NEWS | yes |
| Inflation | Urban headline, monthly | 0.7% (Sep 1.3%) | % m/m | Oct 2026 | S01, S02 | STAT via NEWS | yes |
| Inflation | Core, annual (CBE) | 13.1% (Sep 14.1%) | % y/y | Oct 2026 | S01 | STAT via NEWS | yes |
| Inflation | Nationwide headline, annual | 12.0% (Sep 12.8%, per search summary only) | % y/y | Oct 2026 | S03 | STAT via NEWS | yes (12.0 only) |
| Inflation | Food and beverages, annual (urban) | 7.1% | % y/y | Oct 2026 | S02 | STAT via NEWS | yes |
| Inflation | Transport, annual (urban) | 25.8% | % y/y | Oct 2026 | S02, S13 | STAT via NEWS | yes |
| Inflation | Housing and utilities, annual (urban) | 24.5% (Sep 35.2%) | % y/y | Oct 2026 | S02, S13 | STAT via NEWS | yes |
| Inflation | CBE target | 7% plus or minus 2 pp, on average in Q4 2027 | % | MPC 2026-10-29 | S01, S04 | OFF via NEWS | yes |
| Policy rates | Overnight deposit | 20.0 | % | 2026-10-29 | S04, S01 | OFF via NEWS | yes |
| Policy rates | Overnight lending | 21.0 | % | 2026-10-29 | S04, S01 | OFF via NEWS | yes |
| Policy rates | Main operation and discount | 20.5 each | % | 2026-10-29 | S04 | OFF via NEWS | yes |
| FX (mid, aggregator) | USD per EGP | 54.407195 EGP per USD | EGP/USD | 2026-12-01 00:02 UTC | S09 | AGG | yes |
| FX (derived from S09 cross rates) | EUR | 59.25 | EGP/EUR | same | S09 | derived | yes |
| FX (derived) | SAR | 14.51 | EGP/SAR | same | S09 | derived | yes |
| FX (derived) | AED | 14.81 | EGP/AED | same | S09 | derived | yes |
| FX (derived) | GBP | 70.96 | EGP/GBP | same | S09 | derived | yes |
| Gold | 24k | 6,360.42 (S07); 6,370.62 (S08) | EGP/g | 2026-12-01 | S07, S08 | AGG | yes |
| Gold | 21k | 5,565.36 (S07); 5,574.29 (S08; bid 5,518.55, ask 5,630.03) | EGP/g | 2026-12-01 | S07, S08 | AGG | yes |
| Gold | 18k | 4,770.31 (S07); 4,777.97 (S08) | EGP/g | 2026-12-01 | S07, S08 | AGG | yes |
| Gold | Gold pound (8 g, 21k) | 44,522.91 (S07 only) | EGP/coin | 2026-12-01 | S07 | AGG | yes |
| Fuel | Petrol 80 | 20.75 | EGP/L | in force since 2026-03-10; freeze to end Dec 2026 | S05 | OFF-REG via NEWS | yes |
| Fuel | Petrol 92 | 22.25 | EGP/L | same | S05 | OFF-REG via NEWS | yes |
| Fuel | Petrol 95 | 24.00 (also S06 on 2026-11-23) | EGP/L | same | S05, S06 | OFF-REG via NEWS | yes |
| Fuel | Diesel | 20.50 (also S06 on 2026-11-23) | EGP/L | same | S05, S06 | OFF-REG via NEWS | yes |
| Fuel | LPG 12.5 kg cylinder | 275 (listed as "225 to 275"; treated as old to new, direction not confirmed) | EGP | same | S05 | OFF-REG via NEWS | yes, low confidence |
| Electricity | Band 0-50 kWh | 0.68 | EGP/kWh | announced 2026-07-31, effective date not stated | S10 | OFF-REG via NEWS | yes |
| Electricity | 51-100 kWh | 0.87 (was 0.78) | EGP/kWh | same | S10 | same | yes |
| Electricity | 101-200 kWh | 1.06 (was 0.95) | EGP/kWh | same | S10 | same | yes |
| Electricity | 201-350 kWh | 1.74 (was 1.55) | EGP/kWh | same | S10 | same | yes |
| Electricity | 351-650 kWh | 2.18 (was 1.95) | EGP/kWh | same | S10 | same | yes |
| Electricity | 651-1,000 kWh | 2.35 (was 2.10) | EGP/kWh | same | S10 | same | yes |
| Electricity | Above 1,000 kWh | 2.89 (was 2.58; confirmed by S11) | EGP/kWh | same | S10, S11 | same | yes |
| Utilities (estimate) | Typical monthly bills, 4-person family, minimum-wage basis: electricity 380, water and sanitation 145, gas 232, lowest fixed internet 297; total about 1,060; summer above 1,600 | as listed | EGP/month | 2026-08-05 | S11 | journalist estimate | yes |
| Home internet | WE fixed, ex-VAT 14%: 50 GB 150; 150 GB 260; 200 GB 330; 250 GB 395; 300 GB 460; 400 GB 580; 500 GB 660; 750 GB 925; 1,500 GB 1,650 | as listed | EGP/month | 2026-05-19 | S16 | PROV via NEWS | yes |
| Wages | Public sector minimum | 8,000 | EGP/month | from July 2026 | S11 (also referenced in S13 context) | OFF via NEWS | yes |
| Wages | Private sector minimum | 8,500 from 2027-01-01; 7,000 until then | EGP/month | decision 2026-11-15 | S13 | OFF via NEWS | yes |
| Tax | Annual income tax brackets (EGP): 0-40,000 at 0%; 40,000-55,000 at 10%; 55,000-70,000 at 15%; 70,000-200,000 at 20%; 200,000-400,000 at 22.5%; 400,000-1,200,000 at 25%; above 1,200,000 at 27.5%. Salary exemption 20,000 per year (how it combines with the 0% band is not explained on the page; do not apply it without checking the Tax Authority) | as listed | % | reviewed 2026-08-17 | S14 | secondary | yes |
| Social insurance | Employee 11%; employer 18.75%; insurable wage min 2,700 and max 16,700 per month | as listed | % / EGP | 2026 | S15 | secondary | yes |
| Payroll check | At 8,000 gross: insurance 880 and tax 260 deducted, net 6,860 (consistent with 11% of 8,000 = 880) | as listed | EGP/month | 2026-08-05 | S11 | NEWS | yes |
| Rent | Median rent El Marg district (Cairo): 3,500. Single point, no date, no unit stated beyond month; not a market level | 3,500 | EGP | not stated | S13 | NEWS | yes, weak |
| Labour | Informal share of jobs: above 60% (ILO estimate cited) | >60 | % jobs | 2026 | S13 | STAT via NEWS | yes |
| Labour | Private sector employs 26.5 million, 82.8% of employment | as listed | persons | 2026 | S13 | STAT via NEWS | yes |

Added in the second pass (all opened 2026-12-01; new source ids S17-S27 are listed in the "Second-pass sources" table below)

| Topic | Item | Value | Unit | Effective / as-of | Source | Type | Fetched |
|---|---|---|---|---|---|---|---|
| Metro | Cairo Metro Lines 1-3 single ride: up to 9 stations 10; up to 16 stations 12; up to 23 stations 15; 24 to 39 stations 20 | as listed | EGP | effective 2026-03-27 (Ministry of Transport announcement 2026-03-26) | S17 | OFF-REG via NEWS | yes |
| Metro | Student subscription (Cairo Governorate) | not read: page connection failed; search snippet only | | | | | no |
| Natural gas | Household piped gas: up to 30 m3 at 3.00; 31-60 m3 at 4.00; above 60 m3 at 5.00 | as listed | EGP/m3 | effective Nov 2024 (decision Sept 2024). No 2026 change to household bands was found in fetched or searched material, but no 2026 confirmation either | S18 | OFF-REG via NEWS | yes, STALE (13 months), flag `check` |
| Deposits | NBE "Triple Platinum" fixed 3-year: 18.75% monthly payout (compounded monthly), 18.85% quarterly; minimum 1,000 | as listed | % p.a. | Banky listing last checked 2026-11-19 | S19 | AGG | yes |
| Deposits | June 2026 rates, before the 29 Oct hike: NBE Platinum 17.75% fixed 3y; NBE variable 19.5% (deposit rate + 0.50%, min 17%); Banque Misr Al Qimma 17.75%; SAIB Prime Variable 19% daily and 19.5% monthly | as listed | % p.a. | 2026-06-24 | S20 | NEWS of PROV | yes, STALE vs the hike |
| Mobile and fixed internet policy | NTRA approval: entry fixed plan from 150 (replaces 210); new entry mobile data package 5 (replaces about 13); other fixed and mobile services up 9-15% incl. taxes; calls, prepaid cards and wallet services unchanged | as listed | EGP | article 2026-05-06; effective dates not stated | S21 | OFF via NEWS | yes |
| Vehicle licensing | Private car licence cut by 400-600 on issue and renewal; private driving licence cut by up to 500; motorcycle licence 700 and 750 cut to 500; single-window trial from 2026-10-01. New absolute fee levels not read | as listed | EGP | 2026-09-30 | S22 | OFF via NEWS | yes (cuts only) |
| Private school fees | Increase caps: international schools 7% to 15% (Minister's statement; binding decision still expected); private schools ceiling expected 10-35%; many schools told parents 30-40%. 2025/26 baseline caps (from search summary, not opened): 6% for fees at 40,000 and above, up to 25% below 6,000 | as listed | % | article 2026-07-20 | S23 | NEWS | yes (for the first three) |
| School cost | Annual cost per student, public schools about 20,000; private 15,000 to 25,000 "depending on the model" (basis not stated; treat as indicative only) | as listed | EGP/year | 2026-07-20 | S23 | NEWS | yes, weak |
| Social transfers | Takaful and Karama: average support per family 900 within a range of 700 to 4,000 (period not stated in article); 4.7 million families in 2025; budget 54 bn | as listed | EGP | 2025-12-21 | S24 | NEWS | yes, period unconfirmed |
| Old-rent law | Law 164 of 2025 (law number varies between outlets): per search summary 7-year transition, 15% annual increases, area minimums. Egypt Independent page returned 403, so NOT verified | | | | | | no |
| Poverty | National poverty rate 29.7% in 2019 (World Bank brief Oct 2024); urban 12.1%, rural 21.5%; $3.65 line 17.6%; Gini 31.9 | as listed | % | 2019 (HIECS 2019/20 half-year) | S25 | STAT via WB | yes |
| Poverty (multidimensional) | 21% in 2022; rural 28%, urban 12% (HIECS 2021/22) | as listed | % | 2022 | S26 | STAT | yes |
| Household spending shares, old | HIECS 2013/14 (reported 2016): food and beverages 34.4%; household 17.5%; health 10%; transport 6.3%; clothing 5.6%; education 4.8%; smoking 4.7%; furniture 4.1%; restaurants and hotels 4%; communications 2.5%; culture 2.1%. Average spending 36,700, income 44,200 per year; urban 42,400, rural 31,800 | as listed | % / EGP per year | survey 2013/14, published 2016-07-26 | S27 | STAT via NEWS | yes, 12 years old |

Still not verified after both passes (no value given): official FX buy/sell, credit-card and personal-loan rates, CNG price (search summary only: 13 per m3 from March 2026), water bands (the only retrievable lead is a July 2025 Ahram Weekly note of about 0.65 EGP/m3 for the first 10 m3; not opened), mobile bundles by operator (Vodafone page returned empty; Orange not opened), competitor home internet, public buses and microbus, ride-hailing, CAPMAS food prices, market rent by district, old-rent law details, childcare, healthcare and medicine, comprehensive car insurance, compulsory insurance absolute fee, wallet limits and fees, BNPL rates, T-bill yields (all search results were undated or pre-2026), money-market funds, zakat nisab.

Second-pass sources

| ID | Source | URL | Date / note |
|---|---|---|---|
| S17 | Egyptian Streets, metro and train fares | https://egyptianstreets.com/2026/03/27/egypt-raises-train-and-metro-ticket-prices-starting-today/ | 2026-03-27; cites Ministry of Transport |
| S18 | Enterprise, household gas prices | https://enterpriseam.com/egypt/2024/11/04/egypt-hikes-household-gas-prices/ | 2024-11-04 |
| S19 | Banky (aggregator), NBE certificate | https://www.bankygate.com/en/products/cds/6 | last checked 2026-11-19 |
| S20 | Ahram Online, savings products | https://english.ahram.org.eg/News/571548.aspx | 2026-06-24 |
| S21 | Ahram Online, NTRA prices | https://english.ahram.org.eg/News/567428.aspx | 2026-05-06 |
| S22 | Ahram Online, licensing fees cut | https://english.ahram.org.eg/News/577883.aspx | 2026-09-30 |
| S23 | Enterprise, tuition season | https://enterpriseam.com/egypt/blackboards/egypts-tuition-season-is-the-real-measure-of-the-ministrys-fee-crackdown/ | 2026-07-20 |
| S24 | Ahram Online, Takaful and Karama | https://english.ahram.org.eg/News/559063.aspx | 2025-12-21 |
| S25 | World Bank Poverty and Equity Brief, Egypt | http://documents1.worldbank.org/curated/en/099727401032528886/txt/IDU-aa28e9ce-a1bd-4eaf-bd43-569e06a84fec.txt | Oct 2024 |
| S26 | OPHI, Egypt MPI | https://ophi.org.uk/news/new-report-explores-multidimensional-poverty-egypt | 2024 |
| S27 | Ahram Online, HIECS spending | https://english.ahram.org.eg/News/235113.aspx | 2016-07-26 |
| S28 | ERF Data Portal, HIECS 2021/22 | https://www.erfdataportal.com/index.php/catalog/309 | licensed research data; commercial use prohibited |

Observations from fetched data
- The two gold aggregators agree within about 0.2% today. An older undated Zawya report on the same pages showed 21k at 6,660 to 6,726 and a 29 Oct 2026 press quote of about 6,400. Today's fetched 21k is about 5,570. Ahram (S30) gives a path for 21k: about 5,840 at the start of 2026, record 7,475 on 2026-02-28, about 6,100 in June, about 6,325 at end-August. So 5,570 today is below the start-of-year level, a roughly 12% fall from end-August; two aggregators agree, but gold is volatile enough that the app must show the date and never cache it beyond a day.
- CBE's stated reason for the fuel and tariff freeze context: S05 says prices are frozen to end-Dec 2026. A 1 Jan 2027 committee decision is the next fuel event.
- Electricity: band prices are NEWS-reported, effective date unknown. The app must label them "announced 2026-07-31".

## Part 3. Household spending structure (HIECS)

PARTLY VERIFIED. CAPMAS pages (including its catalogue, censusinfo.capmas.gov.eg) could not be fetched today, so no current-year CAPMAS table was read.

Surveys found and what each yields
| Survey | Fieldwork | What was read | Source |
|---|---|---|---|
| HIECS 2013/14 | 2013-14 | Full category shares, average spending 36,700 and income 44,200 per year, urban 42,400 vs rural 31,800, top decile 25% of spending and bottom decile 4% (see Part 2 table) | S27 |
| HIECS 2017/18 | Oct 2017 - Sep 2018 | Mentioned only | S25 |
| HIECS 2019/20 | cut short by COVID after the first half-year | Poverty 29.7% (2019), urban 12.1% and rural 21.5% (these two as printed in the brief; the brief's own labels are for the $3.65 line group tables, so treat the urban-rural split with care) | S25 |
| HIECS 2021/22 | 1 Oct 2021 - 30 Sep 2022, about 27,000 households (46% urban, 54% rural) | Metadata and access only. Harmonized ERF data is licensed for research; commercial use is prohibited, so the app cannot ingest microdata | S28 |
| Multidimensional poverty (HIECS 2021/22) | same | 21% of population in 2022; rural 28%, urban 12% | S26 |

Latest survey year found: HIECS 2021/22 (fieldwork), but its spending shares were not opened. The latest shares actually read are from 2013/14. The latest official poverty rate read is 29.7% for 2019, and the World Bank brief says poverty was estimated to have risen in 2023 and that food accounted for over 44% of spending in the bottom quintile; food inflation was 54.7% in FY24 (S25).

Not obtained: governorate-level spending, household-size averages, decile tables beyond 2013/14, poverty-line EGP values (the national line is household-specific, so no single value exists per S25), Global Findex Egypt indicators. Findex: search found a World Bank Arab World note placing Egypt near 45% account ownership (2024 data) but the PDF could not be read, so the figure is unverified and no saving, family-borrowing or emergency-fund indicators were obtained.

Age and inflation: the shares read are 12 years old, the newest fieldwork is 4 years old. The pound was about 15.7 per dollar until March 2022 and is about 54 now (S13), and cumulative price rises since the 2013/14 survey are large (not quantified from a fetched index); relative prices changed too (food and beverages 7.1% annual versus transport 25.8% and housing and utilities 24.5% in the latest 12 months, S02).

What can be said from sources actually opened today:
- S11 (Masrawy): utilities for a minimum-wage family are estimated at 15.5% of the minimum wage in normal months and 22-25% in summer.
- S13 (The National): about 18% cumulative nationwide price rise since March 2025; urban inflation peaked at 38% in September 2023; the pound moved from about 15.7 per dollar before March 2022 to about 54 now, so any HIECS older than 2022 predates a more than threefold devaluation in nominal terms.

Recommendation for the engine (provisional, pending the real survey): use HIECS only for shares and for the structure of what households spend on (which categories exist, rough ordering), never for EGP levels; use current prices from Part 2 for levels; where a user has not entered an item, show a sourced range rather than a survey-implied amount. Inflation since the survey year has not been uniform across categories (food 7.1% versus transport 25.8% and housing and utilities 24.5% in the latest 12 months, S02), so a shares-only approach also drifts. Real-terms updating by CPI division is the better approach once division indices are obtained (U01). Revisit after the next pass fetches the HIECS year.

## Part 4. Household financial practice

PARTLY VERIFIED. Evidence opened on 2026-12-01 is listed first; the requirements table below it is design guidance (hypothesis H5 in DECISIONS.md) and states prevalence only where the evidence table does.

Evidence (all opened today; ids continue the registry)

| Practice | Finding | Source | Date | Quality |
|---|---|---|---|---|
| Gam'eya | Members pay a fixed amount each month; one member collects the pot in agreed order; organiser usually takes first payout; double-share members get one early and one late payout; traditional groups typically 10 to 20 people (family, friends, coworkers), no interest or fee, no legal guarantee. Digital apps named: Money Fellows, Tahweesha, ElGameya; they may charge interest on larger cycles, smaller early payouts and subscription fees tied to duration, and need legal contracts. Prevalence: "43% of Egyptians join ROSCAs" attributed to a 2018 American University in Cairo study; the AUC study itself was not found | S29 Egyptian Streets, https://egyptianstreets.com/2025/11/23/el-gameya-remains-a-financial-lifeline-for-many-egyptians/ | 2025-11-23 | Press; prevalence second-hand |
| Gam'eya (academic) | A 2021 book chapter, "RoSCAs in Africa: The Case of Egypt" (Rabie), and a working paper find participation popular regardless of income and that access to formal banking lowers the likelihood of joining; neither gives a national prevalence | search results only, not opened | 2021 | not verified |
| Gold as savings | 21k gold per gram: about 5,840 at start of 2026, record 7,475 on 2026-02-28, about 6,100 in June, about 6,325 end of August; experts call 2026 a correction; certificates and T-bills offer income, gold does not | S30 Ahram Online, https://english.ahram.org.eg/News/575886.aspx | 2026-09-03 | Press with expert quotes |
| CDs as saving default | Banks expanded certificate products with rates in the 17-19% range pre-hike (S20), NBE fixed 3-year 18.75% on 2026-11-19 (S19). "Default product" claim itself is not sourced | S19, S20 | 2026 | partial |
| Instalments and BNPL | Non-bank consumer finance (includes BNPL) reached 10.7 million customers and EGP 87.2 bn in Jan-Nov 2025 (3.7 million customers and EGP 55 bn in the same period of 2024); 2025 full year EGP 96.3 bn and more than 10.8 million customers per FRA. Categories (Jan-Nov 2025): electronics 19.6%, cars 17.7%, home appliances 15.7%, consumer goods via finance cards 13.8%, mobile phones 5.3%, food and household 3.4%, clothing 3.0%. Credit lines up to 250,000 reported for people earning 6,000-8,000 a month. CBE (from April 2026) bars banks from lending to unregistered non-bank lenders; FRA tightened compliance (deadline 25 Aug). No rate or fee cap and no typical APR stated | S31 https://launchbaseafrica.com/2026/01/15/why-egypts-10m-instalment-customers-have-become-africas-most-fought-over-fintech-asset/ ; S32 https://enterpriseam.com/egypt/2026/07/14/why-the-cbe-and-fra-are-moving-against-egypts-bnpl-boom/ | 2026-01-15; 2026-07-14 | FRA data via press |
| Financial inclusion and payments | CBE: 79% inclusion at end-June 2026 (77.6% at end-2025); 56.4 million active accounts among 71.4 million people aged 15 and over (banks, Egypt Post, wallets, prepaid cards). Cash share of payments: not found | S33 https://english.ahram.org.eg/News/574144.aspx | 2026-08-06 | CBE via press |
| Remittances | FY2025/26 about 47.3 bn USD, up 29.6% from about 36.5 bn; June 2026 about 4.2 bn | S34 https://www.zawya.com/en/economy/north-africa/egypts-remittances-hit-record-47.3bln-in-fy202526-cbe-462932 | Aug 2026 (page undated) | CBE via press |
| Employment structure | 33.6 million employed (Q3 2026); 71.1% cash wage earners, 18.2% own account, 4.7% employers, 6% unpaid family workers; unemployment 6.0%, women 14.9%; participation men 73.9%, women 21.7%. Informal share above 60% (ILO, via S13) | S35 https://english.ahram.org.eg/News/582811.aspx | 2026-11-18 | CAPMAS via press |
| Private tutoring | Estimates 42% to 60% of secondary students tutored (undated academic estimates, cited); group session 200-300 and one-to-one 100-500 per session in 2026; online packages 540-1,400 per month; no per-child monthly total or budget share given | S36 https://egyptianstreets.com/2026/04/09/why-private-tutoring-rules-egypts-education/ | 2026-04-09 | Press; student accounts |
| Seasonal peaks | A "food spending rises about 20% in Ramadan" figure appears only as one accountant's estimate (search result, not opened); a Visa "50% more in Ramadan" survey was found undated. Not usable. Government pays extra support before Ramadan and Eid al-Fitr (search snippet, amounts conflicting) | not verified | | |
| Household allowance (masroof), family support to parents, riba attitudes, zakat and sadaqah behaviour, wedding spending | No source opened | | | not verified |

Below: what a planning app must record and must not assume. Each is a design requirement; none states a prevalence number beyond the evidence table.

| Practice | Record | Do not assume |
|---|---|---|
| Gam'eya (rotating savings group) | Contribution amount and frequency, number of members, user's turn position and payout date, who organises it, whether a digital app is used | That it is a debt or an investment; that payout equals contributions; that all members are in the same currency |
| Household allowance (masroof) | Who receives, who gives, amount and frequency, whether it covers fixed bills | That one person's income is the household budget; that spending is pooled |
| Support to parents and relatives | Recipient, amount, frequency, obligation vs voluntary | That it is discretionary; that it is constant |
| Gold as savings | Grams, karat, form (jewellery, pound, bar), purchase date and price, making charge paid | That it is an emergency fund; that value equals live spot price (spread and making charge) |
| Certificates of deposit | Bank, principal, rate, payout frequency, maturity, early-redemption terms | That interest is acceptable to the user; that rates are fixed |
| Interest attitudes (riba) | A per-user preference flag, not an app-wide default | That every user wants interest-bearing products suggested |
| Instalments and BNPL | Provider, outstanding, instalment, remaining count, fees | A standard rate; the user's contract is the truth |
| Cash | Cash on hand as an account | That money is in a bank |
| Remittances | Sender, amount, frequency, currency | Stability of FX or amount |
| Seasonal peaks | Month-level one-off events: Ramadan, the two Eids, school start, summer, weddings | That each month is equal; fixed Gregorian dates (the Hijri calendar shifts about 11 days a year) |
| Zakat and sadaqah | Nisab basis, due date, amount, recipients | Which school or calculation the user follows; use the user's own date |
| Irregular income | Pay dates per source, variance, informal flag | A fixed monthly salary (the S13 figure of more than 60% informal jobs argues against it) |
| Private tutoring | Per child, per subject, monthly amount | That school fees cover education |

## Part 5. Geography

Partially evidenced.

- National (confirmed national today): fuel prices (S05), electricity bands (S10), income tax and social insurance (S14, S15), minimum wage (S13), home-internet packages as published by WE (S16), CBE policy rates (S04).
- Varying by place (not evidenced today except for one weak data point): rent (S13 gives one district median, El Marg 3,500, single point), public transport (metro exists only in Cairo and Alexandria; fares unverified), school fees, microbus tariffs, food prices, water and gas tariffs likely uniform nationally but distribution coverage differs (not verified).
- Evidence of an urban-rural gap from opened sources: HIECS 2013/14 urban household spending about 25% above rural (42,400 vs 31,800 per year, S27); multidimensional poverty rural 28% vs urban 12% (S26); unemployment urban 9.0% vs rural 3.7% in Q3 2026 (S35). Governorate-level spending, rent and prices: no source found.
- Cairo Metro fares are a Cairo-only item (Lines 1-3, S17); no equivalent was fetched for Alexandria or other cities.
- Recommended minimum model, pending data: national for tariffs, plus a user-selected "city group" (Greater Cairo, Alexandria, other cities, rural) used only for rent, transport and school fee ranges. Do not add district granularity until a rent source is confirmed (U14). A per-district rent table needs a market aggregator with stated terms; none was assessed today.

## Part 6. Feasibility of live or refreshed data

| Topic | Feed status | Evidence today |
|---|---|---|
| FX mid rates | Machine-readable feed exists (ExchangeRate-API open endpoint, documented free tier) | S09 returned JSON with timestamp today; terms not read; mid rate, not CBE or bank buy/sell |
| Gold | Aggregators publish; goldpricez links an API page | S07, S08; API terms and pricing not read; I did not find or open a pricing page |
| Fuel, electricity, tariffs | No feed found; maintained manual table | Prices only reached through press reports (S05, S10); announcement-driven |
| CPI, policy rates | No machine feed confirmed. CBE and CAPMAS pages blocked today | Maintained manual table, monthly |
| Bank certificate rates | Aggregator pages (Banky) list current rates with a "last checked" date; no official feed seen; rates reset after each MPC decision | S19 is a human page; a licensed aggregator feed was not assessed |
| T-bills | CBE publishes auction results; no 2026 results page could be opened; only undated press found | Maintained manual table |
| Wallet and InstaPay limits | Search results show EGP 70,000 per transaction, 120,000 daily and 400,000 monthly for InstaPay with a fee of 0.1% (min and max disagree) from 2025 sources; Egypt Independent pages returned 403 and nothing was opened, so unverified | Ask CBE page; manual table |
| BNPL | Rates not stated in any opened source (S31, S32); the user's contract is the truth | Ask the user |
| CAPMAS / HIECS microdata | ERF harmonized HIECS 2021/22 is licensed for research only and commercial use is prohibited (S28) | Not usable as a feed |
| Zakat nisab | Dar al-Ifta page not opened | Derive from gold price once the rule is confirmed |
| Rent, school fees, tutoring, bills | Ask the user | No authoritative feed seen |

I did not find a documented gold API with commercial terms and did not open a pricing page for one. No national fuel or tariff API was found.

## Part 7. Other markets (names only, no values, not opened today)

Sourced from general knowledge, not fetched. Treat as leads for the registry design, to verify before use.

| Topic | UAE | Saudi Arabia |
|---|---|---|
| Statistics | Federal Competitiveness and Statistics Centre (FCSC); Dubai Statistics Center | General Authority for Statistics (GASTAT) |
| Central bank, rates | Central Bank of the UAE | Saudi Central Bank (SAMA) |
| Fuel | Ministry of Energy fuel price committee | Aramco retail fuel prices |
| Electricity and water | DEWA, ADDC/AADC, SEWA | Saudi Electricity Company; Ministry of Environment, Water and Agriculture |
| Telecom | TDRA | CST (Communications, Space and Technology Commission) |
| Payments | Aani (instant payments) | mada, sarie |

## Gaps to close in the follow-up pass

1. Read the real CAPMAS and CBE pages or find a fetch route that is not blocked; get 12-division CPI, official FX, key rates directly.
2. HIECS latest year report and a World Bank/ERF household-budget analysis; Findex Egypt indicators (Part 3).
3. Gas bands, water bands, CNG, metro fares (page fetch failed), mobile bundles, competitor internet.
4. Public bank certificate rates and T-bill auction results (primary pages), MMF and individual access.
5. Education, rent by district, childcare, healthcare, car costs, transfers, payment limits, BNPL terms.
6. Zakat nisab from Dar al-Ifta; confirm gold quote with a second dated source.
7. Read terms and pricing of ExchangeRate-API and goldpricez before choosing a feed.
8. Parts 4 and 5 need sourced evidence (CBE financial inclusion reports, CGAP, World Bank, academic papers).
