# Money owed to you (D43): map, root cause, fix

Owner report (2026-12-03): money someone owes the user, or that the user lent, counted as an expense when it was paid back, not as money coming back.
Council decision D43: a receivable is a row on `debts` with direction "owed to me". A repayment is money in: never spending, never income, and it lowers what is owed. Net worth counts the receivable as an asset. A write-off is dated. A delete leaves past repayments as plain money in. A bank message is only ever a suggestion.

## 1. Map before the change (main f7b70a68)

Most of D43 already existed:

| Piece | Where | State before |
|---|---|---|
| Direction | `debts.direction` enum `debt_direction` (`i_owe`, `they_owe`), every shipped build reads it | exists |
| Create "owed to me" | `AddBorrowForm` segmented control "Owed to me" (`useAddDebtSheet`); Buddgy `add_debt` `direction`; voice/AI `add_debt` | exists, defaults to `i_owe` |
| Repayment | `debt_payments` row on a `they_owe` debt, never an expense (`settlesWithoutExpense`): Paid back form, Buddgy, AI, recurring handler | exists |
| Account | `computeBalances` credits the account for a they_owe payment; principal leg (0348) debits it when lent | exists |
| Flow | `repaymentsReceived` lists repayments as money in, apart from income | exists |
| Debts totals | `monthlyStats.debtRemainingTotal`, `liveDebts` (budget), `debtSchedule`/`owedDebtOverdue`, Insights, Debts hero, zakat, 0367 reminders: all filter `they_owe` | exists |
| Soft delete | `debts.deleted_at` | exists |
| Second, separate model | expense with `spendExclusion: 'for_someone'` + `owedBy`, "Mark as repaid" (`RepaidSheet`, `spending/receivable.ts`) books an account adjustment | exists, 0 live rows, left as is |
| Net worth asset | `computeNetWorth` | **missing**: receivable = 0 |
| Write-off | "Mark settled" / Buddgy `clear_debt` call `clearDebt` | **missing**: the rest silently disappears |
| Delete | `deleteDebt` drops the payments | **wrong**: repayments vanish from the account |
| Bank message for an incoming transfer | income event `other` | **missing**: no way to make it a repayment |

## 2. Root cause

Net worth valued money owed to the user at zero. Lending through an account took the money out of the account (principal leg, or a linked bank transfer), and nothing counted the claim, so net worth fell by the full amount, as if it were spent. When the person paid it back, net worth rose by the same amount, as if it were earned. `principalLeg.test.ts` asserted exactly that ("lending 5,000 lowers net worth by 5,000"; "linked transfer: net worth −5,000").

Three paths made it worse:
- A repayment that arrived as a bank message stayed an income event (`other`), so it counted as income, and the user had no way to mark it as a repayment.
- "Mark settled" on an owed debt ("They paid you back in full") recorded no money in. It cleared the debt and dropped the rest.
- Deleting the debt deleted its repayments, so the account lost money it had really received.

Live data (counts and ids only): there is 1 `they_owe` debt, with 0 payments and 0 linked expenses. No row was wrongly written as an expense on a `they_owe` debt. Four `i_owe` personal debts carry `Debt` expenses from payments, and they may be money lent that was entered as borrowed (see section 7).

## 3. The model (D43 on the existing schema)

