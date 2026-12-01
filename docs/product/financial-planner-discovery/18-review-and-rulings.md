# 18. Independent review, what changed, and the lead's rulings

Two independent challenges were run against the package before it was presented: a four-voice council on the direction (this document, part 1) and an Opus review of the engine specification and prototype (`17-adversarial-review-engine.md`, summarised in part 2). The reviewers were given the documents and code, not the lead's conclusions. Part 3 rules on every open point raised by the drafted documents.

## Part 1. Council: should the owner approve this direction?

The lead's position was written down before the other voices were heard.

**Architect (the lead).** Approve as proposed. Replace engine v2 and the question graph rather than extend them: the audit shows the defects are structural (one income number, monthly only, answers held as questionnaire state). Main risk in this position: scope, and users trusting "confirmed" numbers that are wrong.

**Skeptic (Opus).** Approve the engine and the honesty rules; do not approve the whole programme at once. Nothing cited shows how many of the 60 testers open the builder, accept a plan or keep one, and the owner's testing report is missing. Run engine v3 through an adapter over today's records and measure before committing to a fact store, a new onboarding and voice.

**Pragmatist (Sonnet).** Approve the engine and the honest review on existing data. Ten workstreams, seven migrations and a legal track are more than one owner and 60 testers can absorb. Smallest first release: engine v3 in shadow, then the new review, with the AI number nudge deleted in the same release.

**Critic (Opus).** Approve the direction with conditions. The plan imports UK and US debt norms into a market it has not researched: flat-rate loans read as cheap, a debt backed by a trust receipt or post-dated cheques ranked below a utility bill, pro-rata payment advice no Egyptian adviser has seen. And the legal work is scheduled too late.

### Verdict on each contested call

| Call | Architect | Skeptic | Pragmatist | Critic | Outcome |
|---|---|---|---|---|---|
| 1. Replace engine v2 and the question graph | Replace both | Replace the engine; keep the graph until the fact store earns its place | Build v3 beside v2, shadow, no hard cutover | Replace, after shadow diffs on real profiles | **Changed.** Engine v3 replaces v2 through shadow mode and an adapter over today's records. The graph and the fact store are a second stage, decided on evidence |
| 2. Starter reserve before costly debt | Yes | Yes, if someone keeps the safe rate current | Yes, as a default the user can flip | Yes, only if unknown and flat rates are asked and converted first | **Kept with conditions**, now in the engine (part 2) |
| 3. The model never originates a number | Yes | Yes; delete the 25% nudge this week | Yes | Yes; apply the quote check to typed changes too; no group "looks right" for amount cards | **Kept and tightened** |
| 4. Accept a plan in shortfall or as a first sketch | Yes | Yes | Yes | Yes, but no pro-rata instruction until an Egyptian adviser reviews it | **Kept with a condition** |
| 5. Release order | Engine and review, then onboarding, then description and voice | Engine through an adapter first; do not wait for five migrations | Same; onboarding optional until data shows testers stall | Legal prerequisites gate the first release, not the fourth | **Changed** (roadmap revised) |
| 6. "Confirmed by the user" as the top evidence class | Yes, until transactions exist | No: SMS and expense history exist now | Yes, with an observed class later | No: "detailed" should need observed data | **Changed.** Two voices against. Observed is built into the first release; "detailed" needs it |
| 7. No survey benchmarks | None | None as plan amounts; use the user's own last three months before asking | None; calculators wait for a named reviewer | None as amounts, but plausibility checks need some basis | **Kept with conditions** |

### Verdict

