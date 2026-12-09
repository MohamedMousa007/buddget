# BUD-122: salary "did you receive it?" prompt, council record (2026-12-09)

## The ask
The reporter says the prompt offers only "Yes / Not yet". They want four options: Yes; "I won't receive it this month" (skip that payday); "remind me later"; and typing the exact amount received, not only 100% / 50%. They also want all of this reachable from the Flow tab, because SMS tracking may record the salary there.

## What exists today (read from code)
- **The prompt.** `IncomePrompts` (Flow, All and In) registers the late-payday card `late:<occ>`: "Name · N days late / Expected X on D". Its buttons are **Received** and **Missed**. `PaydayActionsCard` on `/paydays` has the same pair, and both read `t.income.receivedBtn` / `missedBtn`. This is the prompt the ticket means. It is already reachable from Flow.
- **Remind me later.** This already exists. The card's ✕, or a swipe up, snoozes it for 3 h, inside waking hours only (`BannerStack`, `snoozeUntil`). It is an icon only, though, and `PromptBanner` allows at most two CTAs.
- **Exact amount.** This already exists. Received opens `AmountReceivedSheet`: an editable `AmountHero` prefilled with the expected amount, plus Full / Half chips. Saving derives `confirmed` or `partial` from the amount. The hint under the amount reads "Expected X · full amount", which tells the user to leave it alone.
- **Skip.** Missed writes a `missed` income event on that payday, with `received_date` set to the due day. `actualIncomeForMonth` then drops the projected fallback for that payday, so it no longer counts as income. `projectedIncomeForMonth`, which budgets use, stays unchanged by design. A marked-missed payday can still be reversed on `/paydays` (Awaiting / Received).
- **SMS interplay (bug found).** `matchSalary` treats any template-linked event with no SMS link as a "hand-marked" payday and *adopts* it. The adopt write in `createSmsExpense` set only the amount, `sms_log_id`, `occurred_at` and the account. When the adopted row was a **missed** one, it stayed `missed` while carrying the bank SMS, so a salary that arrived after "won't get it" was swallowed and income was silently understated. The bug exists today with the current "Missed" button.

## Council 1: build now? smallest slice
- **Money accuracy.** The swallowed-salary bug is the only real money risk, and offering "won't get it" more clearly makes it more likely. Fix it test-first. The adopt write must make the row real money, like the SMS insert path does: `status: 'confirmed'`, and `received_date` set to the SMS day (otherwise a late salary reads as on time, and `received_date` disagrees with the `occurred_at` already written). Keep projected income as is: a skipped month is a cash fact, not a budget change.
- **UX.** Every option the reporter asked for exists. They can't find them because of the labels. Rename "Missed" to **"Won't get it"** (ar **"لن يصل"**). It fits the 16-character CTA limit and stays true for weekly and bi-weekly sources, where "this month" would be wrong. Name the ✕ in the card body ("Not sure yet? ✕ asks again later."). Change the sheet hint from "full amount" to "type what arrived".
- **Scope.** No third CTA: `PromptBanner` is capped at two, and widening it reshapes a shared component (alert-and-wait). No migration: `missed` is already in the status enum. No undo toast: the prompt is settled on answer, and the reversal already lives on `/paydays`.
- **SMS interplay.** With the adopt fix, "won't get it" is safe to offer. If the salary does arrive, the SMS turns the skipped payday into received income on its real day instead of creating a duplicate or vanishing. The ticket's "reachable from Flow" is already true, because the prompt lives in Flow's stack.

**Verdict 1:** build now. The slice is one server fix (test-first) plus copy on four existing strings (en + ar). No component, schema or engine changes.

## Council 2: try to reject verdict 1
- *"Copy is not a fix: the reporter wants a visible 'remind me later' button."* Rejected for now. A labelled third button requires reshaping `PromptBanner`, which is a design-system change that needs the owner's mockup approval. Naming the ✕ in the body gives the same function today. It is recorded as a follow-up if device testing shows users still miss it.
- *"'Exact amount already exists' is a cop-out: the reporter saw the chips and still didn't type."* Accepted in part. The hint "· full amount" pushed them to the chips, so that line changes to "type what arrived". The editable field itself stays as it is.
- *"Overwriting `received_date` on adopt changes QA-49 behaviour for hand-received rows."* Rejected. The same write already overwrites `occurred_at` with the SMS time, so a stale `received_date` would contradict it, and the bank's day is the truth. The status is set to `confirmed`, matching every SMS-inserted salary.
- *"Renaming `missedBtn` also changes the /paydays card."* Accepted as intended. It is the same action and should have one name everywhere. The badge and state copy still say "missed", which stays accurate as a state.

**Final verdict:** ship verdict 1 as built. UI is approved by the council per the owner rule of 2026-12-09; the device check is pending.

## Built
- `src/lib/sms/createSmsExpense.ts`: the adopt write also sets `status: 'confirmed'` and `received_date` to the SMS day. Test: `src/lib/sms/matchSalary.test.ts`, "a payday skipped by hand becomes received income…". It failed first, then passed.
- Copy (en + ar): `income.missedBtn`, `prompts.lateBody`, `received.expected` (`debtsSubsLtCopy`).
- Migration: none.

## Follow-ups (not built)
- A labelled "Later" CTA on the prompt, if the device check shows the ✕ is still missed (needs a `PromptBanner` variant and a mockup).
