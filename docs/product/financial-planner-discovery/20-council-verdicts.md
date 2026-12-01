# 20. Council verdicts on the pending decisions

Run on 2026-12-01 at the owner's request, after the validation report (document 19). Four voices each time: the lead as Architect (position written first), and a Skeptic (Opus), a Pragmatist (Sonnet) and a Critic (Opus) launched fresh with only the question and the files named. These are recommendations. **The owner decides**; nothing in the package was changed to match them.

## Council 1: the eight pending decisions

| Decision | Architect | Skeptic | Pragmatist | Critic | Verdict |
|---|---|---|---|---|---|
| A. Stages or the whole programme (O3) | Stages | Stages; "one record per real thing" moves into stage A | Stages; duplicate fix moves into stage A | Stages; "counted once" is stage B's exit gate | **Stages, amended.** All three overruled the lead: fixing duplicate records comes first, not last. Stage B cannot pass until one income is counted once over real records |
| B. The two default shares (O2) | Keep both, visible | Drop the 50%; keep a labelled 80% fallback | Keep both | Drop the 50%; never an invented 80% | **Changed.** "Recommended" protects all lifestyle until the user chooses a trim. Varying income is planned on the lowest month seen in transactions or stated; 80% of typical only as a labelled fallback that sets the plan to "needs information" |
| C. Keeping slow market values current (O4) | A job proposes, the owner approves | By hand | A job proposes, the owner approves | Same, with a band and an official-source check | Superseded by council 2 |
| D. Lawyer now (O5) | Yes | Yes, scoped to the live app | Yes | Yes | **Unanimous: now.** The live app already sends users' financial text to a model |
| E. Debt order when money is short (O6) | Local adviser before it ships | No recommended order; flag legal-risk debts; the user ranks | Information only for testers; block external release | Local review mandatory | **Changed.** Needs first; then the user ranks their own debts, with cheque and trust-receipt debts flagged. No engine-chosen order until reviewed by someone with Egyptian debt expertise |
| F. What to do with the validation findings | Fix the specification; carry as tests | Same; tests written by someone other than the engine's author | Same | Same, after settling the 11 open specification questions on paper | **Unanimous: no new design round.** Each finding becomes a failing acceptance test that blocks its stage. The validation harness is the release gate for every stage |
| G. Coverage gaps | Close the cheap ones | Reconcile the four drafts; "before" screenshots | Reconcile the four drafts | Reconcile; pseudocode for matching, pacing and debt order | **Close three before approval:** reconcile documents 04, 09, 11 and 14 with the decisions; "before" screenshots from the dev site; pseudocode for the three risky parts. Accept the rest with stated reasons |
| H. The missing testing report (O1) | Proceed | Proceed; stage B's go or no-go waits for it | Proceed | Proceed; confirm rows first | **Proceed.** The owner's confirmation of rows B01 to B30 gates only B12 and B22, which the code does not reproduce |

**Strongest dissent.** The Skeptic challenges the project's premise: no usage data shows how many testers open the builder, accept a plan or keep one, so "the architecture is the bottleneck" is assumed. He adds that 7,000 identical builds prove little, since plain code is always deterministic; the variance is upstream, in the model's reading.

**What the lead had missed.**
- Skeptic: run engine v3 read-only over all testers' real records before approving anything beyond stage A. No screens, no model, no migration.
- Critic: existing records already hold duplicates (a salary stored both as an income source and as bank-message income), so the double count found in validation can occur with no model involved. Stage B's testers are also not low-literacy or in debt, so their evidence cannot settle stage C alone.
- Pragmatist: the validation harness is the most valuable thing in the package and is not on the roadmap as a standing gate.

**Shared risk.** The owner becomes the bottleneck for approvals, the lawyer, the debt reviewer and test triage.

## Council 2: keeping market values current

The owner's question: must values such as gold, exchange rates and inflation be updated by hand, and is there a better option that keeps the engine deterministic and accurate?

