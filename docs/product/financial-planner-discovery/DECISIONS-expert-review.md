# Decisions: expert and Egypt market review of the budget builder (2026-12-10)

**Input:** `docs/qa/prelaunch/builder-expert-market-review.md` (branch `claude/builder-expert-review`).
- Profiles P1 to P5.
- Nine ranked places where the engine departs from what a planner would do.
- A list of live price sources.

**Read with:** `docs/qa/prelaunch/builder-oracle.md` and `council-builder-ambiguities.md` (branch `claude/buddget-financial-planning-arch-d0a0d2`).

**Owner direction (2026-12-10):**
- Living-cost lines use live prices for the person's country and area, plus the person's own input (unit price × quantity).
- The same inputs and the same dated snapshot give the same plan, and the plan stores the snapshot id.
- A figure the person typed is never replaced silently.
- Later the same day, the owner set (f) to ship after the first store build and before the full app QA round.

**Method:** the owner's rule that a council decides and a second council validates.
- **Council 1:** Architect (lead), Skeptic, Pragmatist and Critic. Each read the brief and its sources independently.
- **Council 2:** three new validators, each with one lens:
  - arithmetic and invariants;
  - the person reading the plan on a phone, in English or Arabic;
  - edge cases against the principles.
- All subagents ran on Opus.

## Verdicts

| Item | Verdict | When | Detail |
|---|---|---|---|
| (a) Spare money goes to the intent's targets by default; the 24/24/6-month paces become minimums | **AMEND** | **After launch** | (a) below |
| (b) A card with an unknown rate is ranked at the lowest published Egyptian card rate | **AMEND** | **After launch** | (b) below |
| (c) Goals and dated costs rise with inflation by default; imported items are priced in USD | **AMEND**, split | **Part before launch, the rest after** | (c) below |
| (d) A dated plausibility-floor warning on each need line, for the household size | **AMEND** | **After launch, with (f)** | (d) below |
| (e) Varying income: plan on the lean month, a smoothing line, 3 + 3 reserve months | **AMEND**, split | **3 + 3 before launch; the rest after** | (e) below |
| (f) Live regulated tariffs in the market snapshot, refreshed by a bounded cron | **AMEND** (shape) | **After the first store build, before the full QA round** (owner) | (f) below |
| Cross-cutting: the rule change is visible | **ADOPT** | **Before launch** | Last section below |

### (a) Spare money to the intent's targets

For the first build, D48's Accept stays: the person accepts row by row.

After launch:
- Pacing is driven by the surplus. The 24/24/6-month paces become minimums, applied above the D48 cushion.
- The cushion stays at 1 month of needs and payments (2 months for varying income). Council 1 proposed making it "whatever the starter reserve still lacks". Council 2's arithmetic lens overturned that:
  - the starter is money already saved, while the cushion is this month's money kept free;
  - on P2 the swap would have left only 20.83 free.
- Each default line has its own "keep it free instead" control on the line itself.
- "Saves about X interest" appears only when the person gave the rate.
- A default move is never sized from an assumed rate.
- The copy says "your plan, your choice", in English and Arabic.

### (b) Unknown card rate taken from a table

- An assumed rate may only rank an unknown-rate card. It never sizes a payment.
- The table must hold at least 3 primary bank fee sheets, each dated and approved under D32. An aggregator does not count.
- A 0% promotional or retailer-instalment balance on a card is never ranked below an assumed rate.
- A country with no bank fee table keeps council rule 4.
- For launch, council rule 4 and rule 14 stand as they are.

### (c) Inflation by default

**Before launch.** The default applies only when all of these hold:
- the goal is priced in the plan currency;
- the plan currency is the person's own country-pack currency;
- the pack holds an approved inflation range;
- `goal.indexed` is unanswered;
- the goal's start and its deadline are at least **7 whole months** apart.

The goal's start is the record's creation date, or the plan's day when the goal has no record. Measuring from the start stops the default switching off as the deadline approaches. It works as a stamp decided once, without writing anything.

