# 05. Country values and exchange rates (research, 2026-12-01)

Status: research file, new, nothing references it yet. Every figure below was read from a page fetched on 2026-12-01; where a page gives its own date, that date is shown. `null` means not verified. Field names match `simulation/data/snapshot.js` (`perUnit`/`perUsd`, `asOf`, `src`, `apr`). Machine copy: `05-country-values.json`.

## A. Exchange rates against the US dollar

- Sources: (1) open.er-api.com/v6/latest/USD, updated 2026-12-01 00:02 UTC, 166 currencies. (2) fawazahmed0 currency-api via cdn.jsdelivr.net, dated 2026-11-30. (3) ECB daily reference rates, 2026-12-01, 29 currencies, crossed through USD (frankfurter.dev serves the same ECB data, max difference 0.004 percent, so it is not a separate source).
- Rule: kept only if every available pair is within 1.5 percent. Caveat: source 2 is a community aggregate that may share upstream feeds with source 1; independence is likely, not proven. Source dates differ by up to a day.
- **Result: 142 currencies pass.** Decimals are ISO 4217 minor units from SIX list-one (published 2026-09-17).
- Failed (more than 1.5 percent apart): AFN 2.212%, AOA 1.934%, BWP 2.215%, ILS 1.75%, IRR 5.388%, LBP 1.632%, SDG 24.293%, SSP 5.494%, SYP 99.063%, UGX 4.386%. ILS: er-api and source 2 agree (0.18%) but ECB is 1.75% away, so it is held out on the strict rule.
- One source only: CLF.
- No active ISO decimals (retired, unofficial or fund codes), not held: ANG, BGN, CNH, FOK, GGP, HRK, IMP, JEP, KID, SLL, TVD, XDR, ZWL.

Key currencies:

| Cur | per USD (er-api) | decimals | fawazahmed0 | ECB cross | max diff % | agree |
|---|---|---|---|---|---|---|
| EGP | 54.407195 | 2 | 54.64477758 | - | 0.435 | yes |
| SAR | 3.75 | 2 | 3.75 | - | 0.0 | yes |
| AED | 3.6725 | 2 | 3.6725 | - | 0.0 | yes |
| KWD | 0.312476 | 3 | 0.31223691 | - | 0.077 | yes |
| EUR | 0.918265 | 2 | 0.91605229 | 0.916842 | 0.242 | yes |
| GBP | 0.766688 | 2 | 0.76462747 | 0.765958 | 0.269 | yes |
| JPY | 159.631828 | 0 | 159.67150868 | 159.869808 | 0.149 | yes |
| INR | 92.384846 | 2 | 92.57222491 | 92.503255 | 0.202 | yes |
| TRY | 50.837285 | 2 | 50.80899262 | 50.833226 | 0.056 | yes |
| QAR | 3.64 | 2 | 3.64 | - | 0.0 | yes |
| BHD | 0.376 | 3 | 0.376 | - | 0.0 | yes |
| OMR | 0.384497 | 3 | 0.38490865 | - | 0.107 | yes |
| JOD | 0.709 | 3 | 0.709 | - | 0.0 | yes |

All passing currencies:

