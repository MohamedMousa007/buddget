# WS3 design round 2 on dev 7c24b6e

Checked 2026-11-29 on `https://dev.buddget.app`.
- `/api/health` reported commit `7c24b6e`, which equals `origin/integration/ws3-open-prs` and `origin/dev` (7c24b6eb).
- The app bundle uses the same Supabase project as the seed (`tzioppxwsljhlglyducm`).
- Round 1 is in `docs/qa/ws3/design-report.md` (findings 1 to 25 below keep their numbers).
- The mockup is still `docs/mockups/owner-round/owner-round-v2.html`.

**Method**
- The same scripts as round 1 (`e2e/ui/ws3/`): `seed.mjs` and `capture.mjs`.
- Round 2 additions:
  - desktop dark at 1280 and 1440
  - a debt-only user
  - Prepaid saves read back from the server
  - "+N" with long notes (`round2.mjs`)
- Synthetic `qa-e2e-ws3-*` users only. Sign-in sets the API session cookie, and every seeded capture stopped unless a seeded merchant was on screen.
- Cleanup `--check-mine`: **0 left** (ledger 12, still on the server 0). One delete hit a 504 mid-run and was retried by the cleanup.
- Screenshots are not committed (brief). They are kept locally under `docs/qa/ws3/shots/r2/` and can be shared on request.

## Status of round-1 findings