**Architect.** Values enter a plan only through a versioned snapshot. Automate more: machine feeds where they exist, and let a job accept a tariff by itself when two official sources agree inside a band.

**Skeptic.** The wrong question. Most slow values should not be engine inputs. Cut the snapshot to what changes plans; about ten taps a year remain.

**Pragmatist.** Auto-ingest what has a real feed; for the rest a weekly job proposes a change with its source and the owner taps approve. Checked today: the central bank's site rejects automated fetching; fuel and electricity exist only as news; the World Bank inflation feed works but is annual; a monthly IMF series probably exists but was not confirmed.

**Critic.** The "automatic" rows are not solved. Egyptians price gold in local 21-karat grams, which can differ from international spot; a mid-market exchange rate is not what a remittance arrives at; the worst failure is a feed that freezes while looking fresh.

### Verdict

| Value | Outcome |
|---|---|
| Exchange rates | Stay automatic, with guards added: a second source including a bank buy and sell rate; hold on disagreement beyond a band or a sharp jump; frozen-feed detection; a maximum age, after which the last good value is kept and labelled stale |
| Gold | Stay automatic, with the same guards and a local 21-karat price for the side the person actually pays |
| Other currencies | Add them; same feed and guards |
| Inflation | Not a single precise input. Used for an explanatory line and for goal projections as a low, base and high range. Automatic if the monthly IMF series is confirmed; otherwise the annual World Bank figure or one approval a month. A re-plan prompt when actual inflation leaves the range |
| Policy and certificate rates | Removed as the yardstick for "is this debt costly". The plan asks the user what their own savings earn, or uses a liquid rate once one is verified. If kept for information: one approval after each scheduled central bank meeting |
| Fuel, electricity, gas, fares, internet | Out of the first version as plan inputs. The user's own bills set the amounts. Official tariffs later power only "a price change is coming" |
| Rent, food, school, health | Unchanged: always asked |

- **Against the lead (all three):** no "two sources agree" auto-accept. Egyptian outlets republish one wire story, so agreement is not independence, and with about ten changes a year it saves almost nothing.
- **What needs a person:** about ten approvals a year, each showing old value, new value, the quoted source and its link.
- **Determinism:** a snapshot is immutable and never edited. Snapshots are cut daily or on an approved change, not on every feed tick. A plan keeps its snapshot id and is never recalculated silently; on next open, if the change is material, the user sees "Prices updated on [date]" with the effect on their own numbers and can make a new version with one tap.
- **Strongest dissent.** The Critic: moving rates and bills onto users shifts the accuracy risk to people who may enter them wrongly, which is harder to detect than a stale official table. The Skeptic, against himself: IMF projections for Egypt lagged badly in 2023.
- **Not verified, and not claimed:** that the monthly IMF inflation series is reachable and how late it runs; that a reliable local 21-karat gold feed exists beyond what the app already uses.

## What these verdicts would change in the package if the owner adopts them

Listed for reference; not applied.

| Document | Change |
|---|---|
| `DECISIONS.md` | D9 (three kinds of cost data) narrowed as in council 2; D16 amended so duplicate-free writing is stage A and stage B's gate; D18 loses its default debt order; O2 resolved |
| `08-planning-engine.md` | No protected share of lifestyle in "recommended"; costly-debt comparison against the user's own saving rate; inflation as a range; snapshot guards and daily cut |
| `09-currency-and-market-data.md` | Tariff registry and calculators move to a later version; feed guards added |
| `15-roadmap.md` | A read-only run of engine v3 over real tester records before stage B; the validation harness as a gate for every stage |

## Council 3: the open items the owner called critical (2026-12-01)

The owner's instruction: "make sure the engine for plan accepts all currencies and all six controls. That was the end goal, is to have a deterministic plan for different currencies, countries, and many other variables." Three decisions went to three fresh voices, each given the question and constraints only. The lead's position was written first: deterministic transcript edits with a small keyword reader; a full Arabic draft now; four researched country packs (Saudi Arabia, UAE, Kuwait, United States).

