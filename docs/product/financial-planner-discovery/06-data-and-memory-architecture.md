# 06. Data and memory architecture

Status: proposal for owner approval. Nothing here has been applied to the database or to `src/`.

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
2. **`profile_facts`** holds what has no record: household, housing status, whether there is a car, what the household allowance covers, explicit "none" answers, preferences. It also holds one provenance row per record, so every record can say where it came from.
3. **`profile_utterances`** keeps the user's original description. It is the thing that "disappears" today.

Onboarding, the builder, Buddgy and the engine all read `profileSnapshot()` and write through `confirmFacts()`. There is no other path, so nothing can be asked twice or trapped in one screen.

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
| `quote` | text null | The words it came from, at most 280 characters |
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
| `income_sources` | `is_net` (bool null), `stability` (`fixed`, `variable`), `low_month_amount`, `pay_anchor_date`, frequency value `every_2_weeks` distinct from twice a month | Weekly and two-weekly pay need a real date, not days of the month (B02); "it varies" lives on the source, not in a jsonb the Studio overwrites |
| `debts` | `apr`, `rate_type` (`reducing`, `flat`, `none`), `standing` (`legal`, `priority`, `standard`, `relational`), `repayment_agreed` (bool null), `expected_by` (date null), `early_repayment_allowed` (bool null) | No rate exists today, so every tracked debt gets an assumed 25% or 12% |
| `recurring_expenses` | `cadence` (`monthly`, `quarterly`, `annual`), `next_due`, `category_key` (two-level library), `treatment` (`fixed`, `flexneed`, `want`), `set_aside_pocket_id` | Yearly bills need a due date and a place for the set-aside |
| `goals` | `indexed` (bool) | Whether the target grows with inflation |
| `budget_plans` | `engine_version`, `policy_version`, `snapshot_id`, `input_hash`, `scenario`, `trace` (jsonb), `readiness` (jsonb) | A plan must be reproducible and explain itself |
| `expenses` | `category_key` (optional, alongside the existing enum) | Lets a transaction land on a library category later; no change to the 22 ledger values now |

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

A question is generated from the registry: it exists while its fact is missing or past `review_after`, and its condition holds. That single rule replaces `known.ts`, `NOT_CARRIED`, `PROFILE_ANSWERS` and `STABLE_ANSWERS`.

## 6. One write path

`confirmFacts(proposals, decisions, meta)`:

1. Takes proposals from any source: an onboarding tap, a builder answer, a card from free text or voice, a Buddgy tool call, a suggestion from transactions.
2. Matches each to an existing record only on a clear match: the same label, or the user's own "same one". An identical fact does nothing, so running it twice changes nothing. The same kind of thing with a different label is a new record; with no label it is a "same as this one?" card. A guided answer to a question about a known record writes to that record. (The first prototype matched on a coarse natural key and overwrote unrelated records; review R-05, decision D19.)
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
