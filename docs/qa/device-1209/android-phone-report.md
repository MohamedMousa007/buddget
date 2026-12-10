## Round 1 app-wide (dev 9cea5d63, Samsung S938B)

Real phone SM-S938B (1080x2340), debug build `app.buddget` v1.0.0 (15), dev API. Shots: `docs/qa/device-1209/android-phone/r1/`. Light theme, English only; the sweep was stopped early by the owner (Settings sub-pages reached, no dark, no Arabic, no fresh-user run). Users: `qa-e2e-andr-*` (S seeded: 5 accounts incl. a credit card, 90 expenses Oct-Dec, salary source and 2 events, 2 goals, 3 debts; a second fresh user was created but never signed in). Both users, both `admin_staff` rows and the `planner_v3` flag row were deleted; counts after: 0 users, 0 staff rows, 0 flag rows. Phone night mode was "no" at the start and never changed. The app was force-stopped. Note: one tap opened the Google account chooser; I backed out without choosing, and deleted that shot.

## Reported bugs (old store build), repro on this build

| # | Check | Result | Evidence |
|---|---|---|---|
| R1 | Flow: delete entry, then scroll, tap, switch tabs | PARTIAL. 5 trials: in 3 (t1, t2, t4) the first swipe(s) within seconds after delete did not scroll Flow while the "Expense deleted / Undo" toast showed; taps and tab switches always worked; in t1 swipes on Flow and Accounts stayed ignored for about 2 min until relaunch. In t3 and t5 (a screencap ran just before each swipe) every swipe scrolled. After a relaunch scrolling worked, and in t2 it recovered after opening and closing a sheet. Not a permanent freeze, but an intermittent post-delete scroll stall. Cause not isolated (a screenshot before the swipe may mask it). | r1-after-del-scroll2, r1-flow-back-scroll, r1-accounts-scroll, r1-t2-scroll-attempt, r1-t4-scroll-attempt, r1-t4-later |
| R2 | Add income: amount, Type, Received in, note "advance": CTA visible? | PASS (3 of 3). "Save income" is visible with the keyboard open on amount, name and note, and after Back closes the keyboard; saving works ("Income added", rows appear). Back closed only the keyboard, not the sheet. | r2-amount-kb, r2-name-kb, r2-note-kb, r2-note-kb-closed, r2-saved, r2-t2-kb, r2-t3-kb, r2-t3-after |
| R3 | Unsaved add sheet: Back / X, Keep editing, Discard | PASS (3 of 3 for Keep editing: Back x1, X x1, Back x1; plus Discard once). Sheet stays with the input after Keep editing; Discard returns to Flow with no blank dimmed screen. Only the Expense sheet was tried. | r3-back-prompt, r3-t1-keep, r3-t2-x-prompt, r3-t2-keep, r3-t3-keep, r3-discard |
| R4 | Installment name editable affordance | PASS (3 of 3). Placeholder is "Type a name here" (not "What did you buy?"), italic, dashed underline, pencil icon; on tap the underline turns teal. No visible caret in the capture. | r4-sheet-before, r4-after-tap |
| R5 | Installment 28,000 x 12 every Quarter: Save visible, save works | PASS for the CTA and saving (3 of 3): "Add plan" visible with keyboard on name and on amount, after closing it, and scrolled to the bottom; saved 3 plans. FAIL on content, see finding 1. | r5-amount-kb, r5-quarter, r5-saved, r5-t2-name-kb, r5-t2-amount-kb, r5-t2-bottom, r5-t3-bottom, r5-t3-saved |
| - | Dark-theme guided-tour step counter (fix 239eb0f9) | NOT RUN (fresh user was not signed in before the sweep stopped). | - |

## Re-checks

| Item | Result | Shot |
|---|---|---|
| Budget-setup page loads (not an endless skeleton) | PASS: builder start, Blank, Template and "Get out of debt" first question all rendered within about 3 s | 31-budget-icon, 35-left, 36-blank, 39-usedata |
| Blank then leave leaves no draft | PASS: after Blank, then Back, `budget_plans` for the user was empty (query before and after leaving). Template, in contrast, leaves a "Draft" plan (expected) | 36-blank, 37-blank-back, 41-back1 |
| Undo after the first plan activation | NOT RUN (the Template plan was over income by 19,996 EGP, "fix before activating"; no fresh user run) | 40-review |

