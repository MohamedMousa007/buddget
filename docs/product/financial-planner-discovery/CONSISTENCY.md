# Consistency pass, 2026-12-01

An editing pass to bring documents 01 to 18, `README.md` and `DECISIONS.md` into agreement with the owner's adopted rulings (`21-adopted-changes.md`: A1 to A13, B1 to B13, C), with `20-council-verdicts.md` and `19-validation-report.md`, and with the contradictions and gaps listed in `simulation/validation/coverage-audit.md` sections F and H. Documents 00, 17, 19, 20, 21, `research/`, `audit/` and `simulation/` were not edited. Nothing was run; no figure was added except ones already in the package. "Ruling" names the adopted item that required the edit (A, B, C from document 21; D numbers from `DECISIONS.md`; "audit" is the coverage audit).

Section numbers of `08-planning-engine.md` 1 to 12 were kept as they were, so every existing reference to "08 section n" still points where it did; new material sits in 1.1, 2.2, 3.1, 4.2, 5.1 to 5.5 and the new section 13.

## 1. Edits

| Document | Section | What changed | Ruling |
|---|---|---|---|
| `DECISIONS.md` | Status words | Added "amended by D2x" | C |
| `DECISIONS.md` | D2, D4, D5, D6, D9, D16, D18, D19 | Each row kept and marked "amended by" the later decision | C |
| `DECISIONS.md` | New section "Adopted by the owner on 2026-12-01" | D22 to D33, one per ruling A1 to A12, each naming what it amends | A1 to A12 |
| `DECISIONS.md` | Open for the owner | O2, O3, O6 resolved; O4 resolved as to method; O5 remains an action (lawyer); O1 remains; new O7 (local debt-practice reviewer) and O8 (monthly IMF inflation series; local 21-karat gold feed; plus the approver and Arabic writer still to be named) | A13, A3, A4, A5, A11 |
| `08-planning-engine.md` | Whole document rewritten | Header and status; no protected share of lifestyle (5, 5.1); suggested trims the user accepts (5.1); varying-income basis (4); no engine-chosen order among debts, undistributed money and "needs information" (5.2, 5.5); costly-debt comparison against own saving rate, then liquid rate, then term rate, flat rate converted from the quoted rate (4, 5.4); inflation as a range (3.1, 4, 7); known costs judged in the ledger not as a monthly shortfall (5.3, 6); ledger pays required items in full (6); locked savings (4); snapshot guards and daily cut (3.1); three levels (1.1); weekend and holiday pay dates and the "no interest" preference (rulings in 18, previously unapplied, audit F5.4); stale test counts removed (audit F5.3); invariant 9 qualification kept (audit F5.2) | A1, A3 to A7, A9, A10, B1 to B8, B11, B12; audit F5 |
| `08-planning-engine.md` | 2.2 (new) | Comparison of eight candidate methods on the brief's ten criteria, one short cell each, and a conclusion; section 2.1 keeps the honest, narrow claims | C; audit F1 item 5 |
| `08-planning-engine.md` | 4.2 (new) | The eleven places the specification did not decide, each decided (editor's readings, flagged for confirmation) | B13 |
| `08-planning-engine.md` | 13 (new) | Pseudocode: normalise, matching, ladder fill, suggested trims, pacing of a dated cost and a goal, debts with flat-rate conversion and the shortfall case, ledger passes, roll-forward, readiness, input hash, snapshot guard and cut | C; audit F1 item 4 |
| `08-planning-engine.md` | 11 | Invariants 17 to 27 added, each tied to a validation finding or ruling | A12, B1 to B12 |
| `09-currency-and-market-data.md` | Header, 1 | "Reviewed by the lead" banner removed; restructured around global, shared and personal levels | A1; C |
| `09-currency-and-market-data.md` | 2.2, 2.3 | Bank buy and sell beside mid-market; other currencies; local 21-karat price for the side the person pays (labelled unverified, O8) | A9 |
| `09-currency-and-market-data.md` | 3.2 | M06, M08, M17, M18 moved to a downgraded table (the lead's own ruling, previously not applied); tally corrected from 19 verified to 15 verified and 26 unverified; level and use note; tariff rows marked held | audit G3; A8 |
| `09-currency-and-market-data.md` | 4 | Snapshot shape (inflation range, stale flags, buy and sell); the four feed guards; daily or approved-change cut; immutable snapshot; "Prices updated" behaviour; maximum ages for inflation and policy rates | A7, A9, A10, A11 |
| `09-currency-and-market-data.md` | 5 | Rewritten as "what is used, by level"; tariffs held for later | A1, A8 |
| `09-currency-and-market-data.md` | 6, 7 | Calculators moved to "held for later versions; not plan inputs in the first"; the metro label corrected (the fare was read through a press report and the 15 pound fare did not change on 27 March) | A8; audit G4 |
| `09-currency-and-market-data.md` | 10 | Benchmarks rewritten as shared ranges: verified source, date, minimum group size before the app's own anonymised totals may be used, consent | A1 |
| `09-currency-and-market-data.md` | 11 | Approval-only changes for slow values; no unattended write; no "two sources agree" auto-accept; one approver | A11 |
| `09-currency-and-market-data.md` | 12; open points | `shared_ranges` table sketch; snapshots immutable; open points turned into a ruled table with the two new unverified facts | A1, A10; O8 |
| `04-intake-checklist.md` | Header | Banner removed | C |
| `04-intake-checklist.md` | How to read; provenance table | Meaning of stated, confirmed and observed aligned to D17; matching rule; "no schedule is ever assumed"; new table of the level of each domain | D17, A1, A2, B5 |
| `04-intake-checklist.md` | A9, A13 | Children as a count; age band dropped (as ruled in 18) | audit F5 (rulings reported but not applied) |
| `04-intake-checklist.md` | B13, B13a, B13b, C12, C14, H3, H4 | Lowest month seen, then the slow month; seasonal amounts by month; pay window; card balance and limit at setup; locked-until date; maturity date; own saving rate link | A4, B8, B11 |
| `04-intake-checklist.md` | E10, E11, E13, E19, E22, E35 | Quoted flat rate and term; one-off debt payment keeps its standing; standing includes `legal` and is a flag, not an order; the user's own debt ranking | A5, A6, B3, B4 |
| `04-intake-checklist.md` | F intro, F12, F41, F44, F47; F-std | Lifestyle funded in full, trims named and accepted; zakat stays a commitment; due-soon bill judged in the ledger; ordinary costs asked after a description; no default cadence; read-back for spoken amounts | A3, B2, B5, B6, B9, B10 |
| `04-intake-checklist.md` | G1, I5 to I7, I10, I16 | Protected-lifestyle rows replaced by accepted and declined trims; own saving rate | A3, A6 |
| `04-intake-checklist.md` | Open points | Turned into a ruled table; two new points | C |
| `11-education-and-motivation.md` | Header; principle 3; 5.2 | Banner removed; shared range wording | A1 |
| `11-education-and-motivation.md` | E07, E13, E14, E17 and the hard-moment text | Comparison rate; labelled 80% fallback; no cutting for the user; no engine-chosen order among debts | A3, A4, A5, A6 |
| `11-education-and-motivation.md` | E20 to E25 (new) | Suggested trims; ranking your own debts; "this looks low for a household like yours"; prices updated; inflation range; "same as this one?" | A1, A2, A3, A5, A7, A10 |
| `11-education-and-motivation.md` | 6.1, 6.2 | Evidence classes aligned to D17 (observed separate from confirmed) | D17 (audit gap 3) |
| `11-education-and-motivation.md` | Open points | Turned into a ruled table | C |
| `14-traceability-matrix.md` | Header and legend | Banner removed; decisions D1 to D33; test type H (the validation harness) | C, A12 |
| `14-traceability-matrix.md` | Theme 15 (new) | V-01 to V-14: the findings of document 19 section 5 and the related validation findings, each with the fix and an acceptance criterion | A12, B1 to B13 |
| `14-traceability-matrix.md` | B26, Q-P2-02, Q-OQ-05, E-6, B29 rows and notes | Resolved by D13, D14, D22, D26, D29, D31, D32 | audit F |
| `14-traceability-matrix.md` | Parts 3, 4, 5; open points | Counts recomputed (126 rows, 96 in scope); gaps A closed or restated; Part 5 criteria 21 to 29 added; open points turned into a ruled table | C |
| `03-planning-methodology.md` | Steps 2, 5, 6, 8; sections 4, 5, 6, 7 | Ladder without a protected share; debt standing is a flag; no pro-rata sharing; costly-debt comparison; inflation as a range; varying-income basis | A3 to A7 |
| `05-onboarding-vs-builder.md` | 3, 5, 8 | Income windows and seasons; card balance and limit; "same as this one?", the look-low card, suggested trims, the ranking screen and the prices-updated notice; four acceptance items | A1, A2, A3, A5, A10, B11 |
| `06-data-and-memory-architecture.md` | 2, 4, 5, 6 | Personal level only; matching rule replaced; new fields (month amounts, pay window, term, one-off payment, card balance and limit, locked-until, own saving rate, debt rank, trims); immutable snapshot id; order-independent hash | A1, A2, A5, B3, B4, B8, B11, B12 |
| `07-questionnaire-spec.md` | 3, 5 | New questions: debt rank, flat-rate term, schedule, income by month, pay window, locked savings, card balance, same-as-this-one, looks-low, ordinary costs, own saving rate; the slow-month question restated; "not sure" no longer offers a calculator | A1 to A6, B5, B10, B11 |
| `10-ai-architecture.md` | 2, 4, 6 | Schedule-word and spoken-amount validators; the look-low check; matching rule; typed changes without "protect a line" or "choose a debt order"; the debt-order question; the harness as the release gate | A2, A3, A5, A12, B5, B9, B10 |
| `12-journey-and-mockups.md` | On "before"; 2; 3; 5 | States plainly that "before" screenshots were not taken and why; screens 8a to 8f added (trims, ranking, look-low, prices updated, same-as-this-one); manual mode without calculators | A1, A2, A3, A5, A10; audit gap 8 |
| `13-technical-blueprint.md` | 1, 2, 3, 4, 5, 9, 10, 11 | Modules `match` and `validate`; approval-only admin; `shared_ranges`; matching idempotency; snapshot builder guards and daily cut; the harness as a release gate; read-only run before stage B; new prerequisites | A2, A9 to A12 |
| `15-roadmap.md` | 0, 2, 3, 4, 5, 6 | Stages as amended (duplicate-free writing in stage A and stage B's exit gate; read-only run before B; harness gate); W4 and W10 rows; R0; risks; first week | A2, A12; D16 |
| `16-simulation.md` | Run it; Karim, Youssef | Stale counts removed; the withdrawn pro-rata sharing and "trims as a choice" restated; note that the prototype is being updated | A3, A5; audit F5.3 |
| `18-review-and-rulings.md` | Part 1 dissent; open items; new Part 4 | Dissent resolution noted; "After validation and the second council": what was adopted, what remains open, what needs a person; corrections to two part 2 statements | C; audit F5.2 |
| `01-vision-and-principles.md` | Principles 4, 10 | Lifestyle funded in full, named trims; the three levels | A1, A3 |
| `02-research-dossier.md` | 2, 3 | Spot-check tally corrected to nine claims (seven supported, one corrected, one not verified); the unreconciled Apple 5.1.2(i) status stated; table rows aligned to D26, D29, D22 | audit F5.5, G1 |
| `README.md` | Start here; package table; who did what; limits | Start-here order; rows for 19, 20, 21, CONSISTENCY and DECISIONS; limits restated | C |

## 2. Contradictions found and fixed

| Contradiction | Fixed by |
|---|---|
| 04, 11, 14 each carried a banner saying decisions govern over text that disagreed | Banners removed after the text was brought into line |
| 04 said "stated" meant not yet confirmed on a card; D17 and 06 say an approximate or implied figure | 04 provenance table |
| 11 section 6.1 listed "confirmed" as including "matched to real transactions" | 11 section 6.1 |
| 04 standing had no `legal` value; 03, 06, 08 and D18 did | 04 E22 |
| 04, 07, 10 had protected-lifestyle rows and "protect a line" | A3 edits |
| 04, 11, 03 shared a shortfall between lenders in proportion | D26 edits |
| 06, 10 matched on an exact label; the validation showed duplicates | D23 edits |
| 09 counted four low-confidence rows as verified although 18 ruled them unverified | 09 section 3.2 |
| 09 metro label credited the Ministry and dated an unchanged fare | 09 section 6 |
| 02 said eight claims, six of eight supported; the table has nine | 02 section 2 |
| 18 said the "no interest" preference and the weekend pay-date rule were added to 08; they were not | 08 sections 4 and 5 |
| 04 A13 age band and A9 age bands against 18's ruling to drop one and use a count | 04 A9, A13 |
| 14 Part 4 and open points called navigation, manual mode and shortfall activation uncovered after D12 to D14 | 14 Parts 3 and 4, open points |
| 16 quoted test counts that no longer match the tree; 08 quoted them in its header | Removed from both |
| 13 and 15 scheduled calculators and market tables as plan inputs | 13, 15 |

## 2a. Clarifications K1 to K4 (document 21), propagated

Four points first listed here as unresolved were ruled on in `21-adopted-changes.md` (Clarifications). Each is now applied.

| Clarification | Applied in |
|---|---|
| K1: three versions are "as you live now", "with the trims you chose", "if you accepted every suggested trim"; trims ranked by effect, each saying what it buys and by when | `DECISIONS.md` (K1 table; D5 and D24 marked amended); `08` 5.1, pseudocode 13.3 and 13.4 (`three_versions`); `05` section 5; `12` screen 8 |
| K2: one status in the order shortfall, needs_info, timing_gap, ok; a shortfall plan lists what is missing | `DECISIONS.md` (K2; D21 amended); `08` 5.2, 5.3, 13.3, 13.5; `07` `debt.rank`; `12` screen 8c; `14` criteria 13 and 27 |
| K3: needs, then essential known costs, then one list of everything else owed that the user ranks; legal-risk items flagged and shown first as a suggestion only | `DECISIONS.md` (K3); `03` step table note and section 6; `08` ladder table, 5.2, 13.3, 13.5 (`owed_when_short`); `11` E21; `14` criteria 13 and 27; `05`, `07`, `12` |
| K4: matching 80% labels or 10% amounts; guards 1.5%, 5%, six fetches, 24 hours | `DECISIONS.md` (K4); `06` write path; `08` policy table, 13.2, 13.10; `09` guard table, 4.4 and open points; `10` resolution. The earlier 3-day maximum age for rates and gold is replaced by 24 hours in `08` and `09` |

## 3. Contradictions not resolved, and rulings two documents cannot both satisfy

(Items 1 to 4 of the first version of this list are now clarifications K1 to K4, above. The numbering below is unchanged so earlier references stay valid.)

| # | Point | Why it is open |
|---|---|---|
| 1 to 4 | Resolved by K1 to K4 | See section 2a |
| 5 | (Resolved in pass 3, section 5.) **B6 against B1.** B6 says the month is judged on what the month must pay, not on a due-soon bill. B1 puts the ongoing pace of essential yearly costs in the reserve target. How much of a known cost's pace counts as "what the month must pay" is not stated. | `08` section 5.3 says the catch-up part is excluded and the steady part counts; the prototype author must confirm |
| 6 | (Resolved in pass 3: the prototype's recorded decisions D1 to D19 replace the editor's readings in `08` 4.2.) **B13 (the eleven places).** The adoption says each is "decided and written down" but not what the decisions are. | `08` section 4.2 gives the editor's readings, taken from `RECALC.md`; they need the prototype author's and owner's confirmation. Two (rounding) are conventions |
| 7 | **A9 against what was verified.** A9 says gold is the local 21-karat price for the side the person pays. The verified registry rows (M04) are 24-karat aggregator prices, and a local feed is not verified. | O8; `09` section 2.3 labels the current provider as the interim |
| 8 | **A7 against the sources.** Inflation is a range with a re-plan prompt, but the only verified inflation is one monthly press figure (M01) and the monthly IMF series is unconfirmed. How the range is built (low, base, high) is not defined. | O8; `09` section 4 |
| 9 | (Resolved in pass 3: D34 and D35 give values; one mismatch with the prototype remains, see "Still open".) **The minimum group size (A1) and the "material change" threshold (A10) still have no values.** (A9's bands are now set by K4.) | `09` names them policy values with no figure |
| 10 | **First watched decision against D16.** One source of truth stays in stage C behind a go or no-go; D23 pulls only duplicate-free writing forward. The audit's top gap (gap 1) is not closed by any adoption. | A council decision (D16), unchanged |
| 11 | (Resolved in pass 3.) **The simulation page and the prototype** followed the earlier rulings (the pro-rata sharing, protected lifestyle, the 50% share). | The prototype was updated in the engine round and the page rebuilt; the notes saying otherwise were removed |
| 12 | **Severity of V-01 to V-14, and the count of "resolved" rows in `14`** are the editor's judgement. | Listed in `14` open point 13 |
| 13 | **Gaps this pass cannot close**: personas, card order from user comprehension, category merging and migration, insurance and protection content, the process record, "before" screenshots, the named recalled research, legal text, Egyptian debt practice. | `18` part 4 lists each with who can close it |

## 4. Not checked

The pseudocode in `08` section 13 was written from the specification and was not run. The row and count totals in `14` were recomputed by hand from the earlier totals and the 14 new rows.

## 5. Pass 3: alignment with the engine round (rulings K5 to K8 and `simulation/CHANGES.md`)

Documents edited: `08`, `DECISIONS.md`, `16`, `09`, `10`, `06`, `07`, `03`, `05`, `12`, `13`, `14`, `15`, `01`, `02`, `04`, `11`, `18`, `README.md` and this file. Documents 00, 17, 19, 20, 21, `research/`, `audit/` and `simulation/` were not edited. No figure was added except ones already in the package; the two product choices (30 people, 2%) are the owner's instruction for this pass. The edits were made by script, and nothing in the prototype was run.

| Document | What changed | Ruling |
|---|---|---|
| `08` | Status line: prototype now implements the specification; totals at that pass 27,402 checks, 84 named tests, 8,122 renders (now 29,360 checks, 101 named tests, 50,204 renders). Section 1.1: shared-range table starts empty. Section 4: seasonal income on the year's average month; a cost with no schedule taken as monthly and shown for correction, asked first only in three cases; flat-rate contradiction now "the quoted rate is used and the balance is asked". Section 4.2 replaced by the nineteen decisions recorded in `CHANGES.md` (with a line saying they were decided during implementation and CHANGES.md governs) and the seven other implementation choices. Section 5 and 5.5: "no order among debts" now reads "among everything owed after needs and essential known costs"; the protected-share sentence and the `wantKeep` sentence removed. Section 5.2: item for a dated legal-risk payment. Policy table: now lists `variableIncomeBasis`, `ladder`, `legalStandings`, `suggestedTrimShare`, `yearlyCategories`, `scheduleAskShare`, `oneOffSpreadMonths`, `heldIncomeMonthlyFactor`, `sameAmountBand`, `sameLabelLikeness`, `flatMismatchShare`, `materialChange`, `levelShares`, `maxAgeDays`, `feed`. Invariants 26 reworded; 28 and 29 added. Pseudocode 13.1 and 13.4 for K8, K5, K6. Section 12: partly-done rows | K3, K5 to K8; B13 |
| `DECISIONS.md` | K5 to K8 added; D26 marked amended by K3 (the ranked list is everything owed, not only debts); D34 (minimum group size 30) and D35 (material change: since revised to 1% of the income the plan is built on, or a change of status), both marked as product choices the owner can change; a note that the nineteen implementation decisions keep CHANGES.md's numbers | K3, K5 to K8; owner instruction |
| `16` | Totals; new modules (`engine/reference.js`, `intake/numbers.js`, `market/guard.js`, `replay.mjs`, `validation/`, `CHANGES.md`, `PLAN_SHAPE.md`, `UI_NOTES.md`); eight people (Mona and Tamer added); Layla's metro estimate removed; Youssef and Karim restated; the page rebuilt for beginners, pointing to `UI_NOTES.md`; what is real, recorded, invented and sourced; the empty range table (K7); the replay of the validation people with its limit | A3, A5, A8, K7 |
| `09` | Empty range table (K7); minimum group size 30 (D34); material change defined (D35); maximum ages as in the policy file; the prototype's snapshot shape; one 21-karat price | K7, D34, D35 |
| `10`, `07`, `03`, `05`, `04`, `12` | K5 (schedule taken as monthly and shown for correction), K6, K7, K8 applied where each belongs; `schedule.check:` question added to `07`; criterion rows 13 and 14 added to `05`; Mona and Tamer added to the walk-through in `12`; the Arabic number parser's 53-phrase test cited in `10` | K5 to K8 |
| `06`, `13`, `15`, `11` | Per-record provenance with the first quote kept; `schedule_assumed`; number-word parser module; materiality and group-size rules; stage B shortfall wording; port of the 84 tests; an independent repeat of the replay in the first week | K3, K5, K7, D34, D35 |
| `14` | Status table for V-01 to V-14 citing the tests named in `CHANGES.md`; acceptance criteria 30 to 33 (K5 to K8); the materiality rule in criterion 29; decision range D12 to D35 | K5 to K8; D35 |
| `01`, `02`, `04`, `11`, `18` | "Among debts" replaced by "among everything owed after needs and essential known costs"; a mention that the range table starts empty; the 18 entry saying a separate pass was updating the prototype was replaced | K3, K7 |
| `README.md` | "Being updated by a separate pass" removed in two places; totals stated; limits kept and three added | |

Rechecked against K1 to K4 (as the previous pass had not done for 01, 02, 15 and 16): `01` (principles 4 and 10: consistent), `02` (the debt-ranking row: fixed), `15` (stage B shortfall wording: fixed; staging otherwise consistent), `16` (the old statements on trims, ranking and sharing: restated). No other conflicts found.

Contradictions this pass fixed: `08` 4.2 (the editor's readings against the prototype's recorded decisions: the prototype's now stand); the seasonal-income basis (the lowest month in `04`, `07`, `08` and `11`, against the year's average month in K8); "never defaulted" cadence in `04` and `07` against K5; "two or more debts" in `07` against an owed list of one item needing no ranking; the policy file names in `08` (`variableIncomeFallback`, `usableShare`) against `policy.js`.

## 6. Still open

| Item | Why it is open |
|---|---|
| O1 (testing report and rows B01 to B30), O5 (lawyer), O7 (local debt-practice reviewer), O8 (monthly inflation series, local 21-karat gold feed, the approver and the Arabic writer) | Owner and outside people; nothing in the package closes them |
| (Resolved after pass 3.) The prototype's `policy.materialChange` and D35 were two different rules | D35 now reads: one of the user's own figures moves by at least 1% of the income the plan is built on, or the status changes. The prototype applies exactly that; documents 05, 08, 09, 13, 14 and the README were changed to match |
| A2 partly done | Two records split from one sentence in the same message, with the amount arriving later in an answer, are not caught (v3's phantom "Instalment") |
| A11 partly done | The snapshot cut takes approvals with old value, source and link, but there is no approval queue |
| A12 and A13 not done in the engine | The release gate and the lawyer are outside the engine |
| B10 not covered for one-off events nobody mentions | A birth, a medical test (v3, v5) |
| The replay of the eight people used answers the engine's author wrote | An independent player must repeat it before it counts as evidence; on saved inputs only v8 gets a verdict; figures still differ from the counsellor's for v2, v3 and v7 |
| The range table is empty (K7); the prototype's one range is unverified | No verified range exists; the "looks low" check cannot run in a demonstration |
| D34 (30 people) and D35 (1% of income) | Product choices the owner can change; neither has evidence behind it |
| A7 range construction and A9 gold side | How inflation low, base and high are built is not documented in the package; the prototype uses one 21-karat price because the dealer's two sides were not found |
| `12` and `UI_NOTES.md` | `UI_NOTES.md` was being written in parallel and was not read; the screen list in `12` was not compared with it |
| `08` section 4's pay-window rule (the ledger places the pay on the first day of the window) | Not checked against the prototype's `cadence.window` handling |
| The first watched decision against D16 (item 10 above) and the gaps in item 13 above | Unchanged |
| Pseudocode in `08` section 13 and the hand-recomputed counts in `14` | Not run and not recounted. This pass added a status table and four criteria to `14`; neither changes its row counts |

## 7. Pass 4, 2026-12-02: final document alignment for the planner package

Sources of truth read: `DECISIONS.md` (D35 to D40, O1, O5, O7, O8), `20-council-verdicts.md` (councils 3 to 5), `21`, `22`, `23` (first section), `simulation/CHANGES.md`, `PLAN_SHAPE.md`, `UI_NOTES.md`, `REVALIDATION-2`, `-3`, `-4`, `research/05` and `06`. Totals were rerun from `simulation/`: `node check.mjs` 40,326 checks (162 named tests); `node smoke.mjs` 26,170 renders. Only Markdown was edited; each change is an added or corrected paragraph or row.

| Document | What changed | Why |
|---|---|---|
| `README.md` | Both page links (app mockup and reviewer lab); decision range to D40 and councils to five; current totals; added `research/06`; new sections "Validation history" (frozen package, n1, n2, n4, n5, n6) and "What is done, and what is open" | Index and totals were from before Rounds 6 to 12; O1 closed; the mockup page existed |
| `16-simulation.md` | Current totals; new section on the two pages, how to run them and what to try; validation history table with an honest reading; the "Arabic interface text not built" line corrected | Totals stale; the app mockup, Start empty, Test menu, countries and cards were undocumented; the validation runs n1 to n6 were unrecorded |
| `08-planning-engine.md` | Header totals; new section 14 (any plan currency and decimals, country packs, usual and lean month D39, cards D40, several payments, honest headline fields, re-read D36, explanations); two "known limits" lines corrected (Arabic, O8) | D36 to D40 and Rounds 6 to 12 were not in the specification |
| `09-currency-and-market-data.md` | New section 13 (141 held rates and what happens to one not held, Egypt's gold source, Saudi Arabia, O8); open-point rows 9 and 10, the gold paragraph and one table row corrected | O8 was checked at source; Saudi values and rates were ingested |
| `07-questionnaire-spec.md` | New section 9.1 (slow months together, card questions, several payments, card options, a rejected figure always leaves a question, a date not in the words is asked, the not-applied list) | Questions added in rounds 8 to 12 |
| `12-journey-and-mockups.md` | Header links; new section 6 (the journey as now built) pointing to `22` and `UI_NOTES.md` | The journey was rebuilt after document 22 |
| `05-onboarding-vs-builder.md` | New section 9 and acceptance rows 15 to 17 | Same |
| `10-ai-architecture.md` | New section 9: no model on the page, deterministic edits (D36), explanations from the plan with a number guard | D36 and D37 |
| `14-traceability-matrix.md` | Decisions line extended to D40; acceptance criteria 39 to 55 with tests; open-points rows 11 to 14; row 1 marked closed | D36 to D40 and the defects fixed after criterion 38 |
| `15-roadmap.md` | Section 6 step 1 names the review pack; new section 7 (O1 closed, D38, D39 and D40, the pack as the first-week hand-off, #130 and #131 as context only) | Status on 2026-12-02 |
| `13-technical-blueprint.md` | New section 12 (per-currency decimals, packs, a cards module, payments, aliases, not-applied list, string keys) | New fields and modules production would need |
| `06-data-and-memory-architecture.md` | Nine rows added to the section 4 field table (card fields, `paid_by`, `payments`, overdraft, goal `price`, `aliases`, `date_assumed`, `not_applied`, `country` and `plan_currency`) | Same |

Documents not edited: `00` to `04`, `11`, `17` to `23`, `DECISIONS.md`, and all of `simulation/` and `research/`.

## 8. Still open after pass 4

Disagreements between sources, not resolved here (two sources disagree; no choice was made):

| # | Disagreement | Sources |
|---|---|---|
| 1 | Currencies passing the two-source check: 142 against 141 held. Neither source says which currency is dropped between them (166 in the first source, 24 refused, would leave 142) | `research/05-country-values.md` (142) against `CHANGES.md` Round 6 and `PLAN_SHAPE.md` (141 held after the guards) |
| 2 | Saudi Arabia is "proposed, awaiting approval" in D38 and "proposed (empty in use)" in `PLAN_SHAPE.md`; Round 9 of `CHANGES.md` records it as approved for inflation and weekend on the owner's instruction of 2026-12-01 conditional on the second check. `08` and `09` now follow Round 9 | `DECISIONS.md` D38 and `PLAN_SHAPE.md` against `CHANGES.md` Round 9 |
| 3 | How late the IMF monthly series runs: about a month (DECISIONS O8) against about three weeks (research 05, section C) | `DECISIONS.md` against `research/05-country-values.md` |
| 4 | Maximum age of a gold price: 24 hours in the guards (K4, A9) against the app's own six-hour staleness rule with a once-a-day job (O8) | `21-adopted-changes.md` K4 against `DECISIONS.md` O8 |
| 5 | Smoke and check totals in `UI_NOTES.md` (25,698 renders; 39,420 checks, 161 tests) are older than the reruns (26,170; 40,326, 162); `UI_NOTES.md` was not edited | `UI_NOTES.md` against the 2026-12-02 rerun |
| 6 | Round 7 of `CHANGES.md` says the engine was frozen after it; Rounds 8 to 12 followed and the final totals say it is frozen after Round 12 | `CHANGES.md` |
| 7 | Document 22 is a proposal for owner approval and no approval is recorded, while `UI_NOTES.md` records it built; `05`, `12` and `16` describe the built page and say so | `22-design-review.md` against `UI_NOTES.md` |

Other items:

| Item | Why it is open |
|---|---|
| O5 (lawyer), O7 (local debt-practice reviewer), the approver of slow values and the native Arabic writer (O4, O8) | Owner and outside people |
| O1 | Closed as a gate; the owner's report and the build tested remain welcome |
| An independent rerun after Round 12 | The n6 fixes (N6-1 to N6-4) are tested only by the engine's own checks; known faults are listed in `16-simulation.md` |
| Sections 1 and 2 of `12` | Still the sixteen-step version; section 6 says how the journey is built now; not rewritten |
| `08` section 4 (the income row) and documents `03`, `04`, `11`, `17` to `19` | Not rechecked against D36 to D40; where they describe the varying-income basis as the lowest month seen, D39 governs |
| `14` Parts 2 and 3 | New criteria 39 to 55 were added without recounting the coverage summary |
| `PLAN_SHAPE.md` line on Saudi Arabia | Stale against Round 9 (disagreement 2); the simulation folder was not edited in this pass |
| Pull requests #130 (credit card logic in the live app) and #131 (SMS queue audit) | Open and unmerged; mentioned as context only |
| Earlier open rows (A2 partly, A11 partly, A12 and A13 outside the engine, B10, range table empty, D34 and D35) | Unchanged from section 6 |

### Resolved by the lead after pass 4 (2026-12-02)

- **142 against 141 currencies:** both are right. 142 passed the two-source check; 141 are held after the other guards. Said in D38.
- **Saudi Arabia "proposed" against "approved":** approved for inflation, weekend and peg on the owner's instruction after the second check; saving rates and gold not held. D38 and `PLAN_SHAPE.md` now say so.
- **IMF series lag:** the October 2026 value was read on 1 December 2026, so "about a month" stands; "three weeks" is the publication delay after month end, a different measure.
- **Gold maximum age, 24 hours against 6 hours:** different things. 24 hours is the planner's rule for a value entering a daily snapshot (K4); 6 hours is the live app's display freshness for gold. The app's price job runs once a day, so the app's own gold is often past its 6-hour window: a finding for the price job, recorded in O8.
- **`UI_NOTES.md` totals:** updated to the last run (26,170 renders; 40,326 checks, 162 tests).
- **"Engine frozen" in round 7 of `CHANGES.md`:** true when written; rounds 8 to 12 followed the independent re-runs. The engine is frozen as of commit `6d3b880b`.
- **Document 22 "proposal":** its status line now says it is built in the prototype and what still needs approval.

Not done in pass 4 and still open: sections 1 and 2 of document 12 were not rewritten; D36 to D40 were not checked against documents 03, 04, 11 and 17 to 19 (17 to 19 are historical records and are not updated); the coverage counts in document 14 were not recounted.


## 9. Pass 5, 2026-12-03: the builder on top of the app's new onboarding (D41)

Source of truth: `24-builder-on-new-onboarding.md` (the owner's instruction of 2026-12-03). Only Markdown was edited. Not touched: `simulation/` (another agent is changing it), `24-builder-on-new-onboarding.md`, `00-owner-brief.md`, `17` to `20`.

| Document | What changed | Why |
|---|---|---|
| `DECISIONS.md` | New D41; "superseded by D41" or "amended by D41" notes appended to D1 (`profile_facts` as the planner's store), D7 (the onboarding half), D10 (placement of SMS and reminders only), D12 (onboarding screens) and D16 (stage C). D15 is prerequisites, not onboarding screens, and is unchanged | Owner instruction; the rows are kept as history |
| `05-onboarding-vs-builder.md` | Body replaced: onboarding is the tour (links to 24 and the onboarding branch's `BUILD_PLAN_V5.md`); kept what defines the builder (what it owns, questions, review, accepting a plan, manual mode, builder acceptance 1 to 9) | Eight onboarding screens and the permissions table are no longer planner design |
| `12-journey-and-mockups.md` | Onboarding screens removed from the table; journey section rewritten to begin at the Budget empty state's intent cards; section 5 and 6 lines adjusted | Same |
| `04-intake-checklist.md` | "When collected" values `onboarding` replaced by `tour` or `builder` on every row (70 rows changed); header note naming what the tour records | Document 24 section 2 |
| `07-questionnaire-spec.md` | New section 3.0 (the six "already known" rules and the four starts) ahead of the question rules; "onboarding" wording removed from sections 1, 7 and 8 | Document 24 section 3 |
| `15-roadmap.md` | Stage C and R3 lose "the new onboarding"; W6 narrowed; stage B store is `budgetProfile` plus records through an adapter; new section 8 (dependency on onboarding phase 1, join at phase 6) | Document 24 sections 2 and 7 |
| `06-data-and-memory-architecture.md`, `13-technical-blueprint.md` | Dated notes: `profile_facts`, `profile_utterances` and migration M1 are deferred, not deleted; `planner/profile` is the adapter | Document 24 section 2 |
| `22-design-review.md`, `11-education-and-motivation.md` | Onboarding items marked "moved to the tour" (chapters About you and Your money, the per-day reveal, the first picture, onboarding education moments E01 and E02) | Document 24 section 4 |
| `14-traceability-matrix.md` | Note at the top of Part 5 listing superseded criteria (2, 7, 16, 17, 18), amended (1) and conditional (8, 9, 25, 39, 53) | Same |
| `README.md` | Document 24 added to the index and to "Start here"; one paragraph on the change; D41 in the decision range | Same |

### Left contradictory or not reconciled

1. `simulation/` (the prototype, `UI_NOTES.md`, the published mockup and lab links, `16-simulation.md`'s walk-through) still show the onboarding chapters and `profile_facts`-style behaviour until the other agent's change lands. Documents 05, 12 and 16 describe the built page in places; where they differ, document 24 and D41 govern.
2. `22-design-review.md` rows marked "moved to the tour" are kept as history; its other sections (the capsule, money bar, Buddgy moods) were written for the whole journey and were not re-scoped.
3. `14-traceability-matrix.md` Parts 2 to 4 (themes 1, 5, 7, 8 and the coverage counts) still cite onboarding screens and `profile_facts`; only the Part 5 note was added, and counts were not redone.
4. `07-questionnaire-spec.md` section 9 (description in words) stands only if D41's open decision 1 keeps that path; the question rules keep every question as the gap and from-scratch path.
5. `02-research-dossier.md`, `09-currency-and-market-data.md`, `23-legal-and-arabic-review-pack.md` mention onboarding once or twice (research evidence, consent timing). Not edited. The consent and disclosure texts in 23 for the planner's own SMS step will need a home in the tour's copy.
6. Document 24's owner decisions (describe-in-your-own-words, "% known", the intent-card rule, Template and Copy a plan) are open; documents that depend on them say so.