**Lead's substitution, not validated by council 2.** The edge validator asked for a stored stamp per goal, with goals saved before p0.5 staying fixed. That would need a write. The lead used the record's creation date instead.
- The default still cannot switch off as the deadline nears.
- An existing unanswered goal created at least 7 months before its deadline does reprice.
- A saved plan is not changed: reopening it rebuilds it on its stored day and snapshot (`reopen.ts`). The moved goal line is listed as a change, and the new `rules` field (`{ before: 'p0.4', after: 'p0.5' }`) says the rules moved, not the person's inputs. The stored plan stays until the person asks for the new one.
- Builder-only goals (with no record) are counted from the plan's day.

When the default applies:
- The goal is planned as rising with prices at the snapshot base, with the low-to-high range shown.
- Its target is labelled "assumed until you answer".
- The question stays open and non-critical.
- "The price is fixed" turns the default off. "It rises with prices" keeps the target and drops the label.
- The help text asks for today's price, so a typed future price is not raised twice.
- **Where the label shows:** in the line's explanation sheet (on tap). A visible chip on the goal row of the review is a UI change, so it waits for the owner's mockup approval.

Unchanged by the default:
- a USD goal in an EGP plan;
- no inflation snapshot;
- a past deadline;
- 0 pay days (rule 19).

**After launch:**
- Indexing dated known costs. A typed yearly bill is usually already the next bill, so this needs a renewal-date question first.
- "Priced in dollars?" for imported goods and subscriptions.
- Gold-linked goals (shabka) that follow the gold price.

### (d) Plausibility floor

Ships after launch, with (f).
- Floors apply only to tariff-priced lines: electricity, water, gas and entry home internet, from approved primary tables.
- There is never a floor for food, rent or school (K7; review section 5).
- The warning is shown once per line and can be dismissed.
- It never changes the figure or the status.
- It is not shown when the household size is unknown.
- Wording: "Homes of {n} usually pay at least {floor} ({source}, {date}). Your figure stays as you entered it."

### (e) Varying income

**Before launch:** a varying-income reserve is 3 + 3 months (`policy.reserveMonths.variableIncome` goes from 2 to 3). The most a household can reach is 3 + 3 + 1 + 1 = 8, under the cap of 9.

**After launch**, once testers' varying incomes have been measured:
- Lifestyle and goals are planned on the lean month, but only when the lean month is observed or typed. The 80% fallback is never used for this (D3; council rule 2).
- A smoothing line holds usual minus lean in usual months.
- Money on the smoothing line counts toward the reserve balance, so the same swing is not funded twice.

### (f) Live regulated tariffs

Timing was set by the owner: after the first store build.

How prices get in:
- The cron only fetches and stages proposed rows.
- A named person approves each row (D32).
- An approved set cuts a new immutable snapshot (D31).
- Plans store the snapshot id and the tariff-table ids.

How an estimate behaves:
- It is a pure function: `price(table, band(quantity)) × quantity`.
- It fills an empty line or serves as a check. It never replaces a typed bill (S8).
- It is labelled "about {X} ({source}, {date})", and the unit price and quantity open on tap and can be edited.
- A person outside Egypt gets no Egyptian tariff.
- A change of area cuts a new estimate. Nothing is recomputed silently.

Decisions touched: D29 is amended. D9 holds for rent, food, school, tutoring and health.

Order of categories:
- **Wave 1:** fuel, the Cairo metro and entry home internet.
- **Electricity** joins once the primary EgyptERA decision, the band mechanics and the service charge have been read.
- **Water and gas** join once their conflicting tables are reconciled.
- **Microbus and ride-hailing:** never.

### Cross-cutting: the rule change is visible

- `POLICY.version` goes from p0.4 to p0.5, so a saved plan records which rules built it.
- Reopening a saved plan rebuilds it on its stored day and stored snapshot (`reopen.ts`). A line moved by the new rules is listed as a change, and the stored plan stays as it is until the person asks for the new one.
- The label "p0.5" never appears in copy.
- The D35 notice ("Prices updated") is unchanged. A goal target that moves only because months pass is arithmetic, not a snapshot change.

## Votes

