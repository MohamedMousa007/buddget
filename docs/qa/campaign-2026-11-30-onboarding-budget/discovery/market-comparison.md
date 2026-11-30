# Market comparison: generated plans vs market (EG, AE, SA)

Prepared 2026-11-30. Static analysis only: nothing was run. Inputs: R4 browser personas (`R4-personas.jsonl`, origin/qa-report/r4-studio), R3 engine personas (`R3-personas.jsonl`, origin/qa-report/r3-units), `discovery/market-{eg,ae,sa}.md`, `discovery/engine.md`.

## 0. How to read this

Citation refs reuse the market files. `ME §n` = market-eg.md section n. `MA Sn` = market-ae.md source id (S1..S26) or `MA §n`. `MS Sn` = market-sa.md source id (S1..S22) or `MS §n`. Anything the market files mark weak, [secondary] or UNAVAILABLE stays that way here. No new sources.

- Difference = generated minus the market range (negative = below the range; "0" = inside it).
- Verdicts: Realistic / Too low / Too high / Insufficient evidence.
- Lenses on the whole-plan answers: **[Math]** arithmetic and engine correctness, **[Market]** accuracy against the market files, **[Suit]** financial suitability for that person, **[Prod]** product experience.
- Capital assumption where no city is given (R3 personas carry no city): EG = Cairo, AE = Abu Dhabi, SA = Riyadh.
- Persona choice: R4 where it exists. R3 is used for the freelancer in every country (no R4 freelancer) and for the AE low-income renter (no R4 equivalent). Egypt has no R4 debt persona; EG8 (no income) covers the "no income" slot and the R3 EG debt plan is cited in section 3.
- All R4 plans sum exactly to their income except EG8 (spend basis, income 0), EG2 first run and EG6 (see P9). All R3 and R4 amounts below were re-added by hand.

---

## 1. Egypt (EGP)

### 1.1 EG1: single low-income renter (R4, Giza)
Profile: income 7,000 (the private-sector minimum, ME §1: realistic), solo, rent 3,000 (shared flat, ME persona 1), Giza, public transport, balanced intent. Total 7,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 3,000 | Giza low tier 4,000-7,000; shared flat 3,000 (ME §2, persona 1); Giza median 8,000 (ME §2) | 0 (shared) / -1,000 to -4,000 (sole tenant) | Realistic only as a shared flat | Keep; flag that a sole tenancy is not 3,000 |
| Groceries | 719 | lean ~2,700 (GlobalCostData), very basic 1,440 (VanBasket), up to 6,600 (Wise) (ME §3, all weak) | -721 vs very basic; -1,981 vs lean | Too low | Do not size groceries below ~1,500 silently; show a deficit instead |
| Utilities | 1,500 | derived solo 500-900 (ME §3, medium confidence) | +600 to +1,000 | Too high | Solo benchmark ~700 |
| Transport | 246 | metro/bus commuter 600-1,300; persona ~800 (ME §3, §6) | -354 to -1,054 | Too low | Floor ~600 |
| Health | 164 | no price data; UHIS not live in Giza (ME §3) | n/a | Insufficient evidence | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 1,075 (15%) | no market figure for a savings rate | n/a | Insufficient evidence (see Q6) | Cap behind a market-floor essentials check |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 49, Shopping 103, Fun 82, Other (phone) 62 | dining cheap meal 150-500 (ME §3, supplement); shopping/fun no data (ME §5); phone typical 100-300 (ME §3) | dining -100; phone -38 to -238 | Insufficient evidence (shopping, fun); Too low (phone) | Phone ~150 for low income |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, sums to 7,000. It balances because everyday was shrunk to 60% of what is left after fixed lines (engine.md §1 affordability) and 40% went to the safety net. | Math |
| 2 | Fixed costs right? | Rent fine as a shared flat. Utilities 1,500 are 21% of income, about 2x the derived 500-900. | Market |
| 3 | Livable everyday? | No. Groceries 719 and transport 246 are below very-basic market levels. At market floors (rent 3,000 + utilities ~700 + groceries ~2,700 + transport ~800 + phone ~100) the person needs ~7,300 on a 7,000 income. | Market, Suit |
| 4 | Housing realistic for the city? | Only as a shared flat; 43% of income, above the 30% guide. Giza median new lease is 8,000 (ME §2). | Market |
| 5 | Debt sensible? | No debt. | n/a |
| 6 | Safety net? | 1,075 is larger than groceries (719): saving before eating. Direction is right, size is not suitable for this budget. | Suit |
| 7 | Goals affordable? | None set. | n/a |
| 8 | Warnings appropriate? | The housing warning is correct but ME §5 notes a 30% trigger fires for nearly every market renter. No warning that groceries are below a lean basket. | Market, Prod |
| 9 | Buffer meaningful? | No Buffer line; the safety net plays that role. | Suit |
| 10 | Followable? | No. Dining out 49 and Shopping 103 are about one meal and nothing else a month. | Prod |

Related run: EG1 "rent to own" (STU-03) removes rent and gives groceries 1,581, transport 542, safety net 2,365 on the same income. Groceries are still under the lean 2,700.