- **Receivable**: `debts` row, `debt_type = 'personal'`, `direction = 'they_owe'`.
- **Repayment**: a `debt_payments` row on that debt, written with `addDebtPayment` and never `addDebtPaymentWithExpense`. That row is its own kind: it is not an expense or an income event, so income and spending totals exclude it by construction. It credits the account it went into and lowers what is owed.
- **Net worth**: `+ receivableRemainingTotal` (new in `computeMonthlyStats`), passed as `receivablesRemaining` to `computeNetWorth`, which returns it as `totalReceivables`. Lending and repayment leave net worth flat.
- **Write-off**: `writeOffDebt(id, atIso?)` sets `status: 'cleared'`, `clearedAt`, `writtenOffAt` and `writtenOffAmount` (the amount still owed). Net worth drops by that amount from then on. Past months, past repayments and account balances do not change. If nothing is left, it is a plain clear with no write-off fields. Deleting a repayment reopens the debt and drops the write-off.
- **Delete**: `deleteDebt` on a receivable turns each repayment that reached an account into an account adjustment (`manual_update`, on the payment's own instant, note "Paid back by …"). That is plain money in, linked to nothing and never income.
- **Bank message**: `repaymentSuggestions(income, debts, payments)` returns open receivables whose person name appears in the income text, or whose remaining amount equals the incoming amount. Nothing is linked. `recordRepaymentFromIncome(incomeId, debtId)` runs only when the user accepts: one debt payment on the same account and instant replaces the income event, so the account is credited once. It is refused if the payment would repay more than is owed.

## 4. Aggregates changed or checked

| Aggregate | Change |
|---|---|
| `computeMonthlyStats` | new `receivableRemainingTotal` (they_owe only; cleared or written off = 0). `debtRemainingTotal` already excluded it |
| `computeNetWorth` / `useNetWorth` / Buddgy `get_net_worth` | adds the receivable as an asset; Buddgy returns `owed_to_you` |
| `debtPaidByDebt` (budget lines, month close, plan view, Buddgy budget) | skips payments on they_owe debts |
| Debt-free date, payoff, overdue (`debtSchedule`, `owedDebtOverdue`) | already filtered; covered by test |
| Budget facts and engine (`liveDebts` → `factsFromStore`, `debtPayoff`) | already filtered; covered by test |
| Insights (`buildInput`), Debts hero (`useDebtTabData`), zakat, 0367 reminders cron | already filtered |
| `calculateCashOutflow` | they_owe payments write no expense and are not deferred debts, so they are never outflow |
| Server month-end (`monthEndLedger`) | runs `computeMonthlyStats`, so it inherits the above |
| "Mark settled" on an owed debt (`DebtDetailSheet`) | now opens the Paid back form at the full remaining amount, so the money comes in and clears the debt |
| Buddgy `clear_debt`, voice/AI `clear_debt` on an owed debt | `writeOffDebt` (the Buddgy preview already says "is written off") |

## 5. Older app builds

They read `debts` through the same sync mapper. This change adds no enum value: a write-off uses `status = 'cleared'`, which every build knows, so an older build shows a written-off receivable as cleared, never as money the user owes. The two new columns are nullable and older builds ignore them. The client sends them only on `they_owe` rows.

Since iOS 128 / Android vc162 (2026-10-25, 04b5af71), every build keeps `they_owe` out of the debts total. Builds up to iOS 127 count a receivable as owed. Those are TestFlight builds that expire after 90 days, and none are store builds. If any tester is still on one, set the existing `min_app_version` gate (admin, Platform) to iOS 160 / Android vc14.

## 6. Migration 0378 (not applied)

```sql
alter table public.debts
  add column if not exists written_off_at timestamptz,
  add column if not exists written_off_amount numeric;
```
Adding a nullable column with no default only changes the catalog: no rows are rewritten. Live: 45 debts rows, 1 `they_owe`, 0 rows change. `written_off_*` is not present yet. No check constraint, so a sync upsert can never be rejected.
Order: apply 0378 **before** merging, because the client sends `written_off_*` on they_owe rows and would be refused without the columns.

## 7. Existing records that may be money owed to the user (owner decides)

Personal `i_owe` debts whose payments wrote a `Debt` expense: `d87092e7-55cb-453b-911e-602c2e31dc02` (has a principal leg), `ca02862d-c779-4e97-8719-c4fc9b7918f5`, and two soft-deleted ones, `0a907542-05fa-4493-b271-f8bfba216405` and `897c8c84-b280-4753-94b1-4d09f2dddb66`. Telling lent from borrowed needs the names, which this session did not read. Only the owner can confirm which ones are money lent.

For each confirmed id (both statements EXPLAINed: index scans on `debts_pkey` and `idx_expenses_linked_debt`):
```sql
update public.debts set direction = 'they_owe', updated_at = now()
 where id = any($1::uuid[]) and direction = 'i_owe' and debt_type = 'personal';
update public.expenses set deleted_at = now(), updated_at = now()
 where linked_debt_id = any($1::uuid[]) and category = 'Debt' and deleted_at is null;
```
The payments then credit the account instead of debiting it, and the `Debt` expenses stop counting as spending. On `d87092e7`, the principal leg flips too, from money in to money out, which is correct if it was money lent. This touches 2 live expenses on the 2 live candidates.
Lending and repayment done only by bank transfer, with no debt (Instapay/Transfer expenses and `other` income), get no automatic conversion. Those users will get the repayment suggestion once its prompt ships.

## 8. Contract for the onboarding "Money I lent" card and the budget builder

Create (one per person):
```ts
useFinanceStore.getState().addDebt({
  name: 'what it was for' /* or the person's name */, person: 'Omar', personName: 'Omar',
  startingBalance: 5000 /* still owed */, currency: 'EGP', isGold: false,
  debtType: 'personal', direction: 'they_owe', status: 'active', receivedVia: 'cash',
  startDate: '2026-12-03',
  goal: { targetDate: '2027-03-01', paymentFrequency: 'monthly', calculatedAmount: 1000 }, // optional: expected repayment
  // only when the money left a tracked account just now: ...principalLegFields(account, 5000, 'EGP', atIso)
})
```
In onboarding, before accounts exist, leave out the principal leg. The receivable then shows as an asset of 5,000, which is right: the user has it.

Other actions:
- Record a repayment: `addDebtPayment({ debtId, date, amountPaid, originalAmount, paymentCurrency, paymentMethodId })`, never with an expense.
- Write off: `writeOffDebt(debtId, atIso?)`.
- Delete: `deleteDebt(debtId)`.
- Bank message: `repaymentSuggestions(incomeEvent, debts, debtPayments)` to offer, then `recordRepaymentFromIncome(incomeEventId, debtId)` on the user's yes (`src/lib/debts/receivables.ts`).

The budget builder reads:
- receivables: `debts.filter(isOwedToUser)` (`src/lib/debts/debtDirection.ts`)
- the total: `computeMonthlyStats(...).receivableRemainingTotal`
- debts the user owes: `liveDebts(...)`, which already excludes receivables

An expected repayment (`goal.targetDate`, `goal.calculatedAmount`) may go in the dated cash ledger on its date. It is never monthly income, and never a debt line.

## 9. Not built (needs a mockup approval first)

- A "Write off" menu item on an owed debt (the store action exists).
- The Flow prompt "Is this Omar paying you back?" for an incoming transfer: the suggestion and accept functions exist. It can reuse `PrincipalDuplicatePrompts`.
- An "Owed to you" figure on Wealth / Accounts heroes (`totalReceivables` is returned).
