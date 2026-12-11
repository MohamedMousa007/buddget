# Spec: expert-review rules deferred past the first store build

Decided in `DECISIONS-expert-review.md`. Nothing here is built yet. Each item lists:
- what to build;
- the rules it must hold;
- the tests that close it.

Shared rules for every item:
- The engine stays pure.
- The same inputs plus the same snapshot give the same plan.
- Every change bumps `POLICY.version`.
- Copy comes in English and Arabic.
- The word "loan" (قرض) is never used.

## (f) Regulated tariffs in the market snapshot (next: after the first store build, before the full QA round)

**Data**
- Migration (number taken at build time, the highest across origin branches + 1): table `market_tariffs`.
- Columns:
  - `id` uuid pk
  - `country` char(2)
  - `category`: one of `fuel`, `metro`, `internet`, `electricity`, `water`, `gas`
  - `table_id` text: a stable name, for example `EG.fuel.2026-03-10`
  - `bands` jsonb: `[{ upTo, price }]`, or a flat `{ price }`
  - `unit` text
  - `currency` char(3)
  - `source_url` text
  - `source_date` date
  - `status`: one of `proposed`, `approved`, `retired`
  - `approved_by` uuid
  - `approved_at` timestamptz
  - `created_at` timestamptz
- Constraints and grants:
  - Unique (`country`, `category`, `table_id`).
  - Partial index on (`country`, `category`) `where status = 'approved'`.
  - RLS on. `authenticated` gets select of approved rows only. `anon` gets nothing (0316). Writes go through `service_role` only.

**Refresh job**
- The cron only fetches and stages rows as `proposed`.
- Hard time budget: 20 s and at most 50 rows per run.
- One set-based insert, with `on conflict do nothing`.
- A run that finds nothing new writes nothing.
- It never approves anything. Approval stays with a person (D32), in the admin portal.

**Snapshot**
- Approving a set cuts a new immutable snapshot (D31).
- `snap.tariffs` = `{ [category]: { tableId, bands, unit, cur, src, asOf } }`.
- `marketFor` passes tariffs only for the person's own country. Today it returns `tariffs: null`.

**Engine**
- `estimateLine(tariff, quantity)` = sum over bands of the quantity in each band × that band's price. A pure function.
- The plan stores `snapshot.id` plus the `tableId` of every tariff it used.
- An estimate fills only an empty line, as `prov: 'estimate'`, with `{ source, date, quantity, unitPrice }`.
- A typed bill always wins. The estimate is then shown only as a check.
- Changes to a saved plan go through `reopen.ts` and the D35 notice. Nothing is recomputed silently.

**Order of rollout**
- Wave 1:
  - fuel: litres, or km ÷ 100 × l/100 km;
  - Cairo metro: trips × the fare by number of stations;
  - entry home internet: the person picks a plan, priced with VAT.
- Electricity: only after the primary EgyptERA decision, the band mechanics and the service charge have been read.
- Water and gas: after their tables are reconciled.
- Never: microbus and ride-hailing.

**Tests**
- A band function test for each category.
- Determinism: the same snapshot gives the same lines.
- A typed bill is never replaced.
- A person outside Egypt gets no tariff.
- A `proposed` row is never used.
- A cron dry run stays within its time budget.
- `EXPLAIN` on the approved-row read uses the partial index.

## (d) Plausibility floor (with f)

- Applies only to tariff-priced need lines.
- The floor is the tariff estimate at a labelled minimum quantity for the household size.
- Shown once per line. A dismissal is stored as a planner answer.
- It never changes the figure or the status, and it is not shown when the household size is unknown.
- Copy, EN: "Homes of {n} usually pay at least {floor} ({source}, {date}). Your figure stays as you entered it."
- Copy, AR: "عادةً تدفع الأسر المكوّنة من {n} أفراد {floor} على الأقل ({source}، {date}). يبقى رقمك كما أدخلته."
- Tests:
  - below the floor: shown;
  - at or above the floor: not shown;
  - dismissed: not shown again;
  - status and figure unchanged.

## (a) Surplus-driven pacing and default rows

- This needs a mockup approved by the owner before it is built (UI change).
- After the ladder, the starter, the costly-debt minimum and the full-reserve minimum have been met, everything left above the D48 cushion fills the intent's targets in order, each up to its cap.
- Each filled row becomes a plan line by default, with its own "keep it free instead" control on the line. Undoing a row puts its money back into free.
- Paces become minimums: 24 months for costly debt, 24 for the reserve, 6 for the starter.
- The cushion stays at 1 month of needs and payments, or 2 for a varying income.
- A default move is never sized from an assumed rate. An unknown-rate debt keeps rule 4.
- "Saves about X interest" appears only when the person gave the rate.
- Wording, EN: "Your plan, your choice."
- Tests:
  - the oracle is re-derived once for P1, P2 and P5. P1: Card A gets 2,900 by default, and Card B shows its rate question;
  - funded + free = income;
  - undoing a row restores free;
  - varying income keeps the 2-month cushion.

## (b) Card-rate table, used for ranking only

- The pack gets `cardRates`: at least 3 primary bank fee sheets, each with `{ bank, monthly, effectiveApr, source, date }`, all approved.
- An unknown-rate card ranks at the lowest effective rate in the table, labelled "assumed from {bank sheet, date}; add yours".
- It never gets an amount (rule 4 stands for sizing).
- If the person says a card balance is a 0% plan, that card is never ranked above a known-rate card.
- A country with no table keeps today's order (rule 17).
- Tests:
  - P1: `proposedOrder` becomes pm.b before pm.a only when the table's lowest rate is above 36%;
  - Card B's row stays at 0;
  - a 0% card is not ranked above a known-rate card;
  - Saudi Arabia: order unchanged.

## (c) Remaining inflation and FX items

- **Dated known costs:**
  - Ask once: "Is {amount} the next bill, or what you paid last time?"
  - "Last time" indexes the amount to its due date at the snapshot base.
  - "The next bill" stays as typed.
  - Unanswered stays as typed.
- **Priced in dollars:** goals and subscriptions get a "priced in dollars?" choice. The amount is held in USD and converted at the snapshot rate, with `sensitivity.fxDown` shown beside it.
- **Gold-linked goals:** a goal held in grams follows the held 21-karat price, not CPI.
- **Re-plan:** a quarterly re-plan prompt while the snapshot's CPI base is above 10%.
- Tests: one each, plus determinism.

## (e) Lean-month basis and the smoothing line

- Only when the lean month is observed in transactions or typed by the person. The 80% fallback keeps D39.
- Lifestyle and goals are planned on the lean month.
- A smoothing line holds usual minus lean in usual months.
- Money on the smoothing line counts toward the reserve balance, so the same swing is not funded twice.
- Wait for the testers' measured varying incomes before building.
- Tests:
  - P5a: the lean basis gives 2,750 free in the slow month and a smoothing line of 8,000;
  - P5b (fallback): unchanged;
  - reserve plus smoothing never exceeds the target.