### 1.2 EG5: family, two school-age children (R4, Dokki)
Profile: income 20,000 (ME persona 5 judgement figure, no sourced distribution), 2 adults + 2 children, rent 9,000, private school, Dokki. Total 20,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 9,000 | Dokki/mid tier 10,000-18,000; persona 8,000-10,000 (ME §2, §6) | 0 | Realistic | none (45% of income) |
| Groceries | 377 | 2,700-6,600 per person (ME §3); 4 people ~10,800-26,400 | about -8,000 or more vs lean | Too low | Groceries must not fall under ~8,000 for 3.2-4 people; show deficit |
| Utilities | 3,000 | family 1,500-2,300 (ME §3) | +700 to +1,500 | Too high | Family ~1,900 |
| Transport | 45 | persona ~1,500 incl. fuel (ME §6); metro 10-15 per trip (ME §3) | -1,455 | Too low | Floor ~1,000 |
| Health | 60 | no data (ME §3) | n/a | Insufficient evidence (60 for four people is implausible but unsourced) | none |
| School/childcare | 6,000 | national private ~3,000/child [unsourced]; international 6,700-16,000 per child (ME §3, weak) | n/a | Insufficient evidence | User-entered; keep |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 860, Buffer 658 | no market figure | n/a | Insufficient evidence | none |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining, Shopping, Fun, Family, Other: no lines | no data | n/a | Insufficient evidence (zero lines is itself odd) | n/a |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 20,000 exactly. | Math |
| 2 | Fixed costs right? | Rent and school plausible; utilities 3,000 is ~1.3-2x the family estimate. Fixed total 18,000 = 90% of income. | Market |
| 3 | Livable everyday? | No. Groceries 377, transport 45, health 60 for four people. At the lean grocery floor alone the plan is ~7,000 short. | Market, Suit |
| 4 | Housing realistic? | Yes for Dokki. 45% of income. | Market |
| 5 | Debt sensible? | None. | n/a |
| 6 | Safety net? | 860 (4%) is small but not the issue. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Not visible in the run data. A plan that leaves 377 for food should say income cannot cover this household. | Prod |
| 9 | Buffer meaningful? | No: Buffer 658 sits beside groceries of 377. Money is parked while essentials are starved. Consistent with the AI-refinement and repair padding path (ENG-01/ENG-13), not proven here. | Math, Suit |
| 10 | Followable? | No. A family cannot eat on 377 EGP a month; the number would be ignored on day one. | Prod |

Persona caveat: 20,000 with 6,000 school fees and 9,000 rent is a stress case by construction (ME §6 says the 20,000 is judgement). The plan's failure to say so is the finding, not the persona.

### 1.3 EG freelancer (R3, EG-variable-freelancer, Cairo assumed)
Profile: stated income 30,000, plan income 14,000 (the low-month basis), solo, rent 6,000, taxi mode, tax reserve 10%, annual travel. Placeholder income is unrealistic: ME persona 4 puts freelancer pay at 6,000-18,000, mean ~11,000 [judgement]. 30,000 is 2.7x that mean, and even the low month 14,000 is above the mean.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 6,000 | Alexandria median 7,000, Cairo 10,000, low tier 4,000-7,000 (ME §2) | -1,000 vs Alexandria median; 0 vs low tier | Realistic | none (43% of plan income) |
| Groceries | 1,295 | 2,700-6,600 (ME §3) | -1,405 | Too low | see P1 |
| Utilities | 1,500 | 500-900 solo (ME §3) | +600 to +1,000 | Too high | ~700 |
| Transport | 907 | taxi 44 rides x 60-100 = 2,600-4,400 (ME §3, derived); public 600-1,300 | -1,700 to -3,500 (taxi); 0 (public) | Too low for taxi mode | Match range to the mode chosen |
| Health | 207 | no data | n/a | Insufficient evidence | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 76, Buffer 69, Yearly costs 1,250, Tax reserve 1,400 | no Egypt tax or reserve source | n/a | Insufficient evidence (market); Too low as a safety net for variable income (see Q6) | Floor the net |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 518, Shopping 389, Fun 311, Other 78 | dining cheap meal 150-500; others no data; phone 100-300 | other -22 to -222 | Insufficient evidence (shopping, fun); Too low (phone) | none |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 14,000. The plan balances against the low month, not the stated 30,000. | Math |
| 2 | Fixed costs right? | Rent ok, utilities high. | Market |
| 3 | Livable everyday? | Groceries and taxi budget are about half of market lean levels. | Market |
| 4 | Housing realistic? | Yes for Alexandria/Cairo low tier. | Market |
| 5 | Debt sensible? | None. | n/a |
| 6 | Safety net? | 76 per month is about 0.5% of plan income. A variable earner's target is 6 months (engine.md §1 slack step 2) so this is a token amount, though the person holds 14,000 savings (R3 facts). | Suit |
| 7 | Goals? | None; yearly travel set-aside 1,250 is spending, not saving (ENG-19). | Math |
| 8 | Warnings appropriate? | The R3 run records risks, but the placeholder 30,000 vs 14,000 gap is not explained as surplus (ENG-22). | Prod |
| 9 | Buffer meaningful? | 69 is not. | Suit |
| 10 | Followable? | Mostly. Tax 1,400 and yearly 1,250 are the lines a freelancer will follow; the 76 net will not register. | Prod |

