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
| 5 | **B6 against B1.** B6 says the month is judged on what the month must pay, not on a due-soon bill. B1 puts the ongoing pace of essential yearly costs in the reserve target. How much of a known cost's pace counts as "what the month must pay" is not stated. | `08` section 5.3 says the catch-up part is excluded and the steady part counts; the prototype author must confirm |
| 6 | **B13 (the eleven places).** The adoption says each is "decided and written down" but not what the decisions are. | `08` section 4.2 gives the editor's readings, taken from `RECALC.md`; they need the prototype author's and owner's confirmation. Two (rounding) are conventions |
| 7 | **A9 against what was verified.** A9 says gold is the local 21-karat price for the side the person pays. The verified registry rows (M04) are 24-karat aggregator prices, and a local feed is not verified. | O8; `09` section 2.3 labels the current provider as the interim |
| 8 | **A7 against the sources.** Inflation is a range with a re-plan prompt, but the only verified inflation is one monthly press figure (M01) and the monthly IMF series is unconfirmed. How the range is built (low, base, high) is not defined. | O8; `09` section 4 |
| 9 | **The minimum group size (A1) and the "material change" threshold (A10) still have no values.** (A9's bands are now set by K4.) | `09` names them policy values with no figure |
| 10 | **First watched decision against D16.** One source of truth stays in stage C behind a go or no-go; D23 pulls only duplicate-free writing forward. The audit's top gap (gap 1) is not closed by any adoption. | A council decision (D16), unchanged |
| 11 | **The simulation page and the prototype** still follow the earlier rulings (the pro-rata sharing, protected lifestyle, the 50% share). `12` section 5 and `16` say so and tell the reader the specification governs. | Being updated by a separate pass |
| 12 | **Severity of V-01 to V-14, and the count of "resolved" rows in `14`** are the editor's judgement. | Listed in `14` open point 13 |
| 13 | **Gaps this pass cannot close**: personas, card order from user comprehension, category merging and migration, insurance and protection content, the process record, "before" screenshots, the named recalled research, legal text, Egyptian debt practice. | `18` part 4 lists each with who can close it |

## 4. Not checked

The pseudocode in `08` section 13 was written from the specification and was not run. The row and count totals in `14` were recomputed by hand from the earlier totals and the 14 new rows.
