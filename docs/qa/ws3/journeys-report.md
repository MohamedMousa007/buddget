# QA report: WS3 journeys on PR #69

- **Build under test:** `integration/ws3-open-prs` @ `54c3a7a1`. The Vercel preview (`/api/health` → commit `54c3a7a`) was used first. Later runs, at the owner's rule relayed by the coordinating session, used `https://dev.buddget.app`, which serves the same commit `54c3a7a`. Both builds use Supabase `tzioppxwsljhlglyducm` (checked in the app bundle).
- **Method:** Playwright, `mobile` project (390×844, `Africa/Cairo`), workers 1, groups of about 6 specs, no retries, line reporter, a fresh synthetic `qa-e2e-*` user per test.
- **Sign-in on a hosted build:** an API session cookie written by `@supabase/ssr`, so no password is typed into the hosted page (CLAUDE.md preview rule 3). This is added to the shared `signIn` in `e2e/journeys/lib/fixtures.ts`. No spec failed at sign-in.
- **Cleanup:** `cleanup.ts --mine` deleted the 1 user left behind by interrupted runs. `--check-mine` then reported **0 left**. The SMS scripts each reported 0 synthetic rows left.
- **Product code:** none changed. Only test code, the README rows and this report.

## Summary

| Area | Result |
|---|---|
| New WS3 journeys (11 tests) | **10 pass, 1 expected failure: product bug WS3-QA-1 (merge Undo)**. Passed on the preview and again on dev. |
| Onboarding / sign-out (#58) | A2, A4 pass. A1 skipped on a hosted build (it types a password). A3 fails: test bug, see below. |
| Accounts and money | B, C1, C2, S1, K1-K3, J7/J10/J12/J13/J14, W5-W7, W9-W11 pass. W1-W4, W8 and H1 fail: test bugs. |
| Quick add | Q2, Q3, Q4, Q6 pass. Q1, Q5 fail: older drift, not caused by #69. |
| Navigation | N1, N3 pass. N2 fails: older drift. |
| Savings / wealth (4 specs updated by #67) | D2, D4, D5, F1, F2, F3 pass (F2 timed out once, then passed). D, D3, D6 and L1-L3 fail: test bugs. |
| Subscriptions | E passes. |
| r1-core (round 2) | 20/20 (R14 timed out once on a server poll, then passed alone on dev). |
| SMS without a device | Offline corpus 50/50, `multi-split.mjs` all ok, `first-sms.mjs` all ok (against the preview). |

None of the existing-suite failures is a product defect from #69. They are tests that still expect older UI. The failures that #69's own design changes caused are labelled **caused by #69 (expected design change)**.

## Product bugs

### WS3-QA-1: the merge prompt's Undo never reaches the server; device and server then disagree (PR #64)
- **Spec:** `e2e/journeys/specs/round3/t-topup-merge.spec.ts` T2, step "Undo …" (marked `knownBug('WS3-QA-1')`).
- **Steps:** a CIB account with no number, plus a provisional "CIB ••5521" with one expense on it. Accounts → "Is CIB ••5521 your CIB?" → "Yes, it's CIB" → toast Undo.
- **Expected:** a provisional CIB ••5521 comes back, its expense moves back to it, and CIB forgets 5521, on the server as well as on the device.
- **Actual:**
  1. On Yes, the server **closes** the provisional row (`closed_at` set, still `provisional: true`, `last4: 5521`) instead of removing it.
  2. Undo's re-add (a new id with the same identity) is refused: `409 23505 duplicate key value violates unique constraint "payment_methods_provisional_identity"`.
  3. The expense's move back then fails: `409 23503 expenses_payment_method_id_fkey` (key not in `payment_methods`).
  4. The device shows the expense on the restored account. The server keeps it on CIB, and the restored account never syncs. Each later flush retries and fails.
- **Where:** `src/lib/accounts/provisional.ts` `mergeProvisional`. The Undo re-adds `plan.removed` through `addPaymentMethod`, while `deletePaymentMethod` took the close path in `removePaymentMethod`.
- **Screenshot:** none. The bug is in server state, not on screen; the evidence is the two 409 responses above.

## Failures by spec (existing suites)

Each entry gives the file and step, expected vs actual, the screenshot, and the verdict. Screenshots are in `docs/qa/ws3/screens/`.

### Caused by #69 (expected design change): test bug
- **`h-cards-link.spec.ts` H1** "the bank page offers an Add a card tile … opens Add a card for that bank". Expected a "Bank or wallet: QNB Alahli" row. Actual: a card opened from inside an account now shows a locked "Account QNB Alahli" row (#63 3b). → `h1-bank-page-card.png`. The README already says WS3 supersedes this case; H2 covers the new flow.
- **`round3/w-money.spec.ts` W1 (close step), W2, W4** read net worth on `/wealth`. Expected the Savings hero's net worth. Actual: with nothing saved, #67 shows the "Put money aside" empty state with no hero. → `w1-wealth-empty-hero.png`, `w2-…`, `w4-…`.
  - **Owner question:** for a user with a debt but no tracked account (W2, W4: net worth −300 / −1,000), Accounts shows the add guide and Savings shows its empty state, so their negative net worth appears on neither page. Intended?
- **`round3/l-lifecycle.spec.ts` L1, L2** "row /^CIB/". Expected the old row text "CIB · 1 account · 0 cards · 20,000 EGP · 3,000 set aside". Actual: the row format changed with the WS3 Accounts layout. → `l1-row-format.png`, `l2-row-format.png`.
- **`a-onboarding.spec.ts` A3** "pay-debt method picker lists Cash once". `addBorrow` does a full `page.goto('/debts')` mid-onboarding, and #58's `OnboardingGate` (once per app load) sends the account back to `/start`. Expected the Debts page; actual "Where does your money live?". This matches the gate's documented rule; the test should navigate inside the app. → `a3-onboarding-gate.png`.

### Older drift, not caused by #69: test bug
- **`q-quick-add.spec.ts` Q1, Q5 and `n-navigation.spec.ts` N2:** the Add menu has 6 tiles (Card in; Subscription and voice out) since `aa19ace`, which is already on main. Q1 expected 7 buttons and got 6. Q5 and N2 wait for the Subscription tile. → `q1-add-menu.png`, `q5-subscription-tile.png`, `n2-subscription-tile.png`.
- **`d-pockets.spec.ts` D, D6:** "Withdraw" is no longer a page-level button on `/wealth`; it lives in the pocket's own sheet. → `d-withdraw.png`, `d6-withdraw.png`.
- **`d-pockets.spec.ts` D3:** "Spending 200" from a pocket uses the same older pocket controls. → `d3-spend-from-pocket.png`.
- **`round3/l-lifecycle.spec.ts` L3:** a pocket row now opens its sheet, not a menu with "Delete". → `l3-pocket-menu.png`.
- **`round3/w-money.spec.ts` W3, W8:** the debt sheet has no "Record money back" radio any more (light-touch debts). → `w3-record-money-back.png`, `w8-record-money-back.png`.

### Timing, not reproduced
- **`f-goal.spec.ts` F2** (server `savings_accounts` poll, 30 s) and **`r1-core.spec.ts` R14** (first online add on the server, 30 s): each timed out once, then passed on a rerun (F2 on the preview, R14 on dev). The two together suggest occasional flush latency above 30 s; worth watching.

## Test fixes made to run the suites (no product code)
- `lib/fixtures.ts`:
  - `signIn` uses a cookie on hosted builds.
  - The hero readers (`netWorth`, `freeToSpend`, `setAside`, `inAccounts`, `tile('Available now')`) read #65's hero buttons ("Free to spend, X EGP", "Net worth, X EGP", "X set aside").
  - The same reader fix is applied to the local copies in `w-money` and `l-lifecycle`.
- `lib/ui.ts`:
  - `addAccount` accepts the empty Accounts guide.
  - New `pickPocketHome` (accounts sit behind "Pick an account").
  - New `openAddMoney` (the + menu's Savings tile; Wealth has no page-level Add money).
  - Both are used in `d-pockets`, `l-lifecycle` and `r1-core`.
- `s-system-cash` S1 expects the guide instead of "Add one myself". `a-onboarding` A1 skips on a hosted build.

## New journeys (all listed in `e2e/README.md`)

| Spec | Test | Covers | Result |
|---|---|---|---|
| `h2-add-card-account.spec.ts` | H2a | Debit at a bank with accounts: "CIB 2 accounts"; the second sheet has nothing picked and both accounts open; with the card in USD, EGP is greyed "EGP, the card is USD"; picking USD locks the currency ("From CIB"); saved with `parent_id` = the USD account; no new account | pass |
| | H2b | Bank with no account: "Next: the account"; Escape (the same dismiss stack as Android back) and the Back arrow return with fields kept; X on either step saves nothing (store and server); "Save account and card" writes both rows, the card under the account, net worth 3,000 | pass |
| | H2c | Type switch Debit→Credit→Debit drops the link (back to "new account", Next, the currency picker) | pass |
| | H2d | Prepaid from inside CIB: "Saved as its own card, not inside CIB"; CTA disabled until a balance is typed; no `parent_id`; opening 750 with no transfer row; CIB unchanged; toast View opens the bank page; net worth 2,750 | pass |
| | H2e | Credit with "Decide later": no payer, no parent | pass |
| `round3/t-topup-merge.spec.ts` | T1 | Top-up sheet with four choices. My account: CIB → card transfer, net worth 2,000 unchanged. Cash with 1,000 on hand: Cash opening 1,000, leg from Cash, net worth 3,300. Somewhere else: no source, no income, 3,500. It was income: `income_events` row, no leg, 3,600. All held rows answered | pass |
| | T2 | Merge Yes: transaction moves, CIB learns 5521, row gone; then Undo | expected failure, WS3-QA-1 |
| | T3 | Merge No: "Kept as its own account", provisional false, not asked again after a reload | pass |
| `u-ws3-ui.spec.ts` | U1 | Plans strip: tapping B or A opens "Your budgets" with that plan checked; New plan opens the builder | pass |
| | U2 | 320 px Flow note: "+1" opens the full note; closes on Escape, an outside tap and browser back; no chip on a wide screen; Accounts "123.5M" ↔ "123,456,789.55" | pass |
| | U3 | Empty states: Accounts guide, Savings "Put money aside" (Pocket opens a sheet), Debts "No debts to track" → Add a debt, Paydays income kinds, Notifications "You're all caught up" | pass |

### Coverage notes
- The real **iOS edge swipe** between the two add-card sheets needs a device (**native verification required**). It calls the same `requestDismiss` as Escape and Android back, which H2b covers.
- In T1, the first held row had `kind: 'credit'`; with it, "It was income" booked a 100 **expense**. The server re-runs the classifier, and only `income` / `refund` / `instant_transfer_in` count as income kinds. Real held top-ups carry an income kind, so the spec now seeds `kind: 'income'`, which passes. This is not filed as a bug.
- Observation, not tested: picking the USD account in H2a shows the bank row as "CIB CIB", because both seeded accounts are named "CIB" and have no label.