## Findings

| # | Sev | Screen | Finding and steps | Shot |
|---|---|---|---|---|
| 1 | P2 | Debts > Installments row | Plan created with Every = Quarter (12 x 28,000) is listed as "28,000 a month". Steps: Debts > Installments > Add > Installment plan, name, Per payment 28,000, Every Quarter, Add plan. Budget builder does treat it as quarterly (9,333 per month). | r5-saved, r5-t3-saved |
| 2 | P2 | Every tab (Flow, Insights, Settings, Budget) | The floating Buddgy bot sits on the left edge above the tab bar and covers content: the "Blank" button on the Budget start page, the "Charged to cards" text on Insights, the "MEMBERSHIP" heading and a row icon on Settings, the Accounts list icon. | 36-blank (35-left), 51-insights, 52-settings, 54-sub1 |
| 3 | P2 | Amount fields (income, expense, installment) | The amount opens the full QWERTY Samsung keyboard (`English (US)`), not a numeric pad; digits need the symbol layer. | r2-amount-kb, r3-expense-kb, r5-amount-kb |
| 4 | P2 | Debts > Installments, empty | Empty tab shows only "Plans 0 / 0 + Add" and a large blank area; the Buddgy tip on it ("smartest order to pay these off") does not apply. | 21-installments |
| 5 | P3 | Toasts ("Expense deleted Undo", "Income added", "Debt saved") | Toast sits over the header (covers "buddget" wordmark and the budget icon); Undo is a small pill under 44 px tall. | r1-after-del-1 (r1-t2-after-del), r2-saved |
| 6 | P3 | Sheets (expense detail, add) | Header icons (trash, X) are about 30 dp, below 44 dp. (estimated from the shots, not measured on device). | r1-open, r2-amount-kb |
| 7 | P3 | Installment sheet after keyboard closes | The name field is half clipped under the sticky "New installment" header after closing the keyboard (sheet scroll offset not reset). | r5-quarter |
| 8 | P3 | Installment row | Provider "Other" shows a dark grey "Oth" avatar; long subtitle truncates ("Due Dec 10, 2..."). | r5-t3-saved |
| 9 | P3 | Insights hero | "Pharmacy 1,..." tile truncates the amount. | 51-insights |
| 10 | P3 | Budget start | "Copy a plan" button is clipped at the right edge and greyed; the bot also covers "Blank". | 35-left |
| 11 | P3 | Budget builder, Template | "Build your plan" page is a single card on an empty screen; "Finish and review" CTA sits tight against the tab bar and list rows scroll under it. | 38-template, 39-usedata |
| 12 | P3 | Profile menu and Settings | Display name is "User"; the staff strip says "Admin" for a `viewer` role row; Preferences row is five icon-only chips (EN, theme, EGP, swap, search) with no labels. | 50-profile, 52-settings |
| 13 | P3 | Flow after Income save | A note entered on a one-time income is not shown on the row; a saved income without a name shows "Other". | r2-t3-after |
| 14 | P3 | Budget page | After leaving the builder the page was restored scrolled down (header and first card cut under the app bar). | 41-back1 |

## Per-screen PASS list (light, English, only what was seen)

PASS (renders, no clipping beyond the findings): Sign-in (email, password), Flow (list, delete confirm, expense detail sheet), Add menu, Money in sheet and its Type and Received-in nested sheets, Expense sheet and discard prompt, Accounts top, Savings top, Debts Borrow tab, Budget start, Blank builder, Template, builder Back prompt ("Your answers are saved. Leave for now?"), Insights top, Settings top and bottom, Sign-in & security, Privacy & lock, Data & backup (Help and About were not reviewed).
NOT COVERED: dark theme, Arabic, fresh-user empty states, Goals page, Cards, Wealth detail, Buddgy chat, transfer and debt-payment sheets, card sheet, long-list scroll beyond Flow, offline.