- **Consensus.** The deterministic engine, the rule that the model never originates a number, honest readiness, and accepting a plan in shortfall. All four voices.
- **Where the lead was overruled.** (a) Scope: approve in stages, engine and review first, measured on the testers' real profiles, before the fact store, the new onboarding or voice. (b) Evidence: "confirmed" is not the top class when transaction history already exists.
- **Strongest dissent, kept visible.** The Critic holds that the 85% share of a need treated as essential, the 50% of lifestyle protected, and the 80% basis for varying income are fixed ratios under another name, meeting the owner's rule S4 in letter and not in spirit. The engine review then showed the first of these was harmful in shortfall, and it has been removed: needs are funded in full. For the other two the lead's answer is that they are shares of the user's own line, not of income, shown as a choice, and the third only applies until a slow month is given. That answer may not satisfy the owner, so it is put to them as open item O2. **Resolved on 2026-12-01 in the Critic's favour:** D24 removes the 50% protected share and D25 makes the 80% a labelled fallback that sets the plan to "needs information".
- **Premise check.** The Skeptic challenged the premise itself: is the builder's architecture the bottleneck, or has that been assumed? The package cannot answer; there is no usage data in it and the owner's report is missing. The staged approval is the response.
- **What the others would have missed.** The Skeptic: the app already sends financial text to a model today (chat and the current opener), so the data-protection questions are not a future feature's problem. The Critic: in Egypt a debt secured by a trust receipt or post-dated cheques carries criminal exposure and must outrank everything but survival. The Pragmatist: the 60 testers are the cheapest validation there is, and the plan treated them as an audience.

### Recommendation after council

Approve the direction in three stages, each with its own go-ahead:

| Stage | Contains | Needs | Decision at the end |
|---|---|---|---|
| A. Honest fixes on today's builder | Delete the AI amount nudge; show the engine's own warnings; allow a shortfall plan to be accepted; add rate, rate type and standing to debts; create records when the user confirms | No new tables | None: these are corrections |
| B. Engine v3 and the new review | Engine v3 behind a flag through an adapter over today's records; shadow diffs on tester profiles; the new review with sources, three versions, pay dates, shortfall mode, and an observed class from existing transactions | The columns from stage A; no fact store | After two weeks with testers: does the plan get accepted and kept? Go or no-go on stage C |
| C. One profile, new onboarding, description and voice | `profile_facts`, the open-question registry, the new onboarding, the category library, then description and voice | Stage B evidence; legal prerequisites closed | Per feature |

Started in week one regardless of stage, because they are slow and block the most visible feature: the Apple organisation and positioning question, the Egyptian data-protection questions (which may already apply to the live app), the AI providers' terms, a named reviewer for market tables, a native Arabic financial writer.

## Part 2. Engine review

Full report: `17-adversarial-review-engine.md`, with runnable probes under `simulation/review/`.

**Verdict: build after the listed changes.** The reviewer found the architecture right (a pure function, integer money, original units kept, a priority fill that explains each number, a dated ledger) and 39 defects in the first prototype and specification: 7 blockers, 23 major, 9 minor. Each blocker produced a plan that was wrong in money while reporting that all was well. The lead accepts the verdict and every blocker.

Where the lead's reasoning was weakest, in the reviewer's words and the lead's response:

| The claim | What the review showed | Response |
|---|---|---|
| "The waterfall is the exact solution; no solver is needed" | True only for one month with asks fixed in advance. Two dated goals that a deadline-ordered schedule meets were missed by level paces; three of Nour's goals showed "never" although money frees up in February | The claim is narrowed (document 08, section 2). Dates now come from a 36-month roll-forward; goals are funded by deadline with priority protected; late goals get computed options. Still no solver |
| "The backward and forward passes are exact" | Known yearly costs were in neither class, so a 15,000 bill due before pay day never appeared and the plan said "covered" with 1,500 in hand | Known costs are must-pays on their due date; a cash gap is a plan status of its own |
| Readiness | "Confirmed" meant "a card was tapped"; income plus nine "none" answers reached the top level; a plan that lost 86% of its income to a missing exchange rate stayed at the top level | Four evidence classes; approximate figures are "stated"; the top level needs transaction data; dropped values, gaps and unexplained income cap the level |
| Policy file "holds every judgement number" | About 25 more were in other files; the starter reserve's "evidence" label misread the source | All moved to the policy file; the label corrected to a product choice; one week while costly debt exists |

Disposition of the blockers:

