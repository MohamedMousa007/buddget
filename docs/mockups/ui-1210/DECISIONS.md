# UI 12-10: council decisions (owner away)

Mockups: `index.html` in this folder (393x852 frames, scaled 62%). Council: Skeptic (Sonnet), Pragmatist (Sonnet), Critic (Opus), lead as Architect. Date 2026-12-10.

## L-08: transfer "To account" (expense sheet, category Transfer)
Skeptic AMEND, Pragmatist APPROVE + amend, Critic AMEND. Verdict: **APPROVED with amendments**.
- Row shows only when the category is Transfer; picker is the existing payment-method carousel.
- Destinations: open balance-holding accounts (bank, wallet, cash, prepaid) in the expense's currency, minus the account the source resolves to (a debit card resolves to its parent). No credit cards (CC Payoff covers that), no BNPL.
- Add mode: save waits for a destination only when at least one eligible account exists; with none, the row hides and the Transfer saves as today.
- Edit mode: optional; legacy Transfers without a destination still save.
- A destination that collides with a newly picked source is not written. The pick stays in form state across a category flip and is written only while the category is Transfer. Leaving Transfer on edit clears it; ATM Cash out and Top up rows keep theirs.
- No migration: `expenses.to_payment_method_id` exists live (checked `information_schema`) and is synced.
- Strongest dissent (Critic): a manual Transfer plus the destination bank's incoming SMS may book the credit twice. Not new to this change (any manual row can meet an SMS); logged as a follow-up.

## P-17: plan income on plan cards
All three AMEND (same direction). Verdict: **earlier verdict amended**, then validated by a second council (below).
- Label "Plan income" / "دخل الخطة"; every card shows its own plan's income, not the viewed plan's.
- Note "Built on X · Current income Y" only on the active plan's strip card (text only, cards are buttons) and under the selected plan in the switcher sheet (with the action).
- X and Y both from `reopenPlan(...).income` (the planner's own income basis, read at the plan's own day), shown only when they differ after rounding to whole units. So a plan built seconds ago never shows it.
- Action: approved plans "Build a new plan" (no re-open/diff screen exists; the planner cannot re-save an approved plan); drafts "Review plan" (resumes the draft). Nothing auto-applies.
- Hand-edited plans: no note (no honest comparison figure). Departs from the first council's "Rebuild plan" rule.
- Engine runs for at most the active and the selected plan, memoised.
- Strongest dissent (Pragmatist): old inactive plans keep the note; answered by showing it only on active/selected plans.

## P-16: "Planned 0 EGP" twice on the segment page
Skeptic B, Critic B, Pragmatist A. Verdict: **Option B**.
- Plan-mode generic stats drop Planned and Of income (both already in the hero); the grid hides when it would hold only Lines. Month mode and the named segments (subscriptions, debts, safety, goals) are unchanged.
- Strongest dissent (Pragmatist): keep Of income so the grid is not a lone tile. Answered: the hero already shows "x% of income", and the grid hides instead of showing a lone tile.

## P-17 second council (validation, Opus): AMEND, adopted
- Copy: Y is the planner's own income basis on the plan's day, not the page's projected income, so it must not be called "Current income". EN "Built on X · Rebuilt today: Y"; AR "مبنية على X · لو أُعيد بناؤها اليوم: Y". Mockup text supersedes accordingly.
- Show only when `Math.round(before/unit) !== Math.round(after/unit)` (reopen itself compares minor units).
- Call `reopenPlan` with `market: null` (no price check on the Budget page); memoise on the plan and the planner inputs.
- Strongest objection kept on record: if testers still read Y as a contradiction of their salary, drop the note and ship only the "Plan income" label.

## Build notes (lead, after self-review)
- L-08: a source that holds no balance (credit card, BNPL, debit card with no parent) offers no destination, so the row hides and the Transfer saves as before (Transfer on a card is still an open owner decision). The row always shows the destination that will be saved. An SMS row with a booked destination amount (`to_account_amount`) shows its destination read-only, since the booked amount is in that account's currency.
- P-17: the engine re-runs only when the active or selected plan object, the income sources or the planner answers change.

