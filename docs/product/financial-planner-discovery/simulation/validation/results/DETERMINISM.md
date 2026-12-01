# Determinism and language-model audit

Verifier's report. It is based on reading all of `engine/`, `intake/resolve.js`, `app.js`, the call sites in `view.js` and the harness, plus `10-ai-architecture.md`. The scripts I added are:

- `analysis/determinism-check.mjs` (shuffled `answered` list, and the two snapshots);
- `analysis/origins.py` (where each number in a plan comes from).

Neither changes anything under `runs/`.

## 1. Static audit

`node simulation/validation/static-audit.mjs`, run from the package folder:

| File | Lines | Hazards | Model call | Detail |
|---|---|---|---|---|
| engine/allocate.js | 148 | 0 | no | |
| engine/cashflow.js | 88 | 0 | no | |
| engine/catalog.js | 65 | 0 | no | |
| engine/debts.js | 48 | 0 | no | |
| engine/money.js | 118 | 1 | no | locale APIs x1 (line 15) |
| engine/normalize.js | 292 | 0 | no | |
| engine/plan.js | 136 | 0 | no | |
| engine/policy.js | 77 | 0 | no | |
| engine/project.js | 98 | 0 | no | |
| engine/questions.js | 60 | 0 | no | |
| engine/readiness.js | 91 | 0 | no | |
| engine/schedule.js | 58 | 0 | no | |
| intake/resolve.js | 199 | 0 | no | |
| **Total** | **1,478** | **1** | **none** | 13 files, no external imports |

## 2. Reading for hidden nondeterminism

| Source of variation | Finding |
|---|---|
| **Time** | The engine never reads the clock. `asOf` is an argument, and `normalize.js:34` rejects one that is not a valid date. Every `Date` use is `Date.UTC(y, m, d)` or `new Date(<number>)` followed by `toISOString` / `getUTC*` in `schedule.js:5-22,66`, all in UTC and none dependent on the time zone. `new Date()` and `Date.now` appear nowhere in `engine/` or `intake/`. |
| **Randomness** | None. The only pseudo-random generator is the harness's seeded shuffle, used to test the engine. |
| **Locale** | One use: `fmt` in `money.js:15` calls `toLocaleString('en-US')`. Nothing in `engine/` calls `fmt`; the page (`view.js`) does. It cannot affect a plan. |
| **Environment and network** | No `process.env`, no `fetch`, no file input or output, and no non-relative imports. |
| **`Math.*` beyond round, floor, ceil, min, max, abs** | Exactly one: `Math.imul` in `money.js:153`, inside the FNV-1a hash. Integer multiplication modulo 2^32 is exactly specified, so it is identical on every engine. There are no `Math.pow`, `**`, `exp`, `log` or `sqrt` calls in the engine. Powers are loops (`powInt`), and the rate inversions (`impliedMonthlyRate`, `monthlyOfYearly`) are fixed-step bisections built on + - * /. Those are correctly rounded IEEE operations, so the results are bit-identical on any conforming engine. Counts in `engine/` and `intake/`: round 48, max 31, min 18, ceil 13, floor 2, abs 2, imul 1. (`Math.pow` appears once, but only in a comment.) |
| **Object key order** | I scanned all 13 files for `Object.keys`, `entries` and `values`, `for…in`, and Map and Set iteration. Where object order is used, it is either insertion order over a constant, or the result is sorted afterwards:

- `allocate.js:26` takes the scenario names from a literal;
- `questions.js:9` reads a constant table;
- `readiness.js:57` sorts the values it reads;
- `plan.js:117` builds the list of reduced steps in the engine's own fixed insertion order;
- Maps and Sets (`allocate.js:66,128`, `cashflow.js:55`, `plan.js:107`, `normalize.js:50,117`) are iterated in insertion order, which is fixed by the language, and are sorted where order matters.

