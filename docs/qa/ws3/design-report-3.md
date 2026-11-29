# WS3 design round 3 on dev 258dfff

Checked 2026-11-29 on `https://dev.buddget.app`.
- `/api/health` reported `258dfff`, which equals `origin/integration/ws3-open-prs` and `origin/dev` (258dfff1). It is the same Supabase project as round 2.
- Round 1 is `design-report.md` and round 2 is `design-report-2.md`; item numbers follow them.

**Method**
- The script is `e2e/ui/ws3/round3.mjs`, which prints one `CHECK` line per measurement. It runs after `seed.mjs` and uses one synthetic `qa-e2e-ws3-*` user.
- An extra HSBC account with no balance was added, the round-2 failing case for #9.
- Cookie sign-in. The run stops unless a seeded merchant is on screen.
- **Hit boxes** are measured, not visual boxes: from the control's centre outward with `elementFromPoint`, so `::before`/`::after` hit areas count.
- **Overlap** is measured from the leaf text rectangles of the hero's number row.
- **Cleanup:** `--check-mine` reports **0 left** (ledger 13, still on the server 0).
- Screenshots are not committed.

## Status of the items left open in round 2

| Item | Status | Measured |
|---|---|---|
| Hero heights | **Pass** | Flow, Accounts, Debts, Goals and Savings are 150.75px at 320, 360 and 390 |
| Debts label "You owe" | **Fixed** | The hero label reads "YOU OWE" |
| New #1: 320px figures with cents overlap the side figure | **Fixed** | At 320 on Accounts, "51,712.91" ends at x=148 and "EGP" at 180; the net worth starts at 198, an 18px gap. At 360 the gap is larger. Flow at 320: "132,046.78" and "0/day · budget used up" have a 14.8px gap (360: 32.6px). |
| #5 account-number hint (HSBC-style banks) | **Fixed** | The HSBC step shows "Account last 4 · HSBC Egypt messages show the account number · optional". The CIB step shows no Last 4 row and no hint, as intended for banks whose messages carry no account number. |
| #6 Meeza out of the Debit picker | **Partly fixed** | Popular is now NBE and CIB only. **Still open:** Meeza is still in the Debit picker's full list ("All providers"), and searching "Meeza" finds it. |
| #9 top-up default source | **Fixed** | My account is preselected with "From CIB Current · 5,480 EGP free". The newer HSBC account with no balance is not chosen. |
| #11 touch targets (hit box) | **Fixed** | All hit boxes are now 44px tall: <br>- Add card, Top up and Merge sheet ×: 44x44 (visual 32x32) <br>- Type bar Debit/Credit/Prepaid: 116x44 (visual 36 tall) <br>- Modern: 162x44 <br>- Flow "All": 76x44 at 320 and 98x44 at 390 (visual 36) <br>- Debts "Borrow": hit height 44 <br>- "Mark all read": 108x44 (visual 24) <br>- Hero figure and note buttons: 44px `::after` (round 2) |
| #13 Cash row on one line | **Fixed at 390, open at 320** | At 390, "Cash on hand" is one line with a "Track" pill and no clipping. At 320 the one-line title overflows its box (scrollWidth 102 > 85) and runs under the "Track" pill. |
| #14 'No bank called "…"' copy | **Partly fixed** | Wallet picker (Add account): 'No bank called "Walletx"' with 'Add "Walletx"'. **Still open:** the Add card bank picker still shows 'Nothing called "Banqx"' with "Check the spelling…" and "Not listed? Add it by name". |
| #21 Arabic default name and strings | **Fixed** | The Name field's default is "بطاقة خصم CIB" (placeholder) and the card-number label is "آخر 4 أرقام للبطاقة · اختياري". The card face still shows the type word in its corner ("CIB خصم"), which is the face's label, not the name. |
| #24 pending rows shift the bank list | **Fixed** | The Banks heading position was sampled every 200ms for 8s from first paint: 0 moves at 320 and 390 |
| #25 /budget after sign-in with plans (5 attempts) | **Content fixed; URL still `/budget-setup`** | In 5 of 5 fresh sign-ins the page showed the budget (Month/Plan, hero, "Plans 2" strip). It was empty once at 4s, which loaded later. The address still ends at `/budget-setup`: navigation goes `/budget` → `/budget` → `/budget-setup`, also on a second visit. A reload or shared link lands on the setup route. |
| #2 Buddgy button clear of the sidebar and content | **Sidebar fixed; content open** | At 1280 and 1440 the orb sits at x=184, right of the 176px sidebar, and clears Accounts and Budget. It covers Flow's day heading and a transaction row ("Thursday", "Uber …"). At 390 it rests at (8, 620) and covers a bank tile on Accounts (Banque Misr's prepaid card face), budget lines on Budget, and a day heading and row on Flow. The orb can be dragged, so this is its resting place. |
| #3 bank tile meta not truncated | **Fixed at 390, open at 320** | At 390 every tile meta fits on one line ("2 accounts · 0 cards"). At 320 the CIB meta breaks over four lines ("2 / accounts / · 0 / cards"), the Vodafone and HSBC metas wrap to two lines, and the names truncate ("Vodafon…", "HSBC E…"). |

## New deviations, ranked
1. **Low bug:** the `/budget` address is replaced with `/budget-setup` even though the budget page renders (#25 above). Back/forward and shared links point at the setup route.
2. **Low bug (320 only):** "Cash on hand" runs under the "Track" pill (#13).
3. **Low bug (320 only):** bank tiles wrap their meta over up to four lines and truncate the bank name (#3).
4. **Low bug:** the Buddgy orb's resting place covers content on phone and on desktop Flow (#2).
5. **Low bug:** Meeza is still in the Debit picker's full list (#6).
6. **Low bug:** the Add card bank picker keeps the old no-match copy (#14).

## Not verified
- The "+N" chip. No note overflowed in round 2 even with 7-digit amounts.
- Custom provider names long enough to exceed 40 characters.
- The empty Notifications tabs on screen: fresh accounts get a "Check your week" item.
- The largest text size.
