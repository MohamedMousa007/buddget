# 06. Data and memory architecture

Status: proposal for owner approval. Nothing here has been applied to the database or to `src/`.

**Updated 2026-12-03 (D41, document 24, section 2):** the planner's source is now the app's own records plus `financialProfile.budgetProfile`, read and written through an adapter. `profile_facts` and `profile_utterances` below are **deferred, not deleted**: they stay as the design to return to if the stage B evidence shows `budgetProfile` is not enough. Wherever this document says `profile_facts` is the home of a fact with no record, read for now: `budgetProfile`. The tour (the app's onboarding) writes the app's records and `financialProfile.onboarding.tour`; it is not a planner concern.

## 1. The problem in one picture

Today the same person's financial life is held in five places that do not agree with each other (audits 01 and 02):

| Where | What it holds | Who reads it |
|---|---|---|
| Domain records (`income_sources`, `payment_methods`, `debts`, `subscriptions`, `recurring_expenses`, `goals`, `savings_accounts`) | Accounts and one salary from onboarding; debts, goals and savings created by the Studio at build time, lossily | Every page, Buddgy tools |
| `profiles` columns (`household`, `monthly_rent`, `lifestyle_tier` and others) | A few Studio answers | `get_profile` |
| `profiles.financial_profile` jsonb | Onboarding goals, priorities, income stability, housing, dependants, `budgetProfile` (an untyped bag of about 60 Studio answers), `learned` | The Studio only; replaced whole on every write, so a stale device can overwrite another device's keys |
| Device-local settings | The Studio draft (7 days), the free text (deleted after a successful read) | That device |
| `buddgy_memories` | Up to 40 free-text sentences | Chat context (5 at a time) |

Consequences already observed: salary type, frequency and payday are asked again; goals chosen in onboarding never become goals; a debt's interest rate is lost; a corrected income is not stored; Buddgy cannot read most of what the builder learned; nothing records where a number came from or when it was confirmed.

## 2. Target: one profile, three parts

```
                +-----------------------------+
 typed, voice,  |  profile_utterances         |  the user's own words, kept
 tapped answer  +--------------+--------------+
                               | extraction proposes, user confirms
                +--------------v--------------+
                |  confirmFacts()             |  the one write path
                +------+---------------+------+
                       |               |
        +--------------v---+     +-----v---------------------+
        | domain records   |     | profile_facts             |
        | (canonical)      |<----+ facts with no record home |
        | income, accounts,|     | + provenance of records   |
        | debts, bills,    |     +---------------------------+
        | subs, goals,     |
        | savings, circles |
        +--------+---------+
                 |
        +--------v---------+      +-------------------+
        | profileSnapshot()|----->| planning engine   |
        +--------+---------+      +---------+---------+
                 |                          |
        +--------v---------+      +---------v---------+
        | Buddgy digest    |      | plan (accepted    |
        | and tools        |      | snapshot + trace) |
        +------------------+      +-------------------+
```

1. **Domain records stay canonical.** A debt is a row in `debts`, not an answer. They gain the few fields the audit found missing (section 4).
2. **`profile_facts`** (deferred by D41; `budgetProfile` serves in its place) holds what has no record: household, housing status, whether there is a car, what the household allowance covers, explicit "none" answers, preferences. It also holds one provenance row per record, so every record can say where it came from.
3. **`profile_utterances`** keeps the user's original description. It is the thing that "disappears" today.

The profile holds only the **personal** level of information (D22): the person's own amounts, bills, debts and rates. The **global** level (exchange rates, gold, the inflation range, tariffs) lives in the immutable snapshot (document 09), and the **shared** level (a typical range for a household like theirs) lives in a verified, dated range table; neither is copied into the profile, and neither ever overwrites a personal figure.

The tour, the builder, Buddgy and the engine all read `profileSnapshot()` and write through `confirmFacts()`. There is no other path, so nothing can be asked twice or trapped in one screen.

## 3. New tables

### `profile_facts`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `user_id` | uuid, fk `auth.users` | RLS: `(select auth.uid()) = user_id` |
| `subject_type` | text | `profile`, or the record kind: `income_source`, `payment_method`, `debt`, `subscription`, `recurring_expense`, `goal`, `savings_account`, `savings_circle` |
| `subject_id` | uuid null | The record the row describes; null for `profile` |
| `key` | text | Registry key, for example `household.partner.earns`; `*` for the provenance of a whole record; a field name for one field of a record |
| `value` | jsonb null | Typed by the registry; null on provenance rows |
| `unit` | text null | Currency code, or `g` with purity for gold |
| `status` | text | `estimate`, `stated`, `confirmed`, `observed`, `rejected` |
| `source` | text | `typed`, `voice`, `answer`, `linked`, `transaction`, `estimate`, `legacy` |
| `quote` | text null | The words it came from, at most 280 characters. The latest source wins, but the first words the user said about the record are kept beside it (the prototype's `prov.firstQuote`; provenance is per record, and per-field provenance is a stage-B schema change) |
| `utterance_id` | uuid null, fk | |
| `estimate_ref` | text null | The market value or calculator behind an estimate |
| `captured_at`, `confirmed_at` | timestamptz | |
| `review_after` | date null | When to ask "still true?" |
| `valid_until` | date null | For a temporary circumstance |
| `superseded_by` | uuid null | History chain; the old row stays |
| `updated_at`, `deleted_at` | timestamptz | Same tombstone rules as other synced tables |

Indexes: `(user_id, subject_type, subject_id)`; unique `(user_id, subject_type, coalesce(subject_id, zero uuid), key)` where `superseded_by is null and deleted_at is null`; partial `(user_id, review_after)` where `review_after is not null and superseded_by is null`. Expected size: tens of rows per user, a few hundred with history.

Status meanings:

| Status | Meaning | Counts toward |
|---|---|---|
| `estimate` | The app's figure from a calculator or table, accepted "for now" | Estimated money |
| `stated` | The user gave an approximate or implied figure ("about 40,000"), or it was carried from before this design (`legacy`) | Stated money |
| `confirmed` | The user saw an explicit figure written back and accepted it. It means "the user said so", not "true" | Confirmed money |
| `observed` | Matched to real transactions for at least three cycles | Observed money |
| `rejected` | The user said this is wrong; kept so it is not proposed again | Nothing |

### `profile_utterances`

| Column | Type | Notes |
|---|---|---|
| `id`, `user_id` | uuid | RLS as above |
| `mode` | text | `typed` or `voice` |
| `lang` | text | As detected |
| `text` | text | The typed text or the transcript the user saw; at most 2,000 characters |
| `extraction` | jsonb | The candidates exactly as the model returned them, with model and prompt version |
| `consent_ai_at` | timestamptz | When the user agreed to send this to the AI provider |
| `created_at`, `deleted_at` | timestamptz | Audio is never stored |

### `savings_circles` (gam'eya)

`id`, `user_id`, `name`, `contribution_amount`, `currency`, `cadence`, `starts_on`, `ends_on`, `payout_amount`, `payout_on`, `payout_for_type`, `payout_for_id`, `status`, timestamps. Today there is nowhere to record one; it would otherwise be a bill with no payout.

All three tables: RLS on, nothing for `anon`, grants to `authenticated` through policies only, added to `sync_pull` so one round trip still returns everything that changed.

## 4. Fields the records need

| Record | New field | Why |
|---|---|---|
| `income_sources` | `is_net` (bool null), `stability` (`fixed`, `variable`, `seasonal`), `low_month_amount`, `month_amounts` (twelve amounts, for income that differs by month), `pay_window_start` and `pay_window_end` (a pay day that falls in a window), `pay_anchor_date`, frequency value `every_2_weeks` distinct from twice a month | A seasonal income is planned on the year's average month and its low months are named on the review (K8). Weekly and two-weekly pay need a real date, not days of the month (B02); "it varies" lives on the source, not in a jsonb the Studio overwrites; seasonal income and a window of pay days cannot be held by one amount and one day (B11) |
| `debts` | `apr`, `rate_type` (`reducing`, `flat`, `none`), `term_months` (for a flat rate), `cadence` including `once` with `due_on` for a one-off payment, `standing` (`legal`, `priority`, `standard`, `relational`), `repayment_agreed` (bool null), `expected_by` (date null), `early_repayment_allowed` (bool null), `credit_limit` and an opening balance entered at setup for a card | No rate exists today, so every tracked debt gets an assumed 25% or 12%; a flat rate needs its term to be converted from the quoted rate (B4); a one-off payment keeps its standing (B3); a card's balance and limit are held from setup (B11) |
| `savings_accounts` | `locked_until` (date null), `maturity_date` | A saving that cannot be reached before a date is not reserve until then (B8, B11) |
| Preferences (`profile_facts`, `prefs.*`) | `own_saving_rate`, `debt_rank[]`, `trims[]` (accepted or declined named trims) | The rate a debt is compared with (D27); the user's own ranking when money is short (D26); trims the user accepted (D24) |
| `recurring_expenses` | `cadence` (`monthly`, `quarterly`, `annual`), `schedule_assumed` (true when no schedule was in the user's words and the cost was taken as each month for the user to correct, K5), `next_due`, `category_key` (two-level library), `treatment` (`fixed`, `flexneed`, `want`), `set_aside_pocket_id` | Yearly bills need a due date and a place for the set-aside |
| `goals` | `indexed` (bool) | Whether the target grows with inflation |
| `budget_plans` | `engine_version`, `policy_version`, `snapshot_id` (an immutable snapshot, D31), `input_hash` (independent of the order of answered-question ids, B12), `scenario`, `trace` (jsonb), `readiness` (jsonb) | A plan must be reproducible and explain itself, and is never recalculated silently |
| `expenses` | `category_key` (optional, alongside the existing enum) | Lets a transaction land on a library category later; no change to the 22 ledger values now |
| Cards (the card record or `payment_methods`, whichever holds it) | `statement_day`, `due_day`, `pays_in_full` (`yes`, `no`, `not_sure`), `payment` (what a carrier pays each month), `account_id` (the account the payment leaves), with the existing balance, limit and rate | A card is a way to pay as well as a balance owed (D40); the plan needs the due day and how it is paid, and `not_sure` keeps a critical question open |
| Spending lines (`recurring_expenses`) | `paid_by` (a card id, null for cash or an account) | A cost paid by card is spending in its month but not cash on its own day (D40); removing the card clears it with a warning |
| Known costs (`recurring_expenses` with `cadence` `annual`) | `payments` (rows of `due_on` and `amount`, for several dated payments of one cost) | The year is the sum of the payments, each set aside for by its own date |
| Accounts | `overdraft_limit`, `overdraft_apr`; a balance may be negative down to the limit | Cash runs short only below minus the limit; the overdrawn amount is owed |
| Goals | `price` (the full price, beside `target`, the amount to save) | A goal from words asks whether the figure is the full price or the saving |
| Any record | `aliases` (other wordings of the same thing; the person's own label is never replaced) | An update keeps the person's name and still lets a saved answer find the record |
| Provenance | `date_assumed` (true when the date was not in the person's words) | An assumed date is asked, not trusted |
| Profile | `not_applied` (answers that matched no open question, with their figures) | Kept and tried first next time, never dropped |
| Profile | `country` (residence) and `plan_currency`, separate | Country decides which local values are used; currency decides the units (D38) |

Gold is already supported on debts (`XAU` with karat) and savings. The change is that grams and purity are kept beside every converted value and never replaced by it.

## 5. The fact registry (code, not a table)

One typed entry per fact the system can hold: `key`, value type, domain, when it applies, whether planning needs it, how long it is trusted, the question that asks it, and what the engine does with it. The full inventory is document 04; the registry is its machine form. Examples:

| Key | Type | Applies when | Trusted for | Asked by |
|---|---|---|---|---|
| `housing.status` | `rent`, `own_paid`, `own_paying`, `family`, `employer` | Always | 24 months | `housing.status`, then `housing.paid` if the user said only "own" |
| `household.partner.earns` | bool | More than one adult | 12 months | `household.partner` |
| `household.allowanceCovers` | list | An allowance line exists | 12 months | `allowance.covers` |
| `car.owned` | bool | Always | 24 months | `car.owned` |
| `answered.debts` | `none` | No debt record | 6 months | `debts.any` |
| `prefs.debtStrategy` | `avalanche`, `snowball` | Two or more debts | Per plan | Review screen |
| `prefs.debt_rank` | ordered list of debt ids | Money is short and there are two or more debts | Per plan | The ranking screen (D26) |

A question is generated from the registry: it exists while its fact is missing or past `review_after`, and its condition holds. That single rule replaces `known.ts`, `NOT_CARRIED`, `PROFILE_ANSWERS` and `STABLE_ANSWERS`.

## 6. One write path

`confirmFacts(proposals, decisions, meta)`:

1. Takes proposals from any source: a tour record, a builder answer, a card from free text or voice, a Buddgy tool call, a suggestion from transactions.
2. Looks for anything already held that could be the same thing: the same kind, and either labels at least 80% alike or amounts within 10% (D23, K4; both are product choices in the policy file). An identical fact does nothing, so running it twice changes nothing. Any possible match produces a **"same as this one?" card** with the candidates and "a different one"; nothing is written until the user decides, and the user's own "same one" updates that record. No possible match is a new record. A guided answer to a question about a known record writes to that record. (The first prototype matched on a coarse natural key and overwrote unrelated records, review R-05; the next matched only on an exact label, decision D19, and the validation showed a wage entered at setup and mentioned again under another label was counted twice, document 19 section 5 item 1. D23 replaces both.) Duplicate-free writing is part of stage A and is stage B's exit gate over real records.
3. Writes the record and its provenance row together, sets `status`, `source`, `quote`, `utterance_id`, `confirmed_at`, `review_after`.
4. Supersedes the old fact row instead of overwriting it.
5. Returns the new profile; the engine re-runs.

The prototype of steps 1 to 4 is `simulation/intake/resolve.js` (`resolve`, `apply`, `answer`); a typed sentence and a tapped answer end in identical records there.

Sync: facts are rows, merged last-write-wins per row like every other synced table. This removes the whole-jsonb overwrite of `financial_profile`.

## 7. Buddgy's memory

| Kind of memory | Where | Rule |
|---|---|---|
| Financial facts | Records and `profile_facts` | Structured, sourced, correctable, never free text |
| Circumstances that will end | `profile_facts` with `valid_until` | Dropped from planning after the date, kept in history |
| Preferences about the plan | `profile_facts` under `prefs.*` | Per plan unless the user says "always" |
| How the user likes to be spoken to, names, small personal notes | `buddgy_memories` (unchanged) | Free text, capped, user can view and delete |

Chat context gets a **profile digest**: a compact text built by code from confirmed facts (each with its id), not a model summary. Tools: `get_profile_checklist` (what is known, estimated, missing), `get_plan` (lines with their trace), `propose_facts` (a batch card through the existing propose-then-apply pattern), `run_scenario`. So a user never explains their finances twice, and Buddgy never states a remembered number it cannot point to.

Staleness: a fact past `review_after` is still used but flagged; it raises a "still true?" card at the next natural moment (opening the plan, a month close), one card for several facts, never a quiz.

## 8. Privacy and control

- Every row is user-scoped by RLS. No query, tool or prompt ever includes another user's facts.
- The user can see everything Buddgy knows (the checklist and the fact list), correct any item, and delete any fact or utterance. Account deletion removes all three new tables with the rest.
- Sending free text or voice to the AI provider needs its own consent (`consent_ai_at`), separate from memory and from product learning (document 10, research 04).
- Only the fields an extraction needs are sent: the utterance and the user's planning currency and country. No names of accounts, no balances.
- Product learning uses event counts (which questions are skipped, which cards are edited), not content, unless the user opted in.

## 9. Moving from today

| Today | Becomes |
|---|---|
| `financial_profile.housing`, `dependents`, `supportsOthers`, `hasCar`, `incomeStability`, `priorities` | `profile_facts` rows, `status = stated`, `source = legacy`, `review_after` = today (so they are confirmed once, on one card) |
| `budgetProfile` bag | Mapped key by key to facts or record fields where a mapping exists; unmapped per-plan choices are dropped (they should never have carried over: audit 02 E-8) |
| `profiles.household`, `monthly_rent`, `lifestyle_tier` and similar | Facts; a rent becomes a `recurring_expenses` row if none exists |
| Onboarding `goals` | Kept as the user's stated reasons (`prefs.reasons`); no longer a substitute for goal records |
| Existing records | One provenance row each, `status = stated`, `source = legacy` |
| `buddgy_memories` with `source = budget` | Reviewed by a one-time script: those that restate a fact are replaced by the fact; the rest stay |

The migration is additive and reversible: new tables and nullable columns first, a backfill, both paths running under a flag, then the old keys stop being written. No column is dropped in the first release.

## 10. Load

Small rows, bounded per user, read in one RPC (`profile_snapshot()`) and included in the existing delta sync. No per-row loops, no new hot query on a growing table. The engine runs on the device, as engine v2 does.
