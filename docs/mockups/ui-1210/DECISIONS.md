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
