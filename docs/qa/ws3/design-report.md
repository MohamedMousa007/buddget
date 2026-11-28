# WS3 design vs mockup on PR #69

Checked 2026-11-28 against the PR #69 Vercel preview, deployed commit `54c3a7a` (`/api/health`), which is the head of `integration/ws3-open-prs` (54c3a7a1). The mockup is `docs/mockups/owner-round/owner-round-v2.html`. Approved deviations are the ones named in the bodies of PRs #63 to #68.

## Method
- Synthetic users `qa-e2e-ws3-*@buddget-qa.test`, created confirmed with the service role and signed in with an API session cookie (the hosted-preview rule). Rows were seeded with the service role (`e2e/ui/ws3/seed.mjs`):
  - Accounts: CIB Current (no number), CIB Dollar USD ••7740, NBE Payroll ••7713, and a provisional CIB ••5521 with 3 spends.
  - Cards and wallets: a QNB credit card ••6019 with no QNB account, Banque Misr Prepaid ••1234, Vodafone Cash.
  - Prompts: a held 1,500 top-up (`failure_code = top_up_source`) on the prepaid card.
  - Other data: 3 debts, a goal with savings, and 2 budget plans (Balanced active, Ramadan).
  - A separate user with no seed covered the empty states.
- Captures were made with Playwright (`e2e/ui/ws3/capture.mjs`, `extra.mjs`).
  - Phone: 390x844 in light and dark. Dark needs `user_settings.theme = 'dark'` because the app ignores the system scheme.
  - The Add card sheet in Arabic, light and dark.
  - Flow, Accounts and Debts at 1279, 1280, 1440 and 1920.
  - Hero heights measured from `main section.rounded-3xl` at 320, 360 and 390.
  - Touch targets under 44px listed from the DOM.
- Mockup frames were rendered from the HTML by `e2e/ui/ws3/mockup.mjs`: every Today/Proposed column at 390 in light and dark, and section 5 also at 1440.
- Screenshots are at 1x to keep the commit small. App shots are in `shots/app/` (`-L` light, `-D` dark) and mockup frames in `shots/mock/`. Run logs with raw measurements are `shots/log-*.txt`.
- Cleanup: `cleanup.ts --mine` deleted the users still on the server, and `--check-mine` reports **0 left** (ledger 7, still on the server 0).

## Hero heights (item 1: all heroes must be 151px)

| Hero | 320 | 360 | 390 | desktop |
|---|---|---|---|---|
| Flow | **154.5** | **154.5** | **154.5** | **155** |
| Accounts | 150.75 | 150.75 | 150.75 | 151 |
| Debts | 150.75 | 150.75 | 150.75 | 151 |
| Goals | 150.75 | 150.75 | 150.75 | n/a |
| Savings | 150.75 | 150.75 | 150.75 | n/a |

150.75 is the class arithmetic the PR names as 151. Tapping Net worth to show the exact amount keeps the Accounts hero at 150.75. Flow is 3.75px taller: its note row ("↓ 0 in · ↑ −8,590 out") measures 23.25px, while the other heroes' note row is 19.5px.

## Deviations, ranked by severity

Each row is labelled **Bug** (product bug), **Approved** (named in a PR body) or **Ambiguity** (the mockup does not decide).

### Critical
1. **Bug. A new prepaid card is never saved to the server when its default name is longer than 24 characters.** (3d)
   - **What happens:** the sheet saves the default name "{Provider} Prepaid ••1234" into `label` (`PaymentMethodSetupSheet.tsx:299`). The database allows at most 24 characters (`payment_methods_label_len`, migration 0182). The insert fails with 400 / 23514, and the app shows "1 item can't be saved to the cloud and was set aside".
   - **Server state afterwards:** no `prepaid_card` row is written.
   - **Reproduced twice:** from inside CIB Current ("CIB Current Prepaid ••3380", 26 characters) and from the main Add card flow ("Banque du Caire Prepaid ••6677", 30 characters).
   - **Scope:** the mockup's own example, "Banque Misr Prepaid ••1234", is 26 characters, so most Egyptian bank names hit this.
   - Shots: `3d-inside-prepaid-filled-L`, `3d-after-saving-toast-L`, `3d-cib-bank-page-after-prepaid-L` (the card shows locally, with the banner).

### High
2. **Bug. An other-currency account is not greyed when the card's currency is set.** (3b)
   - Once the card is EGP (after picking CIB Current, currency "From CIB Current EGP"), reopening CIB's accounts still offers CIB Dollar as a normal row.
   - The mockup (council fix 2) shows it greyed with "USD, the card is EGP".
   - Pair: `mock/card-04-card-currency-already-egp-light` vs `app/3b-cib-accounts-currency-egp-L`.
