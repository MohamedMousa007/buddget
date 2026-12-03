# SMS queue audit (2026-12-02)

Read-only on live (project `tzioppxwsljhlglyducm`): grouped counts and ids only. A handful of message bodies were read where a count could not explain a failure; none is reproduced here. Rows are cited by the first 8 characters of their id, as in `docs/launch/S1-sms-audit.md`. Nothing on the live database was changed.

## 1. Backlog

- `sms_parse_log`: 1,226 rows, 16 Jun to 1 Dec. Confirmed 959 (AI 482, fully curated 269, template 164, curated DB 44), rejected 238, tapped 9, undone 6, notified 6, paired 3, logged 2, failed 2, add_failed 1.
- **Held** (`awaiting_confirmation`, what the user's review sheet shows): 10.
  - `sender_mismatch` 5: 4 bank transfers in, 1 income; senders Al Rajhi (3), ADIB Egypt (1), Banque Misr (1); 25 Nov to 1 Dec.
  - `currency_provisional` 2 (Jul, Aug); the transaction exists.
  - `debt_unassigned` 1 (card payment, 15 Nov).
  - `unverified_reading` 1 (1 Dec).
  - `insert_failed` 1 (Sep): a purchase that was never booked.
  - 3 of the 10 are older than the 30-day review window (`PENDING_LOOKBACK_DAYS`), so the user no longer sees them but they stay held.
- **Admin "Needs attention"** (`queue=errors`): 11. That is the 2 failed + 1 add_failed + 8 logged/notified rows older than 2 minutes, which are the held rows above.
- **Learning**:
  - Last 30 days: 22 AI-parsed messages on 10 shapes failed to learn.
  - 4 of those shapes used all three attempts (16 AI messages). They are now skipped on every new message (`skipped_cooldown`), so they stay on the paid AI tier for good.
  - Older history: 210 `gate_capture_unsound` (datetime), 45 `no_json`, 32 `skipped_no_key` and about 60 `regex_no_match` rows. All are from before the masked-view learner and none happened in the last 14 days.
- **Templates**: 81 in total: 13 curated DB, 63 template, 2 quarantined, 3 retired.
  - Shadow agreements: 0 on every template.
  - **3 templates meet the promotion rule today and are not promoted.**
  - `last_matched_at` is empty on every template.
- **Correction signals**: 45 pending since 18 Nov; the last verdict was on 20 Nov. 37 of them are an account set on a transaction that had none.
- **Duplicates, direction, pairing**:
  - No body was booked twice.
  - No `leg_direction` contradicts its kind.
  - 5 money-in rows own an expense (3 transfers in, 2 refunds, 10 Aug to 21 Oct; none since).
  - 1 own-transfer candidate is unpaired.
- **Purged without learning**:
  - Rejected bodies are blanked after 7 days by design, so false rejects can only be seen in `masked_body`.
  - 17 parsed rows (curated DB, one user, 1 to 21 Nov, no device id) have neither raw text nor a harvest. No purge path explains them (see section 6).

## 2. Root causes, ranked by messages explained

| # | Cause | Evidence | Code | Fix in this PR |
|---|---|---|---|---|
| 1 | The learner tells the model to write masked accounts as `[\d*\-]+`, which cannot match masks written in X letters (`XXX123`, `123XXX45XXX67`, `xxx1234`). Every regex for that family fails its own sample. | IPN in/out and ATM shapes (`78be468e`, `9f6e8b77`, `628ed4be`, `732a4e61`) and the Arabic transfer shape (`097c84c6`): `regex_loose#1..3` | `src/lib/sms/aiParserPrompt.ts` `MASKED_ACCOUNT_CLASS` | Class is now `[\dXx*\-]+`, and the prompt names X masks. |
| 1b | The model sees a masked view where the name masker also catches ordinary words ("Outward Internal", an Arabic word after من, "Country:Egypt") and swallowed a line break. The prompt says to keep literals, so the regex contains stand-in words that are not in the real message. | Saudi internal-transfer and remittance shapes (`8516a24d`, `ba9ad010`); the Arabic transfer shape (also cause 1) | `src/lib/sms/maskForModel.ts`; call site `src/app/api/sms/parse/route.ts` `generateMatchingRegex` | Stand-in words left in a learned regex become `\S+` (`generaliseStandIns`), and name slots keep their original line breaks. The shared `maskNames` (corpus, leak scan) is unchanged. |
| 1c | Exhausted shapes never retry: at `#3` a shape is skipped for every user, forever. | 4 shapes, 12 log rows hold the deciding status | `src/lib/sms/learnRetry.ts` (by design) | Data action A. |
| 2 | The correction trigger records "no account → account" as an objective edit. These queue metered adjudicator calls that can only end as `user_preference`. | 37 of 40 pending `payment_method` signals have `old_value` NULL; all 13 adjudicated so far were `user_preference` | `record_sms_template_signal()` | Migration `0377` (written, not applied) records only X → Y account changes. Data action B clears the 37. |
| 3 | The credit sender guard knows only the ~11 banks with a code pattern. Any credit from another bank's sender (Al Rajhi, ADIB, Banque Misr) is held as `sender_mismatch`. The held group is "locked" (confirm one at a time) and skips learning (`skipped_held`). A code pattern for one bank matching another bank's wording (an SNB pattern on an Al Rajhi message) is held too. | 5 held now (`59603496`, `18c136d0`, `de4afef5`, `5da12c5a`, `6b3a8037`) | `src/lib/sms/ingestGuards.ts` `checkCreditSender` | Also accepts a sender that equals, in full, a bank (any catalogue name or alias) or a wallet or prepaid card (its own name only). Containment never counts (`AlRajhiBank-Gift` is still held). Every distinct live sender was run through it: only `ADIB EGYPT`, `AlRajhiBank` and `Banque Misr` change from held to accepted. Telecom and retail senders stay held, including `Vodafone` and `Etisalat`, whose names are aliases of their wallets. AI-read credits from a sender new to the user still wait one tap (`aiCreditHeld`, unchanged). |
| 4 | Promotion is only checked when a template is learned or merged. A template that becomes eligible by ageing past `min_age_days` is never checked again. | `check_sms_promotion_eligibility()` returns `938ac94f` (CIB purchase, 10 matches, 2 users, 0 failures), `7cf74ea7` (fee, 1 match, 2 users) and `63c19276` (card payment, 2 matches) | `src/lib/sms/promotionChecker.ts` | `checkAndAutoPromote(null, …)` sweeps every sender once a day from `/api/cron/sms-harvest`, with the same replay gate. See data action C before merging. |
| 5 | Held rows past the 30-day review window drop out of the user's sheet but nothing clears them. Failed rows whose retry succeeded stay in the admin queue. | `0304039f`, `1d8a9006` (currency, Jul/Aug), `aa5ece0a` (insert_failed, Sep, body gone); `f2203364`, `8e89d8a8` (timed_out; each has a successful sibling) | `src/hooks/useSmsConfirmations.ts`, `sms_retention()` | Data actions D and E. The failed rows are deleted by retention at 35 days. |
| 6 | The balance-only pre-filter does not read `جم` as money, so a debit printed in `جم` that ends with an available-balance line is rejected as not a transaction. | 3 rejects: `69eb9a47`, `51fc437b` (Crédit Agricole, 1 Dec) and 1 in July | `src/lib/sms/patterns/preFilter.ts` `hasNonBalanceAmount` | `جم` counts as a currency word after an amount. A balance alone is still rejected. |
| 7 | The AI grounding check reads numbers only when they start with a digit, so an amount printed as "USD .NN" is not found and a correct reading is held as `unverified_reading`. | `3cc325a1` | `src/lib/sms/ingestGuards.ts` `aiReadingGrounded` | Dot-led numbers are read as an extra reading, alongside the old one: "LE.250" still reads 250, and the cents of a larger number are never read on their own. |
| 8 | Adjudication runs on 2% of parse requests (about once every three days at today's volume). The RPC also lists the template-less signals as a NULL group, which took one of the two slots every run. | Last verdict 20 Nov | `src/lib/sms/runAdjudication.ts` | The NULL group is skipped. After cause 2, inflow drops to a few signals a week. |
| 9 | `increment_sms_template_match_count` never stamps `last_matched_at`. | Empty on all 81 templates | function since 0054 | Migration `0377`. |

Also changed: a failed learning attempt (`regex_no_match`) stores the regex it tried again, with every digit replaced by `#`. Staff without a financial grant can read `learn_status`, and a model can write a card tail or date into a regex.

The stand-in fix lets these shapes learn; it does not guarantee a good template. A regex learned this way expects the same number of name words, so a sender whose names vary in length may learn more than one template.

## 3. Data actions for the owner

Nothing below was run. Each step has a preview, a count, an undo and a recommendation. Run the preview first and check its count.

### A. Let the 4 exhausted shapes learn again (12 rows), after this PR is deployed
*3 Dec: the Banque Misr, IPN and ATM shapes among them now have curated patterns (section 7), so this reset matters only for shapes still on the AI tier.*
Recommended: yes. Without it, causes 1 and 1b stay unfixed for these shapes.

Preview (expect 12):
```sql
with last as (
  select distinct on (shape_key) shape_key, learn_status from sms_parse_log
  where shape_key is not null and learn_status is not null and learn_status not in ('pending','quota_denied') and learn_status not like 'skipped_%'
  order by shape_key, created_at desc)
select l.id, l.shape_key, l.learn_status from sms_parse_log l join last using (shape_key)
where last.learn_status ~ '^(regex_loose#3|gate_rejected#2|transient#3|bad_datetime#2)\|' and l.learn_status ~ '^[a-z_]+#\d+\|';
```
Apply in two statements: the first records old and new status in `sms_repair_audit` (expect 12 rows inserted), the second applies the recorded new status (only the attempt counter goes back to 0). Both were checked with `EXPLAIN` on live: index scans on `sms_parse_log_shape_key`, the audit key and the primary key.
```sql
begin;
with last as (
  select distinct on (shape_key) shape_key, learn_status from sms_parse_log
  where shape_key is not null and learn_status is not null and learn_status not in ('pending','quota_denied') and learn_status not like 'skipped_%'
  order by shape_key, created_at desc),
rows as (select l.id, l.user_id, l.learn_status from sms_parse_log l join last using (shape_key)
  where last.learn_status ~ '^(regex_loose#3|gate_rejected#2|transient#3|bad_datetime#2)\|' and l.learn_status ~ '^[a-z_]+#\d+\|')
insert into sms_repair_audit (batch, repair_type, user_id, sms_log_id, table_name, row_id, action, old_values, new_values)
select 'sms-audit-2026-12-02', 'learn_retry_reset', user_id, id, 'sms_parse_log', id, 'update',
       jsonb_build_object('learn_status', learn_status), jsonb_build_object('learn_status', regexp_replace(learn_status, '#\d+\|', '#0|'))
from rows;
update sms_parse_log l set learn_status = a.new_values->>'learn_status' from sms_repair_audit a
where a.batch = 'sms-audit-2026-12-02' and a.repair_type = 'learn_retry_reset' and a.reverted_at is null and a.row_id = l.id;
commit;
```
Undo: `update sms_parse_log l set learn_status = a.old_values->>'learn_status' from sms_repair_audit a where a.batch = 'sms-audit-2026-12-02' and a.repair_type = 'learn_retry_reset' and a.row_id = l.id;` then `update sms_repair_audit set reverted_at = now() where batch = 'sms-audit-2026-12-02';`

### B. Close the 37 account-assignment signals, after migration 0377 is applied
Recommended: yes. They are not corrections, and adjudicating them costs AI calls.

Preview (expect 37): `select id, template_id is null no_template, created_at from sms_template_signals where verdict is null and signal_kind = 'objective_edit' and field = 'payment_method' and old_value is null;`

Apply (same columns the adjudicator writes): `update sms_template_signals set verdict = 'user_preference', adjudicated_at = now() where verdict is null and signal_kind = 'objective_edit' and field = 'payment_method' and old_value is null;`

Undo: keep the preview ids, then `update sms_template_signals set verdict = null, adjudicated_at = null where id in (…);`

### C. Promotion: set the rule before merging this PR
The daily sweep promotes everything `check_sms_promotion_eligibility()` returns. With today's config (`min_match_count = 1`), the first run promotes all 3 templates: `938ac94f` (10 matches), `63c19276` (2 matches) and `7cf74ea7` (1 match).

Recommended:
1. Raise the floor: `update sms_promotion_config set min_match_count = 3 where id = 1;` (undo: set it back to 1). Then only `938ac94f` qualifies.
2. Then either let the cron promote it, or press run in the admin Auto-promotion panel.
3. Preview at any time: `select * from check_sms_promotion_eligibility();`.

Single-user templates are candidates for staff approval only (council rule, 2026-11-14):
- `f365f73e`: 21 matches, 0 failures, since July.
- `0f2812df`: 9 matches.
- `6886dd33` and `db45aba5`: 7 matches each.

Known gap, not fixed here: the eligibility failure-rate subquery joins `sms_parse_log.sender = template.sender`. Templates keyed `BODY-…` or `HOTLINE-…` never match a log sender, so their failure rate always reads 0.

### D. Clear the 3 holds the user can no longer see
- `0304039f` and `1d8a9006` (`currency_provisional`, Jul and Aug; the transaction exists in the guessed currency). Recommended: accept the guess.
  - Apply: `update sms_parse_log set awaiting_confirmation = false where awaiting_confirmation and failure_code = 'currency_provisional' and created_at < now() - interval '30 days';` (expect 2).
  - Undo: set it back to true for those 2 ids.
- `aa5ece0a` (`insert_failed`, a purchase from 13 Sep that was never booked; the body is gone). Owner's call.
  - Ask the user to add it by hand, then `update sms_parse_log set awaiting_confirmation = false where id::text like 'aa5ece0a%';`.

### E. Leave the 2 superseded failures
`f2203364` and `8e89d8a8` each have a retry that parsed. Retention deletes failed, unlinked rows at 35 days (20 and 31 Dec). No action needed.

### F. Held now: users confirm in the app
- The 5 `sender_mismatch` credits and `3cc325a1` are still in their users' review sheets. Confirming books them.
- The oldest (`6b3a8037`, 25 Nov) drops out of the sheet on 25 Dec, so confirm before then.
- Once this PR is deployed, new messages like these book (or, for an AI read from a sender new to the user, wait one tap).
- Nothing to re-parse: AI booked every message that failed to learn, and the 2 Crédit Agricole rejects (cause 6) have no body left. Those 2 debits must be added by hand.

### G. Review: 5 money-in rows booked as expenses (10 Aug to 21 Oct)
`78e0b305`, `cb5fd476`, `0812aa55` (transfers in, category Transfer) and `ec6ae237`, `a19ff882` (refunds, Other). None has appeared since 21 Oct, so the path looks closed. Recommended: the user re-types each one in the app (expense → income or refund). A bulk SQL conversion would bypass the ledger and balance logic.

Preview: `select l.id, l.kind, l.received_at from sms_parse_log l join expenses e on e.id = l.expense_id and e.sms_log_id = l.id where l.kind in ('instant_transfer_in','refund','income') and e.deleted_at is null;` (expect 5)

### H. Optional: retire quarantined `7f987542`
5 matches, 5 failures, quarantined since 5 Aug, and no shadow traffic since.
- Apply: `update sms_tracking_templates_ai set status = 'retired', retired_at = now(), ai_enabled = false where id::text like '7f987542%' and status = 'quarantined';`
- Undo: `status = 'quarantined', retired_at = null, ai_enabled = true`.

## 4. Migration
`supabase/migrations/0377_sms_audit_signal_and_match_stamp.sql`: written, not applied. Both functions are `create or replace` with unchanged signatures, so grants and triggers are unchanged and the types need no regeneration.

## 5. Tests
- `src/lib/sms/ingestGuards.test.ts`: sender guard (real held triples, spoofs) and the leading-dot amount.
- `src/lib/sms/__tests__/maskedAccountClass.test.ts`: X masks.
- `src/lib/sms/__tests__/maskForModel.test.ts`: a literal regex from the masked view matches the real message after `generaliseStandIns`; line breaks are kept.
- `src/lib/sms/patterns/__tests__/patterns.test.ts`: the `جم` debit with a balance line.
- `src/lib/sms/promotionReplay.test.ts`: the all-senders sweep.
- `src/lib/sms/__tests__/runAdjudication.test.ts`: the NULL group does not take a slot.

All synthetic values. Only these files and their neighbours were run.

## 6. Not determined
- **The 17 parsed rows with no body and no harvest** (curated DB, one user, 1 to 21 Nov, no device id, no repair-audit row). Retention cannot have blanked them (no expiry, not learned, under 60 days). The write path that stored them without text was not found.
- **8 confirmed income rows with no income event** (29 Jun to 22 Sep, all methods). Possibly removed in the income overhaul; nothing links them now, and the admin portal labels them "No transaction".
- **The old learn statuses from the unmasked era** embed a card tail in the stored regex (Saudi Mada shapes, all purged bodies). The same tail is in `account_last4`, so nothing new is exposed, but a clean-up could blank the regex text.
- **Why the 3 English IPN/ATM regexes failed**: inferred from the mask class, not seen. The failing regex was not stored until this PR.

## 7. Second pass: the queue on 3 December

Held: 12 rows (`awaiting_confirmation`). Failed: 2 (superseded, section 3E). The three Al Rajhi holds and `3cc325a1` of the first pass are resolved.

### Found
| # | Cause | Evidence | Fix |
|---|---|---|---|
| 10 | **Crédit Agricole card purchases are rejected** (cause 6, still live until this PR deploys). | 14 purchases since 1 Dec, one user | Pre-filter fix above, plus a curated pattern. |
| 11 | **Crédit Agricole own-account moves are booked as two expenses.** "تم تحويل … إلى حساب" is the arriving leg; the AI read it as money out and a template learnt that. | 3 of 3 moves: `4dacb136`, `f15c301d`, `66afb954`, each with an equal debit from the other account in the same minute | **Not fixed in code.** The leaving leg now has a curated pattern. The "تم تحويل" leg has none: the same wording could be the sender's confirmation of a transfer to someone else, and one user's three own moves cannot tell the two apart. Needs one real transfer to another person from banki Mobile. |
| 12 | **Money-in grounding misses real wording**: "اضافة" without the hamza, "أضيف", and a statement's trailing "+". | `13439c6a`, `4a954929`, `98347c05` | `aiReadingGrounded`. |
| 13 | A cash deposit worded "إيداع banki ATM" is not recognised (Arabic deposit, English machine name), so it would book as income. | `86e822e3` | `isCashDeposit` takes either language for each half. |
| 14 | Repeat shapes with no curated pattern stayed on the AI tier. | Crédit Agricole, Banque Misr, ADIB, etisalat money, STC Bank, Al Rajhi Visa payment and cashback, HSBC TT credit, English IPN and ATM alerts | New curated patterns (each tested against a synthetic copy of the real shape). Al Rajhi/SNB compact family now takes a one-digit day or month. |

| 15 | **Al Rajhi "بطاقة فيزا:سداد" was booked as a purchase.** It is money paid into the card: the printed balance rose by each amount. | `dcfbf89c`, `4273f102` | Curated as a card repayment (`cc_payoff`). |

Curated patterns are the "learning" for these shapes: they need no model call and work from the first message after deploy. Not covered because only one message or a working template exists: Al Rajhi card-to-account transfer, CIB and NBE card alerts.

Catalogue: Crédit Agricole added as a bank; "et money" added as a name of e& Cash.

### Data actions (none run)
**I. Add the 14 rejected card purchases by hand (urgent).** There is no server-side re-parse. A rejected row's text is blanked at the first nightly retention run (00:50 UTC) after the 04:10 UTC harvest has learnt it, so the stored texts below can be gone within a day or two. The masked copy keeps the merchant but not the amount.
- Text still stored: `2b802821`, `048e9356`, `04367095`, `3484db85`, `7e971454`, `52a4205c`, `b5bb3146`, `e028caee`, `5359baef`.
- Text already gone (merchant in `masked_body`, amount only on the phone): `51fc437b`, `69eb9a47`, `adbdcf15`, `4edbe3ea`, `0ff18b6d`.
- Preview: `select id, received_at from sms_parse_log where sender = 'CA-Egypt' and status = 'rejected' and masked_body ~ '^\s*خصم' and masked_body ~ 'الرصيد';`

**J. Fix the 3 double-booked moves.** In the app, delete the expense created from `4dacb136`, `f15c301d` and `66afb954` (the arriving legs); the matching debit is the movement itself and can be changed to a transfer. No bulk SQL: balances follow the ledger. New moves of this kind stay double-booked until the "تم تحويل" direction is confirmed.

**J2. Fix the 2 repayments booked as purchases**: in the app, change `dcfbf89c` and `4273f102` from expense to a card payment.

**K. Retire the template** `48773839` that learnt "تم تحويل" as money out (1 row).
- Apply: `update sms_tracking_templates_ai set status = 'retired', retired_at = now(), ai_enabled = false where id::text like '48773839%' and status = 'active';`
- Undo: `status = 'active', retired_at = null, ai_enabled = true`.

**L. Held rows, in the app**
- Confirm: `13439c6a`, `4a954929` (Crédit Agricole in), `98347c05` (HSBC), `cc41cee9` (etisalat money), `5da12c5a` (ADIB), `6b3a8037` (Banque Misr, before 25 Dec).
- `86e822e3` is a cash deposit: confirming books it as income. Better to dismiss it and record a transfer from Cash.
- `2fe99a3e`, `6f4f9963`: card payments waiting for the user to pick the card. Working as designed.
- `1d8a9006`, `0304039f`, `aa5ece0a`: section 3D.
