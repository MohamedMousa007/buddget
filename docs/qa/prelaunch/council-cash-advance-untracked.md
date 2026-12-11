# Council: a cash advance into an untracked Cash (2026-12-11)

Finding (iOS final check, dev bf1a8942, 1b): ATM 2,000 on a credit card with Cash untracked. Owed rose 4,000 -> 6,000 (correct, D46), but Accounts kept "Cash on hand / Not tracked" and net worth fell by 2,000. D46 says the destination is credited and net worth does not move. The same hole exists for a bank ATM withdrawal into an untracked Cash.

Options: (A) start tracking Cash on the first advance; (B) count the credited amount in net worth while Cash stays untracked; (C) ask once.

## First council (Architect, Skeptic, Pragmatist, Critic)
- Architect: A, with the advance kept as a ledger movement. It keeps one rule (tracked means counted) for every net-worth reader.
- Skeptic: A plus an inline notice, not a modal. B creates a hidden "untracked but counted" state that four readers (Accounts hero, history snapshots, Buddgy, the planner) would each have to learn. Fix it at "any credit into untracked Cash", not only the card path.
- Pragmatist: A. Smallest change; the ask-once sheet stays the way to correct it.
- Critic: A as opening 0 plus the dated movement, never the advance baked into the opening (a delete would leave orphan cash). Covers backdating, second device, later "set balance" (an anchor, not an overwrite), bank ATM.
- Consensus: reject B (forks the shared basis); reject C as the gate (the sheet can be dismissed or already used, and correctness cannot be optional).
- Strongest dissent: auto-tracking turns on an estimate for someone who never chose to track cash; later cash spending can take it below zero.

## Second council (validation)
Not validated as first written. Required: (a) keep the opening at the earliest inbound row while it is still the automatic zero (backdated rows, two offline devices converge on the minimum); (b) a catch-up pass for users already hit; (c) trigger on edits that move a row into Cash, not only on add; (d) the server-side SMS ingest path as a follow-up. With (a) to (d) the verdict stands.

## Verdict (implemented)
- Any expense row that moves money into an untracked Cash (`toPaymentMethodId` is Cash, paid from another account or card) starts tracking Cash: opening balance 0, `openingAt` 1 ms before the earliest such row (`src/lib/accounts/cashOpening.ts`). The row stays an ordinary leg, so edits and deletes correct themselves and cash spent before it stays inside the opening.
- While the opening is still that automatic zero (opening 0 and no balance set since), an earlier-dated row moves it back. A balance the user set is never moved.
- Runs after every `addExpense` and `updateExpense` in the store, and once after each pull (`useEnsureSystemCash`), which is the catch-up for existing users and for rows that arrive by sync, SMS included, from another device.
- No new UI. Cash then shows its balance with the existing "Estimate" chip; "Update balance" corrects it. The ask-once sheet does not show for a tracked Cash.
- No migration: the client fixes affected users on their next open.
- Follow-up (same day): a borrow "Received in" an untracked Cash follows the same rule. The borrow sheet now offers the leg into the untracked Cash (`principalAccount(..., 'i_owe')`, default "it arrived"), and the leg starts tracking Cash like an advance (`addDebt` and `updateDebt` run the same pass). Money lent out of an untracked Cash still writes no leg.

## Open
- Cash moved in by a server-only write (SMS ingest) is fixed only when the app next opens.
- A tracked estimate can go below zero when later cash spending is more than what was moved in. Accepted: it is labelled Estimate.