3. **Bug. Prepaid from inside an account names the account where it should name the bank.** (3d)
   - **Where:** the locked row reads "Bank: CIB Current · Saved as its own card, not inside CIB Current". The default name is "CIB Current Prepaid ••3380". The toast reads "Saved under CIB Current as its own card".
   - **Mockup:** "Bank: CIB", "CIB Prepaid ••3380", "Saved under CIB as its own card". The saved card is listed on the bank page as "CIB Current Prepai…", which looks like it belongs to the account.
   - **Linked to finding 1:** the longer name is also what pushes it past 24 characters.
   - Pair: `mock/card-12-from-inside-cib-current-prepaid-light` vs `app/3d-inside-prepaid-L`; `mock/card-13-after-saving-light` vs `app/3d-after-saving-toast-L`.
4. **Bug. The Flow hero is 154.5px (155px on desktop), not 151px.** (1) The cause is the note row with arrow icons (see the table above). Pair: `mock/hero-02-proposed-light` vs `app/1-hero-flow-L`.

### Medium
5. **Bug. The 3c account step does not match "Add account, prefilled".**
   - Missing: the subtitle "For your debit card ••9032", the Currency row, and the account-last-4 hint ("{Bank} messages show the account number").
   - The balance is a large "Balance today 0 EGP" header instead of the optional "Balance now" row.
   - Name defaults to "CIB", not "CIB Current".
   - Pair: `mock/card-07-add-account-prefilled-light` vs `app/3c-account-step-L`. Back (Escape) returns to the card form with its fields kept: `app/3c-back-to-card-form-L`.
6. **Bug. The Debit bank picker and the type bar still offer types the decisions removed.** (3a)
   - **Before a bank is chosen:** the type bar shows Debit · Credit · Prepaid · BNPL · Other. The decision says "Prepaid, not Other", with valU kept in pay-later. Once a bank is picked, only Debit · Credit · Prepaid show.
   - **Picker contents:** the Debit picker's Popular list includes Meeza (Prepaid card) and valU (BNPL).
   - **Title:** it reads "Choose provider", not "Bank or wallet".
   - Pair: `mock/card-02-proposed-card-type-debit-light` vs `app/3a-bank-picker-debit-L`, `app/3g-add-card-sheet-L`.
7. **Bug. The bank's accounts sheet has no back arrow.** (3b) The mockup header has ← and ×; the app has only ×. The app also adds a search field the mockup does not draw, and lists CIB Dollar before CIB Current. Pair: `mock/card-03-currency-not-set-yet-light` vs `app/3b-cib-accounts-L`.
8. **Bug. The Notifications "Needs you" empty tab is still hand-rolled.** (2f) It shows a bell and "Nothing needs you right now." instead of the positive section `EmptyState` ("You're all caught up"). Pair: `mock/empty-13-proposed-light` vs `app/2f-notifications-needs-you-L`.
9. **Bug. The top-up "best guess" is wrong for this message.** (3e)
   - **What happens:** no choice is preselected. When My account is picked, it defaults to "From CIB Dollar 1,250 USD free" for an EGP top-up. The mockup shows CIB Current, the same-currency account.
   - **Looks:** the four choices have no radio indicator.
   - Pair: `mock/card-15-proposed-light` vs `app/3e-topup-sheet-L`, `app/3e-my-account-chosen-L`.
10. **Bug. At 320px the Debts hero cuts its unit:** "138,420 E…". The mockup rule is "a figure is never cut". Shot: `app/1-hero-debts-320-L`.
11. **Bug. Touch targets under 44px on WS3 parts:**
    - the Accounts hero's "60,000 set aside" note button: 95x20
    - the Free-to-spend / Net worth figure button: 42px tall
    - the × close on the Add card, Top up and Merge sheets: 32x32
    - the Add card type chips: 38px tall
    - Older controls also measure under 44 (segmented tabs 36, "Start tracking" 36, "Mark all read" 24).