## T-1: a credit card is never the source of a Transfer (owner position)
Double council 2026-12-10. First: Skeptic (Sonnet), Pragmatist (Sonnet), Critic (Opus), lead as Architect. Second (validation): same three roles, fresh agents; all three AMEND, amendments adopted.
- Positions, first council: all three agree to block on the source only, by account type (`credit_card`, `bnpl`; debit and prepaid cards stay allowed; a card as destination is untouched), no DB trigger (an old native build or the offline queue would fight a server rewrite), no backfill (live count of Transfer rows from a credit card or BNPL: 0). Steer to a D46 cash advance (Top up / Cash out), never a silent rewrite in the sheet.
- Second council amendments adopted: one shared rule for manual, edit and SMS (`cardTransferBlocked`, `transferCategoryFor` built on `isCreditSourceType` / `cardMoveCategory` in `src/lib/accounts/transferTarget.ts`); keep the manual UI minimal (Pragmatist, Skeptic: drop new destination pickers); a card move into a bank or an unknown account is not booked silently.
- Decision:
  - Manual add and edit: category Transfer with a credit-card or BNPL source cannot be saved. Cue "A credit card can't send a transfer. Money taken from a card is a cash advance, owed on the card." and a "Record as top up" button that switches the category (EN + AR). Lead departs from the "no new picker" amendment in one place: a Top up from a credit card reuses the existing L-08 "To account" row (open wallets and prepaid cards; required when one exists), because D46 credits the wallet and a card Top up with no destination would take the money off the books (Pragmatist's round-one warning). No row for Cash out (the account action already lands it in Cash).
  - SMS: every server write that means Transfer (`createSmsExpense`, the sibling retag in `pairing.ts`, the own-transfer confirm route) goes through `transferCategoryFor` (client writers, the "It was a transfer" flag answer and the account-gap "transfer" answer, through `transferCategoryOn`): from a card into Cash it is Cash out, into a wallet or prepaid card Top up, otherwise Top up with the new `card_cash_advance` flag, which asks the user ("Cash advance from your card": Review / That's right).
  - Existing rows: none live; an old one edited in the sheet must leave Transfer to save.
- Strongest dissent (Critic, both rounds): a wrong last4 match makes phantom card debt. Answered by the flag on every case that is not Cash or a wallet (the user sees it); the same risk already applies to any card purchase SMS. Not done: gating on exact source resolution, a held-row flow, and a "Cash advance" label for card-to-bank moves (currently "Top up").
- Follow-ups: a manual Cash out on a card from the sheet still has no destination (the Accounts "Cash out" action has); a user with no wallet saves a card Top up without one; the fee on a card-to-bank advance is not split out.

## T-2: a manual Transfer plus the receiving bank's SMS counted twice
Double council 2026-12-10, same roles. First council: hybrid, all three. Second council: AMEND (all three), adopted.
- Positions: auto-adopt only a unique exact match (Pragmatist, Skeptic, Critic); never stamp `sms_log_id` on the manual row, since "Forget this message" deletes rows by it (all three); Critic wanted the debit-leg mirror in scope; second council cut it (one column, credit leg only) and required SMS-to-SMS pairing and salary matching to run first.
- Decision:
  - A credit SMS that is not a salary (after `matchSalary` says create) and a destination-leg own transfer with no SMS sibling adopt the one open manual Transfer that matches: same amount and currency (a guessed currency never), the message's account resolves to exactly one registered account (no provisional one) that is the row's destination or its parent, row dated from 3 days before to 1 day after the message, not booked from an SMS, not deleted, not confirmed by another message. It books nothing and settles like a paired leg (`transfer_paired`, log status `paired`). The manual row's id is not written to the log's `expense_id`: SMS pairing edits or retires a sibling's row by that id, so a later message could otherwise touch the user's row.
  - Zero or several candidates, or a near amount: booked as before.
  - Link: `expenses.matched_sms_log_id` (migration 0396, FK ON DELETE SET NULL, partial unique index), claimed with a conditional update; a retried message finds its own row. Code: `src/lib/sms/manualTransferMatch.ts`.
- Strongest dissent (Critic, second round): the SMS often arrives before the manual entry, so this fixes the minority order; and a wrong silent adopt hides a real credit (Critic, Skeptic). Answered: exact unique match only, salary first; the reverse order and an in-app "is this the transfer you entered?" are follow-ups.
- Follow-ups: the SMS-first order (check in the sheet); the debit-leg mirror (the source bank's SMS for A); near amounts with fees -> ask; deleting or editing an adopted manual row keeps the link and leaves the credit unbooked; "Forget this message" leaves the link; an SMS-to-SMS paired transfer plus a manual row is still a third copy.