Two uses in the intake follow the candidate's key order: `resolve.js:88` (collecting numbers, which does not affect the outcome) and `resolve.js:167` (the order of the `changes` list on an update card, which is display only). Plans are compared with `stable()` and hashed with `canonical()`, both of which sort keys. |
| **Sort stability and ties** | Every comparator in `allocate.js`, `debts.js`, `project.js:106` and `questions.js:69` ends with an id comparison, so no two distinct records tie, and the sorts do not rely on stability. **But the id decides real ties.** Ids are not facts: an extracted record's id is built from the candidate id the model assigned (`c1`, `c2`, …, `resolve.js:232`). In a test, two goals identical except for id each asked EGP 1,666.67, and the one with the lower id got all EGP 220 available while the other got 0. Swapping the ids swapped the outcome. The same rule decides which of two equal-evidence duplicate spending lines is kept (`normalize.js:159-166`). `normalize.js:55` sorts each record list by id first, and drops records whose id occurs more than once (`duplicate_id`) whatever their order; I tested that. One tie-breaker is not an id: `cashflow.js:46` orders dated events by date, label, then amount. Two events with the same date, label and amount are interchangeable, so the result is the same either way. |
| **Order records arrive in** | **Intake is order-dependent; the engine is not.** A guided answer updates the first record with the same key (`resolve.js:160`, `sameKey[0]`), and the key for spending is the category. With v7's two `housing.rent` lines, an answer of 3,500 updated the house rent with the list as stored, but the **shop** rent with the list reversed. Records are written in insertion order, so a session is repeatable; a store that returns records in another order would not be. On the engine side, `normalize` sorts every record list by id before use. `canonical()` sorts any array whose elements are all records by id. The harness shuffles every record list 50 times per run: identical plan and identical hash in 1,400 of 1,400 builds. I also reversed `rejected`, `cards` and the `provenance` keys: plan and hash were unchanged. |
| **The `answered` list** | **Confirmed: shuffling it changes the hash, and the plan does not change.** `answered` is an array of strings, which `canonical()` keeps in order, and the hash covers the whole profile (`plan.js:150`). The engine reads it only through `.includes()` in `questions.js:7`, which does not depend on order. Harness: hash identical 0 of 10 for each of v1, v4 and v7 under both snapshots. My check: 2 permutations for each of the 8 people, plan identical (hash excluded) 16 of 16, hash identical 0 of 16. The harm is cosmetic, but it breaks the letter of invariant 7 ("identical hash") and would stop a plan cache from matching. The fix is to sort `answered` (or hash it as a set). The same applies to any future array of plain values that has no meaningful order. |

Two other notes:

- The hash covers fields that cannot affect the plan, such as `name` and the `rejected` quotes. Editing them changes the hash.
- The hash is a 32-bit FNV-1a. That is good enough to stamp a plan, but it is not tamper-proof.

## 3. How much is deterministic

### (a) By code

| Code | Lines | Functions | Calls a model |
|---|---|---|---|
| Plan path (`engine/`, 12 files) | 1,279 | 36 named functions plus about 350 arrow functions | 0 |
| Intake guard and resolver (`intake/resolve.js`) | 199 | 9 named functions plus about 37 arrow functions | 0 |
| **Total** | **1,478** | | **0 (100% deterministic)** |

Lines are non-blank and non-comment, as counted by the static audit. Function counts are from a grep for `function` and for lines containing `=>`.

The design (`10-ai-architecture.md`) puts a model in three places, none of which is in this code:

1. Speech to text, through the existing `/api/voice/transcribe`.
2. One structured extraction call per description: text goes in, candidate facts come out.
3. After the plan, the chat may rephrase a trace it is given, or turn a request into typed changes. Both outputs pass a number guard, and the typed changes are re-run through the engine.

In this prototype there are **no model calls at all**. In the validation campaign, both the extraction step (`EXTRACTOR.md`, which wrote `candidates.json`) and the person (`ANSWERER.md`, which wrote `answers-<n>.json`) were played by language-model testers working outside the code. The harness's "careful user" rule decided the cards.

### (b) By plan content

`analysis/origins.py` classifies every numeric leaf in each `r1/plan.json`, skipping provenance, metadata and the hash. Input numbers are traced to the record they came from:

- **tap**: an onboarding tap. The record is in `base.json` with the same id and was not rewritten by extraction.
- **answer**: a guided answer. The record has `source: question` and is not a base record.
- **model**: a number the extraction model transcribed from the person's words, which passed the guard and was accepted. The record has `source: typed`.

| Person | Numbers | Computed by engine | Policy constant shown | Snapshot | Input: tap | Input: answer | Input: model |
|---|---|---|---|---|---|---|---|
| v1 | 574 | 473 | 11 | 4 | 18 | 34 | 34 |
| v2 | 519 | 438 | 11 | 2 | 15 | 53 | 0 |
| v3 | 456 | 410 | 11 | 2 | 4 | 24 | 5 |
| v4 | 481 | 406 | 11 | 6 | 12 | 36 | 10 |
| v5 | 338 | 282 | 11 | 7 | 4 | 24 | 10 |
| v6 | 470 | 403 | 11 | 2 | 8 | 26 | 20 |
| v7 | 473 | 370 | 11 | 4 | 59 | 17 | 12 |
| v8 | 345 | 287 | 11 | 2 | 6 | 39 | 0 |
| **All** | **3,656** | **3,069 (83.9%)** | **88 (2.4%)** | **29 (0.8%)** | **126 (3.4%)** | **253 (6.9%)** | **91 (2.5%)** |

