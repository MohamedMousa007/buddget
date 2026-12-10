# Council: card overpayment (CARD-AUDIT-1), 2026-12-10

Question: a user owes 1,000 on a credit card and pays 1,500 from a bank account. Today net worth drops by 500 until later
purchases use the extra, because the card clamps what it owes at 0. Where does the 500 live, and how does it show?

Facts checked in code (`origin/claude/card-logic-audit`):
- Owed is derived at read time, not stored: `cardOwed` / `computeCreditCardOutstanding` in
  `src/lib/debt/computeCreditCardBalance.ts` sum starting balance + card charges − card payments − plan payments, then
  `Math.max(0, balance)` on the total.
- Because the clamp is on the total, later purchases already use the carried credit (100 owed, 150 in, 80 bought = 30 owed;
  test in `src/lib/store/cardMoney.test.ts`). Only net worth loses the 500 meanwhile.
- `calculateDebtRemainingRaw` in `src/lib/utils/calculations.ts` is documented "unclamped" but returns the clamped card value.
- Failing test: `it.fails('CARD-AUDIT-1: ...')` in `cardMoney.test.ts`.

## Council 1 (four voices)

| Voice | Position | Key point |
|---|---|---|
| Architect | (a) | Owed is derived, so (a) is moving one clamp; no schema, no sync risk. |
| Skeptic | (a); the framing is off | The 500 was never lost, only hidden at read time. Warned that a manual overpayment is often a typo or missed charge, so add a soft, non-blocking note on manual entry. |
| Pragmatist | (a) | Cheapest and safe for old clients; (b) fails on SMS credits the app cannot refuse; (c) needs a new table and consume logic. Real work is auditing every reader of owed. |
| Critic | (a) via one helper | Split signed raw into `owed = max(0, raw)` and `cardCredit = max(0, −raw)`; clamp per card before any sum so one card's credit never offsets another's debt; Arabic "credit" is ambiguous next to بطاقة ائتمان. |

Verdict 1: option (a), no schema change. One helper splits each card's signed value into owed and card credit. Net worth uses
both; Debts and the Budget debt line sum per-card owed only. Card row shows owed 0 plus the credit. Payoff %, minimum due,
paid-off and utilisation read clamped owed. Soft note on manual overpayment, never blocking. (b) rejected: SMS credits cannot
be refused, so a cap only covers one path. (c) rejected: a second home for money the card total already tracks invites a
double count and needs a data-model change.

## Council 2 (validation, asked to attack verdict 1)

| Validator | Holds? | Strongest attacks |
|---|---|---|
| Accounting | Holds with amendments | The clamp hid modelling errors (duplicate SMS payment, wrong-card tag) that would now count as wealth; Budget "paid toward debts" must count at most what was owed, the extra is a transfer onto the card, not a cost; net worth breakdown needs a "card credit" asset line or it will not add up; any saved net worth snapshot must use the helper. Also proposed: plan payments never create card credit. |
| UX / Egypt | Holds with amendments | Use the bank's word: Egyptian statements say رصيد دائن / CR; show the credit "on the card", never as cash or available to spend; note once per payment, not on every small overpay; the old-client 500 gap will look like a bug on a two-device user. |
| Engineering | Holds; two items block shipping | Duplicates turning into wealth; deleting a card with a credit would silently drop net worth by the credit; every clamp of owed (TS and any SQL/RPC, snapshots, insights, planner, Buddgy context) must go through the one helper; per-currency split on dual-currency cards; Buddgy needs `cardCredit` and the wording. |

Conflict resolved by the Architect: the accounting validator's "plan payments never create card credit" is rejected. A plan's
purchase is one full-price charge on the card, and only plan payments made from an account (not ticks) count, so money paid to
a plan beyond its remainder really left the bank and really sits on the card; dropping it recreates CARD-AUDIT-1 for plans.
Plan rows still clamp their own remaining at 0. Logged as the strongest dissent.

## Final verdict

Option (a), amended. No schema change, no migration, no sync change (nothing new is stored).

Behaviour to implement:
1. One helper per card returns signed raw and splits it: `owed = max(0, raw)`, `credit = max(0, −raw)`, per currency for a
   dual-currency card (never net USD credit against EGP owed). `calculateDebtRemainingRaw` returns the signed card value it
   already promises; every other reader takes owed or credit from the helper. Inventory every `max(0` / `greatest(0` on owed
   first.
2. Card row: owed 0 and a second line "Credit on card 500" / "رصيد دائن ٥٠٠". Not in any cash, available or free-to-spend
   total. Never the word "loan".
3. Net worth: unchanged by the 1,500 payment. Card credit is an asset line in the breakdown ("Credit on cards"), so assets −
   debts still equals the headline. Any stored net worth snapshot uses the helper.
4. Later purchases on the card use the credit first (already true): 500 credit, buy 80 = credit 420; buy 600 = owed 100.
5. Debts total and Budget debt line: sum per-card owed only, clamped per card, so the card shows 0 owed and one card's credit
   never lowers another's debt. Budget "paid toward debt" counts at most what was owed (1,000); the extra 500 is an own-account
   transfer onto the card, not spending and not a debt cost.
6. Manual payment above owed: a non-blocking line in the pay sheet before save, "This leaves 500 as credit on the card".
   Bank SMS credits book silently. If a credit appears and a same-amount payment exists within 3 days, flag "possible duplicate"
   on the card row with a link to both payments.
7. Deleting a card's debt while it holds credit: the confirm states the credit and that net worth drops by it (symmetric with
   today's write-off of owed); never silent.
8. Buddgy context gets `cardCredit` with the same wording.
9. Tests (financial, mandatory): un-`fails` CARD-AUDIT-1; helper table (positive, zero, negative, plan excess, dual currency,
   purchase consuming credit, delete with credit); two cards where one's credit does not offset the other; Debts total equals
   Budget debt line; own-account overpayment leaves net worth unchanged.
10. Old clients keep clamping and read net worth 500 lower for the same data until updated; display only, acceptable while all
    users are testers; note it in the release.

Strongest dissent: the accounting validator, who would block plan payments from ever creating card credit (fear of a double
count through the plan). Rejected above, but the plan-excess test in item 9 must prove no double count.