| Id | Finding | Ruling |
|---|---|---|
| R-01 | Known costs never leave cash on their due date | Fixed in the design and prototype: must-pays in the ledger |
| R-02 | Unconvertible values dropped while the level stays high | Fixed: reported, critical question, level capped |
| R-03 | Schedules with a missing field vanish or crash | Fixed: validated at the boundary; excluded, reported, asked |
| R-04 | No input validation; a negative payment created money | Fixed: finite, non-negative, real dates, or excluded |
| R-05 | Matching by a natural key overwrote unrelated records ("sister 1,000" replaced "mother 3,000") | Fixed: update only on a label match; otherwise a new record or a "same as this one?" card. Decision D2 is amended |
| R-06 | The amount check was easy to bypass (12 ways) and raised false alarms on Arabic number words | Fixed in the prototype as far as a prototype can; the production guard is specified in document 10 |
| R-07 | In shortfall, zakat, family support and a savings circle were paid while a secured instalment got nothing; groceries were cut to pay a card | Fixed: needs in full, then debts by consequence, then commitments to people in the user's order, then other lenders by balance |

Majors: all accepted. Implemented in the prototype: amortising debt pace, flat-rate conversion, debts that never clear, unknown card rates, double counts (allowance and groceries, saved money without an account, a payout already collected), deadline-ordered goals with a roll-forward, time-proportional transfers, look-ahead past the window, certainty kept on records, a canonical input hash, no floating-point powers, standing asked rather than assumed. Specified but not built here: a verified liquid saving rate, inflation of recurring bills, a return on reserves, lunar-calendar costs, a partner's share of a cost, early settlement, a cash cushion. These are listed as limits in document 08, section 12.

Per-finding status after the fixes, with the test that covers each: `simulation/CHANGES.md`. Of the 40 findings, 33 are fixed in the prototype, 5 partly (the amount guard still lacks a full Arabic number-word parser; goals priced in a foreign currency are not indexed at all; zakat is a commitment but not on a lunar year; two minor items), and 2 are not addressed (inflating the reserve target over its own horizon; the reserve target rising when a small varying income is added).

**A ruling the lead got wrong, corrected by the implementer.** The first ruling shared a shortage between all remaining lenders by balance. On Youssef that gave an interest-free family gold debt most of the money while a 28% bank loan grew. Amended: contract debts are paid before family debts when money is short; a family debt with only an expected date is not a required payment at all, it is funded ahead of goals and flagged if it will be late.

Two things the review found that are bigger than the engine:

1. **Egyptian debt practice has not been researched.** The reviewer argues, from general knowledge and marked as unverified, that instalment contracts here are often backed by cheques or trust receipts with criminal exposure, which would turn the UK-derived "priority and non-priority" order upside down for those debts. The engine now asks instead of assuming, but the shortfall mode must not ship until someone with local expertise has reviewed it.
2. **The safe rate in the snapshot is a three-year certificate**, which is neither liquid nor the right yardstick for an emergency reserve. A liquid rate could not be verified. Until it is, fewer debts are classed as costly than should be, and the plan says which rate it used.

## Part 3. The lead's rulings on open points

### From the intake checklist (04)

| Point | Ruling |
|---|---|
| Review periods | Accepted as defaults; they are product choices the owner may change |
| Savings circle | Its own record (`savings_circles`) |
| Debt kinds | A new `kind` column beside the existing `debtType`; `standing` gains a top value for legal exposure (part 1) |
| Flat or reducing interest | Asked. The engine converts a flat rate to an effective yearly rate before ranking (part 2) |
| "Biweekly" in today's records means twice a month | Existing records map to "twice a month". "Every two weeks" is new, with a real date. Users holding the old value see one confirmation card; nothing is reinterpreted silently |
| Gold listed under assets | Yes |
| Allowance received | Yes: the receiving side is an income kind, so the same money is not counted in two profiles' plans as something else |
| Support to parents | Asked as "a commitment" or "when I can". A commitment is funded with the essentials; otherwise it is a flexible need |
| Life, home and income-protection cover | Premiums can be recorded as fixed lines. Whether cover is adequate is out of scope |
| Age band | Dropped |
| Children | A count by default. A school stage only when a school question needs it. No names. Added to the lawyer's questions |
| Gross pay | Stored if given; take-home is still asked until the tax tables are verified |

### From currency and market data (09)

