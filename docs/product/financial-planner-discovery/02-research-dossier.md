# 02. Research dossier

The research was done on 2026-12-01 by four parallel researchers, each writing one file with its own evidence register. This page is the index, the lead's reading of how far each file can be trusted, and what it changed in the design.

## 1. The files

| File | Covers | Register | Honest coverage |
|---|---|---|---|
| `research/01-financial-planning.md` | Professional process, order of operations, reserves, debt, fixed-ratio budgets, irregular income, education effectiveness | 28 sources | 12 opened and read today, 16 recalled or confirmed only by a search snippet. CFP Board, AFCPE, NFCC, MoneyHelper, Urban, Pew and the CFPB well-being PDF could not be opened |
| `research/02-behaviour-education.md` | Scarcity, nudges, biases, commitment and reminders, harms, questionnaires, competitor onboarding, voice, showing AI understanding, uncertainty, checklists, accessibility | 55 sources | 11 opened, about 38 confirmed by search summary only, 6 recalled (the books). Competitor complaints are mostly unsourced |
| `research/03-egypt-market.md` | Source registry, snapshot values, household survey, household practice, geography, feed feasibility | 41 topics | About half verified from pages opened today. CBE and CAPMAS sites refuse automated fetch, so their figures come from press reports of the official releases |
| `research/04-law-platform-privacy.md` | Google Play, Apple, Egypt data protection, AI processing, memory, learning, licensing, disclaimers | Sections A to F | Partial: the run hit a usage limit. Play and Apple pages were opened; Egyptian law text, CBE and FRA rules, UAE, Saudi and EU law, and the AI providers' terms were not |

Every register row is marked `fetched`, search-confirmed or `recalled`, and nothing in this package relies on a recalled source for a number shown to users.

## 2. Spot-check by the lead

Nine claims that carry the most weight were re-fetched independently at their URLs. (The first draft said eight; the table has always had nine rows.)

| Claim | Result |
|---|---|
| About six weeks of take-home income covers a combined income dip and spending spike (JPMorgan Chase Institute, 2019) | Supported; the page's table gives 6.2 weeks |
| Households should keep at least a small liquid buffer even with high-interest debt (St. Louis Fed on Gallagher and Sabat, 2017) | Supported |
| "Priority debts" are those with serious consequences; cards and money owed to family or friends are non-priority (Citizens Advice, reviewed 4 Nov 2026) | Supported |
| Play permits SMS permissions for budget-tracking apps and bars sharing non-financial or personal SMS | Supported; the page adds that exceptions are discretionary and temporary |
| Apple 3.2.1(viii): money-management apps should come from the financial institution with licensing | Supported verbatim |
| Apple 5.1.2(i): explicit permission before sharing personal data with third-party AI | **Not verified verbatim**: the page was cut before that clause; support is from a summary. Must be read at source before the consent design is final |
| Egypt urban inflation 12.7% in October 2026 | Supported (Arab News, 10 Nov 2026) |
| Cairo Metro fares 10, 12, 15, 20 EGP from 27 March 2026 | Supported with a correction: 10 and 12 were the new fares; 15 and 20 were unchanged |
| USD/EGP 54.41 | Supported: 54.407195 at 00:02 UTC on 1 Dec 2026 (a mid-market aggregator rate) |

Seven of nine fully supported, one supported with a correction (the metro fares), one not verified verbatim (Apple 5.1.2(i)). That is a sample, not an audit: every other row keeps the status its researcher gave it.

One status is not reconciled. `research/04` records the Apple 5.1.2(i) quote with status `fetched` and calls it the most binding rule for the intake; the lead's re-fetch above was cut before that clause. Two fetches cut at different points can both be honest, but the package has not yet read the clause at source in one pass. The consent design rests on it, so it must be read at source before the consent design is final (open item, and a question for the lawyer, DECISIONS O5).

## 3. What the research changed