### 1.4 EG8: no income, rent covered by savings (R4, Giza)
Profile: income 0, rent 5,000 (ME persona 8: 4,000-6,000), Giza. Spend-basis total 19,690 (engine.md §1: income = 1.1 x planned spend).

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 5,000 | 4,000-6,000 (ME §6 #8, §2) | 0 | Realistic | none |
| Groceries | 4,750 | 2,700-6,600 (ME §3) | 0 | Realistic (market); Too high for a no-income person on savings | Lean tier for zero-income |
| Utilities | 1,500 | 500-900 solo | +600 to +1,000 | Too high | ~700 |
| Transport | 1,140 | public 600-1,300 | 0 | Realistic | none |
| Health | 760 | no data | n/a | Insufficient evidence | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 1,119, Retirement 168, Buffer 503 (1,790 total) | no market figure | n/a | Too high for a person with no income (suitability) | See ENG-06 |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 1,900, Shopping 1,425, Fun 1,140, Other 285 | dining top of ME §5 band 2,000-5,000 "balanced"; shopping, fun no data | n/a | Insufficient evidence (market); Too high for suitability | Minimal lifestyle tier |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Against a made-up income of 19,690 only; actual income 0. | Math |
| 2 | Fixed costs right? | Rent yes; utilities high. | Market |
| 3 | Livable everyday? | Yes, and then some: 19,690 a month is a comfortable lifestyle that savings cannot carry. | Suit |
| 4 | Housing realistic? | Yes. | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 1,119 plus retirement 168 for someone with zero income (ENG-06). | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | No runway warning is in the data; the plan cannot be activated by the review flow (ENG-21 candidate P0). | Prod |
| 9 | Buffer meaningful? | 503 on a spend basis is the cushion treated as slack, not real money (ENG-06). | Math |
| 10 | Followable? | Not as a plan: nothing ties it to the savings the person lives on. | Prod |

---

## 2. United Arab Emirates (AED)

### 2.1 AE-low: single low-income renter (R3, AE-single-low-income-renter, Abu Dhabi assumed)
Profile: income 5,000 (placeholder; inside the lower-middle band 4,000-9,000, MA §2; MA S15 EBP cut-off 4,000), solo, rent 1,500, public transport. Total 5,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 1,500 | shared room in Sharjah Al Nahda ~1,300 (MA §7 #1, S2); Abu Dhabi studio Khalifa City 3,250, 1BR 4,917 (MA S1) | 0 (shared); -1,750 to -3,417 (sole) | Realistic only if shared; Too low for a sole tenant | Placeholder rent should be >= 3,250 unless shared |
| Groceries | 595 | single 600-1,200, frugal 400-800 (MA S23, weak) | -5 vs typical; 0 vs frugal | Realistic | none |
| Utilities | 450 | 1BR DEWA winter 400-600, summer 700-1,100 (MA S9, weak); all-in with fee and internet 1,100-1,300 (MA §6) | 0 (DEWA only); -650 to -850 (all-in) | Realistic if DEWA only; Too low all-in | Split internet and housing fee |
| Transport | 275 | Silver Nol 140/230/350 (MA S11) | 0 | Realistic | none |
| Health | 229 | EBP 44-67 per month; employer pays (MA S15, secondary) | +162 to +185 | Too high | 50-100 default; ask who pays |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 1,311 (26%) | no market figure | n/a | Insufficient evidence (market); Too high (suitability) | Cap by a share of income |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 137, Shopping 229, Fun 137, Other 137 | cheap meal ~46 (MA S22); mobile 125+ (MA S24); shopping/fun none (MA §6) | 0 on dining, phone | Realistic (dining, phone); Insufficient evidence (shopping, fun) | none |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 5,000. | Math |
| 2 | Fixed costs right? | Rent only plausible as a share; utilities ok if DEWA only. | Market |
| 3 | Livable everyday? | Yes at lean market levels (groceries 595, transport 275). | Market |
| 4 | Housing realistic? | Only shared (see table). | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 26% of income into a net with 0 savings (thin-net rule, horizon 2 months, engine.md §1). Fast but heavy for 5,000. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Housing 30% is under the 35% line, so no warning at 1,500; at a realistic 3,250 (65%) it would fire. | Market |
| 9 | Buffer meaningful? | No Buffer; the net absorbs slack. | Suit |
| 10 | Followable? | Yes; amounts are round and sensible except health 229. | Prod |

### 2.2 AE5: family, two children in school (R4, Abu Dhabi)
Profile: income 30,000 (ME-style persona #5, estimate), 2 adults + 2 children, rent 8,667 (2BR Khalifa City 104,000/yr, MA S1, flagged thin-sample), school 8,830 (2 x 52,973/yr). Total 30,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 8,667 | Abu Dhabi 2BR tiers 70,000-128,000/yr = 5,833-10,667 (MA S1) | 0 | Realistic (caveat: Khalifa City 2BR flagged anomalous) | none |
| Groceries | 1,929 | family of four 2,000-4,000 (MA S23, weak) | -71 | Too low (marginal) | ~2,500-3,000 |
| Utilities | 900 | Abu Dhabi tariff UNAVAILABLE (MA S25); Dubai 2BR all-in 1,300-2,000 (MA §6) | -400 to -1,100 (Dubai proxy) | Insufficient evidence (Abu Dhabi); Too low vs Dubai proxy | Split internet and fee |
| Transport | 223 | car running ~900-1,200 (MA §6, derived from S10, S12, S14); Silver pass 230 | -680 to -980 if car | Too low if car; Realistic for one pass | Ask mode; car 1,100 |
| Health | 371 | dependants usually sponsor-paid (MA S15) | n/a | Insufficient evidence | none |
| School/childcare | 8,830 | ADEK single schools 27,000-52,973/yr per child, Al Dar 52,973 (MA §4, school pages) | 0 | Realistic (single-school evidence only; ADEK table UNAVAILABLE) | none |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 3,119 (10%), Buffer 1,872 (6%) | no market figure | n/a | Insufficient evidence | none |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 890, Shopping 1,391, Fun 1,020, Family 649, Other 139 | dining ~46 per cheap meal; phone 125+ per adult (MA S22, S24); shopping/fun none | other -111 vs 2 phones | Realistic (dining); Too low (phone); Insufficient evidence (rest) | Phone x adults ~250-300 |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 30,000 exactly. | Math |
| 2 | Fixed costs right? | Rent, school fine. Housing + school 17,497 = 58% of income (MA §7 #5). Utilities uncertain. | Market |
| 3 | Livable everyday? | Mostly: groceries at the floor of the family range, transport low if there is a car. | Market, Suit |
| 4 | Housing realistic? | Yes (29%). | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 3,119 plus 1,872 Buffer = 17% saved. Sensible for a one-earner family with 58% fixed. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | 29% housing is under 35%, so none; the 58% housing+school share goes unflagged because only housing is checked. | Prod |
| 9 | Buffer meaningful? | Yes, 6% beside a funded net. | Suit |
| 10 | Followable? | Yes; the plan is coherent and has realistic lines. | Prod |

### 2.3 AE7: several debts (R4, Dubai Silicon Oasis)
Profile: income 12,000, solo, 1BR rent 5,417 (65,000/yr, MA S3), debt_crusher intent. R4 tag records "build hang" (Studio build did not complete). Total 12,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 5,417 | Silicon Oasis 1BR 65,000/yr (MA S3), budget tier 4,580-5,500 | 0 | Realistic (45% of income) | none |
| Groceries | 608 | single 600-1,200 (MA S23) | 0 | Realistic | none |
| Utilities | 450 | DEWA 400-600 winter; housing fee 5% of rent = 271 (MA S8); internet 272-429 (MA S24); all-in ~950-1,300 | -500 to -850 all-in | Too low all-in | Split fee and internet |
| Transport | 203 | car running 1,100 (MA §7 #7); Silver pass 230 | -897 if car kept; -27 vs pass | Too low if car; Realistic for Nol | Ask mode |
| Health | 169 | employer-paid usual (MA S15) | n/a | Insufficient evidence | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | Card 600, Loan 1,800, Extra payoff 284 = 2,684 (22%) | market persona: car loan 1,500 + loan 1,800 + card 600 = 3,900, all illustrative (MA §7 #7) | car loan missing | Insufficient evidence (debt amounts unsourced; car finance UNAVAILABLE) | Confirm the car line was entered |
| Savings | Safety net 1,321 (11%) | no market figure | n/a | Insufficient evidence | none |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 338, Shopping 405, Fun 304, Other 101 | cheap meal ~46; mobile 125+ | other -24 | Insufficient evidence (shopping, fun); Too low (phone) | Phone ~150 |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 12,000. | Math |
| 2 | Fixed costs right? | Rent right; utilities low all-in; fixed + debt = 8,267 = 69% of income. | Market |
| 3 | Livable everyday? | Groceries fine; transport only if no car. | Market |
| 4 | Housing realistic? | Yes, 45%. | Market |
| 5 | Debt sensible? | Minimums at face value, 22% of income, extra 284 on the card (engine.md §1 slack step 1). The market persona has a 1,500 car loan that does not appear. | Math, Market |
| 6 | Safety net? | 1,321 is 4.6x the extra paid to the 25%-APR card (assumed APR, engine.md). Debatable for a debt_crusher. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Debt share 22% is under 36%; housing 45% is above the 35% line and fires. | Market |
| 9 | Buffer meaningful? | No Buffer line. | Suit |
| 10 | Followable? | The "build hang" tag is the product problem; the plan itself is followable. | Prod |

### 2.4 AE freelancer (R3, AE-variable-freelancer, Abu Dhabi assumed)
Profile: stated income 20,000, plan income 9,000 (low month), solo, rent 4,000, taxi mode, tax reserve 10%. Placeholder income is unrealistic: MA §7 #4 puts the freelancer at 4,000-18,000, mean 11,000 [estimate]; 20,000 is above the range top and 9,000 is above the sourced low of 4,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 4,000 | Abu Dhabi studio-1BR 3,250-4,917 (MA S1); Dubai JVC 1BR 6,667 (MA §7 #4) | 0 (Abu Dhabi); -2,667 (Dubai JVC) | Realistic for Abu Dhabi; Too low for Dubai | none |
| Groceries | 622 | single 600-1,200 (MA S23) | 0 | Realistic | none |
| Utilities | 450 | 1BR DEWA 400-600 winter (MA S9); seasonal | 0 (winter) | Realistic if DEWA only | Seasonal uplift |
| Transport | 622 | Nol 230 + taxi ~400 = 630 (MA §7 #4); taxi-only 15 km trip ~43 (MA S13) | 0 (mixed); -300 for taxi-only | Realistic for the persona; Too low taxi-only | Match mode |
| Health | 173 | self-purchase non-EBP premiums UNAVAILABLE (MA S15) | n/a | Insufficient evidence | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 118, Buffer 106, Yearly 833, Tax reserve 900 | UAE income is "no income tax" (MA §2 header) | tax reserve +900 unsupported | Too high (tax reserve, no personal income tax in the market file); Too low (net) | See ENG-02, H-4 |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 346, Shopping 415, Fun 311, Other 104 | no data (MA §6) | n/a | Insufficient evidence | none |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 9,000. | Math |
| 2 | Fixed costs right? | Yes, aside from the 10% "tax" line the user answered. | Market |
| 3 | Livable everyday? | Yes at lean levels. | Market |
| 4 | Housing realistic? | Yes for Abu Dhabi, 44% of plan income; Dubai persona is 167% of a 4,000 month (MA §7 #4). | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 118 is 0.3% of income; a 6-month target (engine.md) would be ~35,000. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Not visible. The tax risk copy fires regardless of country (ENG-10, H-4). | Prod |
| 9 | Buffer meaningful? | 106 is not. | Suit |
| 10 | Followable? | Mostly; the tax and net lines are the odd ones. | Prod |

---

## 3. Saudi Arabia (SAR)

### 3.1 SA9: supports extended family (R4, Riyadh)
Profile: income 5,500, solo, rent 2,000 (Riyadh studio average, MS S7), public/ride-hail. R4 tag "build 500" (server error on build). Remittance in market persona #9 is 1,500 (assumption, no source); the plan has no Family line at all. Total 5,500. Income is realistic for a Saudi low band 5,000-8,000 or an above-median expat (MS §3).

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 2,000 | Riyadh studio 2,000 avg, range 1,500-3,000 (MS S7) | 0 | Realistic (36% of income) | none |
| Groceries | 570 | derived 520-720 per person (MS S3, medium) | 0 | Realistic | none |
| Utilities | 350 | electricity 150-350 + water 20-100 (MS S6); internet 230-345 extra (MS S18) | 0 (excl. internet) | Realistic excluding internet | Re-check after 2027-01-01 (+17% plus 70-100 fixed) |
| Transport | 238 | Metro 140 + ride-hail ~110 (MS S15) | 0 | Realistic (Riyadh) | none |
| Health | 190 | employer pays premium (MS S20) | 0 | Realistic for out-of-pocket | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 1,543 (28%) | no market figure | n/a | Insufficient evidence (market); Too high (suitability) | See Q6 |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 57, Shopping 285, Fun 143, Other 124; support line absent | mobile 75-120 (MS S18); dining, shopping, fun no data (MS §6); remittance no data | support: persona 1,500 vs 0 | Realistic (phone); Insufficient evidence (rest, support amount) | Surface the support line |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 5,500. | Math |
| 2 | Fixed costs right? | Yes, but the family support the persona pays is missing. | Market, Prod |
| 3 | Livable everyday? | Yes, at market levels. | Market |
| 4 | Housing realistic? | Yes; 36% crosses the 33% warning, and MS §6 says a low earner is always flagged. | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 28% of income goes to the net while the persona's real obligation (1,500 support, ~27%) is not planned. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Housing fires; no warning for omitted support. | Prod |
| 9 | Buffer meaningful? | No Buffer. | Suit |
| 10 | Followable? | Not without the support line: the actual cash flow is wrong by ~1,500. | Prod |

### 3.2 SA5: family with children, private school (R4, Jeddah)
Profile: income 18,000 (the Saudi average household, MS S3 2026-adj 19,100), 2 adults + 2 children, rent 5,500, school 6,600 (2 x 3,300). Total 18,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 5,500 | Jeddah family 2-3 bed 4,000-8,000 (MS S8) | 0 | Realistic | none |
| Groceries | 1,034 | derived 520-720 per person, so 4 people 2,080-2,880 (MS S3; persona 5 uses 720 x 4) | -1,046 to -1,846 | Too low | Floor ~2,000 |
| Utilities | 800 | 450-800 excl. internet; with fiber 230-345 up to ~1,300 (MS S6, S18) | 0 | Realistic (borderline) | none |
| Transport | 144 | fuel 330-520 (MS S13); car finance 1,431+ (MS S17, persona 5); Jeddah public fare UNAVAILABLE | -186 to -376 if car | Too low if car; Insufficient evidence otherwise | Ask mode |
| Health | 230 | employer covers family (MS S20) | 0 | Realistic out-of-pocket | none |
| School/childcare | 6,600 | typical 39,625/yr = 3,300 per child; range 2,050-4,700 (MS S19) | 0 | Realistic | none |
| Debt | none | persona 5 car finance 1,431 not in the plan | -1,431 if the car exists | Insufficient evidence (input unknown) | Check the car answer |
| Savings | Safety net 2,193 (12%) | no market figure | n/a | Insufficient evidence | none |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 258, Shopping 502, Fun 287, Family 359, Other 93 | phone 75-120 per line (MS S18); rest no data | other -167 to -400 vs 2 lines + fiber | Too low (phone); Insufficient evidence (rest) | Phone x adults |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 18,000. | Math |
| 2 | Fixed costs right? | Rent, utilities, school at market; fixed 12,900 = 72%. | Market |
| 3 | Livable everyday? | Groceries 1,034 for four people is about half the derived range; transport 144 unlikely. | Market |
| 4 | Housing realistic? | Yes, 31%. | Market |
| 5 | Debt? | None entered. | n/a |
| 6 | Safety net? | 2,193 = 12%; fine for the budget. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | Housing is below 33%, no flag; 72% fixed goes unflagged. | Prod |
| 9 | Buffer meaningful? | No Buffer. | Suit |
| 10 | Followable? | Mostly, except groceries and transport. | Prod |

### 3.3 SA7: several debts incl. car instalment (R4, Riyadh)
Profile: income 11,000 (market persona 7 figure), solo, rent 2,500 (1-bed average, MS S7), debt_crusher. Total 11,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 2,500 | Riyadh 1-bed 2,500 avg (MS S7) | 0 | Realistic (23%) | none |
| Groceries | 674 | 520-720 (MS S3) | 0 | Realistic | none |
| Utilities | 350 | 200-450 excl. internet (MS §6) | 0 | Realistic excluding internet | none |
| Transport | 674 | fuel 330-520 (MS S13); insurance UNAVAILABLE; owned car ~900 (MS §6) | -226 vs 900 owned | Realistic for fuel plus basics; Insufficient evidence on insurance | Car running ~900 |
| Health | 150 | out-of-pocket ~200 | -50 | Realistic | none |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | Card 800, Loan 1,200, Car loan 1,431, Extra 417 = 3,848 (35%) | Corolla base instalment 1,431-1,496 (MS S17); card, loan unsourced test values | 0 (car) | Realistic (car); Insufficient evidence (card, loan) | none |
| Savings | Safety net 1,613 (15%) | no market figure | n/a | Insufficient evidence | none |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 270, Shopping 524, Fun 300, Other 97 | mobile 75-120 | 0 | Realistic (phone); Insufficient evidence (rest) | none |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 11,000. | Math |
| 2 | Fixed costs right? | Yes; fixed + debt = 6,281 = 57%. | Market |
| 3 | Livable everyday? | Yes. | Market |
| 4 | Housing realistic? | Yes. | Market |
| 5 | Debt sensible? | Minimums met; the 417 extra goes to the card. Debt minimums 31% (35% with extra) sit just under the 36% warning line. Discretionary (dining 270 + shopping 524 + fun 300 = 1,094) is 2.6x the extra payoff despite a debt_crusher intent. | Math, Suit |
| 6 | Safety net? | 1,613 is 3.9x the extra payoff. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | None fire (31% < 36%); the market persona expects "above 40%" (MS §7 #7) because debt service is higher there. | Market |
| 9 | Buffer meaningful? | No Buffer line. | Suit |
| 10 | Followable? | Yes. | Prod |

### 3.4 SA freelancer (R3, SA-variable-freelancer, Riyadh assumed)
Profile: stated income 16,000, plan income 8,000 (low month), solo, rent 3,000, taxi, tax reserve 10%. Placeholder income unrealistic: MS persona 4 gives 6,000-14,000 (mean 9,500, MS S21 anchor); 16,000 is above the range, 8,000 above the sourced low of 6,000.

| Category | Generated | Market range (ref) | Difference | Verdict | Recommended adjustment |
|---|---|---|---|---|---|
| Housing | 3,000 | Riyadh 1-bed 2,500 avg, range 2,000-5,500 (MS S7) | +500 vs avg; 0 vs range | Realistic | none (38% of plan income) |
| Groceries | 666 | 520-720 (MS S3) | 0 | Realistic | none |
| Utilities | 350 | 200-450 excl. internet | 0 | Realistic excluding internet | none |
| Transport | 592 | ride-hail ~800 for the persona (MS §7 #4); 40 trips x 25 = 1,000 (MS S16, dated) | -208 to -408 | Too low | ~800 for taxi mode |
| Health | 148 | self-insured 333-500 (MS S20, blog) | -185 to -352 | Too low if self-insured | Self-insured option |
| School/childcare | none | n/a | n/a | n/a | n/a |
| Debt | none | n/a | n/a | n/a | n/a |
| Savings | Safety net 280, Buffer 254, Yearly 667, Tax reserve 800 | no KSA tax data in market-sa | n/a | Insufficient evidence (tax); Too low (net) | See H-4 |
| Goals | none | n/a | n/a | n/a | n/a |
| Other lifestyle | Dining 333, Shopping 518, Fun 296, Other 96 | phone 75-120 | 0 | Realistic (phone); Insufficient evidence (rest) | none |

Whole plan:

| # | Question | Answer | Lens |
|---|---|---|---|
| 1 | Balances? | Yes, 8,000 (against the low month). | Math |
| 2 | Fixed costs right? | Yes. | Market |
| 3 | Livable everyday? | Yes at market levels, transport slightly low. | Market |
| 4 | Housing realistic? | Yes. | Market |
| 5 | Debt? | None. | n/a |
| 6 | Safety net? | 280 = 3.5% of plan income; low for a variable earner. | Suit |
| 7 | Goals? | None. | n/a |
| 8 | Warnings appropriate? | The self-employed tax risk copy fires whatever the country (ENG-10, H-4). | Prod |
| 9 | Buffer meaningful? | 254, small. | Suit |
| 10 | Followable? | Yes. | Prod |

---

## 4. Cross-persona patterns

Where the "ENG" cause is shown it is from `engine.md` §4. Where none exists the cause is listed as formula behaviour (engine.md §1), not a defect.

**P1. Placeholder incomes are unrealistic in many R3 personas.** The R3 figures were "pending market research". Against the market files:

| Country | R3 persona | R3 income | Market anchor | Judgement |
|---|---|---|---|---|
| EG | low-income renter | 9,000 | minimum 7,000-8,000 (ME §1) | high |
| EG | median renter | 18,000 | Cairo median ~9,000-10,000 (ME §1) | ~2x |
| EG | freelancer | 30,000 expected | persona 6,000-18,000, mean ~11,000 (ME §6) | 2.7x |
| EG | family, couple, debts, supports | 35,000 / 25,000 / 22,000 / 20,000 | personas 20,000 / 12,000 / 14,000 / 15,000 (ME §6) | 1.3-2x |
| AE | low-income | 5,000 | 3,800 (MA §7 #1); EBP under 4,000 | slightly high, plausible |
| AE | freelancer | 20,000 | 4,000-18,000, mean 11,000 (MA §7 #4) | above range |
| AE | couple, debts, supports | 18,000 / 15,000 / 14,000 | 15,000 / 12,000 / 7,500 (MA §7) | 1.2-1.9x |
| SA | low-income | 4,500 | expat low 1,800-3,000, Saudi low 5,000-8,000 (MS §3) | between bands |
| SA | median | 10,000 | expat median ~3,900, Saudi ~14,500 (MS §3) | no single median |
| SA | freelancer | 16,000 | 6,000-14,000, mean 9,500 (MS §7 #4) | above range |
| SA | couple, supports | 15,000 / 12,000 | 7,000 / 5,500 (MS §7) | ~2x |

Effect: R3 plans for these personas look healthier than the market allows. Re-run at the market incomes before judging any R3 balance. Comfortable and high bands are judgement in all three files (ME §1, MA §2, MS §3): Insufficient evidence.

**P2. Everyday essentials collapse below market floors when fixed costs are high.** Evidence: EG1 groceries 719 vs 2,700 lean; EG5 groceries 377, transport 45, health 60; EG2 (ENG-01 run) groceries 181, transport 43, health 29; SA5 groceries 1,034 for four vs 2,080-2,880. Cause: everyday is scaled by `min(1, 0.6 x (capacity - fixed) / sum of benchmarks)`, then groceries, health and transport floor at 70% of that blend (engine.md §1 everyday sizing). Repair can then take them to 49% (ENG-13). The plan balances by shrinking food rather than telling the person income cannot cover the household. Benchmarks themselves are mostly Realistic (ME §5, MA §6, MS §6): the output is wrong, not the table.

**P3. Safety net takes the money left after fixed lines, ahead of food.** EG1 net 1,075 > groceries 719; AE-low 1,311 (26%); SA9 1,543 (28%); AE2 (R4) 3,030 on 10,000. Cause: the 60/40 split between everyday and slack, thin-net horizon 2 months (engine.md §1 slack step 2). Design choice, not a defect. Suitability issue: the net can exceed groceries.

**P4. Egypt utilities benchmark is too high.** EG1, EG8, EG freelancer all 1,500 vs derived 500-900 (ME §3, ME §5 verdict "Too high"); EG5 3,000 vs 1,500-2,300. UAE and Saudi go the other way: all-in UAE utilities are low (AE7 450 vs 950-1,300; AE5 900 vs 1,300-2,000 Dubai proxy), and SA utilities exclude internet (MS §6).

**P5. Rent can be lowered by the AI refinement (ENG-01).** EG2 (R4): the same persona gives Rent 7,500 in one run and 5,625 in another (exactly 75%), with Buffer 1,898 and groceries 181. The plan under-budgets a bill the person pays in full.

**P6. Variable-income personas: token net, token buffer, doubtful tax line.** EG freelancer net 76 / buffer 69; AE 118 / 106; SA 280 / 254. Tax reserve 10% is asked in AE and SA although the market files give no personal-income-tax basis there (MA §2 "no income tax"; market-sa has no KSA tax data), see H-4, ENG-10. A tax line cut by repair is ENG-02. Plan basis is the low month, measured against projected income on the plan page (ENG-22). Yearly costs (travel) count as saving (ENG-19).

**P7. Supports-others handling.** Two opposite failures. (a) Double count (ENG-03): R3 supports persona shows both "Family support" and a Family line in every country (EG 3,000 + Family 570; AE 2,500 + 760; SA 2,000 + 380). (b) Missing: R4 SA9 and R4 EG9 show no support line at all although the persona pays it; EG9 total is balanced without it. Cause of (b) not found in engine.md: hypothesis that the Studio answer is not reaching the engine.

**P8. No-income plans spend as if income existed.** R4 EG8 19,690 including safety net, retirement and buffer (ENG-06); R3 EG no-income planIncome 16,024 (groceries 4,750), AE 5,311, SA 4,782. The Studio run is also not activatable (ENG-21, P0 candidate) and Other-country no-income plans use the ratio table that gives zero lines (ENG-05).

**P9. Incomplete drafts produced by the browser flow.** EG2 "mixed via onboarding" returns only Rent 7,500 and Utilities 1,500 (9,000 on a 10,000 income: 1,000 unassigned). EG6 returns Rent 13,000 and Utilities 2,000 = 15,000 against an income of 12,000 and no everyday lines. Company housing (AEC) has no safety net and a Buffer of 7,101 (71% of 10,000). Not engine bugs on their own; a plan page that shows no food and no net should warn.

**P10. Buffer as unassigned parking.** AEC Buffer 7,101 (71%); SA10 (R4) Buffer 9,603 beside a 1,667 goal; SA3 11,591 (46%); EG5 Buffer 658 next to groceries 377. Cause: Buffer = income minus lines (engine.md §1 slack step 6). Meaningful as a cushion in AE5 (6%), meaningless when essentials are starved.

**P11. Housing warning fires for almost everyone.** EG1 43%, EG5 45%, AE7 45%, SA9 36%, EG freelancer 43%. Each market file says the single threshold fits only as a guide (ME §5 "Too low as a trigger for new-lease renters"; MA §6 "fire for most low and median earners"; MS §6 "expect it to fire often"). Combined with P2 the user sees a housing alarm but no food alarm.

**P12. Health lines overlap or mis-state who pays.** EG family (R3) shows "Health costs 800" plus a Health 643 line (ENG-09). AE-low health 229 vs 44-67 premium where the employer pays (MA S15). SA health 148-230 is out-of-pocket realistic only because the employer pays (MS S20).

**P13. Debt plans.** All three countries keep minimums at face value. R3 EG debt plan: card 2,000 + loan 4,500 + instalments 1,500 = 8,000 = 36.4% of 22,000, so the 36% warning applies (engine.md: text only, ENG-17). AE (30%) and SA (30%) do not trigger. Persona incomes in P1 are higher than the market personas.

**P14. Dependant benchmark overlaps school and ignores the child's real cost (H-3).** AE per dependant 700 is "Too low if school is included" (MA §6); SA 500 sits below the derived grocery 720 per person (MS §6). Schooling stays a separate line (EG5 6,000, AE5 8,830, SA5 6,600), which is right.

---

## 5. Benchmark-table recommendations

The current values are from engine.md §1. Confidence is the strength of the market file's evidence, not the importance of the change.

### 5.1 Egypt (EGP)

| Benchmark | Current | Recommendation | Confidence |
|---|---|---|---|
| Utilities solo / couple / family | 1,500 / 2,000 / 3,000 | ~700 (500-900) / ~1,000 (700-1,300) / ~1,900 (1,500-2,300); add a summer uplift or separate AC line | Medium (water and piped gas unsourced) |
| Groceries per person min / bal / comf | 3,500 / 5,000 / 8,000 | Keep. Add a hard floor in the engine of ~1,500 (very basic) per person; below it show a shortfall, not a smaller number | Medium |
| Transport public / car / taxi / walk | 1,200 / 4,500 / 3,500 / 300 | Keep public (600-1,300), car as low end for heavy commuters, taxi plausible; no change | Medium public; Low taxi, car |
| Phone per adult | 300 | ~150 for low income (typical 100-300) | Low |
| Per dependant | 3,000 | Insufficient evidence; keep non-school only and enter school separately (international 6,700-16,000) | Low |
| Health, shopping, fun, supporting others | 800 / 500-4,000 / 400-3,000 / 1,500 | No change; Insufficient evidence | Low |
| Housing warning | 30% single | Tiered: amber 30%, red 50%, "rent exceeds income" state | Medium |

### 5.2 United Arab Emirates (AED)

| Benchmark | Current | Recommendation | Confidence |
|---|---|---|---|
| Utilities solo / couple / family | 450 / 600 / 900 | Keep as DEWA-only winter, and add separate lines: housing fee 5% of annual rent/12 (Dubai), internet 272-429. All-in ~1,100-1,300 solo (1BR), 1,300-2,000 family | Medium-low (broker blogs; Abu Dhabi and Sharjah tariffs UNAVAILABLE) |
| Health per person | 250 | Default 0-70 when employer-paid or EBP; 250 only when self-insured | Low-medium |
| Groceries per person | 650 / 900 / 1,300 | Keep; minimum may drift to ~700 (food +9.1% y/y, MA S17) | Medium |
| Transport public / car / taxi / walk | 300 / 1,100 / 900 / 100 | Public 230-350 per commuter times commuters; car 1,100 as running costs only (fuel +53% y/y; recheck December prices); taxi 900 keep | Medium (car), High (Nol, official) |
| Per dependant | 700 | Non-school only; school as separate line (KHDA Outstanding 2,457-9,317; ADEK single schools ~4,400-5,700) | Medium |
| Phone per adult | 150 | Keep (mobile only); internet separate | Low |
| Dining, shopping, fun, supporting others | 150-1,200 / 250-1,500 / 150-1,100 / 800 | No change; Insufficient evidence for shopping, fun, supporting | Low |
| Housing warning | 35% | Amber 35%, red 50% | Medium |
| Freelancer tax default | 15% reserve when unanswered | Do not default to a tax reserve in the UAE | Medium (market file states "no income tax") |

### 5.3 Saudi Arabia (SAR)

| Benchmark | Current | Recommendation | Confidence |
|---|---|---|---|
| Groceries per person | 600 / 900 / 1,400 | Keep (derived 520-720); comfortable tier has no direct source | Medium |
| Utilities solo / couple / family | 350 / 500 / 800 | Keep as excluding internet; add fiber 230-345 as its own line; recheck after 2027-01-01 (electricity +17% plus 70-100 fixed) | Medium |
| Transport public / car / taxi / walk | 250 / 900 / 800 / 80 | Public Riyadh 250 only (Jeddah, Dammam Insufficient evidence); car running only, finance as a debt line (1,431+); taxi 800 low for daily commuters (~1,100) | Medium Riyadh; Low others |
| Health per person | 200 | Keep for out-of-pocket; add self-insured option 333-1,000 | Medium-low |
| Phone per adult | 130 | Keep, mobile only (75-120) | Medium |
| Per dependant | 500 | ~700 for non-school (derived grocery per person 720); school separate (2,050-4,700 per child, MS S19) | Low |
| Supporting others | 400 | Insufficient evidence; keep as user-entered | Low |
| Housing warning | 33% | Keep as guide, softer wording under ~5,000 income | Medium |
| Freelancer tax default | 15% reserve when unanswered | No KSA source in market-sa: Insufficient evidence; do not default without a source | Low |
| Dining, shopping, fun | 150-1,500 | No change; Insufficient evidence | Low |

### 5.4 Engine behaviours worth fixing before benchmark tuning
1. Replace the shrink-to-floor behaviour in P2 with a visible deficit when income cannot cover a market-floor household. Highest value, all three countries.
2. Keep the AI refinement from touching fixed obligations (ENG-01, ENG-02).
3. Resolve the support-line double count (ENG-03) and check why support is missing in R4 SA9 and EG9.
4. Block saving or payoff lines on a no-income spend basis (ENG-06, ENG-21).
5. Re-run the R3 personas at market incomes (P1) before treating any R3 result as a market finding.

## 6. Evidence gaps that cap these verdicts

Egypt: no CAPMAS HIECS 2021/22 spending tables, no private health or national-language school prices (ME §4). UAE: no 2024 HIES results, no Abu Dhabi or Sharjah utility tariffs, no car finance (MA §8). Saudi: GASTAT category shares unread, no dining, shopping, remittance, car insurance sources (MS §0). Shopping, fun and supporting-others verdicts are Insufficient evidence in all three countries. R4 data only has the lines and an optional tag, not the answers, risks or warnings shown in the UI, so warning and product-experience answers are limited to what the tags record.