| Point | Ruling |
|---|---|
| 24 karat purity | Purity is the karat over 24 against the quoted 24 karat price, so 24k is 1000 and 21k is 875 |
| Electricity calculator | Held until the regulator's band mechanics and fixed charge are read at source |
| VAT on internet prices | Show what the user pays. Until the VAT treatment is confirmed the label says "before VAT" |
| Maximum age of table values | Each row's own review date governs. Exchange rate and gold: 3 days |
| Reviewer | The owner names one person. One approver is enough before launch; the approval is recorded |
| Aggregator licences | The app keeps its current rate and gold providers. The aggregators found in research are cross-checks until their terms are read |
| Weak rows counted as verified | Downgraded to unverified (LPG, household gas, school fee caps, Takaful) |
| Mid-market rates | Labelled as mid-market until an official buy and sell source is found |

### From education and motivation (11)

| Point | Ruling |
|---|---|
| Arabic terms | A native financial writer is a prerequisite; the flagged moments do not ship before |
| A "no interest" preference | Added to the engine specification: it removes rate-based ranking and interest comparisons and orders debts by the user's own priority |
| Figures from sources not read in full | Checked at source before any external use; none is shown to users |
| Monthly review | A calendar event tied to the start of the plan's cycle |
| "First month on plan" | The accepted plan is stored (D2), so this can be built |
| A route to a human counsellor | None is promised. The shortfall wording lists options and says to speak to the lender. Whether to name an Egyptian debt-advice body is an open question for local expertise |
| No social proof at launch | Accepted |
| Comprehension checks | Not at launch. Understanding is judged by behaviour |

### From the traceability matrix (14)

| Point | Ruling |
|---|---|
| Navigation, back, resume, double tap | D12 |
| Accepting a shortfall or no-income plan | D13 |
| Manual mode | D14; screen content in document 12, section 3 |
| Weekend and holiday pay dates | The ledger uses the same pay-date rule as the Paydays page, as one shared function, so the two can no longer disagree |
| A tracked bill and an estimate for the same line | Added as a fourteenth invariant: only one may count |
| Subscription catalogue by country | Belongs with market data (workstream W4) |
| A partner who pays a share of a cost | A per-line share. Listed as a known limit of the prototype |
| Five QA defects on screens the redesign replaces | Retested on the new screens during release QA; not carried forward silently |
| B08, B22, B29 rated as blockers | Kept as blockers |
| Rows B01 to B30 | The owner is asked to confirm or strike them against their own notes (O1) |

## Open items for the owner, added by review

| # | Item |
|---|---|
These are recorded in `DECISIONS.md` as O2 to O6. Their status after 2026-12-01: O2, O3, O4 (as to method) and O6 are resolved by the owner's adoption (D24, D25, D16 as amended, D32, D26); O1 and O5 remain; O7 and O8 are new. See part 4.

| # | Item |
|---|---|
| O2 | After the engine review removed the 85% share (needs are now funded in full), two default shares remain: half of lifestyle protected in "recommended", and 80% of typical income when no slow month is given. Keep them as visible, changeable defaults, or make "recommended" protect all lifestyle until the user chooses what to trim? |
| O3 | Staged approval (A, B, C above) or the whole programme at once? |
| O4 | Who reviews market tables, and who writes the Arabic financial copy? |
| O5 | The legal and store questions may already apply to the live app. A lawyer now, whatever is decided here |
| O6 | Who reviews the shortfall order and wording against Egyptian debt practice? |

## Part 4. After validation and the second council (2026-12-01)

