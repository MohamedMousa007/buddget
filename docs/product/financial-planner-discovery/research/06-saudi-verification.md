# Saudi Arabia second check (2026-12-01)

Input: the Saudi section of `05-country-values.json` and `05-country-values.md`. Values below were fetched independently.

| # | Item | Verified value | Month/date | Sources fetched | First researcher | Verdict |
|---|------|----------------|-----------|-----------------|------------------|---------|
| 1 | Yearly CPI inflation | Oct 1.7, Sep 1.9, Aug 1.8 percent; low 1.7 / base 1.8 / high 1.9 | 2026-08 to 2026-10 | https://tradingeconomics.com/saudi-arabia/inflation-cpi ; https://www.argaam.com/en/reports/inflation-report/63478 ; https://www.arabnews.pk/business/saudi-annual-inflation-edges-up-to-19-in-september-as-housing-costs-rise-3004222 ; https://www.argaam.com/en/reports/inflation-report/61578 ; IMF SDMX CPI SAU (Aug 1.82, Sep 1.87) | latest 1.7 (Oct) | CONFIRMED. GASTAT PDF timed out; Oct rests on two secondary sources citing GASTAT. |
| 2 | SAMA repo / reverse repo | 4.50 / 4.00 percent | announced 2026-09-17 (TE: 09-16); held Oct 2026 | https://www.arabnews.com/finance/saudi-arabia-gulf-peers-raise-interest-rates-after-us-fed-hike-3002050 ; https://tradingeconomics.com/saudi-arabia/interest-rate | 4.5 / 4.0, 2026-09-17 | CONFIRMED. No readable SAMA page; effective date = announcement date. |
| 3 | SAR peg | 3.75 per USD; mid-market 3.75 (0.0% off) | 2026-12-01, 2026-11-30 | https://open.er-api.com/v6/latest/USD ; https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json | 3.75 | CONFIRMED. SAMA page rejected the fetch. |
| 4 | Weekend | Friday, Saturday | since 2013-06-29 | https://www.crowell.com/en/insights/client-alerts/saudi-arabia-changes-weekend-to-friday-saturday-from-29-june-2013 ; https://www.arabnews.com/news/455923 (via search summaries) | Fri, Sat | CONFIRMED |
| 5a | Savings account rate | none | - | none primary | null | NOT VERIFIED |
| 5b | 12-month time deposit | none usable (TE secondary 5.43 percent Oct 2026, unclear definition; SAB 4.41 percent AER, Oct 2025, stale) | - | https://tradingeconomics.com/saudi-arabia/deposit-interest-rate | null | NOT VERIFIED (agrees with first researcher not to use) |
| 6 | Local gold 24k / 21k | none | - | aggregators only, converted spot | converted spot only | NOT VERIFIED |