| Cur | per USD | dec | max diff % |
|---|---|---|---|
| AED | 3.6725 | 2 | 0.0 |
| ALL | 82.223837 | 2 | 0.035 |
| AMD | 360.176988 | 2 | 0.362 |
| ARS | 1608.4695 | 2 | 0.195 |
| AUD | 1.511942 | 2 | 0.535 |
| AWG | 1.79 | 2 | 0.0 |
| AZN | 1.701041 | 2 | 0.061 |
| BAM | 1.795966 | 2 | 0.241 |
| BBD | 2 | 2 | 0.0 |
| BDT | 125.590468 | 2 | 0.155 |
| BHD | 0.376 | 3 | 0.0 |
| BIF | 3008.752974 | 0 | 0.325 |
| BMD | 1 | 2 | 0.0 |
| BND | 1.291088 | 2 | 0.067 |
| BOB | 11.87785 | 2 | 0.048 |
| BRL | 5.55799 | 2 | 0.177 |
| BSD | 1 | 2 | 0.0 |
| BTN | 92.381039 | 2 | 0.207 |
| BYN | 3.005392 | 2 | 0.65 |
| BZD | 2 | 2 | 1.092 |
| CAD | 1.427587 | 2 | 0.133 |
| CDF | 2314.449187 | 2 | 0.208 |
| CHF | 0.841278 | 2 | 0.433 |
| CLP | 1031.269886 | 0 | 0.145 |
| CNY | 6.667649 | 2 | 0.197 |
| COP | 3490.52627 | 2 | 0.213 |
| CRC | 444.785221 | 2 | 0.061 |
| CUP | 24 | 2 | 0.533 |
| CVE | 101.252272 | 2 | 0.237 |
| CZK | 22.398551 | 2 | 0.3 |
| DJF | 177.721 | 0 | 0.353 |
| DKK | 6.862151 | 2 | 0.23 |
| DOP | 60.325903 | 2 | 0.311 |
| DZD | 137.430783 | 2 | 0.075 |
| EGP | 54.407195 | 2 | 0.435 |
| ERN | 15 | 2 | 0.0 |
| ETB | 161.661952 | 2 | 1.436 |
| EUR | 0.918265 | 2 | 0.242 |
| FJD | 2.301914 | 2 | 0.206 |
| FKP | 0.766692 | 2 | 0.27 |
| GBP | 0.766688 | 2 | 0.269 |
| GEL | 2.590337 | 2 | 0.036 |
| GHS | 11.880874 | 2 | 0.378 |
| GIP | 0.766692 | 2 | 0.27 |
| GMD | 74.80604 | 2 | 0.536 |
| GNF | 8853.343025 | 0 | 0.451 |
| GTQ | 7.658883 | 2 | 0.01 |
| GYD | 209.190474 | 2 | 0.473 |
| HKD | 7.831642 | 2 | 0.085 |
| HNL | 26.950713 | 2 | 0.013 |
| HTG | 131.134559 | 2 | 0.434 |
| HUF | 339.288832 | 2 | 0.41 |
| IDR | 18373.161126 | 2 | 0.188 |
| INR | 92.384846 | 2 | 0.202 |
| IQD | 1514.650231 | 3 | 0.598 |
| ISK | 125.902036 | 0 | 0.173 |
| JMD | 158.181393 | 2 | 0.26 |
| JOD | 0.709 | 3 | 0.0 |
| JPY | 159.631828 | 0 | 0.149 |
| KES | 130.177879 | 2 | 0.045 |
| KGS | 87.464728 | 2 | 0.008 |
| KHR | 4066.070766 | 2 | 0.518 |
| KMF | 451.755791 | 0 | 0.241 |
| KRW | 1327.602215 | 0 | 0.133 |
| KWD | 0.312476 | 3 | 0.077 |
| KYD | 0.833333 | 2 | 0.099 |
| KZT | 456.345468 | 2 | 0.486 |
| LAK | 22466.849632 | 2 | 0.91 |
| LKR | 332.881154 | 2 | 0.261 |
| LRD | 164.514241 | 2 | 0.051 |
| LSL | 17.38622 | 2 | 0.054 |
| LYD | 6.481776 | 3 | 0.531 |
| MAD | 10.077372 | 2 | 0.403 |
| MDL | 18.419087 | 2 | 0.202 |
| MGA | 4595.491247 | 2 | 0.897 |
| MKD | 56.02582 | 2 | 0.626 |
| MMK | 2101.742618 | 2 | 0.116 |
| MNT | 3586.943094 | 2 | 0.671 |
| MOP | 8.066836 | 2 | 0.01 |
| MRU | 40.760419 | 2 | 0.104 |
| MUR | 47.063281 | 2 | 0.021 |
| MVR | 15.441416 | 2 | 0.023 |
| MWK | 1744.214023 | 2 | 0.211 |
| MXN | 19.691669 | 2 | 0.577 |
| MYR | 4.124543 | 2 | 0.276 |
| MZN | 63.703811 | 2 | 0.25 |
| NAD | 17.38622 | 2 | 0.054 |
| NGN | 1370.891532 | 2 | 0.366 |
| NIO | 36.887986 | 2 | 0.205 |
| NOK | 9.836139 | 2 | 0.393 |
| NPR | 147.809663 | 2 | 0.253 |
| NZD | 1.842232 | 2 | 0.39 |
| OMR | 0.384497 | 3 | 0.107 |
| PAB | 1 | 2 | 0.0 |
| PEN | 3.47789 | 2 | 0.215 |
| PGK | 4.59055 | 2 | 0.323 |
| PHP | 63.770964 | 2 | 0.075 |
| PKR | 276.761271 | 2 | 0.165 |
| PLN | 4.103956 | 2 | 0.758 |
| PYG | 6456.521513 | 0 | 0.045 |
| QAR | 3.64 | 2 | 0.0 |
| RON | 4.902466 | 2 | 0.167 |
| RSD | 107.878395 | 2 | 0.104 |
| RUB | 82.363514 | 2 | 0.271 |
| RWF | 1481.856192 | 0 | 0.008 |
| SAR | 3.75 | 2 | 0.0 |
| SBD | 8.05046 | 2 | 1.21 |
| SCR | 14.219853 | 2 | 1.177 |
| SEK | 10.300202 | 2 | 0.343 |
| SGD | 1.291075 | 2 | 0.089 |
| SHP | 0.766692 | 2 | 0.27 |
| SLE | 22.966494 | 2 | 0.233 |
| SOS | 571.135803 | 2 | 0.372 |
| SRD | 37.358232 | 2 | 0.212 |
| STN | 22.497444 | 2 | 0.456 |
| SZL | 17.38622 | 2 | 0.054 |
| THB | 33.90609 | 2 | 0.247 |
| TJS | 9.278083 | 2 | 0.054 |
| TMT | 3.499876 | 2 | 0.001 |
| TND | 3.073237 | 3 | 0.42 |
| TOP | 2.426204 | 2 | 0.592 |
| TRY | 50.837285 | 2 | 0.056 |
| TTD | 6.769132 | 2 | 0.367 |
| TWD | 32.895564 | 2 | 0.172 |
| TZS | 2683.539046 | 2 | 0.017 |
| UAH | 45.097904 | 2 | 0.116 |
| USD | 1 | 2 | 0.0 |
| UYU | 40.807507 | 2 | 0.286 |
| UZS | 11972.407777 | 2 | 0.5 |
| VES | 930.0032 | 2 | 0.468 |
| VND | 25849.605129 | 0 | 0.008 |
| VUV | 121.965665 | 0 | 0.276 |
| WST | 2.799197 | 2 | 1.384 |
| XAF | 602.341054 | 0 | 0.241 |
| XCD | 2.7 | 2 | 0.275 |
| XCG | 1.79 | 2 | 0.931 |
| XOF | 602.341054 | 0 | 0.241 |
| XPF | 109.578162 | 0 | 0.242 |
| YER | 236.653535 | 2 | 0.026 |
| ZAR | 17.386415 | 2 | 0.263 |
| ZMW | 20.937384 | 2 | 0.182 |
| ZWG | 26.3897 | 2 | 0.515 |

