# Council: marking a manual expense as refunded (Samsung round 4, 2026-12-10)

Question: should launch include a control to mark a manual expense refunded, in full or in part?

Facts given to every voice:
- The engine already handles it. `refundKind`, `refundedAt` and `refundedAmount` are honoured by spending, the card's owed
  (`cardBalance`), balances and net worth. The test "a full refund reverses both the spending and the debt; a partial one the
  refunded part" passes. Today only the SMS pipeline sets these fields. The expense sheet shows a read-only "Charged · Refunded"
  line and has no control.
- The paths that work today: delete the expense, edit the amount down, or log Money in, type Refund. In this PR the last one,
  received in a card, becomes a neutral card credit (D47: owed drops; not income, not a spending reduction).
- Hazard: logging Money in Refund into the card and also marking the purchase refunded lowers what is owed twice.

| Voice (model) | Position | Key point |
|---|---|---|
| Skeptic (Sonnet) | Defer | Not needed to launch: three paths already work, every user is a tester, and the control is the one thing that can silently double count. It also needs an approved mockup. |
| Pragmatist (Sonnet) | Build now, small | About a day: Full or Partial on the edit sheet, written through `updateExpense`, with undo and no new component. The real cost is the double-count guard. |
| Critic (Opus) | Defer, with one narrow guardrail now | The Money in fallback keeps owed and net worth right. Only category spending stays high, which is cosmetic for testers. A build must meet five conditions: mutual exclusion with a linked Money in refund, a cap at the charge, hidden on SMS/paired/split/closed-month rows or a T36 arrival-month rule, an approved mockup, and a test on the manual write path. |

## Verdict: defer past launch (2 to 1)

Not built in this PR. Owed and net worth are already right through Money in into the card (this PR). The control's risks (a
double count of owed, month attribution under T36, paired, split and SMS rows) outweigh a category-spending inaccuracy for a
tester base, and the control needs an owner-approved mockup first.

Interim: a full refund is deleting the expense. A partial refund is editing the amount down, or Money in, Refund, into the card.

When it is built (post-launch), it must:
1. Mark Full or Partial on the expense sheet with existing rows, capped at the charge, with an undo that clears all three fields.
2. Exclude the double count: with a Money in refund linked or suggested for the same purchase, either link them or refuse one,
   and a test proves owed drops once.
3. Hide the control for SMS, paired and split rows, or give each a rule. Count a refund of a closed month's expense in the
   arrival month (LOGIC_SPEC T36), with a test.
4. Test the manual write path (`cardMoney.test.ts`), not a fixture.

Strongest dissent: the Pragmatist. Every non-SMS card user will meet a refund at launch, and a refund the app cannot record
hurts its credibility. Revisit after the D47 neutral credit has been through device testing.
