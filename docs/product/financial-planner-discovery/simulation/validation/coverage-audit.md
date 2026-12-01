# Coverage audit: does the discovery package do what the owner's brief asked?

Independent audit, 2026-12-01. Auditor: a subagent session (Opus 5.5). Scope: `00-owner-brief.md` against every other file in this folder.

## Method and limits

- Read in full: `00-owner-brief.md`, `README.md`, `DECISIONS.md`, documents 01, 02, 03, 05, 06, 07, 08, 09, 10, 12, 13, 15, 16, 18, `audit/00`, `simulation/CHANGES.md`, `simulation/check.mjs` as it stood at 09:57 (143 lines; the 532-line version at 10:07 was only searched for its test names). Read in part: 04 (preamble, A, B, C, D, E, G, H, I, closing sections; F only rows F43 to F46), 11 (sections 3, 5, 6, 7), 14 (Parts 1, 2 theme 1, 3, 4, 5), 17 (summary, A, D), `audit/01` (sections 1, 3.1, 4, 9), `audit/02` (sections 1, 2, 10, 16), `research/01` (A head, E, F), `research/02` (coverage note, E, F, G, H head), `research/03` (preamble, Part 1), `research/04` (sections 0, A, B, E, F head), `simulation/data/personas.js` (first persona). Not opened: `resolve.js`, `view.js` beyond a search, the engine modules, research 03 Parts 2 to 7, 17 sections B, C, E to I and its defect table, 11 sections 1, 2, 4, 8 to 10.
- The published simulation page (claude.ai artifact) was **not checked**. No screen was seen.
- Rule breach, disclosed: besides the two permitted `node` checks and the two permitted `git` commands, I ran read-only `find`, `wc`, `grep` and `sed` commands to list files and locate passages. Nothing was written except this file.
- Verdict words: **met**, **partly**, **not met**, **out of scope** (the brief itself places it after approval: Parts XIV and XV), **not checked** (a claim the package makes about its own process that nothing in the folder lets me verify). "Met" for a design requirement means the package specifies it on paper. It does not mean it was built or proven.
- Rule for process steps: a step the brief requires the team to take (inspect worktrees, run `git status`, inventory skills) that leaves no trace anywhere in the folder is **not met (no record)**. A prohibition (no destructive commands, no unsafe branch switch) cannot be shown to have been kept from a folder, so it is **not checked**.
- The package's README and traceability matrix were not used as evidence of completeness.

### The simulation at the time of audit

The simulation was being revised while this audit ran. Two runs, on a working tree with modified engine and view files and an untracked `engine/project.js`:

- **09:57 UTC:** `check.mjs` and `smoke.mjs` both exited 1 with `TypeError: Cannot read properties of undefined (reading 'questionPrior')` at `engine/questions.js:26`, called from `plan.js:113`. A modified `questions.js` expected a policy argument the caller did not yet pass, which is consistent with a revision in progress. `simulation/CHANGES.md` did not exist.
- **10:07 UTC:** both exited 0. `check.mjs` printed "10146 checks passed (6 personas x 3 stages x 3 scenarios, 43 named tests)". `smoke.mjs` printed "5625 renders, no crash and no broken value". `simulation/CHANGES.md` now existed, and `check.mjs` held named tests R-01 to R-24, R-26, R-28 to R-31 and R-33 to R-40.

Verdicts below use the 10:07 state. Two caveats stay: these results are on an **uncommitted** tree, and document 16 still quotes the old figures (1,362 assertions, 4,401 renders). The committed version was not checked.

### The `src/` question

- `git status --short` shows changes only inside this folder: nothing under `src/` or `supabase/` is modified in the working tree.
- `git diff --stat main...HEAD -- src supabase` shows one file: `src/lib/supply/__tests__/supplyChain.test.ts`, 3 insertions and 39 deletions.
- Which commit made that change was **not checked**. A stale local `main` or a commit on the branch from before this package would produce the same line. The README's "This phase changes nothing under `src/`" is therefore neither confirmed nor refuted by the branch state.

---

## A. Requirement register

Ids keep the brief's section numbers. "Ev." is the evidence; "Missing" says what is absent in one line.

### Section 0. Start here, model allocation, execution rules (13 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 0-1 | Fable 5 leads and does the initial thinking itself | not checked | README "Who did what" (self-report only) | No session record, task graph or log shows who did the first thinking |
| 0-2 | Fable 5 creates the task graph, responsibilities, dependencies, expected deliverables for the discovery | partly | README "Who did what" table | No discovery-phase task graph or dependency map exists; the only graph (15 section 1) is for implementation |
| 0-3 | Use the model table (research and audit Sonnet; engine design Opus; adversarial review Opus plus council) | partly | README "Who did what"; 17 header | Engine design is credited to the lead with Opus as reviewer (defensible under brief section 11, "Fable 5 must lead ... with Opus independently reviewing", though the section 0 table assigns the engine to Opus); "Opus for difficult Egypt judgments" not recorded; all self-reported |
| 0-4 | Report any unavailable model; never pretend another model is Fable 5 | not checked | nothing in the folder | No statement either way |
| 0-5 | Parallel sessions with clear boundaries, no two editing the same files | met | `research/01`-`04` one file each; 02 section 1 | |
| 0-6 | Research and audit sessions read-only at first | met | `audit/01` header "Nothing was executed"; `audit/02` header | |
| 0-7 | Each research session returns findings, evidence, sources, assumptions, recommendations | met | each research file has findings, register, open disagreements | |
| 0-8 | Lead owns synthesis; contradictions not merged blindly | partly | 02 section 3; 18 part 3 rulings | Four drafts (04, 09, 11, 14) were left un-reconciled under a "decisions govern" banner; contradictions remain (see F) |
| 0-9 | Use Opus selectively | not checked | README | No usage record |
| 0-10 | Council skill for genuine adversarial review | met | 18 part 1 (four voices, verdict table, dissent kept) | Invocation itself not verifiable |
| 0-11 | Shared decision log | met | `DECISIONS.md` | |
| 0-12 | Parallel implementation must not introduce conflicting schemas or definitions | out of scope | applies to implementation | (The package itself already has two definitions of `stated`: 04 provenance table vs 06 section 3) |
| 0-13 | Inspect available Claude skills; use reputable ones; review before use | not met | no mention of a skills inventory anywhere; only "Council skill" in README | No record of which skills were inspected, used or rejected |

