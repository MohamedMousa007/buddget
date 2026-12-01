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
