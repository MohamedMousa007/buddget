# 13. Technical implementation blueprint

Status: proposal for owner approval. Nothing here has been built or applied. It follows the repository's own rules (database first, PR to main, tests by risk, reuse before new components, small-instance database discipline).

**Updated 2026-12-03 (D41, document 24, section 2):** the source of the planner's input is the app's own records plus `financialProfile.budgetProfile`, read through an adapter in `planner/profile`. Migration M1 (`profile_facts`, `profile_utterances`) is **deferred, not deleted**; nothing in stages A and B needs it. The planner builds no onboarding; the tour is the onboarding branch's.

## 1. Modules

New code lives under `src/lib/planner/`, pure and tested, with thin adapters at the edges. Nothing in it imports React or the store.

| Module | Contents | Replaces |
|---|---|---|
| `planner/money` | Integer minor units, conversion with original kept, exact splits, stable hash | Float sums; `convertCurrency` fallbacks (audit 02 E-10) |
| `planner/schedule` | Cadences, occurrences, monthly factors, UTC dates | `paydaySchedule.ts` day-of-month grid for weekly pay |
| `planner/catalog` | Category library and treatments, mapping to the ledger enum | Free line names; `EVERYDAY_META` |
| `planner/policy` | Every judgement number with its basis and version | Thirty-odd constants in `engine.ts` |
| `planner/normalize`, `allocate`, `cashflow`, `debts`, `outlooks`, `readiness`, `questions`, `plan` | Engine v3 (document 08) | `engine.ts`, `validate.ts`, `debtPayoff.ts`, `flow/*`, `known.ts`, `toFacts.ts` |
| `planner/profile` | The adapter: `profileSnapshot()` (the app's records plus `budgetProfile`, and the tour status, to engine input), `confirmFacts()` (the one write path: the app's own sheets for records, `budgetProfile` for facts with no record), fact registry, review dates | `factsFromStore.ts`, `studioEntities.ts`, `profile.ts`, `budgetProfile` |
| `planner/intake` | Extraction schema, validators (including schedule words, K5), the Egyptian Arabic number-word parser (B9), resolution, proposal cards | `situationAi.ts`, `conflicts.ts` |
| `planner/match` | "Same as this one?" candidate search over records of the same kind (a similar label or a similar amount), proposal cards, never a silent write (D23) | Natural-key and exact-label matching in `studioEntities.ts` |
| `planner/market` | Snapshot type, loader, freshness, the feed guards (two sources agree, no jump, not frozen, not too old), the immutable daily cut, the "prices updated" diff (material: one of the user's own figures moves by at least 1% of the income the plan is built on, or the status changes, D35), shared-range lookup (the table starts empty and nothing is shown until a range is verified, K7; app totals need at least 30 people in the group, D34) | `benchmarks.ts` |
| `planner/validate` (test-only, under `validation/`) | The validation harness: independent people with a truth table, fresh extraction runs, an independent recalculation; the release gate for every stage (D33) | Nothing; a new gate |
| `planner/explain` | Trace to templated text, both languages; number guard for chat replies | `buildReasons`, model-written rationales |

The prototype in `simulation/` is the reference for behaviour, not code to copy: production is TypeScript with the repository's types and tests.

## 2. Server routes

| Route | Change |
|---|---|
| `POST /api/intake/extract` (new) | One structured extraction call. Consent checked server-side; reserves and settles AI quota like every other AI route; returns candidates only; stores nothing but the utterance row |
| `POST /api/voice/transcribe` | Unchanged; the transcript goes to the review screen before extraction |
| `GET /api/market/snapshot` (new) | Latest approved snapshot for a country; cached by id; public read |
| `POST /api/budget/ai` | `build` refinement removed; `situation` replaced by intake; `adjust` returns typed changes to facts and preferences only |
| `/api/buddgy/turn` | Context gets the profile digest; four new tools (document 10) |
| Admin: market values | Approve slow global values only: the screen shows the old value, the new value, the quoted source and its link; a job may propose, never write; no "two sources agree" auto-accept (D32); alert on a missed review date and on a feed guard failure |

## 3. Database changes (proposed migrations, in order)

Numbers are placeholders; the next free number at build time is used. Each is additive and safe to re-run; grants follow migrations 0315 and 0316 (nothing for `anon`; `authenticated` through policies only; functions get `EXECUTE` for the narrowest role).

| # | Migration | Notes |
|---|---|---|
| M1 | **Deferred (D41):** `profile_facts`, `profile_utterances` with RLS, indexes (document 06, section 3) | `EXPLAIN` the snapshot query before shipping; partial index on open reviews |
| M2 | `savings_circles` | |
| M3 | Columns on `income_sources`, `debts`, `recurring_expenses`, `goals`, `budget_plans`, `expenses` (document 06, section 4) | All nullable; row counts checked first; no drop |
| M4 | `market_sources`, `market_values`, `market_snapshots`, `shared_ranges` (document 09, section 12) | Public read, service-role write; snapshots immutable |
| M5 | `profile_snapshot()` RPC and `sync_pull` extended to the new tables | One round trip per screen stays true |
| M6 | Backfill: legacy profile keys and `budgetProfile` to facts with `source = legacy`, provenance rows for existing records | Set-based `INSERT ... SELECT`, batched, short statement timeout |
| M7 (later release) | Stop writing `budgetProfile`; later still, drop it | Only after old native builds are below the minimum version |

After each: regenerate `database.types.ts`, run `get_advisors`, fix what it reports. Live queries return counts and ids only.

## 4. Sync and offline

- Facts and utterances are ordinary synced rows: last write wins per row, tombstones, included in the delta pull. This removes the whole-jsonb overwrite risk on `financial_profile`.
- The engine runs on the device from the local store, so the plan, the checklist and guided questions work offline. Extraction and the market snapshot need a connection; the last snapshot is kept and its age shown.
- An accepted plan stores `engine_version`, `policy_version`, `snapshot_id`, `input_hash`, `scenario`, `trace`, `readiness`. Opening it later re-runs the engine; if the result differs the page says what changed (a price, a fact, a new engine version) and offers the update. It never changes silently.
- Idempotency: an identical fact does nothing, so a retried or duplicated `confirmFacts` call writes nothing new; a possible match produces a "same as this one?" card and writes nothing until decided (D23). A plan row is keyed by `input_hash` within a user for "accept" retries.

## 5. Caching and jobs

| Job | Rule |
|---|---|
| Snapshot builder | Scheduled; reads the existing rate and gold feeds through the guards (D30) plus the latest approved held values; cuts one immutable row per country per day, or on an approved change (D31); keeps the last good value, labelled stale, when a guard fails; hard time budget |
| Review reminders | None server-side. Review dates are evaluated on the device when the plan page opens |
| Engine | No cache needed: a build is a few milliseconds on a phone for a household-sized profile (to be measured on a low-end Android in build week one) |
| Market tables | Cached in the server with a TTL; never read per request from the database |

## 6. Performance and load

Rows are small and bounded per user. The only new hot read is the profile snapshot, by `user_id` on an index. No query scans a growing table; no per-row loop; bulk backfill in batches. The engine's cost is linear in records times pay periods.

## 7. Observability

Events, counts only, no content: description submitted (mode, language), cards shown, accepted, edited, rejected, "please check" raised, questions asked, answered, skipped, level reached, plan accepted with mode and scenario, plan re-run with what changed, engine error. One dashboard: time to first picture, share reaching a usable plan, share of estimates replaced within 30 days, shortfall share, extraction acceptance rate by language.

Engine errors are caught at the boundary: the page shows the last good plan and files the input hash, never a blank screen.

## 8. Security and privacy

- RLS on every new table; policies use `(select auth.uid())`.
- The extraction route sends the utterance, planning currency and country. No account names, balances or identifiers.
- Consent flags are checked on the server, not only in the UI.
- Account deletion cascades to facts, utterances, circles and plan traces; the web deletion page research 04 found missing is a launch prerequisite.
- No personal data in URLs, logs or analytics.
- Provider terms (retention, training) could not be opened during research; they must be read and the data-processing agreements confirmed before the intake ships.

## 9. Tests (by the repository's risk rule)

| Area | Type | Must cover |
|---|---|---|
| Engine | Unit, deterministic, Cairo and New York | Every invariant in document 08 section 11 and every edge the independent review lists (document 17): each pay frequency, irregular income, several incomes, two currencies, missing rate, rounding, several debts, gold, required payments, allowance, subscriptions, reserve stages, competing goals, insufficient income, infeasible goals, yearly bills, missing information, an edit, a repeat run, order independence, no double counting, nothing above available |
| Money and schedule | Unit and property-based | Sums exact; month ends; leap day; weekly anchors |
| Intake | Unit on a golden set of invented descriptions in Arabic and English | Facts found, none invented, amounts exact, wrong-domain rate, ambiguous cases ask |
| Profile | Integration | One write path; idempotent; nothing asked twice; migration backfill |
| Sync | Integration | Two devices editing different facts both survive |
| Journey | Playwright on dev.buddget.app with `qa-e2e-*` users | Talk or type to plan; "just ask me" to plan; leave and resume on a second session; back button; shortfall plan; permission declines |
| Native | Device | Voice capture, SMS consent on Android, Shortcut guide on iPhone, notification prompts |
| **Validation harness (release gate for every stage, D33)** | Independent runs, run on dev.buddget.app and on the Mac as the owner directs | Every finding of document 19 section 5 as a failing acceptance test (document 14 Theme 15); eight independent people with a truth table and a counsellor's hand answer; fresh extraction runs; an independent recalculation of the engine from the specification. The prototype's own suite passing is not a substitute: it passed while the plan was wrong for two of eight people |
| Duplicate-free writing | Integration, over real tester records | Stage B's exit gate: no income, debt or bill is counted twice over the testers' real records (D23) |
| Snapshot guards | Unit | A disagreeing, jumping, frozen or old value is held and labelled stale; an immutable snapshot is never edited; a plan keeps its id (D30, D31) |
| UI-only screens | Mockup approval, then a screenshot | No automated test |

The simulation's `check.mjs` assertions (101 named tests and 29,360 checks at the last run, `simulation/CHANGES.md`) are ported first, so the production engine starts with a failing suite to turn green.

## 10. Rollout

0. **Before stage B, a read-only run of the new engine over all testers' real records** (D33): no screens, no model, no migration; it records whether each invariant held, how many records are duplicates of one another, and how the totals differ from engine v2. It comes before stage B.
1. Flag `planner_v3`, staff only. Shadow mode: the new engine runs beside v2 on real profiles on the device and logs only whether each invariant held and how the totals differ. No user sees it. The validation harness must pass before each step below.
2. New accounts on the flag get the new journey; existing users keep their active plan and get the checklist with one confirmation card.
3. Both native apps are rebuilt before the percentage rises, and the minimum app version gate is used so no old build writes the old answer bag after the cut-over.
4. Rollback is the flag. The additive migrations stay.
5. Removed only after a full release cycle: the Studio graph, `situationAi`, the `build` refinement, `benchmarks.ts`, `budgetProfile`.

## 11. Prerequisites that are not code

| Item | Why | Owner action |
|---|---|---|
| Apple guideline 3.2.1(viii) and 5.1.1(ix) | "Money management" apps are expected from a licensed institution and a legal entity; the largest store risk research 04 found | Confirm the developer account is an organisation; position and review notes prepared; legal view |
| Egypt data-protection regulations | Licence, cross-border permit, data-protection officer, written consent for sensitive data; grace period likely over | Egyptian lawyer |
| AI provider terms | Retention and training terms unread | Read; sign data-processing agreements |
| Play declarations | SMS permission form resubmitted when the use changes; financial features declaration; data safety form for the description and memory | Console work |
| Web deletion page | Required by Play | Build |
| A reviewer for market tables | Someone must approve slow global values (about ten approvals a year, D32) | Name a person |
| A local debt-practice reviewer | The shortfall wording, the legal-risk flag and the ranking screen must be read by someone who knows Egyptian debt practice before they ship (DECISIONS O7) | Name a person |
| Unverified market facts | A monthly IMF inflation series; a local 21-karat gold feed (DECISIONS O8) | Confirm at source |
| Arabic financial copy | Terms are unsourced | A native writer |

## 12. Added requirements from the engine rounds 6 to 12 (D36 to D40)

What production needs beyond sections 1 to 11, taken from `simulation/CHANGES.md` and `simulation/PLAN_SHAPE.md`; each is a requirement on the planner modules and the fields of `06` section 4, not an implementation.

- **`planner/money`: per-currency decimals and display digits.** Minor units follow ISO 4217 (0, 2 or 3 decimals) with no money constant that assumes two; display digits are a separate table fixed when rates are ingested (the currency's own decimals when a unit is worth at least half a US dollar, else whole units); the plan's own figures are never rounded. Rates are kept to 6 decimals.
- **`planner/market`: country packs.** A pack holds each value with source, date and status (approved or proposed); only approved values are used; a country with none runs as "no local prices held". The Egyptian defaults (examples, cheque and trust-receipt wording, zakat as commonly yearly, savings-circle question, 21-karat gold) are pack fields, not code. The held rates are ingested through the guards; a currency without a held rate is excluded and reported.
- **`planner/cards` (new module).** Pays-in-full and carrying modes, the dated card payment on the due day, the identity that a year's cash out equals spending plus interest minus the change in balance, and the removal rules; it needs `paid_by` and the card fields in `06` section 4.
- **`planner/schedule` and `normalize`: several dated payments of one cost**, and a short week covered by the person's own un-earmarked savings.
- **`planner/match`: aliases** for record names, so an update never renames what the person named and a saved answer still finds the record.
- **`planner/intake`: the "not applied" list** (answers that matched no open question, kept with their figures and tried first), and an answer batch applied in order and again after each answer.
- **`planner/explain` and string keys.** Every question, field label, warning and explanation paragraph has a key with parameters and one English template; the engine takes no locale; translations are keyed by template. The Arabic catalogue marks held keys (consent, disclosure, disclaimer, legal-risk) that show in English until reviewed.
- **`planner/intake/reread`: deterministic re-reading of edited words** (D36), nothing written until a tap; **`intake/typed`: one reader for typed numbers in any script.**
- **Tests to port** (section 9): the 162 named tests of `check.mjs` including `cardsResolve`, `rawKeys` and the 300-profile property test over random country and currency.