Documents 19 (validation), 20 (council verdicts) and 21 (adopted changes) came after parts 1 to 3 above. Parts 1 to 3 are kept as the record of those reviews; where they differ from the decisions below, `DECISIONS.md` D22 to D33 govern. Two statements in part 2 are corrected here: "Fixed in the design and prototype" for the blockers was wider than the proof (the prototype's own change list marks R-06 partly fixed and R-25 and R-27 not addressed, and says invariant 9 cannot hold for competing dated goals), and the validation then found the prototype wrong for two of eight people while its own suite passed.

### What was adopted

| Item | Decision |
|---|---|
| Three levels of information: global, shared by similar households, personal | D22 |
| One thing recorded once ("same as this one?"), stage A and stage B's exit gate | D23 (amends D16, D19) |
| "Recommended" trims nothing; named trims accepted one by one; the 50% protected share removed | D24 (O2 resolved) |
| Varying income on the lowest month seen, else the slow month; 80% only as a labelled fallback with status "needs information" | D25 (O2 resolved) |
| No engine-chosen order among everything owed after needs and essential known costs when money is short; the user ranks it; legal-risk flag | D26 and K3 (amends D18; O6 resolved) |
| "Is a debt costly?" against the user's own saving rate, then a verified liquid rate, then the term rate; flat rate converted | D27 |
| Inflation as a range | D28 |
| Official tariffs and calculators are not plan inputs in the first version | D29 |
| Feed guards; local 21-karat gold; bank buy and sell beside mid-market | D30 |
| Immutable daily snapshots; "Prices updated" | D31 |
| Slow values by approval only | D32 (O4 resolved as to method) |
| Validation findings as acceptance tests; the harness as the release gate; a read-only run before stage B | D33 |
| Fixes B1 to B13 applied to the specification (`08-planning-engine.md`) and the intake (`04`, `07`, `10`) | Document 21 section B; document 14, Theme 15 |
| Documents 04, 09, 11, 14 reconciled and their "decisions govern" banners removed; pseudocode and the ten-criteria comparison of methods added to 08 | Document 21 section C |
| Lawyer now; proceed without the testing report | O5 (action for the owner), O1 |

### What remains open

| Item | Where |
|---|---|
| The prototype was brought into line with the rulings in the engine round and the page was rebuilt for beginners; rows still partly done are listed in `simulation/CHANGES.md` and `08-planning-engine.md` section 12. `08` governs where they differ, except section 4.2 | Document 16 |
| (Closed by K1 to K4 in document 21: the three versions, the status order, the shortfall list and the matching and guard tolerances are decided; see `CONSISTENCY.md` section 2a) | `08` sections 5.1 to 5.3, 13 |
| The reading chosen for each of the eleven places the specification did not decide (the editor's, from the recalculation) awaits confirmation by the prototype's author | `08` section 4.2 |
| Two review findings still not addressed: inflating the reserve target over its own horizon; the reserve target rising when a small varying income is added | `08` section 12 |
| The owner's confirmation of rows B01 to B30 (gates only B12 and B22) | O1 |
| Q-P2-12 (subscription catalogue by country) | Document 14 Part 4 |
| Brief items left out and not added here: behavioural personas, "investigate" card order from user comprehension, category merging and migration, and any content on insurance and protection beyond recording premiums (kept out of scope, part 3) | Coverage audit, gap 9 |
| A process record (git state, worktrees, skills inventory) | Coverage audit, gap 10 |
| No "before" screenshots; the "after" screens exist only on the simulation page | `12` section "On before"; needs the owner's word for a dev-site run |

### What needs a person

| Who | For what |
|---|---|
| A lawyer (Egyptian data protection, the live app's current use of AI) | O5: the data-protection licence and cross-border permit, the AI providers' terms, Apple 5.1.2(i) read at source and its status reconciled (document 02), whether a count of children needs a consent step |
| A local debt adviser (someone with Egyptian debt expertise) | O7: the shortfall wording, the legal-risk flag, the ranking screen; cheques and trust receipts; flat-rate quoting and hardship practice; whether to name a debt-advice body |
| A native Arabic financial writer | The copy table; moments E05, E07, E10, E11, E18, E20 and E21 do not ship before |
| An approver of slow global values | About ten approvals a year (D32) |
| A person with browser access | The named foundational research that was recalled, not read (Lusardi and Mitchell, OECD, the four books, CFP Board, NFCC and others), CBE and CAPMAS pages, the monthly IMF series and a local 21-karat gold feed (O8) |
| The owner | Rows B01 to B30; any "before" screenshots from the dev site; the approvals this package asks for |

### What this editing pass did not do

It edited documents only. It did not run the prototype, the harness or any check, and it quotes no new figure. The eleven readings in `08` section 4.2 and the severity of the validation rows in document 14 are the editor's and are listed in `CONSISTENCY.md`.