Most numbers in a plan are computed, but most **money** is not originated by the engine. The engine sets amounts from what the person stated. I applied one rule: an ask derived from a single record (its amount, a pace of it, or a keep/rest split of it) takes that record's origin, and only asks no single record states are engine-set. Mean share across the eight people of the monthly money asked in the allocation:

- from a record the extraction model transcribed: **33.1%**;
- from answered records: **49.8%**, plus a further **8.7%** that passed through a gold or exchange-rate conversion;
- engine-set (reserve paces and the costly-debt extra): **8.4%**.

Goals do not carry a conversion trace, so v4's wedding goal, set in EGP and planned in AED, is counted under its record with no snapshot mark.

For the planned income basis (mean of the seven people with income): taps 59.5%, model-transcribed 24.0%, answers 16.6%.

There are two caveats:

1. **Provenance is per record, not per field.** A record created by extraction and later amended by an answer reads `source: question`. v7's 150,000 "irregular" income is one example. So the "model" share is a lower bound.
2. **The share swings with a single error.** In v6, model-transcribed records carry 83,600 of the 107,855 EGP asked (77.5%). 45,000 of that is the school fee planned monthly although she said "a year" (section 4).

### (c) By decision

The decision points from first screen to accepted plan, and who makes each one, in the design and in this prototype:

| # | Decision | Who decides |
|---|---|---|
| 1 | What to tap in onboarding | User |
| 2 | Whether to describe things in free text or voice, and what to say | User |
| 3 | Words from speech (voice only) | **Model** (speech); the user may correct the transcript |
| 4 | Which facts the words contain, and **what each description means**: category, cadence (monthly or yearly), kind of debt, standing, stability, which number is which | **Model** (extraction) |
| 5 | Is the quote in the user's words? Is every number in the quote? Is the currency said? | Code (`guard`) |
| 6 | Whether a card is flagged (red, read back, check which number, assumed) | Code (`guard`) |
| 7 | Whether a candidate is the same as a record on file (create, update, duplicate, clarify) | Code (`resolve`, by key and label). The model may offer options; the user picks one |
| 8 | Accept, edit or reject a card | User (in the prototype, unflagged cards are accepted unless removed: see section 4) |
| 9 | Which question to ask next, and in what order | Code (`questions.js`, ordering weights from `policy.js`) |
| 10 | How a question is worded | Code (templates; no model in the first release) |
| 11 | Answers to questions | User |
| 12 | Whether a record is valid or dropped (amount, date, schedule) | Code (`normalize.js` boundary) |
| 13 | Whether two spending lines are the same | Code (category and label) |
| 14 | Monthly typical and planning basis of each income | Code plus policy |
| 15 | Which ladder step each record sits in | Code plus policy |
| 16 | What amount each line gets this month; shortfall; first missed payment | Code (`allocate.js`) |
| 17 | Reserve targets, costly debts, extra payment, goal order | Code plus policy |
| 18 | Status and readiness level | Code (`plan.js`, `readiness.js`) |
| 19 | Dated ledger and timing gap | Code (`cashflow.js`) |
| 20 | Outlooks and what-ifs | Code (`project.js`, `plan.js`) |
| 21 | Scenario, protected lines, pace, debt order | User (through typed preferences) |
| 22 | Explaining a line | Code (template plus trace). In the design, the model may rephrase it under a number guard |
| 23 | Turning "what if I cut X" into a change | **Model** proposes a typed change; the user confirms; code re-runs |
| 24 | Accept the plan | User |