12. **Approved (#68 open point 1). Debts never shows a rail at any width with this data.** Its only rail content is a schedule, so at 1440 and 1920 Debts is the old 592px column. Flow and Accounts split from 1280 as built. Pairs: `mock/desktop-04-proposed-debts-light-1440` vs `app/5-desktop-debts-1440`.

### Low
13. **Bug. The Cash row in the first-account guide (2b) is cut off.** Its title truncates to "Cash o…" beside a "Start tracking" pill and a menu. The mockup shows "Cash · Not tracked yet" with a "Track" link. `app/2b-accounts-empty-L`.
14. **Bug. Section empty states use a filled grey button where the mockup draws an outline button** ("one outline button at most"). This covers "Add QNB account" (2c) and "Not listed? Add it by name" (2a).
    - The 2a copy also differs: "Nothing called "Banqx" / Check the spelling…" where the mockup has 'No bank called "Banq"' with 'Add "Banq"'.
    - Pairs: `mock/empty-02-section-inside-a-screen-or-sheet-light` vs `app/2a-picker-no-match-L`; `mock/empty-07-proposed-light` vs `app/2c-qnb-bank-page-L`.
15. **Bug. The Debts hero shows a "—" glyph in an empty note** (`DebtPortfolioHero.tsx:67,87`). The mockup keeps the empty line blank. `app/1-hero-debts-L`.
16. **Bug. The CIB Current account sheet offers Add card twice:** the "Add card" pill and the dashed "Add a card" slot. `app/3d-cib-current-sheet-L`.
17. **Bug. From inside an account, the Add card sheet has no subtitle naming the account or bank.** The mockup shows "CIB Current" under "Add a card". The default debit name is "CIB Current Debit", where the mockup has "CIB Debit". `app/3d-inside-debit-L`.
18. **Bug. On the merge sheet (3f), "No, it's a different account" is a text link** where the mockup draws an outline button. Pair: `mock/card-19-proposed-light` vs `app/3f-merge-sheet-L`.
19. **Bug. The plans strip draws its colour bar as equal chips.** The mockup sizes the bar segments by the plan's shape. Card widths are 214px as specified. Pair: `mock/plans-02-proposed-light` vs `app/4-plans-strip-L`.
20. **Ambiguity. Prepaid "Balance on card now" puts "Required. 0 is fine" in a helper line under the row.** The mockup has an inline "Required" badge. `app/3d-prepaid-form-L`.
21. **Ambiguity. Arabic copy differs from the mockup.**
    - "آخر 4 أرقام · اختياري" vs the mockup's "آخر 4 أرقام للبطاقة" plus "اختياري".
    - The default name is "CIB خصم" vs "CIB Debit".
    - The BNPL chip is cut at the sheet edge.
    - The new strings need a native read (already flagged in #63).
    - Pair: `mock/arabic-01-proposed-arabic-light` vs `app/AR-back-in-form-L`.
22. **Ambiguity. The Accounts hero note has no "{Bank} is short" part.** The short amount appears only on the bank tile ("Short 23,490"), while the mockup puts it first in the note.
23. **Ambiguity. The Debts hero label reads "Still owed"**, while the mockup says "You owe".
24. **Bug (likely older). Pending rows on Accounts appear a few seconds after the page.** This covers the top-up row and the merge row, and it pushes Banks down after first paint (seen in Arabic).
25. **Bug (likely older). The first `/budget` visit after a fresh sign-in redirects to `/budget-setup`** even with 2 plans. Seen twice. `app/4-budget-first-visit-setup-D`.
26. **Approved.**
    - Desktop rail from 1280, not 1100 (#68).
    - Rail headings reuse "Categories" for Budget lines (#68).
    - The plans header uses `SectionHead` at 17px (#66).
    - The empty Savings page keeps the Emergency fund row (#67).
    - The bank's accounts list uses `ProviderPickerSheet` items, not `AccountRow` + `CardStrip` (#63).
    - Account last 4 is optional for every bank (#63).
    - The Debts note copy keeps "paid" (#65).

### Matches the mockup
- 2b layout: the found-accounts row is absent because nothing was found.
- 2c: "No QNB account yet" section state.
- 2d Debts at page size, and Paydays with three starters and "Something else".
- 2d Wealth's "No investments yet" section.
- 2e: the Savings page empty state.
- 3a counts and arrows on CIB and NBE only for Debit; Credit shows the plain list.
- 3b "Back in the card form": the bank row names the account and Currency locks "From CIB Current".
- 3c CTA "Next: the account" for a new or no-account bank (HSBC).
- 3d Credit: "Pays this card from · Decide later".
- 3d Prepaid: hint, required balance and virtual switch.
- 3d after saving: the "Prepaid cards" section sits under the bank, beside the accounts, never inside one.
- 3e: the pending row and the four choices.
- 3f: the pending row and the sheet.
- 3g: "Add card" in the Banks header.
- 4: the strip opens the deck sheet on the tapped plan.
- The exact amount swaps in place with no height change.

### Duplicates at one desktop width
None found. At 1279, 1280, 1440 and 1920:
- The top-up row, the merge row and the Flow "1 top up to explain" row each render once.
- From 1280 the QNB credit card face leaves its tile and appears only in the rail's Credit cards list.
- At 1279 there is no rail.

Raw counts are in `shots/log-desktop-ar.txt`.

## Not verified (each needs the owner or a later run)
- **"+N" chip and its note card:** the note always fit at 320 to 390 with this data, so the chip never appeared.
- **3c "Saved"** (the bank page with "Set balance"): an account and card were not saved, to keep writes small.
- **3e "My account, unfolded":** my tap did not unfold the list.
- **2f Paid-from picker with no accounts:** unreachable because Cash is always listed (#67).
- **Notifications "Updates" empty:** a fresh account always has one update.
- **Plans strip in dark:** the dark pass landed on `/budget-setup` (finding 25).
- **Desktop in dark, and the largest text size.**

## Screenshot pairs (mockup → app)

| Item | Mockup | App (light / dark) |
|---|---|---|
| 1 Hero | `mock/hero-02-proposed-light.png` | `app/1-hero-{flow,accounts,debts,goals,savings}-L/D.png`, `app/1-hero-*-320-L/D.png` |
| 1 Exact swap | `mock/hero-04-proposed-swap-in-place-note-on-a-card-light.png` | `app/1-hero-accounts-exact-L/D.png` |
| 2a Section | `mock/empty-02-section-inside-a-screen-or-sheet-light.png` | `app/2a-picker-no-match-L/D.png` |
| 2b First account | `mock/empty-05-proposed-light.png` | `app/2b-accounts-empty-L/D.png` |
| 2c Bank, no account | `mock/empty-07-proposed-light.png` | `app/2c-qnb-bank-page-L/D.png` |
| 2d Debts, Paydays, Wealth | `mock/empty-09-proposed-light.png` | `app/2d-debts-empty-*`, `app/2d-paydays-empty-*`, `app/1-hero-savings-L` (Investments) |
| 2e Savings | `mock/empty-11-proposed-light.png` | `app/2e-savings-empty-L/D.png` |
| 2f Notifications, Budget | `mock/empty-13-proposed-light.png` | `app/2f-notifications*-L/D.png`, `app/2f-budget-empty-L/D.png` |
| 3a Bank picker | `mock/card-02-proposed-card-type-debit-light.png` | `app/3a-bank-picker-debit-L/D.png` |
| 3b Accounts sheet | `mock/card-03-…`, `mock/card-04-…` | `app/3b-cib-accounts-L/D.png`, `app/3b-cib-accounts-currency-egp-L/D.png` |
| 3b Back in form | `mock/card-05-back-in-the-card-form-light.png` | `app/3b-back-in-form-L/D.png` |
| 3c New account | `mock/card-06-…`, `mock/card-07-…` | `app/3c-form-new-account-*`, `app/3c-hsbc-form-*`, `app/3c-account-step-*`, `app/3c-back-to-card-form-*` |
| 3d Credit / Prepaid | `mock/card-09-credit-light.png`, `mock/card-10-prepaid-light.png` | `app/3d-credit-*`, `app/3d-prepaid-*` |
| 3d Inside account | `mock/card-11-…`, `mock/card-12-…`, `mock/card-13-after-saving-light.png` | `app/3d-inside-debit-*`, `app/3d-inside-prepaid-*`, `app/3d-after-saving-toast-L`, `app/3d-cib-bank-page-after-prepaid-L` |
| 3e Top up | `mock/card-15-proposed-light.png`, `mock/card-16-…` | `app/3e3f-pending-rows-*`, `app/3e-topup-sheet-*`, `app/3e-my-account-chosen-*`, `app/3e-flow-row-*` |
| 3f Merge | `mock/card-19-proposed-light.png` | `app/3f-merge-sheet-L/D.png` |
| 3g Add card entry | `mock/card-21-proposed-light.png` | `app/3g-accounts-banks-header-L/D.png`, `app/3g-add-card-sheet-L/D.png` |
| 4 Plans | `mock/plans-02-proposed-light.png` | `app/4-plans-strip-L.png`, `app/4-plans-tap-ramadan-L.png` |
| 5 Desktop | `mock/desktop-0{2,3,4}-*-light-1440.png` | `app/5-desktop-{flow,accounts,debts}-{1279,1280,1440,1920}.png` |
| AR | `mock/arabic-01-proposed-arabic-light.png` | `app/AR-{accounts,add-card-sheet,cib-accounts,back-in-form}-L/D.png` |

Dark mockup frames sit beside the light ones (`*-dark.png`).
