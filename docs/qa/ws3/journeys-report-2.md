# QA report, round 2: WS3 journeys on dev 7c24b6e

- **Build:** `https://dev.buddget.app`, `/api/health` commit `7c24b6e` = `integration/ws3-open-prs` @ `7c24b6eb`. The bundle points at Supabase `tzioppxwsljhlglyducm`.
- **Method:** Playwright, mobile project (390×844, Africa/Cairo), workers 1, groups of about 6 specs, no retries, line reporter. Sign-in uses API session cookies written by `@supabase/ssr`; no password is typed into the hosted page.
- **Users:** fresh synthetic `qa-e2e-*` users, deleted at the end. `cleanup.ts --check-mine` reports **0 left**.
- **Product code:** none changed. Spec updates only. No screenshots committed.

## Summary

| Scope | Result |
|---|---|
| New WS3 specs (h2-add-card-account, round3/t-topup-merge, u-ws3-ui), 11 tests | **11/11 pass** after the spec fixes listed below |
| WS3-QA-1 (merge Undo) | **Fixed.** T2 passes with no known-bug marker; the same provisional row reopens |
| Round-1 failures and blocked specs: H1, W1-W4, W8, L1-L3, A3, Q1, Q5, N2, D, D3, D6, F2, R14 | All pass, except **D3, now `test.fixme` (owner question)** |
| Full money and accounts pass (d-pockets, f-goal, h-cards-link, k-accounts-flow, round3 j / l / w-money, b, c, s, r1-core) | All pass, except D3 (`fixme`) |
| Onboarding, quick add, navigation | A2-A4, Q1-Q6, N1-N3 pass; A1 skipped (hosted build) |

No product bug was found in round 2.

## Spec fixes: tests that still expected older UI

| Spec | What changed in the app | Fix |
|---|---|---|
| `h2-add-card-account` H2a, H2b, H2c, H2e | The provider picker is titled "Bank or wallet" (was "Choose provider"); the card's field is "Card last 4" (was "Last 4 digits"), from `edbc995` | Match both names |
| `h-cards-link` H1 | WS3 replaced the add-time link and its provider-switch re-link. A card added from a bank page is locked to that account ("Account QNB Alahli", no provider row). A new card picks its account on the bank's accounts sheet. The edit sheet's link row is "Linked account" (was "Uses") | Steps 1-2 rewritten to the WS3 flow; the edit and move steps are kept |
| `q-quick-add` Q1, Q5 · `n-navigation` N2 | The Add menu has six tiles: Card in, Subscription and voice out (`aa19ace`). Card opens over the menu, which stays behind, inert | New tile list; Q5 covers Receipt and Card; N2 opens Card instead of Subscription; the menu is matched by its exact name "Add" |
| `round3/w-money` W1, W2, W4 | Net worth is shown only once an account or holding is tracked (`826dd7d`); Savings with nothing saved shows its empty state | W1 reads net worth on Accounts only; W2 and W4 assert that no net worth is shown (W2's snapshot check is kept) |
| `round3/w-money` W3, W8 · `round3/l-lifecycle` L1 | A debt's sheet takes repayments through "Add repayment" (opens "Record money received") | Click "Add repayment" |
| `d-pockets` D, D6 · `round3/l-lifecycle` L1, L3 | A pocket row opens its sheet. An outside pocket offers Withdraw; a pocket held in an account offers Release; Delete sits in the sheet's More actions | New `openPocketSheet` helper in `lib/ui.ts`; D6 and L1 step 6 use Release |
| `round3/l-lifecycle` L1, L2 | The account row reads "CIB 1 account · 0 cards 20,000 EGP 17,000 free" | `row()` reads the "free" figure |

## Owner question (D3, marked `test.fixme`)

`d-pockets` D3 [S-2] checks that **spending or paying a debt from a pocket held in an account** moves the account.

In this build a held pocket's sheet offers only **Add money** and **Release**, and its More actions menu holds only Edit and Delete. Spending or paying a debt straight from a held pocket therefore has no entry point.

- **If that is intended:** D3 should be retired. D6 and L1 already cover Release.
- **If not:** the Withdraw-for-a-purpose sheet is missing for held pockets.

## Timing: server polls over 30 s, not reproduced

Six checks that wait for a client write to reach the server timed out once on dev, then passed on a rerun: A4, H1, R02, D5, W5 and L3.

- F2 and R14 did the same in round 1, on the earlier preview build.
- A probe measured three expenses written from the app reaching the server in **4.5-7.6 s**, with no failed requests.

So these are occasional slow flushes, not lost writes. Two options: raise the 30 s poll budget, or track flush latency on dev.

## Verification labels
- **Automated verification:**
  - the new WS3 specs (11/11), including WS3-QA-1's fix;
  - every round-1 failure except D3;
  - the full money and accounts suites.
- **Blocked:**
  - D3, pending the owner's answer above;
  - A1, because sign-up through the form would type a password into a hosted page (preview rule 3).
- **Native verification required:** the iOS edge swipe between the two add-card sheets (unchanged from round 1).