Of the 24 decision points, **code decides 15, the user 6 (#1, 2, 8, 11, 21, 24), and the model 3 (#3, #4 and #23)**. Of the model's three, #3 is shown to the user for correction and #23 is only a proposal the user confirms. That leaves #4 as the one model decision that reaches the record unreviewed in substance. Within #4, the model's share of judgement is larger than "transcribe a number". The guard checks digits, not meaning, so the model alone decides whether 45,000 is a month or a year, and whether two descriptions are one thing or two.

## 4. What the language model does, and what stands between it and a stored record

**In the design:** the model transcribes speech and proposes typed candidate facts, each with the quote it came from. It must never originate a number (decision D3). After the plan it may rephrase a trace, or turn a request into typed changes, under a number guard. It never calculates, never picks the next question and does not word questions in the first release.

**In this prototype:** the model does nothing at run time. Candidates are recorded files. In the validation campaign they were produced by a model-played extraction tester, and the "person" answering questions was also a model.

**Automated checks between a candidate and a stored record** (`intake/resolve.js`, then `engine/normalize.js`):

| Check | What it catches | What it does not catch |
|---|---|---|
| `quote_not_in_text` (red; `resolve.js:109-115`): the normalised quote must be a substring of the normalised utterance | An invented or paraphrased quote | A real quote with the wrong meaning attached |
| `amount_not_in_quote` (red; `resolve.js:116-133`): every amount, gram weight, karat against purity (within 2 per mille), payments left, horizon and rate must equal, to the cent, a number parsed from the quote with the right unit. The parser handles Arabic-Indic and Persian digits, both separators and scale words | A number that is not in the words: an invented, totalled or annualised figure, or a misread separator | A number that is in the quote but put in the wrong field. Nothing checks **period** (v6: "45,000 a year" stored with no cadence, so planned monthly), **category**, **kind, standing, stability or net**, or **dates**. Dates are used only to account for numbers in the quote, never checked against it |
| `currency_mismatch` (red) and `currency_assumed` (neutral) | A currency named in the data but not in the quote; one assumed and not said | Exchange-rate meaning |
| `needs_readback` (blocks writing until tapped) | Amounts said only in words, which the parser is not yet trusted to read | |
| `check_which_number` and `date_assumed` (neutral flags) | A quote with more numbers than the card uses; a date the model says it assumed | Nothing is blocked |
| `resolve` matching (`resolve.js:151-170`): update only on the same key and label; an unlabelled twin raises a "which one?" card | Overwriting a different record ("my sister 1,000" replacing "my mother 3,000") | **The same fact under a different label is created as a second record.** This is how v1's bonus, v2's alimony and brother, v3's weekly pay and v7's seasonal income were counted twice. No warning appears in any of those plans |
| `apply` (`resolve.js:198-199`): a card with a red check or a read-back flag is written only on its own tap | Red cards going through by default | **Every other card is written unless it is rejected.** `apply()` treats "no decision" as acceptance |
| `normalize` boundary (`normalize.js:53-66`, `132`, `180-186`, `256`, `280`): non-finite or negative amounts, invalid dates, unknown categories, missing schedule fields, duplicate ids and rates outside 0 to 200% | Malformed values. They are dropped, reported and turned into a question | Well-formed but wrong values |

**Checks the design lists that the prototype guard does not have:**

- plausibility ranges (a rent above income, a salary of 12);
- payment no larger than the balance at card time (the engine caps it later);
- a deadline or due date in the past at card time (the engine asks about it later);
- the schema check, which is done by the harness, not by `resolve.js`.

The guided path (`answer()`) skips the guard by design: no quote, and `guided: true`.

**Can a model-produced number reach a plan without the person seeing it?**

- **In the design: no, for the digits.** The design calls for every card to be shown, and for a "Looks right" on a group of cards only where no card is flagged and no amount was spoken. But the period, category and identity attached to a number reach the plan unchecked, behind a card that looks right.
- **In the prototype: yes, by two paths.**
  1. `apply()` treats no decision as acceptance, so every unflagged card is written unless it is removed. On the page, the walk-through (after "restart") shows every card with a Remove button, then writes them all on one "Save these N" tap. The design allows a group confirmation only for unflagged cards with no spoken amount; the page applies it to all cards. Cards with a red check have no accept button, so they are never written. The page also opens in a demo state (`told: true`, `decisions: {}`) with the recorded candidates already applied.
  2. A duplicate created under a new label adds a second copy of a number the person saw once. Nothing on screen says it is counted twice. v3's plan shows no shortfall only because his weekly pay is on file twice: with one copy, planned income is EGP 7,800 against EGP 10,918.33 required, a shortfall of EGP 3,118.33.
- **In the campaign:** no human saw any card. The harness accepted every card without a red check.

## 5. Repeatability at three levels

### Level 1: identical confirmed facts into the engine

- **Campaign** (`RUNS.md`): 28 runs, each built 200 times. Whole plan identical in **5,600 of 5,600** builds. With every record list shuffled, identical in **1,400 of 1,400**, with the hash identical as well.
- **My re-runs:** the `determinism` command on v1, v4 and v7, under both snapshots, gave 200 of 200 identical (hash 200 of 200) and 50 of 50 shuffled identical (hash 50 of 50) in all six cases, for 1,200 plus 300 builds. The `answered` list shuffled: hash 0 of 10 each time, while the plan was unchanged (section 2).
- **Market data alone.** I ran the same state under each snapshot. The two snapshots differ only in the AED and SAR rates, so:
  - v1 and v7: **0** figures move.
  - v4 (planning currency AED): **19 figures** move. Under the package snapshot every AED amount is dropped (17 dropped records), the plan falls to `needs_clarification` with income 0, and nothing is funded. Under the validation snapshot, income is AED 11,000, all lines are funded, and the exchange rate is flagged stale (19 days old).
- **A market shock alone,** with everything else equal:
  - USD +10% raises v1's house-deposit pace from EGP 34,364.22 to 37,800.64 a month. Its funding stays at 0.
  - Gold +10% raises v5's gold-debt pace from EGP 11,934.38 to 13,127.82, also unfunded. It moves nothing in v7, whose gold is a store of value and not used in the allocation.
- **Verdict:** given identical records (ids included), a snapshot and a date, the plan is **bit-for-bit reproducible**. It moves only with market values, and only where a converted value is used. One qualification: the same facts stored under different ids can change who wins an exact tie (section 2).

### Level 2: the same person through the whole flow (plan drift, five full runs each)

| Person | Identical across 5 runs | What differs | Largest difference |
|---|---|---|---|
| v4 | Status, level, income basis, shortfall, free money, first missed payment, 12 step totals | Lifestyle (gym 200 AED extracted in 2 runs of 5) and goals asked (wording of the flight dates) | AED 225 = **2.0%** of income |
| v2 | Status, level, free money | Income basis 4,000 to 5,500 (r5 is 27% lower); needs 3,950 to 4,500; shortfall 1,100 to 3,000 | EGP 1,900 shortfall = **34.5%** of income |
| v6 | Status, income basis, free money | Needs asked 60,550 against 15,550, depending on whether the school fee kept "a year"; shortfall 65,116.67 against 25,450.01; level indicative against usable | EGP 45,000 = **173%** of income |

### Level 3: the same message through extraction

The table below is from `RUNS.md`, "Extraction drift". The agreement rate is the share of all distinct fact signatures that appeared in every run.

| Person | Runs | Agreement rate | Same fact in every run: amounts identical | Same fact in every run: whole signature identical |
|---|---|---|---|---|
| v1 | 3 | 53.6% | 16 of 16 | 15 of 16 |
| v2 | 5 | 43.8% | 7 of 7 | 7 of 7 |
| v3 | 3 | 30.0% | 3 of 3 | 3 of 3 |
| v4 | 5 | 100% | 8 of 8 | 8 of 8 |
| v5 | 3 | 40.0% | 5 of 5 | 4 of 5 |
| v6 | 5 | 56.3% | 10 of 10 | 9 of 10 |
| v7 | 3 | 54.5% | 5 of 5 | 5 of 5 |
| **All** | | **mean 54%** | **54 of 54 (100%)** | **51 of 54** |

When the extraction model finds the same fact twice, it copies the **digits identically every time (54 of 54)**. What varies is:

- **whether** it finds the fact at all;
- **how it labels it**, which decides whether `resolve` treats it as new and so whether it duplicates;
- **where it files it**: zakat as monthly spend in one run and as a yearly cost in another; car insurance against car service;
- **its period**: v6's school fee as monthly in 3 runs and yearly in 2.

## 6. Answers

- **Given identical confirmed facts, how reproducible is a plan?** Completely, if the record ids are the same as well. 7,000 rebuilds over 28 runs, plus my 1,500, were identical to the last minor unit, including with records reordered. The only thing that varies is the hash, when the `answered` list is reordered, and the plan does not change. A plan moves only when a market value it uses moves.
- **Given the same person and the same words, how reproducible is the plan end to end?** It is not reproducible. Over five full runs the largest difference was 2% of income for v4, 34.5% for v2 and 173% for v6. The status was the same in all three. In v6 the readiness level differed, and the shortfall varied by a factor of 2.6.
- **Where does the difference come from?** Entirely from steps before the engine:
  1. the extraction model's choice of which facts to emit, and with what label, category and period, none of which the guard checks;
  2. code that treats a fact under a new label as a new record, which double counts;
  3. the answering tester (a stand-in for the person), whose different answers change records.

  None of the difference comes from the engine or from the amounts the model copies, which were identical in every case.

**In one sentence:** the engine is 100% deterministic and the model calculates nothing; but which facts, periods and categories the engine receives is decided by a model whose meaning-level choices are unchecked, and in this campaign those choices moved the same person's plan by up to 173% of income.