| Decision | Lead (before) | Skeptic | Pragmatist | Critic |
|---|---|---|---|---|
| **1. Editing the transcript** | Deterministic re-validation, plus a keyword reader for new sentences | Deterministic re-validation only; drop the keyword reader, "add a card by hand" | Deterministic only; the reader may stay if it says "could not read" plainly | Deterministic only; a reader must say "could not read" loudly, never guess |
| **2. Arabic interface** | Full AI draft now, labelled draft | Wait for the native writer; do right-to-left safety, one string catalogue and digit parsing now | Draft now in simple Modern Standard Arabic; native writer first on question and explanation texts | Machine draft for buttons and labels only; question and explanation texts wait |
| **3. Countries** | Four researched packs | Egypt only plus a generic "no local prices held" path; no packs | Egypt, generic path, at most one pack (Saudi Arabia) | Egypt, generic path, zero or one pack; the United States is a bad pick (tax-advantaged accounts, credit scores are outside the model) |

### Verdict

- **Consensus.** No live model on the public link: all three, for the same reasons (strangers get different behaviour, results cannot be repeated or tested, cost and prompt injection). The generic "no local prices held" path, not a list of packs, is what proves the engine works anywhere. The leak to hunt is Egyptian defaults (currency symbol, pay-day and weekend conventions, 21-karat gold, thresholds, question wording), not price tables. "Language never changes the plan" is broken by number parsing (Arabic-Indic digits, the Arabic decimal separator) long before it is broken by copy.
- **The lead was overruled on two of three.** Four packs became one at most; the keyword reader was dropped.
- **Strongest dissent.** The Skeptic on Arabic: a machine-drafted financial interface on a public link gets screenshotted, and the "draft" label does not travel with the screenshot; choosing between Modern Standard Arabic and Egyptian colloquial is a product decision being made by default. Not adopted in full, because Egypt is the first market and an English-only planner tests the wrong product; answered in part by a draft mark on every Arabic screen and by holding the risk, legal and consent texts.
- **Premise check.** The Skeptic challenged "every control really works" in a prototype with no model: a control should show a real deterministic behaviour or be removed; a working fake is the worst choice. Adopted as the test for each of the six controls.
- **Recommendation (decisions D36 to D38 in `DECISIONS.md`).**
  1. Transcript edits are deterministic. After an edit every card is checked against the new words: unchanged, "you changed 7,500 to 8,500: update this card?", or "these words are gone: keep, change or remove". A number in a new sentence becomes a card with no category: the person says what it is (a category is suggested only when its name is in the sentence). A new sentence with no number is listed as not read. Nothing saved changes without a tap.
  2. Arabic: one string catalogue, right-to-left layout, digit parsing and a same-plan-in-both-languages test now. A draft in simple Modern Standard Arabic for the interface and the question texts, with a draft mark on every Arabic screen. Legal-risk wording, consent and disclosure texts and the advice disclaimer are not machine-drafted: they wait for the lawyer and the native writer (O5, O7) and show in English with a note.
  3. Countries: Egypt full; every other country "no local prices held"; Saudi Arabia as the one proposed pack if its values pass the two-source check, awaiting the owner's approval. Any currency the snapshot holds a two-source rate for is accepted as the plan currency. Egyptian legal-risk questions and wording appear only for Egypt.

## Council 4: the varying-income rule (2026-12-01)

