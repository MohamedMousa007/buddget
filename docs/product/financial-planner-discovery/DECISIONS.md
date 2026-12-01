# Decision log: financial planner discovery

One log for every session and agent on this mission. Read it before investigating; do not reopen a settled item, and add new items at the bottom of the right section with a date.

Status words: **settled** (owner said it), **hypothesis** (the lead's working position, open to challenge with evidence), **reopened** (decided in an earlier round, no longer binding), **open** (needs the owner).

## Settled by the owner (2026-12-01)

| # | Decision |
|---|---|
| S1 | One financial source of truth. Onboarding, Budget Builder, Buddgy's memory, accounts, debts, goals and the final plan all read and write the same confirmed financial profile. Nothing stays trapped in questionnaire answers; nothing is asked twice. |
| S2 | AI understands, a deterministic engine calculates. The model extracts, classifies, asks and explains. It never returns budget amounts. The engine has documented constraints, source-backed assumptions, reproducible results and tests. |
| S3 | No accuracy score. The plan reports confirmed data, estimates, missing information, price freshness and feasibility separately, and says what is still needed. |
| S4 | No fixed-ratio budget (50/30/20 or similar) as the engine, and no forced "pick a savings percentage". |
| S5 | This phase is research and design only. Nothing under `src/`, no migration, no change to the live onboarding or builder before the owner approves the package. |
| S6 | "Tell Buddgy about yourself" is optional. Voice is a first-class input. The user sees, edits and can reject what was understood. |
| S7 | Egypt first, built for several countries and currencies. Original amounts and units (including grams of gold with purity) are always kept beside any converted value. |
| S8 | Estimates are never silent: source, date and "estimate" label shown, user can correct. A user's actual bill is never replaced by a lower estimate. |
| S9 | First milestone: research dossier, financial criteria, architecture, journey mockups, working simulation. |

## Working hypotheses (lead; challenge these)

| # | Hypothesis | To be tested by |
|---|---|---|
| H1 | The profile is the existing domain records (income sources, accounts, debts, subscriptions, goals, savings, recurring bills) plus one new provenance-carrying fact store for what has no record today (household, housing, lifestyle, preferences). Questionnaire answers become facts or records at the moment they are confirmed, not at plan activation. | Code audit, data architecture |
| H2 | The engine is a priority waterfall (lexicographic goal programming) over a dated cash-flow ledger, in integer minor units, with FX and price snapshots passed in. A solver (LP/MILP) is added only if the waterfall cannot meet a stated constraint. | Opus engine review |
| H3 | Extraction reuses Buddgy's existing propose-then-apply pattern: the model emits typed candidate facts, entity resolution matches them to the profile, the user confirms cards. | Code audit, AI architecture |
| H4 | Readiness has named levels (indicative, usable, detailed) driven by how much of the plan's money rests on confirmed sources, not by questions answered. | Research, simulation |
| H5 | Egyptian household practice the model must carry explicitly: gam'eya (rotating savings group), household allowance, support to parents, private tutoring, seasonal peaks (Ramadan, Eid, school start), zakat, gold as savings, instalment apps. | Egypt research |
| H6 | Question order is by value of information: expected change to the plan in money, times the chance the answer differs from the default, with dependency unlocks. | Questionnaire spec |

## Lead design decisions (proposed 2026-12-01, for owner approval)

These are the lead's positions after the code audits and research. Every document in this folder follows them. They are proposals until the owner approves the package.

| # | Decision | Why (short) |
|---|---|---|
| D1 | **Records are the profile.** Income sources, accounts, debts, subscriptions, recurring bills, goals and savings stay the canonical records. Two new tables carry what has no home today: `profile_facts` (typed facts such as household, housing status, car, "none" answers, preferences, plus provenance rows for records) and `profile_utterances` (the user's original words or transcript). The `budgetProfile` answer bag and `known.ts` are retired after migration. | Audit 02 E-3, E-7, E-8, E-11: answers live in a bag only the builder reads; records are created late and lossily. |
| D2 | **A fact becomes a record when the user confirms it**, not when a plan is built. Writes are idempotent by a natural key (creditor and kind for a debt, label for an account). A plan is a computed view plus an accepted snapshot; discarding a plan deletes no fact. | Audit 02 E-3: build-time creation leaves phantom records and loses APR, saved amounts, dates. |
| D3 | **The model may transcribe a number the user said; it may never originate one.** The `build` refinement (amounts within 25%) is removed. `adjust` becomes: the user's request is turned into typed changes to their own facts or preferences, the engine re-runs, the user sees the diff. Every extracted amount must be readable in the quoted words or the card says "please check". | Owner S2; audit 02 E-1, B28. |
| D4 | **Engine v3** as prototyped in `simulation/engine/`: normalise to integer minor units with original values kept; a fixed-order ladder (essentials, required payments, known costs, protected lifestyle) then a scenario-ordered ladder (starter reserve, costly debt, rest of lifestyle, full reserve, goals and flexible debts, long term); a dated ledger with a backward "cash that must be held" pass; outlooks for debts, goals, reserve and lumpy costs; readiness; next questions. All judgement numbers live in one policy file with their basis. | Owner S2, S4; audit 02 section 4 (30+ fixed shares in engine v2, monthly only, one income number). |
| D5 | **Scenarios, not percentages.** The plan is computed three ways (as you live now, recommended, ambitious). The user chooses paces and sees dates move. The "what share do you want to save" question is removed. | Owner S4; audit 02 B18. |
| D6 | **Shortfall is a mode, not a failure.** When essentials and required payments exceed income the plan funds essentials first, shares what is left between creditors of equal standing, names the first payment that cannot be met, and lists the levers. It never shows a balanced plan that is not. | Research 01 findings 5 and 18. |
| D7 | **Onboarding sets the foundation; the builder completes the picture.** Onboarding: identity and planning currency, how the user wants to tell us (talk, type, tap), money in (one canonical income sheet), where money lives (accounts and cards together), the big fixed things, a first picture, then permissions in context. The builder opens on a checklist of what Buddgy knows, asks only open questions by value of information, and ends on a review with sources. Nothing is asked twice because both read the same facts. | Owner S1; audit 01 section 7. |
| D8 | **Readiness is a checklist plus a level**, never a score: per-domain status (confirmed, estimated, a question left, needed, nothing here), money split into observed, confirmed, stated and estimated, market-data dates, and feasibility reported apart. A level needs the unasked parts of the picture closed, not just the entered parts confirmed. | Owner S3; the simulation's first run rated a near-empty profile "detailed". |
| D9 | **Three kinds of cost data, never mixed:** live feeds (exchange rates, gold: already in the app), maintained official tables (fuel, electricity bands, metro fares, telecom entry prices, reviewed by a person on a schedule), and ask-the-user-only (rent, food, school, tutoring, health). Survey averages are context at most, never a plan amount. Every snapshot has an id that is stored on the plan. | Research 03: official sites refuse automated fetch; newest readable survey shares are from 2013/14; microdata licence is research-only. |
| D10 | **Consent is separate and withdrawable for:** SMS reading (Android prominent disclosure), sending free text or voice to the AI provider, long-term memory, and product learning. Notifications are asked after value is shown, with payday and bill reminders as separate switches. | Research 04 findings 1, 2, 4, 6. |
| D11 | **Category library:** two levels (11 groups, about 40 categories) each with a default treatment (fixed bill, flexible need, lifestyle), mapped onto the 22 ledger categories that exist today. Custom categories are allowed and must pick a parent group. | Owner brief 24; audit 02 section 8, E-13. |

| D12 | **Every answer is saved as a fact the moment it is given; back goes back; leaving asks once and resumes anywhere.** There is no draft that can be lost and no device-only state. Device back never exits from the middle of the journey. A second tap on Continue does nothing. | Audit 01 section 4, audit 02 section 3; findings B19, B20. |
| D13 | **A plan can be accepted at any readiness level and in shortfall, labelled as what it is.** A first-sketch plan says "first sketch"; a shortfall plan is a stabilising plan that tracks the gap. Blocking acceptance (as today when a plan exceeds income) leaves the people who most need a plan with none. | Research 01 finding 18; audit 02 section 1 (activation blocked while over income). |
| D14 | **Manual building uses the same engine, library and warnings as guided building.** The user picks lines from the category library and types amounts; the plan headline, pay-date check and reserve outlook are the same. | Owner brief 25; finding B26. |
| D15 | **Launch prerequisites that are not code are tracked as part of the project:** Apple's rule on money-management apps, Egypt's data-protection licence and transfer permit, the AI providers' data terms, Play declarations, a web deletion page, a named reviewer for market tables, a native Arabic financial writer. | Research 04; document 13 section 11. |

### Added or amended after independent review (documents 17 and 18)

| # | Decision | Why |
|---|---|---|
| D16 | **Approve in stages.** A: honest fixes on today's builder (delete the AI amount nudge, show the engine's warnings, allow a shortfall plan, add rate and standing to debts, create records on confirmation). B: engine v3 behind a flag through an adapter over today's records, with the new review, measured on the testers' real profiles. C: one profile store, new onboarding, description and voice, decided on stage B's evidence. | Council: Skeptic and Pragmatist against approving the whole programme at once; no usage data shows the builder is the bottleneck. Amends D1 and D7 in sequence, not in substance. |
| D17 | **Four evidence classes: observed, confirmed, stated, estimated.** "Confirmed" means the user accepted an explicit figure; approximate and implied figures are "stated". The top readiness level needs observed data from transactions, which the app already has for many users. | Council: Skeptic and Critic against "confirmed" as the top class; engine review section G. Amends D8. |
| D18 | **Debt order is by consequence, asked not assumed:** legal exposure (signed cheques, a trust receipt), then loss of home, transport or a service, then known essential costs, then commitments to people in the user's order, then other lenders by balance. Needs are funded in full before any of it. | Engine review R-07; Critic. Amends D6. |
| D19 | **A record is updated only on a clear match** (same label, or the user says "same one"); otherwise a new record is proposed. Guided answers to a question about a known record still write to that record. | Engine review R-05. Amends D2. |
| D20 | **Dates come from a month-by-month roll-forward of the plan**, not from one month's figures; goals are funded by deadline with priority protected; a late goal gets computed options. | Engine review section A. Amends D4 and D5. |
| D21 | **A plan has a status** (needs information, shortfall, cash gap on a date, covered) and only "covered" may be described as such. | Engine review section B. |

## Reopened from the 2026-11-15 v5 round

The v5 council verdict ("keep the existing question graph and engine v2, add provenance") was never approved and is not binding. Its findings are leads to re-verify: `applyAnswers` drops rent answered without housing; the Utilities estimate double-counts tracked utility bills; a low income floor and deficits crush everyday lines; engine reasons are English only. The eleven open v5 decisions are listed in `audit/` once extracted.

## Open for the owner

| # | Item |
|---|---|
| O1 | The testing report and screenshots named in the brief were not attached and are not in the repo or the earlier session. The traceability matrix is built from the findings embedded in the brief and from the 2026-12-01 QA campaign (`docs/qa/campaign-2026-12-01-45min/REPORT.md` on branch `claude/qa-test-suite-45min-2cd48d`); each row is labelled with its source. Please confirm or strike rows B01 to B30, especially B12 and B22, which the code does not reproduce. |
| O2 | Two default shares remain in the engine: half of each lifestyle line is protected in the "recommended" version, and varying income with no slow month given is planned at 80% of a typical month. Both are visible and changeable, and neither is a share of income. The council's Critic holds they still breach the spirit of S4. Keep them as defaults, or make "recommended" protect all lifestyle until the user chooses what to trim? |
| O3 | Approve in stages (D16), or the whole programme at once? |
| O4 | Who reviews market tables on a schedule, and who writes the Arabic financial copy? |
| O5 | The data-protection, Apple and AI-provider questions (D15) may already apply to the live app, which sends chat and the current "describe your situation" text to a model today. They need a lawyer now, whatever is decided about this project. |
| O6 | The shortfall mode's wording and debt order need review by someone who knows Egyptian debt practice before it ships. Who? |