### Part I. Understand the product and protect existing work (17 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 1-1 | Define the vision: companion, not a ledger; who it serves | met | 01 | |
| 1-2 | Buddgy teaches planning while building the plan | met | 01 principle 7; 11 | |
| 2-1 | Inspect repository, branches, worktrees and structure before work | not met | no record in the folder | Nothing shows it was done |
| 2-2 | Run `git status`; identify staged, unstaged, untracked changes | not met | no record | Nothing shows it was done |
| 2-3 | Identify current branch and latest commits | partly | README names the branch | No commit inventory |
| 2-4 | Identify uncommitted Claude work and avoid overwriting it | partly | 14 Part 1 (another session's QA report read "read only") | No inventory of other sessions' uncommitted work |
| 2-5 | Identify other worktrees with ongoing work | not met | no record | |
| 2-6 | Back up before any disruptive operation | not checked | no disruptive operation recorded | |
| 2-7 | Inspect conventions, components, data models, migrations, tests | partly | audits 01 and 02 (types, migrations 0121, 0181; components named in 12) | `docs/DESIGN_SYSTEM.md` is never cited (test conventions are: 13 section 9) |
| 2-8 | No destructive git commands | not checked | working tree shows no loss | |
| 2-9 | No branch switch or worktree creation until safe | not checked | | |
| 3-1 | Trace the 14 journey stages in code | met | `audit/01` sections 2-4; `audit/02` sections 1-11 | |
| 3-2 | For each flow, the 11 attributes (sees, collects, stored, lost, repeated, assumptions, calculations, deterministic or AI, used in budget, available to Buddgy, skip/edit/leave/retry/return) | partly | `audit/01` 3.1-3.6 tables have all; `audit/02` is prose by component | Builder screens lack the per-flow attribute table |
| 3-3 | Find the actual source of every behaviour | met | file:line references throughout both audits | |
| 3-4 | Inspect supplied screenshots; never claim missing ones | met | README limits; 12 "On before"; 14 Part 1 | |
| 3-5 | Gap analysis mapping every finding in the owner's testing report to root cause, expected behaviour, components, severity, acceptance criteria | partly | 14 (112 rows), `audit/00` | The report was not supplied; rows B01-B30 are inferred from the brief's wording (O1); 53 of 63 QA rows "not re-verified" (14 Part 3) |
| 3-6 | Do not start fixing issues | met | working tree clean under `src/` | See the `src/` note above |

### Part II. Deep financial research (45 rows)

Section 4: professional planning.

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 4-1 | Research the 17 listed topics (counselling intake, cash flow, well-being, debt, reserves, goals, sinking funds, resilience, volatility, household duties, retirement, investment readiness, life stage, behavioural finance, education, psychology) | partly | `research/01` A, `research/02` A | Retirement, insurance and protection, life-stage planning and investment readiness have no sourced finding |
| 4-2 | Distinguish budget, cash-flow, household, debt, savings, resilience, investment plans | met | 03 section 1 | |
| 4-3 | Lusardi and Mitchell | partly | `research/01` S23 `recalled` (snippet); S25 Kaiser, Lusardi et al. `fetched` | The named Lusardi-Mitchell work was not opened |
| 4-4 | CFPB on well-being, education, coaching | partly | `research/01` S01, S03, S10 `fetched`; S02 `recalled` | Well-being report PDF and coaching research not read (research 01 F) |
| 4-5 | OECD and OECD/INFE | not met | `research/01` S26 `recalled` (snippet), no finding used | Nothing from OECD was read |
| 4-6 | World Bank household finance, inclusion, resilience | partly | `research/01` S27 `recalled` (sample counts); `research/03` S25 poverty brief | Findex note unreadable; no resilience research read |
| 4-7 | Behavioural economics: scarcity, present bias, mental accounting, commitment, habit formation | partly | `research/02` S01-S21, mostly `search-confirmed` | Habit formation has no source; Laibson (present bias) `recalled` |
| 4-8 | The four named books | partly | `research/02` R01-R03 `recalled`, "not visited"; 02 section 5 | No publisher page, review or preview was opened; books used only through their underlying studies |
| 4-9 | Personal-finance and counselling textbooks; household budgeting and debt manuals | not met | none in any register | |
| 4-10 | Separate empirical evidence, professional practice and an author's method | met | 03 section 2 "Evidence" column; `research/02` H | |
| 4-11 | Recognised counsellors and professional bodies (CFPB tools, nonprofit counselling, planning bodies) | partly | Citizens Advice `fetched` (S05) | CFP Board, AFCPE, NFCC, MoneyHelper, StepChange content not read (`research/01` line 162) |
| 4-12 | YNAB educational onboarding | met | `research/02` S47 `fetched`, E | |
| 4-13 | Understand what works and why; do not copy competitors | met | `research/02` E last paragraph | |
| 4-14 | Evidence register with the 11 named fields | partly | `research/01` E has most; `research/02` G | No register has a "research question" field; `research/02` and `research/04` lack applicability and product-decision columns; `research/04` E has no finding or limitation column |
| 4-15 | Prioritise peer-reviewed and primary institutional research | partly | registers | Most behavioural rows are search summaries; Egypt figures via press |
| 4-16 | Fabricate nothing | met | status tags in every register; no invented citation found (G) | One unreconciled status: `research/04` A1 quotes Apple 5.1.2(i) as `fetched`, while 02 section 2 says its own fetch was cut before that clause |
| 4-17 | Prefer original sources | partly | 09 section 11 risk list admits secondary sources | CBE, CAPMAS, Egyptian law all via secondary sources |
| 4-18 | No pirated books or reproduced chapters | met | 02 section 5 | |
| 4-19 | Explain disagreements, no false consensus | met | `research/01` F; `research/02` H | |

Section 5: goals of a sound plan.

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 5-1 | How experts prioritise the 13 listed items | partly | 03 section 2 ladder | Insurance and protection dropped (04 open point 9; 18 part 3 "out of scope") |
| 5-2 | Do not start from 50/30/20 or a chosen savings percentage | met | 03 section 3; S4 | |
| 5-3 | Balance quality of life against security | met | 03 step 6; 08 section 5 protected lifestyle | |
| 5-4 | Order of operations and what changes it | met | 03 section 2 "Changes when" | |
| 5-5 | Conditions, not rigid rules; when to ask the user | met | 03 section 2 | |
| 5-6 | A realistic next-best plan when not everything is affordable | met | 03 section 6; D6, D13 | |

Section 6: Egypt market.

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 6-1 | Genuinely local research, not translated | partly | `research/03` Part 4; 03 section 8 | Household-practice items rest on press or are unverified (03 section 8 note) |
| 6-2 | Current sources for the 17 listed cost topics | partly | `research/03` 1a (16 sources), 1b (24 unverified topics); 09 section 3.2: 19 verified, 22 unverified | Water, mobile, buses, groceries, rent, school, childcare, health, car running costs, insurance unverified |
| 6-3 | Prioritise CAPMAS, CBE, ministries, utilities, telecom | partly | `research/03` preamble: CBE and CAPMAS refused fetch | Their figures come from press reports |
| 6-4 | Record the 9 fields for each source | met | `research/03` 1a columns; 09 section 3.1 | |
| 6-5 | No single national average; geography, household size, housing, vehicle effects | partly | 09 section 8 | No evidence on household-size or lifestyle effects; one city-group layer only |
| 6-6 | Investigate live data; invent no APIs | met | `research/03` Part 6; 09 section 5 | |
| 6-7 | Five-step fallback | met | 09 section 7 | |
| 6-8 | Never quietly invent a user's costs | met | 09 section 5 "Ask the user only" | |
| 6-9 | Design for several countries and currencies | met | 09 section 9 | |

Section 7: law, platform, privacy.

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 7-1 | SMS access, Android permissions, Play policy | met | `research/04` G1-G4 `fetched` | |
| 7-2 | iOS capabilities and App Store policy | partly | `research/04` A1 (100,000 of 114,387 characters read); A5, A6 do not support the claims | Shortcuts message trigger and filter-extension limits unverified |
| 7-3 | Notification permission handling | met | G8, A3 | |
| 7-4 | Financial-data storage, consent, sensitive data (Egypt) | partly | `research/04` A18-A19 from law-firm summaries | Law 151 text and Decision 816 not opened |
| 7-5 | AI processing and retention | not met | `research/04` X1, X2 `unverified` | Gemini and Groq terms never read |
| 7-6 | Third-party sharing, deletion and export | partly | G2, G4, G6 | Data export rights not researched |
| 7-7 | Market-data licensing | partly | `research/03` S06 licence read; X5 unverified | CAPMAS, CBE, FX and gold terms unread |
| 7-8 | Egyptian requirements and future-market obligations | partly | `research/04` E1-E3 secondary | UAE, Saudi, GDPR, EU AI Act unverified (X3) |
| 7-9 | Possible versus permitted | met | `research/04` B | |
| 7-10 | No flow depending on an illegitimate permission | met | `research/04` A4 (RECEIVE_SMS only) | |
| 7-11 | Every legal and policy claim backed by a current, dated, linked primary source | partly | Play and Apple pages fetched | Play pages carry no date; every Egyptian claim is secondary |

### Part III. Financial data model and intake (26 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 8-1 | A comprehensive inventory before questions | met | 04 | |
| 8-2 | For each item the 10 named attributes | partly | 04 "How to read this" columns | No per-item "how the user can edit it later"; storage given only as a key; F rows use a shortened column set (04 open point 11) |
| 8-3 | Organised into domains | met | 04 A to I | |
| 8A-1 | Personal and household items | met | 04 A1-A15 | |
| 8A-2 | Professionally investigate allowance (masroof), non-working spouse, support between relatives | partly | 04 B18, F22-F24; 03 section 8 | Modelled, but the practice research is press-level or unverified |
| 8A-3 | Neutral, no assumed gender or roles | met | 07 section 3 ("worded neutrally"); 03 section 8 | |
| 8B-1 | Full income profile | met | 04 B | |
| 8B-2 | Income, receiving-account and planning currency distinct | met | 04 B5, B7, B8; 09 section 2.1 | |
| 8B-3 | Salary as one canonical record reused by the builder | met | 04 B preamble; 05 section 3 | |
| 8C-1 | Distinguish account and instrument types | met | 04 C2, C8, C9 | |
| 8C-2 | Several accounts and cards; card linked or standalone | met | 04 C preamble, C11 | |
| 8C-3 | Identify what changes the budget (balances, currencies, liabilities, schedules) | met | 04 C4, C5, C12, C13 | |
| 8C-4 | Never ask for credentials, PINs or full card details | met | 04 C bold paragraph; "What we never collect" | |
| 8D-1 | Assets; separate assets, available cash and committed money | met | 04 D, H5 | |
| 8D-2 | Never count the same money twice | met | 04 H5; 08 invariant 5 | |
| 8E-1 | Several debts, separate creditor records, all listed kinds | met | 04 E preamble, E3 | |
| 8E-2 | The 13 debt details | met | 04 E1-E27 | (04 E22 standing lacks the `legal` value that D18 adds) |
| 8E-3 | Gold debts keep grams and purity | met | 04 E9; 09 section 2.3 | |
| 8E-4 | Ask whether another debt exists | met | 04 E27 | |
| 8F-1 | Adaptive taxonomy covering every listed category | met | 04 F; 12 section 3 | |
| 8F-2 | System decides relevance from circumstances | met | 07 section 1 | |
| 8G-1 | Subscriptions with frequency, date, amount, currency, renewal, annual or monthly, essential or not | met | 04 G1-G13; 12 section 3 | |
| 8H-1 | Savings, reserves, goals, retirement, growth | met | 04 H | |
| 8H-2 | No forced percentage; compute feasible options and trade-offs | met | D5; 07 section 3 "No savings" | |
| 8I-1 | Priorities | met | 04 I1 | |
| 8I-2 | Preferences kept apart from facts | met | 04 I preamble | |

### Part IV. Understanding and memory (9 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 9-1 | Extraction and entity-resolution pipeline with the 12 steps | met | 10 section 2 | |
| 9-2 | Do not force facts into existing questions | met | 10 "The schema covers every domain" | |
| 9-3 | Fact provenance with the 12 attributes | partly | 06 section 3 `profile_facts` | No certainty column on stored facts (only on candidates); no per-fact consent field |
| 9-4 | Never turn ambiguity into a precise obligation | met | 10 candidate `options`; resolution "clarify" | |
| 9-5 | Memory: isolated, structured, updated, traceable, correctable, deletable, authorised, leak-proof, consented | met | 06 sections 7-8 | |
| 9-6 | Separate permanent facts, temporary circumstances, assumptions, preferences | met | 06 section 7 | |
| 9-7 | Reconfirm old facts | met | 06 `review_after`, section 7 staleness | |
| 9-8 | Voice: review transcript and facts, correct, continue | met | 10 section 3 | |
| 9-9 | Egyptian Arabic; preserve amounts, currencies, units | partly | 10 section 3; `research/02` S26-S27 | No published dialect error rate; feasibility deferred to a future test set |

### Part V. Deterministic engine (18 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 10-1 | Separate AI and engine responsibilities | met | 10 section 1; 08 section 1 | |
| 10-2 | Engine covers the 13 listed jobs | met | 08 sections 3-9 | |
| 10-3 | The model never overrides a calculation | met | D3; 10 section 4 number guard | |
| 11-1 | Investigate the 12 listed techniques | partly | 08 section 2 table | Constraint programming, multi-objective optimisation and deterministic forecasting not discussed |
| 11-2 | Compare alternatives on the 10 named criteria | not met | 08 section 2 gives one-line verdicts | No comparison on correctness, explainability, complexity, predictability, incomplete data, uncertainty, testing, multi-country, transparency, maintainability |
| 11-3 | Opus independently reviews the mathematics | met | 17 section A | |
| 11-4 | Hard constraints distinct from preferences | met | 08 sections 5, 10, 11 | |
| 11-5 | Define how constraint-preference conflicts resolve | partly | implied by the fixed ladder (08 section 5) | Never stated as a rule |
| 11-6 | No fixed percentages | partly | 08 section 10 | `wantKeep` 50% and `variableIncomeBasis` 80% remain (open item O2) |
| 11-7 | Explain an infeasible target: why, which constraint, alternatives, durations, what to change | met | 08 sections 5, 7 | |
| 11-8 | Timing within the month for all pay frequencies | met | 08 sections 3, 6 | |
| 11-9 | Paydays, due dates, irregular and seasonal costs, life events | met | 08 sections 4, 6; 12 lunar-calendar limit | |
| 11-10 | Reserve guidance that varies with circumstances and is staged | met | 03 section 4 | |
| 11-11 | Model avalanche, snowball, minimums, liquidity | met | 03 section 5; 08 section 7 | |
| 11-12 | Family, informal and commodity debts | met | 08 section 4 | |
| 11-13 | Deterministic where possible; scenarios, ranges, sensitivity where not | met | 08 sections 1, 7 | |
| 11-14 | Document which parts are deterministic and which depend on uncertain data | partly | 08 sections 1, 12 | No explicit list of uncertain inputs and their effect |
| 11-15 | A formal specification and pseudocode before implementation | partly | 08 (prose, tables, one recurrence in section 6) | No pseudocode for normalise, ladder or roll-forward; the reference prototype is code, uncommitted, and disagrees with 08 in places (`CHANGES.md` "Rulings not implemented") |

### Part VI. Prices, geography, benchmarks (8 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 12-1 | Price-source registry with the 10 named fields per cost type | partly | 09 section 3.1 | No "confidence" beyond verified/unverified; no "applicable user conditions" column |
| 12-2 | Distinguish the five price types | met | 09 section 1 | |
| 12-3 | Ranges or benchmarks that account for household, city, property, vehicle | partly | 09 sections 8, 10 | Replaced by "ask the user"; no benchmark model by household type exists |
| 12-4 | Never imply a national average is a personal budget | met | 09 section 5 | |
| 12-5 | The 9 currency-handling capabilities | met | 09 section 2 | |
| 12-6 | Never sum unconverted currencies; keep originals | met | 09 section 2.2; 08 section 3 | |
| 12-7 | Explain each benchmark in 6 ways | met | 09 section 10 | |
| 12-8 | No comparison just to look clever | met | 09 section 10 rule | |

### Part VII. Journey (31 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 13-1 | A coherent journey, not moved questions | met | 05; 12 section 1 | |
| 13-2 | Investigate the right balance of onboarding content | partly | 05 sections 2-4 | Decided by the lead; no user evidence beyond survey drop-off data (`research/02` S31-S34) |
| 13-3 | Not every question for every user; nothing asked twice | met | 07 sections 1, 8 | |
| 13-4 | Builder deepens dynamically and says why | met | 07 section 2 `why` | |
| 13-5 | Entry and exit criteria for both stages | met | 05 section 2 | |
| 14-1 | A motivating completeness checklist with statuses | met | 08 section 8; 11 section 6 | |
| 14-2 | Only relevant items | met | 07 section 8 | |
| 14-3 | Progress by financial coverage, not question count | met | 11 section 6.2 | |
| 15-1 | Free text optional; straight to guided questions | met | 05 section 4 screen 2 | |
| 15-2 | Voice available | met | 10 section 3 | |
| 15-3 | See, edit, remove, add, return to the description, continue | met | 07 section 7; 10 section 2 | |
| 15-4 | Description never disappears | met | 06 `profile_utterances` | |
| 16-1 | One canonical place for salary | met | 05 section 3 | |
| 16-2 | Interaction for the five frequencies | met | 07 section 6 | |
| 16-3 | Edit dates and values with existing pickers | met | 07 section 6; 12 screen 3 | |
| 16-4 | Several incomes, several currencies | met | 05 section 4 screen 3 | |
| 17-1 | Obvious "add another account" with a count | met | 05 acceptance 3 | |
| 17-2 | Cards in the same step | met | 12 screen 3b | |
| 17-3 | Investigate whether cards go before, after or with accounts, from real user comprehension | not met | 05 section 4 decides "on one screen" | No investigation or evidence |
| 17-4 | Card-account relationship; many cards per account; standalone cards and wallets | met | 04 C11; 12 screen 3b | |
| 17-5 | Account currency independent of income currency | met | 09 section 2.1 | |
| 18-1 | SMS flow on real platform rules with value, one action, "Later", no assumed consent | met | 05 section 6 | |
| 18-2 | No two CTAs doing the same thing | met | 05 acceptance 7 | |
| 18-3 | Payday and bill reminders separate, sensible defaults | met | 05 section 6 | |
| 18-4 | Never assume an OS permission | met | 05 section 6 | |
| 19-1 | Dependency graph and conditional rules | met | 07 section 3 | |
| 19-2 | The brief's eight examples | met | 07 section 3 second table | |
| 19-3 | Respectful household contribution questions | met | 07 `household.allowance` | |
| 19-4 | Selection by information value, impact, risk, dependency | met | 07 section 4 | |
| 20-1 | Back, edit the description, review, edit, return, resume | met | 07 section 7 | |
| 20-2 | Device back never silently abandons; save and resume; no needless confirmations | met | 07 section 7; D12 | |

### Part VIII. Education and motivation (12 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 21-1 | Educational framework for the 12 listed topics | met | 11 section 3 (19 moments) | |
| 21-2 | Brief, with optional depth; a library of moments | met | 11 sections 2.1, 3 | |
| 21-3 | No lecture screens or course | met | 11 section 2.3 | |
| 22-1 | Research the 11 motivation mechanisms | met | 11 section 5; `research/02` D | |
| 22-2 | No shame, guilt, fear, manipulative streaks, false promises | met | 11 section 5.3 | |
| 22-3 | Verified YNAB stories, accurate attribution, lessons, not representative | met | `research/02` F; 11 section 7 | |
| 23-1 | Review explains the 17 listed things | met | 12 screen 8; 08 trace | Rendered review not seen (artifact not checked; smoke test passes at 10:07) |
| 23-2 | Every number traceable | met | 10 section 4; 13 section 1 `planner/explain` | |
| 23-3 | An actual bill is never replaced by a lower estimate | met | S8; 08 invariant 14 | |
| 23-4 | Category breakdown; no irrelevant categories | met | 12 section 3; 16 table | |
| 23-5 | Show the path from situation to plan | met | 12 screen 8 | |
| 23-6 | Obvious next action: accept, edit, discuss, alternative | met | 12 screen 8 | |

### Part IX. Categories and manual building (5 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 24-1 | A default category and subcategory library | met | 12 section 3; D11 | |
| 24-2 | Investigate taxonomy, localisation, icons, ordering, custom categories, merging and migration, recurring versus one-off, essential versus discretionary, transaction mapping | partly | 12 section 3; 06 section 4 | Merging and migration of categories, and category ordering, are not addressed; localisation is a future copy table |
| 24-3 | No duplicates; compatible with reports and AI | met | 12 section 3 (maps to the 22 ledger categories) | |
| 25-1 | Manual mode guidance: categories, subcategories, explanations, benchmarks, totals, feasibility, warnings, suggestions, customisation | partly | 12 section 3 last paragraph; D14 | No benchmarks (withheld by D9); explanations in manual mode unspecified |
| 25-2 | Same engine for AI and manual plans | met | D14 | |

### Part X. Learning (6 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 26-1 | Measurable learning architecture over the 11 signals and 9 targets | partly | 10 section 6 (5 signals) | Conversations, misunderstood questions, plan feasibility in practice and price-estimate learning are not designed |
| 26-2 | No untraceable change to recommendations | met | 10 section 6 ("Engine policy changes are releases") | |
| 26-3 | Investigate dynamic behavioural and financial personas | not met | absent from 06, 10, 11, 13 | The eight example personas and their governance are not addressed |
| 26-4 | Separate personalisation, aggregate learning, model training, each with consent | met | 10 section 6; D10 | |
| 26-5 | No cross-user use; feedback is not training consent | met | 06 section 8; 10 section 6 | |
| 26-6 | Evaluation on protected, minimised or synthetic data | met | 10 section 6 golden set | |

### Part XI. Plan quality (7 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 27-1 | No accuracy score | met | S3; 08 section 8 | |
| 27-2 | Separate metrics (the 11 listed) | met | 08 section 8 | Income and expense confidence only through evidence classes |
| 27-3 | One indicator or several, investigated | met | 08 section 8 | |
| 27-4 | Complete questionnaire does not mean accurate | met | D17 | |
| 27-5 | Say what is known, estimated, and what would improve the plan | met | 08 section 8; 11 section 6 | |
| 27-6 | Readiness model with four levels | met | 08 section 8 table | |
| 27-7 | Do not block; do not hide uncertainty | met | D13 | |

### Part XII. Deliverables (40 rows)

Package-level, the sixteen deliverables (judged in section B), and the simulation's required demonstrations (judged in section C).

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 28-0a | A cohesive, repo-specific package synthesised by the lead | partly | 18 part 3 | Four drafts contradict the decisions they sit under |
| 28-0b | Dedicated folder, no existing work overwritten | met | this folder | |
| 28-D1 to 28-D16 | The sixteen deliverables | 10 met, 6 partly | section B | |
| 28-S0 | The simulation runs end to end | met | both checks exit 0 at 10:07 UTC | Uncommitted tree; failed at 09:57 |
| 28-S1 to 28-S21 | The 21 required demonstrations | 18 met, 3 partly | section C | |

(Counted in the scorecard as 40 rows: 28-0a, 28-0b, 16 deliverables, 28-S0, 21 demonstrations.)

### Part XIII. Approval gate (15 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| 29-1 to 29-12 | The twelve presentation items | 8 met, 4 partly | section C | |
| 29-13 | Request approval of the direction | met | `DECISIONS.md` O1-O6; 18 recommendation | |
| 29-14 | No change to production onboarding or builder; no unrelated code changes | partly | working tree clean under `src/` | Branch diff shows a `src/` test change of unknown origin |
| 29-15 | Detailed enough that implementation needs no further conceptual discovery | partly | 15 section 0; 02 section 4 | Stage C is deferred pending evidence; a second research pass is listed; drafts contradict the decisions |

### Part XIV. Implementation after approval (5 rows)

| Id | Requirement | Verdict | Ev. |
|---|---|---|---|
| 30-1 | Controlled parallel workstreams, shared contracts first, file ownership | out of scope | Planned in 15 section 2 |
| 31-1 | UI standards (reuse, mockups, states, accessibility) | out of scope | Planned in 12 section 4 |
| 32-1 | Engineering review list (indexes, N+1, idempotency, concurrency, offline, security, migrations) | out of scope | Partly planned in 13 |
| 32-2 | Engine test list (19 cases) | out of scope | Planned in 13 section 9 |
| 32-3 | Opus or council challenge of the engine and its tests before completion | out of scope | Done early in 17 |

### Part XV. Acceptance criteria (7 rows)

Understanding, personalisation, financial correctness, education, usability, value, continuous improvement: all **out of scope** for this phase (they judge the built system). 14 Part 5 converts many into sign-off criteria.

### Final instruction (8 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| FI-1 | Do not optimise for the easiest build; do not keep a flawed questionnaire because it exists | met | 07 section 1 replaces the graph | (Staging keeps the graph until stage C, by council decision) |
| FI-2 | More questions are not more accuracy | met | 07 section 4 stop rule | |
| FI-3 | AI numbers are not assumed correct | met | D3 | |
| FI-4 | No fixed-ratio budget called personalisation | partly | 08 section 10 | Two default shares remain (O2) |
| FI-5 | Onboarding not a long interview | met | 05 section 2 "about three minutes" | |
| FI-6 | Smallest appropriate question set per stage | met | 07 section 4 | |
| FI-7 | Team, product, domain, Egypt, criteria, engine, journey, simulation, challenge | met | the folder as a whole | |
| FI-8 | Present the complete package for approval | met | README; 18 | |

### Second note (4 rows)

| Id | Requirement | Verdict | Ev. | Missing |
|---|---|---|---|---|
| SN-1 | One financial source of truth | partly | S1; D1; 06 | D16 defers the single profile to stage C; stage B keeps the five stores behind an adapter (15 section 0) |
| SN-2 | AI plus a documented deterministic engine with constraints, source-backed assumptions, reproducible results and tests | partly | 08; 17; `CHANGES.md`; `check.mjs` (10,146 checks pass) | Most judgement numbers are product choices, not sourced; blocker R-06 only "partly" fixed; 08 still states invariant 9, which `CHANGES.md` says cannot hold; all on an uncommitted tree |
| SN-3 | Confirmed, estimated, missing, freshness, feasibility shown apart; say what is needed | met | 08 section 8; D8, D17 | |
| SN-4 | First milestone: dossier, criteria, architecture, journey mockups, working simulation | partly | the folder | "Before" mockups are a text table; dossier half-verified; the simulation works only on an uncommitted tree |

---

## B. The sixteen required deliverables (brief section 28)

"Ready to build" applies the test in brief section 29: can implementation begin without another round of conceptual discovery?

| # | Deliverable | Delivered | Where | Verdict | Quality note; ready to build? |
|---|---|---|---|---|---|
| D1 | Product vision and principles | yes | 01 | met | Clear and specific. Ready. |
| D2 | Research dossier: evidence register, annotated bibliography, books and papers, institutional findings, Egypt research, competitors, limits | yes | 02, `research/01`-`04` | partly | Honest about its gaps, but thin. Four registers use four different schemas, and none has the brief's "research question" field. Most behavioural sources are search summaries. Half the Egyptian topics and all Egyptian law text are unverified. The named books and OECD were never opened. 02's own section 4 lists a second research pass. Not ready for the legal and Egypt-pricing features. |
| D3 | Financial-planning methodology | yes | 03 | met | Evidence strength is shown per step, and the conditions that move each step are named. Insurance and protection are left out. Ready, except the Egyptian debt order (03 section 10). |
| D4 | Financial intake checklist | yes | 04 | partly | The most complete document in the package: 9 domains, explicit "none" answers, a never-collect list. But it is a pre-review draft. E22 standing has no `legal` value (D18). Its `stated` means "not yet confirmed on a card", while 06 uses it for approximate figures (D17). There is no per-item "how to edit later". Needs one reconciliation pass. |
| D5 | Onboarding versus Budget Builder | yes | 05 | met | Ownership table, entry and exit criteria, acceptance criteria. Ready. |
| D6 | Data and memory architecture | yes | 06 | met | Tables, indexes, RLS, write path, migration from today. One gap: no certainty column on stored facts. Ready. |
| D7 | Dynamic questionnaire | yes | 07 | met | The rule table, ordering, "none / not sure / later", navigation and resume. Ready. |
| D8 | Deterministic engine specification | yes | 08 | partly | The ladder, ledger, readiness and invariants are clearly specified. Missing: pseudocode beyond one recurrence, and a method comparison on the brief's ten criteria. Two of 18's rulings (a "no interest" preference; the weekend pay-date rule) are absent. `CHANGES.md` (which appeared during this audit) lists where the prototype departs from the spec: goals pass 3 not coded, invariant 9 "cannot hold with competing dated goals", R-25 and R-27 not addressed, R-32 "not yet in document 08". Not ready until the spec and the prototype agree. |
| D9 | Currency and market data | yes | 09 | met | A full registry design with 19 verified and 22 unverified rows, the snapshot, calculators, a fallback ladder and a data model. It still counts LPG and gas as verified, which 18 part 3 downgraded. Ready for build. |
| D10 | Buddgy AI architecture | yes | 10 | met | Responsibilities, candidate schema, validators, number guard, failure modes. Ready, subject to the provider-terms prerequisite. |
| D11 | Education and motivation strategy | yes | 11 | met | 19 trigger-tied moments, a do and do-not list, and a firm case-study policy. Two problems: the copy is English draft only, and section 6.1 folds "observed" into "confirmed", contrary to D17. A native Arabic writer is a stated prerequisite. |
| D12 | UX journey and wireframes, before and after | partly | 12; the artifact (not checked) | partly | Flow map and screen table are good, and they name reused components. But there are no "before" wireframes or screenshots: "today" is a text column. The "after" screens exist only on a private claude.ai page, which this audit could not see (the code that renders them crashed at 09:57 and rendered cleanly at 10:07). `docs/DESIGN_SYSTEM.md` is not cited. Not ready: the repo rule requires mockup approval per screen. |
| D13 | Technical blueprint | yes | 13 | met | Modules, routes, migrations M1-M7, sync, jobs, observability, security, tests, rollout. Ready. |
| D14 | Finding-to-solution traceability | yes | 14 | partly | Covers 112 rows with root cause, acceptance criterion and dependency. But the owner's report is missing, 53 QA rows are unverified, and Part 4 and the open points predate D12 to D14 ("No D mentions navigation" while D12 exists). |
| D15 | Implementation roadmap | yes | 15 | met | Epics, dependencies, risk, model, tests and staging. Complexity is not a separate column. Ready. |
| D16 | Proof of concept and simulation | yes | 16, `simulation/` | partly | Six well-chosen synthetic people covering every listed situation. At 10:07 UTC both checks pass, with a named test per review finding. But voice is a recorded transcript (16: "Not built: ... real voice capture"), the model's reading is a fixed output, document 16's counts are stale, and the working version is uncommitted. |

Tally: 10 met, 6 partly, 0 not delivered.

---

## C. The approval-gate presentation (section 29) and the simulation's demonstrations (section 28, item 16)

### C1. The twelve items to present before implementation

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 29-1 | What was discovered in the current code | met | `audit/01`, `audit/02`; 06 section 1 |
| 29-2 | What research supports the methodology | partly | 02, 03: every step carries its evidence strength, which is mostly "practice", "product choice" or "recalled"; only a few steps have a fetched source |
| 29-3 | What is wrong with today's architecture and experience | met | `audit/01` section 1; `audit/02` section 13; 06 section 1 |
| 29-4 | The proposed architecture | met | 06, 10, 13 |
| 29-5 | The exact onboarding and builder division | met | 05 sections 2-3 |
| 29-6 | The complete input and missing-information checklist | partly | 04 (pre-review, contradicts D17 and D18); 07 section 3 |
| 29-7 | The proposed deterministic engine | partly | 08 and the prototype disagree on goals pass 3, invariant 9 and R-32 (`CHANGES.md`) |
| 29-8 | Memory and AI design | met | 06 section 7; 10 |
| 29-9 | The proposed journey | met | 05 section 4; 12 section 1 |
| 29-10 | Before-and-after UI mockups | partly | "After" only, on an unchecked private page; "before" is the text table in 12 section 2 |
| 29-11 | The end-to-end simulation | met | 16; at 10:07 UTC both checks pass (uncommitted tree; they failed at 09:57) |
| 29-12 | Roadmap and risks | met | 15 |

### C2. What the simulation must demonstrate

Judged on the persona data, `check.mjs` and the 10:07 UTC run. The rendered page was not seen, so "met" means the data and passing checks are present.

| Id | Demonstration | Verdict | Evidence |
|---|---|---|---|
| 28-S0 | Runs end to end | met | both checks exit 0 at 10:07 UTC (failed at 09:57); uncommitted tree |
| 28-S1 | Natural-language and voice capture | partly | `personas.js` Karim `mode: 'voice'` with an Arabic transcript; the model output is recorded, not live; 16 says real voice capture is not built |
| 28-S2 | Structured facts | met | `personas.js` candidates; `check.mjs` section 13 |
| 28-S3 | Several accounts and cards | met | Karim: two accounts, a debit and a credit card |
| 28-S4 | Several income streams | met | `check.mjs` section 11 (Salma: pound and dollar) |
| 28-S5 | Frequencies and currencies | met | `check.mjs` sections 11, 12 (weekly Hassan; USD Salma) |
| 28-S6 | Debts and instalments | met | Karim car instalment and card; `check.mjs` section 9 |
| 28-S7 | Informal and family debts | met | Karim "Loan from brother" with an expectation question |
| 28-S8 | Gold obligations | met | `check.mjs` section 10 (50 g, purity 875) |
| 28-S9 | Household and dependants | met | Karim children, partner, allowance covers |
| 28-S10 | Subscriptions | met | Karim two subscriptions |
| 28-S11 | Savings or none | met | Karim `savings.any` none; 16 table |
| 28-S12 | Emergency reserves | met | `check.mjs` section 5 |
| 28-S13 | Goals | met | 16 table (Nour, Salma, Layla); not opened in data |
| 28-S14 | Relevant expense categories | met | Karim answers use library categories |
| 28-S15 | Market-data estimates with provenance | partly | One estimate in the whole set (Layla's metro fare, 16); snapshot carries source ids |
| 28-S16 | Missing-information questions | met | Karim `answers` keyed by question id |
| 28-S17 | Deterministic allocation and constraint validation | met | `check.mjs`: invariants plus named tests R-01 to R-07 (blockers) and R-20 (hash); a 300-profile seeded property test per `CHANGES.md` line 3 |
| 28-S18 | An understandable final review | partly | `smoke.mjs` renders it 5,625 ways without a broken value; whether it is understandable cannot be judged without seeing the page |
| 28-S19 | Edits and scenario recalculation | met | `check.mjs` section 14; three scenarios in every loop |
| 28-S20 | Infeasibility without inventing money | met | `check.mjs` section 9 (Youssef shortfall uses exactly the income) |
| 28-S21 | Synthetic data only | met | `personas.js` line 1 |

---

## D. The owner's three watched decisions

| Decision | Strongest evidence it is met | Strongest evidence it is not |
|---|---|---|
| 1. One financial source of truth | S1 and D1 make records plus `profile_facts` the only profile, `confirmFacts()` the only write path, and the registry the only question source (06 sections 2, 5, 6; 07 section 8). `check.mjs` asserts that the prototype resolves typed and tapped answers into the same records (a restated income updates, an unchanged fact is not duplicated), and test R-05 that an unrelated record is no longer overwritten. | The package's own recommendation postpones it. D16 and 15 section 0 put the single profile in stage C, "decided on stage B's evidence", with an adapter that "keeps the old answer bag and five disagreeing stores alive, and may become permanent" (15 section 0, the Skeptic's words). The owner asked for the decision; the package turns it into a go/no-go. |
| 2. AI plus deterministic planning, documented, constrained, source-backed, reproducible, tested | The rule is explicit and well specified: the model "may transcribe a number the user said; it may never originate one" (D3; 10 section 1). The engine is a pure function with integer money, a policy file and 16 invariants (08 sections 1, 3, 10, 11). An independent Opus review ran 30-odd probes and was accepted (17, 18 part 2). At 10:07 UTC `check.mjs` passed 10,146 checks with a named test per review finding (`CHANGES.md`). | Blocker R-06 (the amount guard) is only "partly" fixed: spoken number words are not parsed (`CHANGES.md`). The spec and the prototype disagree: 08 section 11 still states invariant 9, which `CHANGES.md` says "cannot hold with competing dated goals". The passing state is uncommitted, and it failed an hour earlier. "Source-backed assumptions" is weak: 08 section 10 marks most parameters "Product choice", the reserve sizes "Convention; no primary source found", and the debt order's Egyptian basis "unverified". |
| 3. A measurable plan, not an accuracy score | Clearly met on paper: four evidence classes, per-domain status, market-data ages, four separate feasibility parts, named levels with stated conditions, and plan statuses where only `ok` may say "covered" (08 section 8; D8, D17, D21; 11 section 6). The first prototype's "detailed on an empty profile" flaw was found and the rule tightened (18 part 2). | Contradictions in the drafts that will be built from: 11 section 6.1 maps "matched to real transactions" to the user-facing "You told us", erasing the observed/confirmed split D17 relies on, and 04 defines `stated` differently from 06. The readiness thresholds (`usableShare` 60%, `unexplainedShare` 50%) are product choices with no basis given (08 section 10). |

---

## E. Process requirements

| Requirement | Verdict | Evidence |
|---|---|---|
| Fable 5 as lead and mastermind | not checked | Only the README table says so. No log, task graph or session record in the folder |
| Model allocation per the brief's table | partly | README: research and audits on Sonnet, review on Opus. But the engine design and prototype are credited to the lead, where the brief assigns "Optimization and planning engine" to Opus (brief section 0 table; section 11 says "Fable 5 must lead ... with Opus independently reviewing", so the lead leading is defensible; the drift is that Opus never designed, only reviewed). No report on model availability |
| Parallel sessions with clear boundaries | met | One researcher per research file (02 section 1). 17's header records that `normalize.js` and `questions.js` changed during the review, and that documents 04, 06, 07, 09, 10, 11 and 14 appeared mid-review unread, so the boundary held for files but the reviewer saw a moving target |
| Read-only audits first | met | `audit/01` and `audit/02` headers |
| Evidence registers | partly | Present in every research file, with `fetched` / `recalled` / `unverified` honesty. Schemas differ and miss brief fields (A, row 4-14) |
| Decision log | met | `DECISIONS.md` with statuses and dated additions |
| Council skill for adversarial review | met | 18 part 1. Invocation not verifiable |
| Inspection of available skills | not met | No mention anywhere |
| Protection of existing work (git status, worktrees, backups, no destructive commands) | not met (no record) | Nothing in the folder records any of these checks. Today's `git status` shows only this folder changed, so no damage is visible |
| No production code changed | partly | Working tree clean under `src/` and `supabase/`. `main...HEAD` shows `src/lib/supply/__tests__/supplyChain.test.ts` changed (+3 -39), origin not checked. README and 06, 13 assert "Nothing here has been applied". Not proven by the branch state |

---

## F. Drift

### F1. Asked for, quietly replaced with something else

1. **Before-and-after mockups** became a text "today" column plus "after" screens on a private page (12 "On before"). The package states this, but no visual "before" exists, though the app is live and could be screenshotted on dev.
2. **Benchmarks** (brief 12, 25) became a policy of showing almost none and asking the user (D9; 09 sections 5, 10). It is well argued, but manual mode's "relevant benchmarks" and household-adjusted ranges are dropped.
3. **Gap analysis of the owner's testing report** (brief 3) became a reconstruction from the brief's wording plus another session's QA report (`audit/00`; 14 Part 1). This is stated openly (O1).
4. **Formal pseudocode** (brief 11) became prose plus a prototype that "is the reference for behaviour" (13 section 1).
5. **A comparison of methods on ten criteria** (brief 11) became a five-row verdict table (08 section 2).
6. **"Investigate" card order from user comprehension** (brief 17) became a decision with no investigation (05 section 4).

### F2. Decisions that contradict the brief's wording

1. **D16 staged approval** makes the single profile, the new onboarding, the description and voice conditional on a two-week tester read (15 section 0; 18 part 1). The second note names one source of truth as a must; brief 29 asks for a package detailed enough to need no further conceptual round. Stage C's go/no-go is such a round.
2. **Insurance and protection ruled out of scope** (18 part 3: "Whether cover is adequate is out of scope"). Brief 5 lists "Insurance and protection" among the things experts prioritise.
3. **Two default shares kept** (`wantKeep` 50%, `variableIncomeBasis` 80%; 08 section 10). The final instruction bars a fixed-ratio budget dressed as personalisation. The package puts this to the owner (O2) rather than hiding it, but its recommendation keeps them.
4. **Personas omitted** (brief 26, "investigate behavioural and financial personas"). Nothing in 06, 10 or 13 addresses them.

### F3. Added without being asked

| Addition | Justified? |
|---|---|
| Staged approval A/B/C and "stage A: honest fixes on today's builder" (D16) | Partly. Reasoned by the council, but it reshapes the owner's approval decision; stage A is production work proposed inside a design package |
| Theme 14 of the matrix: 30 ordinary QA defects unrelated to the redesign | Weakly. Keeps them visible, but adds noise to a redesign traceability matrix |
| Launch prerequisites as tracked work (D15; 13 section 11) | Yes: legal and store risks that may already apply to the live app (O5) |
| `savings_circles` table, `standing` with `legal`, observed evidence class | Yes, from the Egypt research and the review |
| A full working engine and probe scripts in the simulation | Yes; it is what made the independent review possible |
| Market-data admin screen with second approval | Yes, follows from the no-live-feed finding |

### F4. Named research not done, or only recalled (using the registers' own marks)

| Named in the brief | Status in the package |
|---|---|
| Lusardi and Mitchell | `recalled` (`research/01` S23). A co-authored meta-analysis (S25) was `fetched` |
| CFPB well-being, education, coaching | Blog and toolkit page `fetched` (S01, S03); 2022 savings report `fetched` (S10); well-being report `recalled`; coaching research not read |
| OECD and OECD/INFE | `recalled` (S26) |
| World Bank | Findex `recalled` (S27, sample counts); a poverty brief read in `research/03` |
| *Scarcity*, *Nudge*, *Misbehaving*, *Thinking, Fast and Slow* | `recalled`, "not visited" (`research/02` R01-R03) |
| Counselling textbooks and manuals | none |
| CFP Board, NFCC, AFCPE | not opened (`research/01` line 162) |
| YNAB onboarding and stories | `fetched` (S47, S53, S54) |
| CAPMAS, CBE | sites refused fetch; figures from press reports (`research/03` preamble) |
| Ministries, utilities, telecom providers | via press; operator pages not opened (09 X06, X07) |
| Egypt Law 151 and Decision 816 | law-firm summaries only (`research/04` E1-E3); text `unverified` (E4) |
| CBE and FRA rules; AI provider terms; UAE, Saudi, GDPR | `unverified` (X1-X4) |
| Apple App Review Guidelines | `fetched`, first 100,000 of 114,387 characters only |

### F5. Claims the package's own evidence does not support

1. 08 and 18 cited `simulation/CHANGES.md` as the per-finding proof before it existed: it was absent at 09:57 UTC and present at 10:07. It now exists and supports the citation, but it also records departures that 08 and 18 do not mention (item 2).
2. 18 part 2 says of the blockers "Fixed in the design and prototype" and "Majors: all accepted". `CHANGES.md` lists blocker R-06 as "partly", R-25 and R-27 as "not addressed", goals pass 3 "not coded", and invariant 9 as one that "cannot hold". 08 section 11 still lists invariant 9 without that qualification.
3. "The first runs the engine's own checks (1,362 assertions) ... The second ... (4,401 renders)" (16). Not reproducible on the uncommitted tree: it now reports 10,146 checks and 5,625 renders.
4. 18 part 3 says a "no interest" preference was "Added to the engine specification", and that weekend and holiday pay dates follow the Paydays rule. Neither appears in 08.
5. 02 section 2: "Eight claims ... were re-fetched" and "Six of eight fully supported, two partly". The table has nine rows: seven supported, one supported with a correction, one not verified.
6. "This phase changes nothing under `src/`" (README). Neither supported nor refuted by the branch diff (see the method section).
7. 15 section 0 and 18 rely on "60 testers"; no source for that number is in the package.

---

## G. Honesty check

### Problems found

1. **An unreconciled source status on the most binding consent rule.** `research/04` E row A1 gives the quote "including with third-party AI, and obtain explicit permission" with status `fetched`, and finding 11 calls Apple 5.1.2(i) "the single most binding rule for the intake". `02-research-dossier.md` section 2 says the lead's re-fetch was "cut before that clause". Two fetches cut at different points can both be honest, but the package never reconciles them, and the consent design rests on the clause.
2. **Fixed before the proof existed, and "fixed" broader than the proof.** 18 part 2 and the 08 header cited `simulation/CHANGES.md` while it did not yet exist (absent at 09:57 UTC). When it appeared, it was franker than 18: R-06 "partly", R-25 and R-27 "not addressed", invariant 9 "cannot hold". 18's "Fixed in the design and prototype" for R-06 is softened only by "as far as a prototype can".
3. **Unverified or weak numbers counted as verified.** 09 section 3.2 tallies "19 verified rows", including M06 (LPG, "direction not confirmed"), M08 (gas, 13 months stale), M17 and M18 (news, weak). 09 open point 7 flags them, and 18 part 3 rules them "Downgraded to unverified", but the tally and registry in 09 were not changed.
4. **A calculator label with the wrong source and date.** 09 section 6: "Estimate: 15 EGP fare x 2 trips x 22 working days. Fare from the Ministry of Transport, 27 March 2026." The fare was read through a press report (09 M09 "via Egyptian Streets"), and 02 section 2 says the 27 March change was to 10 and 12, with 15 and 20 "unchanged".
5. **A spot-check tally that does not match its table** (02 section 2, see F5 item 5).
6. **Rulings reported as applied that were not** (18 part 3 against 08, see F5 item 4).
7. **No invented screenshots.** I found none. Every mention of screenshots says none were supplied (README; 12 "On before"; 14 Part 1; `view.js` line 374).
8. **No invented citation found.** Every register row carries a status tag. Rows I could check against each other are consistent, except item 1 above.
9. **Nothing read is called tested.** The audits say "Confirmed ... means confirmed by reading code, not by execution" (`audit/02` header; 14 Part 1). The engine timing in 13 section 5 is marked "to be measured".

### Where the package is candid about its limits

- README "Limits the reader should know": missing report and screenshots, code-reading only, half the Egyptian prices unverified, legal research partial.
- 02 sections 1 and 4: per-file coverage and a second-pass list.
- Every research file opens with a coverage or completeness warning (`research/02` "the research run was cut short"; `research/04` section 0; `research/03` "STATUS: PARTIAL").
- 03 marks each step's evidence strength and says "not researched" for Egyptian debt order.
- 08 section 12 "Known limits"; 18 part 2 "Two things the review found that are bigger than the engine".
- 18 part 1 keeps the Critic's dissent visible and records where the lead was overruled.
- 16 "What is simulated and what is real".
- `simulation/CHANGES.md` "Where the rulings may be wrong": the prototype's author argues against two of the lead's own rulings with worked figures (Youssef's bank loan now grows; Karim's starter reserve is never funded).
- `DECISIONS.md` O1-O6 put the hard calls to the owner.

---

## H. Scorecard

### Counts from the register (section A)

| Part | Rows | Met | Partly | Not met | Out of scope | Not checked |
|---|---|---|---|---|---|---|
| 0 Start here | 13 | 5 | 3 | 1 | 1 | 3 |
| I Product and protection | 17 | 6 | 5 | 3 | 0 | 3 |
| II Research | 45 | 21 | 21 | 3 | 0 | 0 |
| III Intake | 26 | 24 | 2 | 0 | 0 | 0 |
| IV Understanding and memory | 9 | 7 | 2 | 0 | 0 | 0 |
| V Engine | 18 | 12 | 5 | 1 | 0 | 0 |
| VI Prices and benchmarks | 8 | 6 | 2 | 0 | 0 | 0 |
| VII Journey | 31 | 29 | 1 | 1 | 0 | 0 |
| VIII Education | 12 | 12 | 0 | 0 | 0 | 0 |
| IX Categories | 5 | 3 | 2 | 0 | 0 | 0 |
| X Learning | 6 | 4 | 1 | 1 | 0 | 0 |
| XI Plan quality | 7 | 7 | 0 | 0 | 0 | 0 |
| XII Deliverables | 40 | 30 | 10 | 0 | 0 | 0 |
| XIII Approval gate | 15 | 9 | 6 | 0 | 0 | 0 |
| XIV After approval | 5 | 0 | 0 | 0 | 5 | 0 |
| XV Acceptance | 7 | 0 | 0 | 0 | 7 | 0 |
| Final instruction | 8 | 7 | 1 | 0 | 0 | 0 |
| Second note | 4 | 1 | 3 | 0 | 0 | 0 |
| **Total** | **276** | **183** | **64** | **10** | **13** | **6** |

Formula: out of scope (13) and not checked (6) are excluded from the denominator. Scored rows = 183 + 64 + 10 = 257.

- **Met: 183 / 257 = 71.2%.**
- **Met or partly: 247 / 257 = 96.1%.**

These figures use the simulation's 10:07 UTC state. At 09:57 the same register scored 179 met, 67 partly, 11 not met (69.6% and 95.7%).

How to read this: the high figures come from Parts III, VII, VIII and XI, where the brief asks for design content that the package supplies on paper. Where the brief asks for proof (research read at source, legal certainty, process records), the verdicts are mostly "partly" or "not met". Part II is split evenly, 21 met against 21 partly.

### The ten gaps that matter most

| Rank | Gap | What it would take to close |
|---|---|---|
| 1 | One source of truth is deferred behind a go/no-go (D16), against the owner's first watched decision | Owner rules on O3. If staging stays, make stage C's go criterion explicit and time-boxed, or move `profile_facts` and `confirmFacts` into stage B |
| 2 | Engine spec and prototype disagree, and the passing prototype is uncommitted: invariant 9, goals pass 3, R-32 and two rulings (no-interest preference, weekend pay dates) are not aligned; blocker R-06 is only partly fixed; R-25 and R-27 are open; 08 has no pseudocode or ten-criteria comparison; 16 quotes stale counts | Commit the revision; bring 08 in line with `CHANGES.md`; add pseudocode for normalise, ladder, roll-forward and ledger; add the criteria matrix; finish the Arabic number parser for R-06; update 16 |
| 3 | Pre-review drafts (04, 09, 11, 14) contradict the decisions they sit under, so builders would work from conflicting definitions | One reconciliation pass: 04 `stated` and `standing`; 11 section 6.1 evidence classes; 09 verified tally and metro label; 14 Part 4 and open points against D12-D21. Then remove the "decisions govern" banners |
| 4 | Legal basis for the intake and consent design is unverified: AI provider terms unread, Egyptian law text unopened, Apple 5.1.2(i) status unreconciled | Read Gemini and Groq terms and Apple 5.1.2(i) at source; engage the Egyptian lawyer (O5) |
| 5 | Egyptian debt practice is unresearched, yet it sets the shortfall order (cheques, trust receipts, flat-rate loans, hardship); `CHANGES.md` shows the current ruling lets Youssef's bank loan grow | A local expert review before the shortfall order is final (O6); a sourced note in `research/03` |
| 6 | The owner's testing report is missing; traceability rests on inferred rows, and 53 QA rows are not re-verified | Owner supplies the report or confirms B01-B30; re-verify the in-scope QA rows against code |
| 7 | Named foundational research is recalled, not read: Lusardi-Mitchell, OECD/INFE, CFPB well-being, World Bank, the four books, textbooks, CFP Board, NFCC, AFCPE | A second research pass by a person with browser access; one register schema with the brief's 11 fields |
| 8 | No "before" mockups, and the "after" screens exist only on an unverified private page | Screenshots of today's onboarding and builder from dev.buddget.app; static "after" mockups in the repo; cite `docs/DESIGN_SYSTEM.md` |
| 9 | Brief items left out: personas (26), card order from comprehension (17), category merging and migration (24), insurance and protection (5) | Short additions to 06, 10 and 12; a stated reason if insurance stays out |
| 10 | No process record: git status, worktrees, skills inventory, discovery task graph; and the unexplained `src/` test change on the branch | A process log in `DECISIONS.md`; run `git log main..HEAD -- src` and either drop the change from this branch or explain it |