| Item | Architect | Skeptic | Pragmatist | Critic | Council 2 |
|---|---|---|---|---|---|
| a | Pre-ticked rows, before launch | After launch; cushion = starter shortfall | Pre-tick before launch, engine after | After launch; keep Accept | Upheld for after launch; the arithmetic lens overturned the cushion swap |
| b | Rank only, before launch | Reject; make the rate a critical question | After launch; needs at least 3 primary sheets | Rank only, never size; after launch | Upheld for after launch |
| c | Adopt before launch | Only beyond 12 months, on the CBE path; after launch | CPI default before launch, USD after | After launch; make the question required | Upheld before launch, amended: 7 whole months, the currency guard, the "assumed" label, a stored stamp (the lead substituted the record date; see (c)) |
| d | After launch | After launch, with (f), tariff lines only | Same | Same | Upheld |
| e | 3+3 before launch, lean basis after | Reject the lean basis; adopt 3+3 | 3+3 before launch | Lean basis only from an observed or typed lean month; after launch | Upheld |
| f | Amend the shape | The cron stages, a person approves | Electricity and fuel in wave 1 | Fuel, metro and internet in wave 1 | Shape upheld; wave 1 as the Critic proposed |

**Strongest dissent not adopted:**
- **(a), Pragmatist:** pre-tick the D48 rows under one "Use this plan" tap before launch. Rejected:
  - one tap would accept every row, and on a phone the rows sit below the fold;
  - a UI change needs its mockup first.
- **(c), Skeptic:** default indexing only beyond 12 months, on the CBE target path rather than the trailing 12.7%. Rejected for now:
  - a goal 7 to 12 months away still loses about 7 to 13% at 12.7%;
  - moving the snapshot base onto the CBE path is a market-data decision (D28, D32), not an engine rule.
- **(c), Critic:** make `goal.indexed` a question that must be answered. Rejected: it would put every plan with an EGP goal into `needs_info`, while the "assumed" label and the open question give the same protection without blocking.

## Oracle effect of the before-launch rules

| Profile | Figure | Before | After | Why |
|---|---|---|---|---|
| P1, P2, P4 | All figures | Unchanged | Unchanged | No varying income. P2 answers "fixed", and its laptop is 6 months away in any case |
| P3 | All figures | Unchanged | Unchanged | Answers "The price is fixed" |
| P3 unanswered (new case) | Wedding target | 300,000 | 344,904.74 (300,000 × (1 + monthly 12.7%)^14), with the low-to-high range | (c): 14 months away, so it rises by default |
| P3 unanswered | Wedding pace | 21,428.58 | 24,636.06 (14 pay days) | (c) |
| P3 unanswered | Free | 7,192.25 | 3,984.77 | (c). Still no D48 proposal, because free is below the cushion |
| P5a and P5b | Reserve months | 5 | 6 | (e) |
| P5a and P5b | Full reserve target | 67,500 | 81,000 | (e): 13,500 × 6 |
| P5a and P5b | Full reserve pace | 2,187.50 | 2,750.00 | (e): (81,000 − 15,000) ÷ 24 |
| P5a and P5b | Free | 11,312.50 | 10,750.00 | (e) |
| P5b | Slow-month text | "5,313 EGP free" | "4,750 EGP free" | (e) |

Other fixtures that moved, all because a goal's price question is unanswered and the goal is at least 7 months away (c):
- **Golden cases, restamped by the port** (the figures that move):
  - `persona:salma:s1:*` and `app:salma:start:*`: s9 pace 6,666.67 → 7,292.09.
  - `persona:nour:s1:*` and `app:nour:start:*`: n6 12,857.15 → 13,785.85 and n7 30,555.56 → 37,103.10; projected dates move later.
  - `app:mohamed:start:*`: Dahab 2,142.86 → 2,297.65.
  - Every other figure in every case is unchanged; the hashes are restamped for policy p0.5.
- **intake.test ACCEPT-A and EST-3:** Mohamed's Dahab is 2,298 a month at start A (the onboarding mockup's 2,143 is the typed price, which "The price is fixed" still gives).
- **round12 (P3 on iOS) and regressions R-15:** these now answer "fixed" (the oracle's own answer, and a case about goals competing for months, not inflation), so their figures stand.

After-launch specifications: `SPEC-expert-review-after-launch.md`.