| Finding | Source | Design consequence |
|---|---|---|
| Professionals start with circumstances and goals, not a budget | 01, finding 1 (recalled) | Question order; the profile before the plan |
| Debts are ranked by consequence before cost in UK practice; the Egyptian mapping is not researched | 01, finding 5 (fetched) | The `standing` of a debt is asked and shown as a flag (legal risk for cheques and a trust receipt). The engine chooses no order among everything owed after needs and essential known costs when money is short: the user ranks that one list (D26, K3). The UK pro-rata sharing is withdrawn |
| A small buffer has a measurable association with fewer missed housing payments; about 2.6 to 2.8 weeks of income covers one shock | 01, findings 6, 7 (fetched; US, association) | A starter reserve of weeks, before extra debt payments |
| No primary source for "3 to 6 months" | 01, finding 8 | Shown as a convention with reasons; user-set |
| No trial supports any fixed budget ratio | 01, finding 10 | No ratio in the engine; no savings-percentage question |
| Smallest-balance-first has only observational and lab support | 01, finding 9 | Offered as the user's choice with its cost shown |
| Timing within the month is a separate problem from the monthly total | 01, findings 12, 13 | The dated ledger |
| Financial-education effects are disputed and decay | 01, finding 15; 02 | Teach at the decision, with the user's own numbers |
| People underestimate their own variable spending | 02 | "Confirmed by the user" is not "accurate"; an observed class; ranges |
| Progress bars did not reduce drop-off across 32 experiments; endowed progress and fresh-start not independently replicated | 02 | The checklist is information, not a game; no streaks |
| Nudge effects shrink after correcting for publication bias; defaults are the likeliest exception | 02 | Defaults are the user's own data or a labelled estimate; every nudge has a holdout |
| Official Egyptian statistics sites refuse automated fetch; the newest readable survey shares are from 2013/14; the 2021/22 microdata is research-licence only | 03 | No survey average as a plan amount; three levels of information (D22); slow global values change only by a person's approval (D32); calculators held for later (D29) |
| Verified today: exchange rate, gold, policy rates, a certificate rate, inflation, fuel, electricity bands, minimum wage, metro fares, entry internet price | 03 | The snapshot (exchange rate, gold, certificate rate, inflation as a range). The tariffs and the calculators are held for later versions and are not plan inputs (D29) |
| Not verified: official buy and sell rates, card and loan rates, water, mobile bundles, buses, food prices, rent, school, childcare, health, insurance, wallet limits, pay-later rates, zakat threshold | 03 | Asked from the user; no number in the product until verified |
| Play: prominent in-app disclosure and affirmative consent before the SMS dialog; no personal SMS may leave the phone | 04 (fetched) | The SMS consent screen; the on-device filter is the only gate |
| Apple: explicit permission before personal data goes to third-party AI (summary-level); separate, withdrawable consents; money-management apps expected from a licensed institution | 04 | The AI consent step; four separate consents; the largest store risk |
| Egypt's data-protection regulations are in force, grace period probably over | 04 (secondary sources) | A lawyer before the description feature ships |

## 4. What still needs a second research pass

1. **Egypt:** primary CBE and CAPMAS pages by a person in a browser; the HIECS 2021/22 published tables; typical card, loan and pay-later rates; flat-rate quoting practice; hardship practice at lenders; water tariffs; mobile bundles; rent sources by city.
2. **Law:** the text of Law 151 and Decision 816 of 2025; FRA and CBE rules on advice; the AI providers' data terms; Apple 5.1.2(i) verbatim; UAE and Saudi law for later markets.
3. **Method:** the CFP Board standards, AFCPE and NFCC intake instruments, the UK Standard Financial Statement categories; any study of emergency reserves or debt order outside the US and UK; household planning under high inflation in emerging markets (none was found).
4. **Behaviour:** Arabic financial terminology guidance; an Egyptian-dialect word error rate for the speech model; sourced competitor complaints.

None of these blocks approval of the direction. Items 1 and 2 block specific features, as the roadmap states.

## 5. Books on the owner's list

*Scarcity*, *Nudge*, *Misbehaving* and *Thinking, Fast and Slow* were used through their underlying studies, not as authorities. Research 02 records which findings held (anchoring, loss aversion on average, defaults), which weakened (social priming; scarcity's cognitive effects in replication audits; nudge averages after bias correction) and which lack independent replication. No chapter was reproduced.