| # | Round 1 | Round 2 status | Evidence |
|---|---|---|---|
| 1 | Prepaid with a default name over 24 characters never reached the server | **Fixed** | Server rows: "CIB Prepaid ••3380" (from inside CIB Current, no parent) and "Banque du Caire Prepaid ••6677" (30 characters) both saved, no 4xx and no "can't be saved" banner. The live limit is 40 (0373). A custom provider name over about 26 characters was **not tested**: my script could not drive "Add it by name". |
| 2 | Other-currency account not greyed | **Fixed** | CIB Dollar is greyed with "USD, the card is EGP" once the card is EGP |
| 3 | Prepaid from inside an account named after the account | **Fixed** | Row "Bank: CIB · Saved as its own card…", name "CIB Prepaid ••3380", toast "Saved under CIB as its own card · View" |
| 4 | Flow hero 154.5px | **Fixed** | Flow 150.75 at 320, 360 and 390, and 151 on desktop. All five heroes are 150.75 at every width, also with 6- and 7-digit amounts. |
| 5 | Account step details | **Mostly fixed** | HSBC step: "For your debit card ••9032", Bank and Currency locked, "Balance today · Optional", Last 4, Name "HSBC Egypt Current". **Still open:** the account-number hint ("{Bank} messages show the account number") is absent. The CIB "new account" step shows no Last 4 row. |
| 6 | Debit picker and type bar | **Mostly fixed** | Type bar is Debit, Credit and Prepaid only, before and after a bank. Picker title is "Bank or wallet" and valU is gone. **Still open:** Meeza ("Prepaid card") is still in Popular for a Debit card. |
| 7 | Bank-accounts sheet: back arrow, search, order | **Fixed** | ← and ×, no search, CIB Current before CIB Dollar |
| 8 | Notifications "Needs you" empty tab hand-rolled | **Fixed in code, not seen** | `NeedsYouList.tsx` renders the positive section `EmptyState`. Fresh accounts now get a "Check your week" item, so the empty tab could not be reached on screen. |
| 9 | Top-up preselect and radio | **Partly fixed** | Radio marks show and My account is preselected. **Still open:** the default source is the newest account in the card's currency even when it holds no balance ("HSBC Egypt Current · Set balance"). The mockup's rule is the account that just sent the money. |
| 10 | Debts unit cut at 320 | **Fixed** | "138,420 EGP" in full at 320 |
| 11 | Touch targets under 44px | **Partly fixed** | Hero figure and note buttons now carry a 44px `::after` hit area (measured live). **Still under 44:** the sheet × on Add card, Top up and Merge (32x32), the type bar (36 tall), Modern/Classic (36) and the segmented tabs (36). |
| 12 | Debts has no rail (approved, #68) | Unchanged, approved | Debts stays a 592px column at 1279 to 1920 with this data |
| 13 | Cash row truncated | **Partly fixed** | No ellipsis now, but "Cash on hand" wraps onto two lines beside a "Start tracking" pill. The mockup has a one-line "Cash · Not tracked yet" with a "Track" link. |
| 14 | Section empty-state buttons filled, 2a copy | **Buttons fixed**, copy open | "Add QNB account" and "Not listed? Add it by name" are outline buttons. The 2a copy is still "Nothing called "Banqx"" with "Check the spelling…", not 'No bank called "…"' with 'Add "…"'. |
| 15 | "—" in the Debts empty note | **Fixed** | The note line is blank |
| 16 | Add card twice in the account sheet | **Fixed** | Only the dashed "Add a card" slot remains |
| 17 | No subtitle inside an account; "CIB Current Debit" | **Fixed** | Subtitle "CIB Current", name "CIB Debit" |
| 18 | Merge "No" as a text link | **Fixed** | Outline button |
| 19 | Plan bar equal chips | **Fixed** | Segments are proportional to each block's share |
| 20 | Prepaid "Required" as a helper line | Unchanged (ambiguity) | Still "Required. 0 is fine" under the row |
| 21 | Arabic copy | **Mostly fixed** | "آخر 4 أرقام للبطاقة · اختياري". The default name is still "CIB خصم" (the mockup keeps "CIB Debit"). |
| 22 | No "{Bank} is short" in the Accounts note | Unchanged (ambiguity) | Short shown on the tile only |
| 23 | "Still owed" vs "You owe" | Unchanged (ambiguity) | |
| 24 | Pending rows arrive late and push content | Unchanged | Seen again on Accounts |
| 25 | `/budget` redirects to `/budget-setup` after sign-in with plans | **Still open** | 8 of 8 attempts redirected (light and dark) before the page later rendered the plans |
| — | Debt-only Accounts guide | **Fixed** | "Add your accounts to see your net worth. Your debts are already counted." No net worth figure. |

## Previously not verified

| Item | Round 2 |
|---|---|
| 3c "Saved" | **Verified.** The HSBC bank page shows "HSBC Egypt Current · Add a balance to include it · Set balance" with the card under it. |
| 3e unfolded list | **Verified.** Name, digits and what is free, with a check on the chosen one. The card itself is excluded and another prepaid card is listed. |
| Plans strip in dark | **Verified** |
| Desktop dark | **Verified** at 1280 and 1440 (Flow, Accounts, Debts). No item in two places in light or dark at 1279, 1280, 1440 or 1920. |
| "+N" chip | **Still not reachable.** With a set-aside of 2,469,134, owed on cards 8,420, money in 234,567.89 and out 132,046.78, every note still fit on one line at 320 and 360. No chip appeared on Accounts, Debts, Flow or Savings. |
| Largest text size | Not tested |

## New deviations, ranked

1. **Medium bug (1): at 320px, figures with cents run into the side figure.**
   - Accounts: "51,712.91" touches and overlaps the net worth "−18,287.09".
   - Flow: "132,046.78" overlaps "0/day · budget used up".
   - The mockup rule is "a figure is never cut". `ExactFigure` / `useShrinkToFit` does not shrink enough when both figures are long.
   - Shots: `r2/1-hero-accounts-320-long-L.png`, `r2/1-hero-flow-320-long-D.png`.
2. **Low bug (dev host only):** a floating Buddgy button sits over content on every page. It covers row icons at 390, the bank page's "Accounts" back link, and the desktop sidebar's "Budget" item at 1440. It was not on the vercel.app preview with the same commit, so check the flag or host config.
3. **Low bug:** at 320 and 390, the CIB tile's meta truncates to "2 ac…" / "2 accounts · 0 c…" beside large balances.
4. **Nit:** `ExactFigure.tsx:37` has `after:content-['']text-start` (missing space). The hit area still renders (content "" measured live), but the `text-start` class is lost.

## Not verified
- Custom provider names long enough to pass 40 characters with " Prepaid ••1234".
- The empty Notifications tabs on screen.
- The "+N" chip and its card.
- The largest text size.