Why it was reopened: the independent accuracy run (`simulation/validation/results/REVALIDATION-2.md`) found that a person with three incomes, two of them varying, was planned on 2,000 a month (the sum of each income's slow month) where a counsellor planned on 4,600. Both said she was short; the engine's shortfall was twice the counsellor's. The owner's instruction: "do what is recommended as per council". The lead's position, written first: plan on the usual month and show the lean month as a labelled second version.

| Voice | Position |
|---|---|
| Skeptic | Do not plan on the average: that is the optimism A4 was adopted to prevent, and the counsellor is one person's judgement, not the truth. Use the lowest month of the household total when months are known; otherwise ask one question, "do your slow months usually come at the same time?", and plan on the usual month minus the single biggest drop when they do not |
| Pragmatist | Size the plan and its headline on the usual month; say "covered" only when needs are also covered in the lean month; show the lean month as a second line with the amount to hold back in good months |
| Critic | The same core, stricter: "covered" is judged on needs in the lean month; the shortfall is sized on the usual month; the hold-back line is nonsense for someone already short in a usual month and must be suppressed there |

### Verdict

- **Consensus.** The sum of every income's slow month is the worst case, not the base case: nothing in the data says the slow months coincide, and using it doubled a struggling person's shortfall. A headline must never say "covered" when a normal slow month leaves needs unpaid. Where month-by-month figures exist, the lean month is the lowest month of the household total.
- **Strongest dissent.** The Skeptic: planning a day labourer on her usual month is optimism, and a 48% gap from a counsellor's figure does not prove the engine wrong. Answered in part: the lean month still decides whether the plan may say "covered", and the Skeptic's question about coinciding slow months is adopted for the case with no monthly data.
- **Surprises worth keeping.** The counsellor's 4,600 is the sum of the three typical figures, not an average over good and bad months, so the true answer lies between the two numbers. The engine's must-pay was about 700 lower than the counsellor's, so fixing income alone would overshoot. The seasonal rule (year's average) and the slow-month rule were two answers to one question.
- **Recommendation (decision D39).** Build the plan and size any shortfall on the usual month. Keep the lean month as a second figure: the lowest household month when months are known; otherwise ask whether slow months coincide (yes or not sure: all slow at once; no: one income slow). "Covered" only when needs are also paid in the lean month; otherwise "covered in a usual month; in a slow month you would be short by Y on what you need", with the amount to hold back in good months when the usual month has room for it. No hold-back line for someone already short.

## Council 5: confirming findings B01 to B30 without the owner's testing report (2026-12-01)

The owner was asked to confirm the thirty findings drawn from his brief (`audit/00-findings-from-brief.md`) and replied "use council". Three fresh voices read the findings and their status in the traceability matrix, nothing else.

### Verdict

- **Consensus.** Proceed without the testing report. Stage A rests on the design decisions and their acceptance tests, not on the wording of the findings. "Confirmed" means the code does this, not that the owner hit it or that it matters most to him.
- **Confirmed in code (18):** B02, B03, B04, B05, B07, B08, B09, B11, B14, B15, B16, B18, B23, B25, B26, B27, B28, B30. Narrower than worded: B04 is a minor clarity issue, B18 holds for the "save" intent only, B27 mostly, B28 within bounds (two voices of three counted B28 as confirmed).
- **Partly confirmed (8): rely on the verified part as the matrix states it, not on the finding's wording:** B01 (type, frequency and pay day are asked again; the amount is not), B10, B13, B17, B19, B21, B24, B29.
- **Not reproduced in the audited code (2):** B12 and B22. Kept as tests that hold whether or not they were real: B22 as the invariant "a confirmed fixed bill is never cut unless the plan is a shortfall", B12 as a question rule. One cheap question for the owner, not a gate: which build did you test (the audit read the current code; an older native build may differ).
- **Device-only (2):** B06 (a denied Android permission is silent) and B20 (the native back button). A device run settles both; they do not need the owner's recollection.
- **Strongest dissent (Critic).** Circularity: the findings were derived from the brief and the audit then looked for them, so "confirmed" proves the brief's premises, not that the list is complete. The testing report was the only independent source of what was missed and of the owner's priorities. Treat the list as a floor. The validation findings (document 19 and the two re-runs) are stronger evidence and do not depend on the owner.
- **Recommendation.** O1 is closed as a gate. The report and screenshots stay welcome whenever the owner has them.