## B. Gulf countries and the United States

### Inflation (yearly)

| Country | Latest % | Month | Source 1 | Source 2 | Agreement |
|---|---|---|---|---|---|
| SA | 1.7 | 2026-10 | Argaam citing GASTAT, 2026-11-15 (https://www.argaam.com/en/reports/inflation-report/63478) | IMF SDMX CPI: 1.87 for 2026-09, series ends there | September agrees (GASTAT 1.9); October single secondary |
| AE | 2.04 | 2025-12 | Trading Economics citing FCSC | IMF SDMX CPI 2.05 for 2025-12 | agrees, but 11 months old; no national 2026 figure found |
| AE (Dubai only) | 5.5 | 2026-10 | Enterprise, Dubai Data and Statistics Establishment, 2026-11-11 | The National 2026-10-13: 5.03 for Sept | emirate level, not national |
| KW | 2.19 | 2026-06 | Kamco via Khaleej Times 2026-08-30: 2.2 | IMF SDMX CPI 2.19 (labelled 2026-07) | value agrees, month label conflicts |
| US | 3.7 | 2026-09 | BLS release 2026-10-14 (https://www.bls.gov/news.release/archives/cpi_10142026.htm) | IMF SDMX CPI 3.74 | agrees. BLS 2026-11-10 release has no 12-month change for October (October 2025 not collected) |

IMF annual projections for 2026 (DataMapper, vintage not stated, not outturns): SA 1.9, AE 4.5, KW 2.2, US 3.6, EG 13.3.

### Policy rate

| Country | Rate | Since | Source 1 | Source 2 |
|---|---|---|---|---|
| SA | repo 4.50, reverse repo 4.00 | 2026-09-17 | Arab News 2026-09-17 | GDN Online 2026-09-17. SAMA primary page not readable; sama.gov.sa pages fetched show only the Dec 2025 cut. No later move found |
| AE | base rate 3.90 | 2026-09-17, held 2026-10-28 | Khaleej Times 2026-10-28 | Arab News 2026-09-17 |
| KW | discount rate 3.50 | unchanged | Arab News 2026-09-17 | Trading Economics (search summary only). CBK page not read |
| US | federal funds 3.75 to 4.00 | 2026-09-17, held 2026-10-28 | Federal Reserve statement 2026-10-28 | Federal Reserve open-market table |

### Saver rates

| Country | Easy-access | 12-month term | Note |
|---|---|---|---|
| US | 0.39 % (national average savings) | 1.81 % (national average 12-month CD) | FDIC, 2026-11-16, single source |
| SA | null | null | Trading Economics shows a cash 1-year rate of 5.43 (2026-10, source SAMA) but its definition is unclear, so not used |
| AE | null | null | "Deposit returns rise to 5.5%" headline names no product, so not used |
| KW | null | null | World Bank average deposit rate 2.60 (2025) is not a product rate; a 3.6 12-month figure could not be fetched |

### Gold per gram (all four: converted international spot, not a local retail price)

Method: Kitco spot USD 3,608.10 per ounce (2026-12-01 14:09 New York) / 31.1034768 = USD 116.00 per gram, times the rate; 21k = 0.875 x 24k. Cross-check: goldpricez.com reference pages the same day (USD 116.05, SAR 435.62, AED 426.28, KWD 36.09 per 24k gram), within 0.5 percent. Local dealer retail prices include making charges and spread and were not found.

| Country | 24k | 21k |
|---|---|---|
| SA (SAR) | 435.01 | 380.64 |
| AE (AED) | 426.02 | 372.77 |
| KW (KWD) | 36.248 | 31.717 |
| US (USD) | 116.0 | 101.5 |

### Weekend and peg

| Country | Weekend | Peg |
|---|---|---|
| SA | Friday, Saturday | USD at 3.75 (both rate sources show exactly 3.75) |
| AE | Saturday, Sunday (federal government: half day Friday; private firms vary) | USD at 3.6725 (both sources exactly) |
| KW | Friday, Saturday (Wikipedia workweek page, inferred) | basket, composition undisclosed (Arab News 2026-09-17) |
| US | Saturday, Sunday | none |

Weekend source: https://en.wikipedia.org/wiki/Workweek_and_weekend (secondary, fetched 2026-12-01); the UAE half Friday is from a u.ae search summary (page not fetched).

## C. Egypt open item O8

**(1) Monthly inflation series readable by a job: verified.** IMF SDMX, `https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/EGY.CPI._T.*.M?startPeriod=2024-10`. A plain GET returned XML with no key. Latest month 2026-10: year on year 12.704 %, month on month 0.713 %, index 296.6 (2018 = 100). September 13.971 %, index 294.5. This matches the urban 12.7 % and 13.9 % already held from CAPMAS. It is the urban series; the nationwide 12.0 % is a different measure. Dimension `TYPE_OF_TRANSFORMATION`: `YOY_PCH_PA_PT`, `POP_PCH_PA_PT`, `IX`. Lag about three weeks. The observation vintage date is not stated in the response.

**(2) Named source for the local 21-karat price, buy and sell: verified, single source, indicative.** Banky, https://www.bankygate.com/en/gold, updated 2026-12-01: 21k buy 5,740, sell 5,790 EGP per gram; 24k buy 6,560, sell 6,615; 18k buy 4,920, sell 4,965. The page says rates are "indicative, aggregated from banks and market sources" and names no dealer. The 24k sell matches the Youm7 6,613 already in the snapshot (not re-fetched). The converted-spot references (goldpricez 5,476.87; goldpricedata 5,463.78) are about 5.7 % lower, which is the local premium. No second independent local 21k page was fetched.

## Not verified

- SA: any ordinary saver rate on easy-access savings or 12-month term (no primary figure fetched)
- SA: SAMA primary page for the September 2026 rate move and any later decision
- SA: GASTAT October figure read only via Argaam (the GASTAT PDF could not be text-extracted)
- AE: any national CPI after December 2025 (FCSC returned 403); Dubai-only series exists
- AE: savings and term deposit rates; CBUAE statistical bulletin not opened
- AE: CBUAE primary statement text (PDF not extractable)
- KW: CPI after June 2026 (Trading Economics August 2.40 single secondary); month label conflict June versus July
- KW: CBK primary page for the discount rate; savings and term deposit rates (3.6 percent 12-month figure unfetched)
- KW: a stated peg composition
- SA, AE, KW: local retail 24k and 21k gold from a named local dealer; only converted international spot
- US: second source for FDIC national savings and CD averages
- Rates: currencies failing or with one source or no active ISO decimals are listed in the files and not held
- Egypt: a second independent local 21k source fetched by me; CBE and CAPMAS pages themselves
