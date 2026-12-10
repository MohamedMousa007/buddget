# Credit card device scenario (card logic audit, 2026-12-10)

For the device rounds (iOS and Android) on a fresh `qa-e2e-*` account against dev.buddget.app. Every expected number is one a
passing unit test asserts (`src/lib/store/cardMoney.test.ts`, `src/lib/debt/computeCreditCardBalance.test.ts`); the step names the
test. Base currency EGP, Cash tracked at 0 unless a step says otherwise, today inside the current month. Write down any screen that
shows a different number, with a screenshot.

Rules checked: D45 (purchase = spending + owed, payment = cash out, "Charged to cards, not paid yet"), D46 (cash advance / top-up
owed, not spending), D47 (money into a card), the card delete rule of #155, and the fix in this branch (a card payment never
comes from the card itself).

## Setup
1. Accounts: add bank account **CIB**, balance **20,000**.
2. Accounts: Cash, set balance **0**.
3. Accounts: add credit card **NBE Visa** under CIB, limit **10,000**, due day any.

| Screen | Expected |
|---|---|
| Accounts | CIB 20,000; Cash 0; NBE Visa owed 0, available 10,000 |
| Net worth | 20,000 |
| Debts | NBE Visa 0 |

## Step 1. Purchase on the card (D45)
Add expense **2,400**, Shopping, paid with NBE Visa. (test: "a purchase is spending and debt, not cash out")

| Screen | Expected |
|---|---|
| Card sheet | owed 2,400; available 7,600 |
| Accounts | CIB balance **20,000** (unchanged); CIB free to spend 17,600 (the card's hold-back) |
| Debts | NBE Visa 2,400; total 2,400 |
| Net worth | **17,600** |
| Flow | spent this month +2,400; line "Charged to cards, not paid yet: 2,400" |
| Insights | same "Charged to cards, not paid yet: 2,400" under the figure |
| Budget | Shopping line +2,400; a card debt line (if any) spends 0 |

## Step 2. Partial payment, then the rest (D45)
Card sheet, Pay card: **400** from CIB. Then Pay card: **2,000** from CIB. (test: "paying the bill (partial, then the rest)")

| After | Card owed | CIB | Spent this month | "Not paid yet" | Net worth |
|---|---|---|---|---|---|
| 400 paid | 2,000 | 19,600 | 2,400 (unchanged) | 2,000 | 17,600 |
| 2,000 paid | 0 | 17,600 | 2,400 | line hidden | 17,600 |

Card sheet available back to 10,000. Budget: no line moves on a payment.

## Step 3. Pay from Debts with no account picked (fix in this branch)
1. Settings or Accounts: make **NBE Visa** the default payment method.
2. Add expense 1,000 on NBE Visa.
3. Debts, NBE Visa, Pay: amount **400**, do not touch "Paid from".

Expected: "Paid from" starts on **CIB**, not NBE Visa. After saving: card owed 600, CIB down by 400, net worth unchanged by the
payment. Before this branch it started on the card itself: owed dropped and no account moved (net worth rose by 400).
(test: "the card being the default method ...")

Undo: set CIB back as default afterwards.

## Step 4. Refund (D45)
Fresh card or note the current figures. Add 1,000 and 600 on the card; mark the 1,000 refunded and refund 100 of the 600.
(test: "a full refund reverses both the spending and the debt")

Expected: owed 500, spent 500 (from these two), net worth drops by 500 only.

## Step 5. Cash advance on the card (D46)
Cash out **500** from NBE Visa to Cash (the Accounts cash-out action if the card offers it; otherwise an expense of 500, category
ATM Cash Withdrawal, paid with NBE Visa, into Cash; if neither is possible on the device, record that). (test: "a cash advance on
the card is owed ...")

| Screen | Expected |
|---|---|
| Card sheet | owed +500; available −500 |
| Accounts | Cash **500**; CIB unchanged |
| Flow | spent unchanged; "not paid yet" unchanged (the advance is not spending) |
| Net worth | unchanged |

Then add expense 500 paid with **Cash**: spent +500, net worth −500 once, card owed still includes the 500.
Then add a **25** "Cash advance fee", category Other, on NBE Visa: owed +25, spent +25, net worth −25. Pay card 525 from CIB:
owed back to its earlier figure, spent unchanged, net worth unchanged by the payment.

Untracked Cash variant (optional): the advance lowers net worth by 500 at once and the cash purchase later moves nothing.

## Step 6. Wallet top-up with the card (D46, native: needs a bank SMS)
A Barq or wallet top-up SMS charged to NBE Visa for **300**. Expected: card owed +300, wallet +300, spent unchanged, net worth
unchanged. (test: "a wallet top-up paid with the card ...") **Native verification required.**

## Step 7. Money into the card (D47, native: needs bank SMS)
After 0380 (applied live). Each needs a real card-credit SMS on the device.
- Same amount debited from CIB within 3 days: one card payment, CIB down once, owed down, no question.
- A refund of a purchase on the card: the purchase shows as refunded; owed and its category drop.
- Cashback wording: owed −50, spent −50, a question at the next app open (not a push).
- Anything else: a neutral credit; owed drops, spending, income and cash unchanged; one question at the next open. Answer it the same
  way twice and the third such credit is booked "Auto, learnt" with no question (income or a person's repayment need three).
- A credit above what is owed: owed shows 0; a later purchase is first taken from the credit (100 owed, 150 in, then 80 bought = 30 owed).

Known open item CARD-AUDIT-1: paying a card more than it owes from CIB lowers net worth by the extra until it is spent (the
credit is not shown anywhere). Record what you see; do not file it again.

## Step 8. Delete the card's debt (#155)
With owed > 0 and at least one payment from CIB: Debts, NBE Visa, Delete. The confirm says the owed debt is removed and past payments
stay (#182).

| Screen | Expected |
|---|---|
| Debts | NBE Visa gone |
| Accounts | the card is gone or closed; CIB balance **unchanged** (payments stay) |
| Flow | past purchases still spending |
| Net worth | up by exactly what was owed (written off) |

## Step 9. Plan on the card and the Budget Builder
Add a 6,000 instalment plan (6 x 1,000) charged on NBE Visa, plus an 800 purchase on the card. Open the Budget Builder.
Expected: Debts total counts 6,800 once; the builder shows the card at **800** and the TV plan at **6,000** with 1,000 a month
(before this branch the builder read the card at 6,800 and the plan at 6,000: 12,800).
