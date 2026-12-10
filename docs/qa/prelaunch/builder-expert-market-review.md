# Budget builder: expert-practice and Egyptian market review (P1-P5)

Written 2026-12-10. Research and review only; no product code changed.

**Inputs.** `docs/qa/prelaunch/builder-oracle.md` (P1-P5 and the builder's expected lines), `docs/qa/prelaunch/council-builder-ambiguities.md` (rules 1-19), `docs/product/financial-planner-discovery/` (DECISIONS S1-S9, D1-D48, K1-K8; docs 03, 08, 09; research/01 and research/03), all read from `origin/claude/buddget-financial-planning-arch-d0a0d2`. Engine code read from `origin/dev:src/lib/planner/` (`policy.ts`, `market/countries.ts`, `market/packs.ts`, `engine/normalize.ts`, `engine/questions.ts`, `engine/allocate.ts`), because `src/lib/planner/` is not on the planning branch.

**Scope.** This is an external sanity check. The product deliberately never puts a survey average into a plan (D9, K7, S8), and nothing here asks it to. Where a market figure is used below, it is used only to judge whether the figure the user typed is plausible, and whether the engine's rules match what a qualified planner would do.

**How to read the flags.** REASONABLE = within the sourced market range for that household. TOO LOW / TOO HIGH = outside it, with the gap in EGP and % against the nearest edge of the range. MISSING = a cost a planner would expect for this household that the plan has no line for. The builder does not originate living-cost amounts: every needs and lifestyle figure is typed by the user. So a TOO LOW flag is a flag on the typed value and on the builder's lack of a plausibility check, not an arithmetic bug.

**Evidence quality.** Every figure has a source and date. "Repo registry" means a value the discovery package already verified on 2026-12-01 (doc 09 section 3.3, research/03), with the URL given there. "My arithmetic" means a computation from cited unit prices; its assumptions are stated. Where a source is a news report of an official decision rather than the official page, it says so.

---

## 1. Frameworks used as the expert yardstick

| Topic | Practice | Source |
|---|---|---|
| Process | Understand the circumstances, identify goals, analyse, recommend, present, implement, monitor (seven steps). Recommendations follow from the client's own facts and are reviewed regularly. | CFP Board Standards of Conduct and Practice Standards (2019, recalled; repo research/01 S04) |
| Allocation | Every unit of income gets a job (zero-based budgeting), so surplus does not drift. Ratio rules (50/30/20) are used only as a reference; the product rejects them as an engine (S4), and this review uses them only to describe splits. | CFPB "Your Money, Your Goals" toolkit (research/01 S03); Warren and Tyagi 2005 (S17) |
| Emergency fund | A small starter buffer first, then 3 to 6 months of essential spending; more for irregular income, one-earner households and dependants. The "3 to 6 months" figure is a convention with no primary origin. Data on shocks: about 6 weeks of take-home pay covers a typical income or spending dip (JPMorgan Chase Institute 2019). | research/01 S09, S10, S28; JPMC "Weathering Volatility 2.0" (2019) |
| Debt order | Priority debts first (those with legal, housing or utility consequences), then the highest-rate debt (avalanche), with snowball (smallest balance first) as a motivational alternative. Snowball has behavioural support but costs more interest. | Citizens Advice "Work out which debts to deal with first" (S05); Gal and McShane 2012, J. Marketing Research 49 ([Kellogg](https://www.kellogg.northwestern.edu/academics-research/research/detail/2012/can-fighting-small-battles-help-win-the-war-evidence)); Brown and Lahey 2014 ([NBER w20125](https://www.nber.org/papers/w20125)); Amar et al. 2011 (S15) |
| Cash vs debt | Holding a small liquid buffer while paying a costly debt can be rational, but large idle cash beside 36-60% card debt is not. | Gallagher and Sabat 2017, St. Louis Fed summary (S12) |
| Irregular income | Budget on the lean month; put the surplus from good months into a smoothing reserve. | CFPB toolkit, irregular-income module (S03) |
| Inflation | Goals and dated costs are priced at their expected nominal cost on the due date. Plans are reviewed at least quarterly when inflation is in double digits. | CFP Board monitoring step; CBE target 7% ± 2 pp, on average in Q4 2027 (repo registry M02, MPC 2026-10-29) |
| Egypt legal risk | Signed cheques can carry criminal exposure, so they rank as priority debts. | Repo doc 17 C5 (to verify with counsel); `countries.ts` legalRisk |

## 2. Egyptian market data used (December 2026)

| Item | Value | Date | Source |
|---|---|---|---|
| Urban CPI headline | 12.7% y/y (Sep 13.9%); core 13.1%; food 7.1%; transport 25.8%; housing and utilities 24.5% | Oct 2026, released 2026-11-10 | [Enterprise 2026-11-10](https://enterpriseam.com/egypt/2026/11/10/egypts-urban-inflation-slowed-to-12-7-in-october-despite-non-food-momentum/); repo registry M01. November 2026 is not yet published or indexed |
| CBE policy | Overnight deposit 20.0%, lending 21.0% (100 bp hike, the first since March 2024) | MPC 2026-10-29 | [Trading Economics](https://tradingeconomics.com/egypt/interest-rate/news/596389); [Daily News Egypt 2026-10-31](https://www.dailynewsegypt.com/2026/10/31/cbe-rate-hike-aims-to-sustain-disinflation-ensure-2027-inflation-target-is-met/) |
| 3-year certificates | Engine holds 18.75% (NBE fixed, 2026-11-08). NBE variable 3-year is reported at 20.50% and Banque Misr variable at 20.25% (article undated, after the hike); fixed was 17.75% in August | 2026 | `countries.ts`; [Zawya](https://www.zawya.com/en/business/nbe-banque-misr-cib-raise-returns-on-variable-rate-certificates-after-cbe-rate-hike-1948645); [Enterprise 2026-08-16](https://enterpriseam.com/egypt/2026/08/16/the-egyptian-investors-guide-to-savings-cds-and-time-deposits/) |
| Credit-card rates | NBE Standard Mastercard 3.50% a month (42% nominal, 51.1% effective); CIB World Mastercard 3.99% a month (47.9% nominal, 59.9% effective) | 2026-07-01; 2026-11-02 | Banky aggregator: [NBE](https://www.bankygate.com/en/products/cards/108), [CIB](https://www.bankygate.com/en/products/cards/410). Official fee sheet: [CIB PDF](https://www.cibeg.com/-/media/project/downloads/fees-and-charges/personal-english/fees-and-charges-credit-cards-eng.pdf) (figure not read) |
| Fuel | Petrol 92: 22.25; 95: 24.00; 80: 20.75; diesel 20.50 EGP/l; frozen to end Dec 2026 | Set 2026-03-10; freeze 2026-10-15 | [Ahram 580080](https://english.ahram.org.eg/News/580080.aspx); [Egyptian Streets 2026-03-10](https://egyptianstreets.com/2026/03/10/egypt-raises-fuel-prices-by-egp-3-per-litre/) |
| Electricity (residential) | 0-50 kWh 0.68; 51-100 0.87; 101-200 1.06; 201-350 1.74; 351-650 2.18; 651-1,000 2.35; >1,000 2.89 EGP/kWh. Band 1 unchanged, the rest +12% on average. Service charge not given | Announced 2026-07-31 | Repo registry M07 via [Enterprise 2026-08-02](https://enterpriseam.com/egypt/2026/08/02/household-electricity-tariffs-hiked-by-an-average-of-12/); confirmed in outline by [Ahram 573852](https://english.ahram.org.eg/News/573852.aspx), which gives no table |
| Water | Up to 30 m³ 3.00; 31-60 4.00; >60 5.00 EGP/m³ (repo). An older EnterpriseAM report gives 0.65-3.15 plus sewage at 75% of the water charge (undated) | Repo 2026-12-01 | Repo registry M08; [EnterpriseAM](https://enterpriseam.com/egypt/?p=627442) |
| Home bills, family of 4 | About 1,060/month basic: electricity 380, water and sewage 145, piped gas 232, lowest landline internet 297. Over 1,600 in summer | 2026-08-05 | [Masrawy field estimate](https://www.masrawy.com/news/news_economy/details/2026/8/5/3028390) (a newspaper's budget, not official) |
| Home internet (WE) | 140 GB 287.28 incl. VAT (was 239.40); 200 GB 396.72; entry 100 GB at 171 incl. VAT | May-Jun 2026 | [Al-Ain 2026-05-19](https://al-ain.com/article/landline-internet-package-prices-egypt-2026); [Ahram 567428](https://english.ahram.org.eg/News/567428.aspx); [Scene Now](https://www.scenenow.com/News/NTRA-Reduces-Minimum-Internet-Package-Prices) |
| Cairo metro | Up to 9 stations 10; up to 16: 12; up to 23: 15; 24-39: 20 EGP | 2026-03-27 | [Egyptian Streets 2026-03-27](https://egyptianstreets.com/2026/03/27/egypt-raises-train-and-metro-ticket-prices-starting-today/) |
| Rent, Cairo | Median unfurnished apartment about 10,000/month, about 80 EGP/m² (compounds excluded) | Q3 2026, published 2026-10-27 | [BEO / Marsad Omran Cairo Rent Price Index](https://marsadomran.info/en/2026/07/4430/) |
| Rent, Cairo areas | 2-bedroom: Maadi 16,000-26,000; New Cairo compound 18,000-30,000; Nasr City and 6th October 10,000-15,000 (lower tier). Cairo rents up 10-15% y/y | 2025 broker table; 2026 guide | [ExpatFocus](https://www.expatfocus.com/egypt/guide/egypt-property-rental-prices); [Enterprise 2025-08-17](https://enterpriseam.com/egypt/2025/08/17/demand-is-continuing-to-push-prices-in-cairos-rental-market-upwards/) |
| Rent, Alexandria | Listings: Sidi Gaber 2-bedroom 10,000-16,000; Smouha 2-3 bedroom 10,000-15,000 (furnished 23,000). Numbeo 1-bedroom centre 7,556 (5,000-18,000), outside 3,625 (2,000-5,000) | Mid-2026; Numbeo 2026-12-06 | [Bayut](https://www.bayut.eg/en/property/details-503824103.html), [PropertyFinder](https://www.propertyfinder.eg/en/plp/rent/apartment-for-rent-alexandria-hay-sharq-smouha-albert-al-awal-st-96579654.html); [Numbeo Alexandria](https://www.numbeo.com/cost-of-living/in/Alexandria) (29 contributors) |
| Old-rent reform | Old-rent leases rise to 20× (prime, at least 1,000) or 10× (middle 400, economic 250), with a 7-year transition ending the contracts | Law 164 (or 165) of 2025, ratified 2025-08-04 | [Jurist 2025-12-09](https://www.jurist.org/features/2025/12/09/egypts-rental-reform-balancing-property-rights-and-social-justice-after-decades-of-distortion/); [Egyptian Streets](https://egyptianstreets.com/2025/08/04/president-el-sisi-ratifies-amendments-ending-egypts-old-rent-arrangements/) |
| Grocery unit prices, Cairo | Milk 1 l 49; rice 1 kg 36.09; eggs 12: 60.66; cheese 1 kg 189.29; chicken fillet 1 kg 266.49; beef 1 kg 487.96; tomatoes 29.26; potatoes 23.44. Utilities for 85 m² 1,429; mobile with 10 GB+ 421; taxi 20 + 10/km | 2026-12-05 | [Numbeo Cairo](https://www.numbeo.com/cost-of-living/in/Cairo-Egypt) (185 contributors; supermarket and expat bias, see section 5) |
| Car licence | 3-year renewal about 4,000-6,500 including compulsory insurance; licence fees cut by 400-600 (September 2026) | 2025-2026 | [YallaMotor](https://www.yallamotor.com/news/how-to-renew-your-vehicle-license-in-egypt-a-complete-guide-53795); [Ahram 577883](https://english.ahram.org.eg/News/577883.aspx) |
| Comprehensive car insurance | About 1.7% to 3.5% of insured value | Undated | [Middle East Insurance Review](https://meinsurancereview.com/Magazine/ReadMagazineArticle?aid=46619) |
| Private tutoring | 100-500 per one-to-one session; centres 500-800 a month per subject | 2026 | [Egyptian Streets 2026-04-09](https://egyptianstreets.com/2026/04/09/why-private-tutoring-rules-egypts-education/); Tutopiya blog (promotional) |
| Health | Out-of-pocket spending is 59.3% of current health expenditure (latest WHO GHED value) | GHED update 2025-12 | [World Bank SH.XPD.OOPC.CH.ZS](https://data.worldbank.org/indicator/SH.XPD.OOPC.PC.CD?locations=EGY) |
| Gold, 21 karat | About 5,565 EGP/g (one-price mid); the engine snapshot holds 5,810 | 2026-12-01 | Repo registry M04; `countries.ts` |
| Wedding | Shabka at 100 g of 21 k was about 400,000 in Feb 2025, with a Greater Cairo average near 50,000; halls 25,000-100,000+ | 2025-02 | [Middle East Monitor](https://www.middleeastmonitor.com/20250218-love-and-marriage-are-expensive-in-egypt/) |

**Food basket (my arithmetic).** This is one adult cooking at home for a month, from the Numbeo Cairo unit prices above: rice 4 kg 144, eggs 30 at 152, chicken fillet 2 kg 533, beef 1 kg 488, milk 8 l 392, cheese 1 kg 189, tomatoes 5 kg 146, potatoes 4 kg 94. That is **2,138 sourced**. Staples with no sourced price (bread, oil, sugar, tea, legumes, pasta, fruit, spices) add an **assumed 1,200 to 1,800**. The single-adult basket is therefore about **3,300 to 3,900**. Scaled by the OECD-modified scale the engine already uses (`policy.equivalence`: 1 + 0.5 + 0.3 + 0.3 = 2.1), a household of 2 adults and 2 children needs about **6,900 to 8,200**. Ration-card goods and subsidised bread would lower this for eligible families by a few hundred pounds.

**Electricity (my arithmetic).** This uses the M07 bands applied progressively, with no service charge. 300 kWh ≈ 358 EGP; 460 kWh ≈ 700; 500 kWh ≈ 772. Egypt's band rules apply some bands to a household's whole consumption, so treat these as ±15%.

---

## 3. Per profile

Splits are shares of the plan income. "Free" is what the builder leaves with no job when D48 is not accepted.

### P1. Single, Cairo (city assumed: car owner, 75,000 net). Intent: Get out of debt

**Builder:** needs 19,250 (25.7%); known costs 600; owed minimums 9,050 (12.1%); lifestyle 5,000 (6.7%); starter 1,088.47; Card A extra 27.15; fuller reserve 3,340.39; **free 36,643.99 (48.9%)**. D48 proposes Card A 2,900. Under council rule 4, Card B gets no amount ("add Card B's rate").

**Expert plan.**
1. **Month 1:** clear both cards from the surplus. That is about 11,000 against a surplus of about 36,600, and it keeps the 20,000 current balance as a working buffer. Card B's rate is unknown, but every published Egyptian card rate found is 3.5% to 4% a month (42-48% nominal). Card B is therefore almost certainly costlier than Card A at 36%. The avalanche order is **B, then A**, or both at once.
2. **Interest at stake (my arithmetic):**
   - Card A on the engine's 24-month amortisation (177.15 a month) costs 1,252 in interest.
   - Card B on its 400 minimum at 3.5% a month takes about 35 months and costs about 6,000.
   - About **7,250 of interest** is avoidable over the life of the two cards.
3. **Months 1-3:** emergency fund to 3 months of essentials, 86,700 (the engine's own target). At about 25,000 a month it is reached in about 3.5 months, not 24. A planner would then move toward **6 months** (about 173,000). The reasons: double-digit inflation, the absence of meaningful unemployment insurance for most salaried workers, and a car the person "could lose".
4. **Car instalment** (7,000 × 30 left, rate unknown): ask the bank for the effective rate and the early-settlement fee. Egyptian car finance is usually quoted as a flat rate, so the effective rate is often near double the quoted figure (inference; no source opened). If that beats the certificate rate (18.75-20.5%), prepay it after the reserve.
5. **After that:** long-term saving and investing for retirement on top of social insurance, and any goals. Nothing stays "free".

**Market check of the typed lines.**

| Line | Typed | Market range (source) | Flag |
|---|---|---|---|
| Rent | 10,000 | Cairo median 10,000 (BEO Q3 2026); 2-bedroom Nasr City 10,000-15,000 | REASONABLE |
| Electricity | 700 | ≈ 460 kWh/month (my arithmetic, M07). High for a single adult in winter, normal in an AC summer | REASONABLE (seasonal; see MISSING) |
| Water / gas | 100 / 100 | Family of 4: 145 / 232 (Masrawy) | REASONABLE |
| Internet | 350 | WE 140 GB 287, 200 GB 397 incl. VAT | REASONABLE |
| Mobile | 250 | Numbeo Cairo 421 (10 GB+); entry bundles are lower | REASONABLE |
| Groceries | 5,000 | Single-adult basket 3,300-3,900 | REASONABLE (+28% over the top of the range, fine at this income) |
| Fuel | 2,500 | 112 l of 92 at 22.25 ≈ 1,100-1,400 km/month | REASONABLE |
| Car service | 250/month | No sourced price | Not verified |
| Licence | 1,200/year | 1,333-2,167 a year (4,000-6,500 per 3 years), less the Sep 2026 cut of 400-600 | REASONABLE (low edge; -10% against the bottom of the range) |
| Insurance | 6,000/year | 1.7-3.5% of insured value. For a car still owing about 210,000 (value plausibly 400,000-1,000,000): 6,800-35,000 | TOO LOW: at least 800 (-12%) against the bottom of the range, likely much more. Also ask whether insurance is already inside the bank instalment (double-count risk) |
| Health | none | 59.3% of health spending is out of pocket | MISSING |
| Parking, tolls, tyres | none | No source opened | MISSING (likely small) |

**Verdict P1.** The arithmetic is correct and the line amounts are plausible. The logic diverges from practice in four ways:
- Half the income is left "free" while a debt at 42%+ is paid at its minimum.
- The reserve is paced over 24 months when the surplus could build it in about 3.
- The unknown-rate card is ranked after the known one, the opposite of what Egyptian card rates imply.
- The bank car instalment is excluded from prepayment by kind, not by its rate.

### P2. Single, Alexandria, 50,000 net. Intent: Save more

**Builder:** needs 11,500 (23%); support 2,000 (4%); lifestyle 4,600 (9.2%); reserve 229.17; laptop 5,000; **free 26,670.83 (53.3%)**. D48: reserve 5,250, laptop 7,900.

**Expert plan.**
1. **Emergency fund.** Reserve 35,000 held against 3 × 13,500 = 40,500: close the gap this month. A planner would aim for 4-6 months (54,000-81,000), because the parents depend on the support and Egypt has no unemployment cushion.
2. **Laptop.** 30,000 by June is 5,000 a month. A laptop is imported, so its EGP price follows the dollar more than local CPI. Add a 5-10% FX buffer, or price the goal in USD at the snapshot rate. The engine supports a foreign-currency target, but nobody is prompted to use it.
3. **Long term.** With about 50% of income unallocated, a planner would set a standing monthly transfer to long-term saving (certificates, funds or gold) rather than leave it idle.

**Market check.**

| Line | Typed | Market range | Flag |
|---|---|---|---|
| Rent | 6,000 | Numbeo Alexandria 1-bedroom centre 7,556 (5,000-18,000); 2-bedroom listings 10,000-16,000 | REASONABLE (1-bedroom or an older lease) |
| Electricity / water / gas | 400 / 100 / 100 | ≈ 310 kWh; Masrawy family-of-4 levels | REASONABLE |
| Internet / mobile | 250 / 150 | WE 171-287; Numbeo Alexandria mobile 250-528 | REASONABLE / REASONABLE (low edge) |
| Groceries | 3,000 | Single-adult basket 3,300-3,900 | TOO LOW: 300 (-9%) against the bottom of the range. Plausible if some meals are at the parents' home; worth one check |
| Transport | 1,500 | Microbus and ride-hailing; no Alexandria fare table opened | Not verified |
| Health | none | | MISSING |

**Verdict P2.** The plan is sound but under-directed: 53% of income has no job. The laptop is planned with no FX link, and the reserve target sits at the low end of practice.

### P3. Single, Giza, 45,000 net. Intent: Plan a big goal (wedding)

**Builder:** needs 11,300 (25.1%); lifestyle 4,500 (10%); wedding 21,428.58 (47.6%); reserve 579.17; free 7,192.25 (16%). No D48 proposal. The goal is not indexed (`goal.indexed` was answered "fixed"; an unanswered question also plans it as fixed, `normalize.ts` `g.indexed`).

**Expert plan.**
1. **Inflation.** The wedding costs EGP and is 14 months away. Indexed at the engine's own base CPI (12.7%), 300,000 becomes about **344,900** (my arithmetic: 300,000 × 1.127^(14/12)). The pace is about **24,640 a month**, 3,210 (+15%) above the builder's. That is still feasible: free falls to about 3,980.
2. **Split the goal by price driver.** The shabka is priced in gold (21 k about 5,565 EGP/g). A planner would buy the gold in instalments, grams as they go, to hedge. The hall and catering follow CPI. Imported appliances follow FX.
3. **After the wedding.** Re-plan for a two-adult household. The reserve target rises from 3 to 4 months (+1 when one income serves two adults, `policy.reserveMonths.singleEarner`).

**Market check.**

| Line | Typed | Market range | Flag |
|---|---|---|---|
| Rent | 5,000 | Cairo median 10,000; Giza index exists but was not read | REASONABLE (low edge for Faisal or Haram; not verified for Giza) |
| Utilities (one line) | 800 | Electricity about 300 + water 80 + gas 100 + internet 171-287 + mobile 150-250 ≈ 800-1,020 | REASONABLE (low edge) |
| Groceries | 3,500 | 3,300-3,900 | REASONABLE |
| Transport | 2,000 | Metro 10-20 a ride; taxi 20 + 10/km | REASONABLE |
| Wedding target | 300,000 | Shabka of 20-50 g = 111,000-278,000 at today's gold price; hall 25,000-100,000+ (2025) | REASONABLE for a modest wedding without the flat or furniture. Ask what it includes |
| Health | none | | MISSING |

**Verdict P3.** The goal-first ordering matches practice. The main gap is that inflation is opt-in: about 45,000 (15%) of the price rise goes unplanned. The goal also has no gold or FX link.

### P4. Two adults and two children, Cairo, 17,000 net. Shortfall

**Builder:** needs 13,200 funded (77.6%); owed 5,000 asked against 3,800 available; shortfall 1,200. The suggested order is appliance (signed cheques), then card, then brother. Lifestyle 500 is unfunded.

**Expert plan.**
1. **Order.** Priority debt first (signed cheques: criminal exposure). Then call the card issuer before missing a payment to ask for a restructured instalment. Ask the brother for a pause. The builder's D44 pre-fill matches this order exactly.
2. **The real shortfall is likely larger.** The groceries typed through the allowance and the utilities look low (below). A realistic month runs about **3,300 to 4,900 short**, not 1,200.
3. **Levers a planner would list:**
   - The partner's earnings, even part-time.
   - Eligibility for ration-card goods and subsidised bread.
   - Tutoring reduced from 1,500 to one subject. It is a need in the engine (`survivalRank` 5) but is commonly the first family lever.
   - Lower-cost or school-run tutoring groups.
   - No new instalment purchases.
4. **Old-rent risk.** If the 4,500 rent is an old-rent lease, the 2025 reform raises it and ends the tenancy after the transition. The plan should know the lease type.

**Market check.**

| Line | Typed | Market range | Flag |
|---|---|---|---|
| Rent | 4,500 | Cairo median 10,000 | REASONABLE only for an informal area or an old-rent lease (-55% against the median). Ask the lease type |
| Utilities | 1,200 | Masrawy family of 4: 1,060 basic without mobile, over 1,600 in summer; plus 2 mobiles at about 300-500 ⇒ about 1,360-2,100 | TOO LOW: 160 (-12%) against the bottom of the range; about 400-500 (-25 to -30%) on a year-round average |
| Allowance (covers groceries) | 5,000 | Family-of-4 basket 6,900-8,200, before cleaning and household goods | TOO LOW: 1,900-3,200 (-28 to -39%) |
| Tutoring | 1,500 | 500-800 per subject a month (centres); two children | REASONABLE |
| Transport | 1,000 | About 44 metro rides at 10-15 ≈ 440-660, plus extras | REASONABLE |
| School costs | none (public school) | Public school has small fees, books and uniform; no 2026 figure opened | MISSING (yearly) |
| Health | none | 59.3% of health spending out of pocket; two children | MISSING (highest-impact profile) |

**Verdict P4.** The shortfall logic matches debt-advice practice: needs first, priority debts flagged, the person ranks. But the figure is understated by 2-4 thousand a month because nothing checks typed amounts against the household size. A family of four told it is "1,200 short" when the real gap is three times that gets a plan that will fail in month one.

### P5. Self-employed designer, Cairo; usual 30,000, slow 22,000. Intent: Save more

**Builder:** plans on the usual month (D39). Needs 13,500 (45% of usual, 61% of slow); lifestyle 3,000 (Adobe counted as lifestyle); fuller reserve 5 months, 2,187.50 a month; **free 11,312.50 (37.7%)**. The lean month is shown beside it. With the slow month skipped, the 80% fallback applies and the status is needs_info.

**Expert plan.**
1. **Budget on the lean month (22,000).** Needs 13,500 + Adobe 1,000 + eating out 2,000 = 16,500, leaving 5,500 in a slow month. In every usual month, the 8,000 over 22,000 goes to an income-smoothing reserve.
2. **Reserve.** Aim for **6 to 12 months** of essentials for a sole trader (81,000-162,000), against the engine's 5 (67,500).
3. **Business costs.** Adobe is a business cost, so it is a need, and it is billed in USD, so it moves with FX.
4. **Tax and pension.** Ask whether 30,000 is before or after tax and social insurance. A freelancer has no employer contributions, so a planner would add voluntary social insurance or a private pension line.

**Market check.**

| Line | Typed | Market range | Flag |
|---|---|---|---|
| Rent | 7,000 | Cairo median 10,000 | REASONABLE |
| Utilities | 1,000 | 800-1,430 (my build-up; Numbeo 85 m² 1,429) | REASONABLE |
| Groceries | 4,000 | 3,300-3,900 | REASONABLE |
| Transport | 1,500 | As P3 | REASONABLE |
| Adobe | 1,000 | USD-billed; no 2026 EGP price opened | Not verified; FX-linked |
| Tax / social insurance | none | Self-employed: own contributions | MISSING (ask) |
| Health | none | | MISSING |

**Verdict P5.** The lean month is shown but not planned on. The reserve months are one short of what is usual for a sole trader, and the business costs are treated as lifestyle.

---

## 4. Where the engine's logic diverges from expert practice (ranked by impact)

| # | Divergence | Evidence | Recommended engine rule |
|---|---|---|---|
| 1 | **Fixed-horizon pacing leaves surplus idle.** Costly debt is paced over 24 months (`policy.costlyDebtMonths`), the fuller reserve over 24 (`reserveHorizonMonths`), the starter over 6. Whatever is left is "free" (P1 49%, P2 53%, P5 38%). D48 adds a 1-2 month cash cushion *on top of* the reserves, and moves money only on Accept. | P1: about 7,250 of avoidable card interest; the reserve reached in about 3.5 months instead of 24. Zero-based budgeting (CFPB); Gallagher and Sabat (S12) | **Surplus-driven pacing.** After needs, owed, lifestyle and the starter, the intent's targets take the surplus in order up to their caps. The 24/24/6-month paces stay as *minimums*, not as the plan. The D48 cushion is the starter or fuller reserve itself, not an extra free month. The D48 rows become the default plan lines, each with a one-tap "keep it free instead". |
| 2 | **Unknown-rate card ranked last and given no amount** (council rules 4 and 17). | Every published Egyptian card rate found is 3.5-4% a month (42-48% nominal, 51-60% effective), above the 36% card in P1 | Hold a **maintained card-rate table** (official bank fee sheets, dated; D9 already allows maintained official tables). An unknown card rate ranks at the table's *lowest* published rate, labelled "assumed from {bank sheet, date}; add yours". It is sized like a known debt, and its rate question stays open. |
| 3 | **Inflation and FX are opt-in.** An unanswered `goal.indexed` plans the goal as fixed. Known costs, rent and needs are flat for the plan's life. No item is FX-linked unless typed in a foreign currency. | Urban CPI 12.7%; housing and utilities 24.5%; transport 25.8% (Oct 2026). P3 understates the wedding by about 45,000 (15%) | Default **indexed = yes** for EGP goals and dated known costs more than 6 months away, at the snapshot CPI base, with the range shown and a "fixed price" opt-out. Ask the **lease renewal date and escalation** for rent. Offer "priced in dollars?" for imported goods and subscriptions (laptop, appliances, Adobe), converted at the snapshot FX rate with the existing `sensitivity.fxDown`. Prompt a **quarterly re-plan** while CPI is above 10%. |
| 4 | **No plausibility check on typed amounts.** The status and shortfall are only as true as what was typed. | P4 groceries -28 to -39% and utilities -12 to -30% against the market; real shortfall about 3,300-4,900 against the reported 1,200 | A **floor check, not an amount**: when a typed need falls below a maintained, dated floor for the household size (food from an official price table × the equivalence scale; electricity, water, gas and internet from tariff tables), show "This is lower than {floor} for {n} people at {source, date}. Keep it?". This stays inside S8 and D3: the user's figure is kept; the plan only asks. |
| 5 | **Variable income planned on the usual month** (D39). The reserve is 3 + 2 months. Business costs and tax are not distinguished. | CFPB irregular-income practice: budget on the lean month | For `income.varies`: plan lifestyle and goals on the **lean month**, and add an **income-smoothing line** (usual − lean) to the reserve in usual months. Variable-income reserve months: 3 + **3**. Ask "is this before tax and insurance?" for the self-employed, and let a subscription be marked "for work" (a need). |
| 6 | **Near-universal Egyptian costs are optional and easily answered "none":** health, Ramadan and Eid, back-to-school, summer electricity peaks. | 59.3% of health spending is out of pocket; summer home bills exceed 1,600 against 1,060 (Masrawy) | Make **health** and **seasonal events** (Ramadan, Eid, school start) one-tap questions in the critical set. Ask summer and winter electricity bills, and plan the yearly average with the summer excess as a known-cost catch-up. |
| 7 | **Instalments never take extra, by kind** (08 §4.2 D18), including bank car finance. | Flat car-finance rates convert to much higher effective rates (D27 already converts flat to effective) | For an instalment with a stated or flat rate and an **early-settlement fee**, compute the effective rate net of the fee and let it join the avalanche when that beats the comparison rate. |
| 8 | **Reserve months are low for the Egyptian context.** The base is 3 and one-earner +1. | 3-6 months is the convention (S28); high inflation and no unemployment cover argue for the upper half | Base **4** for salaried staff, +1 for each listed reason; show "3 is the minimum". A product choice (basis "choice" in `policy.ts`), so owner-level. |
| 9 | **The comparison rate is stale.** It is 18.75% (2026-11-08); variable 3-year rates are reported at 20.25-20.5% after the Oct 29 hike. | Zawya (undated); `maxAgeDays.termRate` 92 | Re-read the certificate rate at each MPC meeting; move from a fixed to a variable certificate as the reference while CBE is hiking. |

---

## 5. Weakest data sources (in this review)

1. **Food basket.** No CAPMAS average-retail-price bulletin was reachable (its pages refuse automated fetch; research/03), and no WFP Egypt market monitor with a 2026 basket was found. The basket here rests on Numbeo supermarket prices plus an assumed staples block. The engine's own grocery estimate (`policy.estimates.EG`) uses **HIECS 2013/14** shares, twelve years old.
2. **Numbeo as a whole.** It is crowd-sourced and expat-skewed. Cairo "family of four excluding rent" is 78,252 against an average net salary of 10,969 on the same page. Use it for unit prices only, never totals.
3. **Rent.** There is no official index. BEO publishes quarterly city medians (Giza not read). Everything else is asking prices on listing portals.
4. **Electricity bands.** The August 2026 table is known only via Enterprise (repo M07). Ahram confirms the +12% but gives no table. The band mechanics and the service charge are not confirmed.
5. **Card rates** come from an aggregator (Banky), not bank sheets. **Car insurance rate** is undated. **Wedding costs** date from Feb 2025. **Post-hike certificate rates** are undated.
6. **CPI November 2026** is not yet published; October is the latest.

---

## Live price sources

Owner direction (2026-12-10): estimate living-cost lines from **live, dated prices** for the user's country and area plus the user's own inputs, and stay deterministic for the same inputs and the same snapshot. Today `packs.ts` sets `tariffs: null`, so every living-cost line is typed.

**Conflict to resolve first.** D29 (tariffs held, not plan inputs in v1), D9 (rent, food, school and health are ask-user only) and K7 (no unverified ranges) all say no. This section names the sources a reversal would need; it does not reverse those decisions. Read together with S8 ("a user's actual bill is never replaced by a lower estimate"), the safe shape is: **the estimate fills an empty line, the user's bill always wins, and the estimate is labelled with its source and date.**

**Calculator contract (deterministic).**
```
line = price(table_id, snapshot_id, band(quantity)) × quantity
quantity = the user's own figure (kWh, litres, trips, plan) or a labelled default from household size
```
- The plan stores `snapshot_id` and `table_id`. The same inputs and the same snapshot give the same plan.
- A new snapshot changes a plan only through the existing material-change notice (`policy.materialChange`).
- Tables are reviewed by a person on their cadence (09 §5); only `approved` rows are used (as `countries.ts` already does).

### Egypt

| Category | Best source | Machine-readable? | Update cadence | Licence / ToS for automated use | Calculator use | Trust |
|---|---|---|---|---|---|---|
| Electricity | Ministry of Electricity / EgyptERA tariff decision (egyptera.org tariff page); press via Enterprise or Ahram | PDF/HTML; no API | 1-2 times a year (Apr and Aug 2026) | Government publication; terms not stated. Manual entry, reviewed | kWh (from the user's bill, or ask summer and winter kWh) × band function, + service charge | **Good once the primary table is read** |
| Water | Holding Company for Water and Wastewater / EWRA tariff decision | PDF; no API | Rare (a rise is under review in 2026) | Terms not stated; manual | m³ (bill, or about 4-5 m³ a person a month, labelled) × band + sewage % | Medium (dates unclear) |
| Piped gas / LPG | Ministry of Petroleum; Fuel Pricing Committee for LPG cylinders | HTML/press | Committee quarterly or ad hoc | Manual | m³ × band; cylinders a month × price | Medium (LPG direction unconfirmed, repo U06) |
| Fuel | Automatic Fuel Pricing Committee (petroleum.gov.eg, Ahram) | HTML/press | Quarterly or ad hoc; frozen to Dec 2026 | Manual | km a month × l/100 km (user or car class) × price, or litres from the user | **Good** |
| Public transport | Ministry of Transport / National Authority for Tunnels (metro); governorate decisions for buses and microbuses | Press only | On announcement | Manual | Trips a month × fare by stations | Good for metro; **no trustworthy source** for microbus and ride-hailing (apps publish no tariff) |
| Home internet | NTRA-approved prices; te.eg package pages (WE), Vodafone, Orange, e& | HTML | Per NTRA approval (May 2026) | Operator ToS not read; manual | User picks a plan → price incl. 14% VAT | Good |
| Mobile | NTRA entry prices; operator bundle pages | HTML | Ad hoc | Manual | User picks a bundle | Medium (many bundles) |
| Rent by area | BEO / Marsad Omran Cairo and Giza Rent Price Index (median, EGP/m², by neighbourhood) | Web charts; no API | Quarterly | Licence not stated; **ask BEO for permission** | Context only: area median × m² as a **floor check**, never an amount | **No trustworthy live source** for an amount. Portals (Bayut, PropertyFinder) are asking prices and their ToS forbid scraping |
| Food basket | CAPMAS average consumer prices (monthly CPI annex); World Bank Real-Time Food Prices (WFP-fed, CSV) if it covers Egypt; Ministry of Supply ration list | CAPMAS refuses automated fetch; World Bank CSV via [microdata catalog](https://microdata.worldbank.org/catalog/4483) (Egypt coverage not confirmed) | Monthly / monthly / ad hoc | World Bank data generally CC-BY (to confirm per dataset); CAPMAS not stated | Basket quantities per equivalent adult × unit prices × `equivalence` scale | **No trustworthy live source today.** Safer: index the user's own typed grocery figure by the CPI food group |
| School fees | Ministry of Education (public fees; caps on private increases, repo M17) | Press | Yearly | Manual | Ask the user; cap the yearly increase at the decree | **No live source for an amount**; ask the user |
| Tutoring, health | none official | | | | Ask the user | **None** |
| Inflation | CAPMAS/CBE via the IMF SDMX API (already used) | **API** | Monthly | IMF data terms (to confirm) | Index goals, known costs, typed lines | **Good** |
| FX, gold | Existing feeds with guards (K4) | API | Daily | Per existing review | FX-linked lines | Good |

### Saudi Arabia (the only other country in `countries.ts`)

| Category | Best source | Machine-readable? | Cadence | Calculator use | Trust |
|---|---|---|---|---|---|
| Electricity | Saudi Energy (formerly SEC) / SERA tariff: 21 halala/kWh up to 6,000 kWh, 33 above, from **2027-01-01** (was 18/30); fixed monthly charge of 70-100 SAR reported by one secondary source only | HTML/PDF | Rare | kWh × band + fixed charge | Good (verify the fixed charge) — [Saudi Gazette](https://saudigazette.com.sa/article/665754) |
| Water | National Water Company / MEWA tariff, revised from 2027-01-01 (same announcement) | HTML | Rare | m³ × band | Good once the table is read |
| Fuel | **Aramco retail fuels page**: Nov 2026 Gasoline 91 2.18, 95 2.33, 98 5.09, diesel 1.79 SAR/l | HTML, one table, **monthly** | Monthly | Litres × price | **Good** — [aramco.com](https://www.aramco.com/en/what-we-do/energy-products/retail-fuels) (ToS for scraping not read) |
| Rent | Ejar platform / REGA rental indicators; GASTAT CPI rent component | Not confirmed | Not confirmed | Floor check only | **No trustworthy live source confirmed** |
| Food | GASTAT CPI (via IMF SDMX, as already used); a GASTAT average-price bulletin was not found | API for CPI | Monthly | Index the user's figure | **No trustworthy live source for an amount** |
| Internet / mobile | CST-regulated operator price pages (STC, Mobily, Zain) | HTML | Ad hoc | User picks a plan | Medium |
| Public transport | Riyadh Metro / SAPTCO fares | HTML | Rare | Trips × fare | Medium (Riyadh only) |
| School fees | Ministry of Education private-school fee approvals | Not confirmed | Yearly | Ask the user | **None** |

**Recommendation.** Ship the calculator only for the **regulated-tariff categories** (electricity, water, gas, fuel, metro, entry telecom), where the unit price is official and the quantity can come from the user's own meter, litres or trips. For rent, food, school, tutoring and health, keep the user's figure. Add the dated **floor check** from section 4, rule 4, and **CPI indexing** of the typed figure. None of these has a trustworthy live price for an amount in either country.
