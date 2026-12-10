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

## Round 2 onboarding + builder (dev 60353166)

PARTIAL: the phone disconnected from adb (USB lost) during tour stop 6/9. Parts B and C and the dark/Arabic tours were NOT run. Shots: `docs/qa/device-1209/android-phone/r2/`. Users `qa-e2e-andr2-a/b-*`, both deleted with their staff rows (0 left). Flags `planner_v3` and `onboarding_v2` already existed (not inserted, not touched). Device uimode night was left at "yes" (could not restore: no device).

| # | Sev | Finding and steps | Shot |
|---|---|---|---|
| 1 | P1 | Android 17 / WebView Chrome 158 (SM-S938B): fresh user, Welcome "Let's go" crashes into "buddget hit a problem" every time (EN and AR, 2 users, 6+ tries). Cause: `window.scrollTo()` returns a Promise here, and `useEffect(() => window.scrollTo(0, 0), [screen])` (`src/components/features/tour/start/TourStart.tsx:52`, also `OnboardingJourney.tsx:38`) returns it as the cleanup, so React throws "i is not a function" on the first screen change. Proof: with a CDP shim making scrollTo return undefined, then Try again (remount), the tour proceeds. Whole tour is unreachable on this phone without the shim (rest of Part A run with the shim). | 05-crash-after-lets-go, 07-retry-lets-go |
| 2 | P1 | Cold start unpadded: 4 of 10 cold starts drew the header and the language pill under the status bar (cold 3, 5, 7, 9; of the first five: 2). | cold-3, cold-5 vs cold-1 |
| 3 | P3 | Back at Bank messages stop skips it silently (no pause prompt) unlike other stops. | t8-stop, t8-back |
| 4 | P2 | Back on the profile-menu stops (Income, Subscriptions) closes the menu but the bubble stays with no ring ("Tap Income"), dead end until the avatar is reopened. | t9-back, t15-back |
| 5 | P2 | O-06 FAIL: Subscriptions bubble still overlaps the profile menu, hiding the Insights/Settings row. | t15-stop |
| 6 | P3 | Pause prompt says "1 of 9 done" on stop 1. Toast "Income added" covers the wordmark. Add-mine bubble covers the Add subscription row. Bot mascot overlaps bubble corner. | t23-back-at-stop1, t14, t16 |

Verified PASS: Back at Welcome returns to Flow; Prefs Back closes keyboard then returns to Welcome; Prefs, goal input, account sheet (balance, name), salary sheet: CTA above keyboard, field visible (account Name field partly under sheet header); Add account Back shows Discard prompt (S-11 account PASS); Back at stops 1, 2, 3, 6 gives the Pause prompt; Debts asked once on the start screens (tour Debts stop not reached). Money map not reached.

## Round 3 onboarding + builder (dev 482fea6e)

Samsung SM-S938B, debug APK of dev 482fea6e, dev API. Shots: `docs/qa/device-1209/android-phone/r3/` (numbers below = file prefixes). Users `qa-e2e-andr3-p0/p1/p2/b1-*` (4), all deleted with their staff rows, 0 left. Night mode restored to "no", app force-stopped.

**BLOCKER for Part 3.** The `planner_v3` flag does NOT exist in the live `feature_flags` table (only `onboarding_v1`, `onboarding_v2`, `subs_sms_scan`). The code reads `useFeatureFlag('planner_v3')`, so every user gets the OLD Budget Studio ("Tell me about yourself", free-text AI opener, Continue disabled until 12+ characters), not the planner. Oracle profiles P1, P2, P4 were therefore NOT run and no oracle comparison exists. I did not insert the flag (instruction). Part 4 card scenario run in part, Part 5 partly.

### 1. Owner's 5 bugs re-check
| Bug | Result | Shot |
|---|---|---|
| Flow delete then scroll, edit-sheet delete | PASS 3/3 (Flow scrolls after each; Undo toast shown) | 10, 21 |
| Flow delete then scroll, swipe-to-delete | PASS 3/3 (swipe Delete removes at once with Undo toast, no confirm; list scrolls; last try was at list end, scrolled up fine) | 24, 25 |
| Done/Save visible in add-income sheet with keyboard | PASS: "Save income" sits above the keyboard; amount opens a number pad (inputmode decimal) | 28 |
| Dirty sheet: Keep editing / Back / pull-down never blank dim | PASS on expense edit and add income: Back shows "Save your changes?", Keep editing returns to the sheet, 2nd Back and pull-down show the prompt again, Discard closes cleanly. First Back with keyboard only closes the keyboard | 14, 19, 20, 29 |
| Installment name clear | PASS: empty field, placeholder "Type a name here" | 33 |
| Installment CTA visible | PASS: "Add plan" above keyboard for name and amount | 34, 35 |
| Quarterly shows per quarter | PASS: "12 x 1,000 · Sep 2029", hero "a payment" (not "a month") | 38 |
| Amount fields open NUMBER keypad | PASS: income, installment, goal target, expense, card payment, account balance (all numeric pad with . and ,) | 28, 35, 49 |

### 2. Onboarding (fresh user, EN light, whole tour, 9 stops)
Verdict: the tour completes end to end on this phone (the "Let's go" crash is FIXED). Flow 1/9 (2 beats) > Accounts 2/9 (add account) > Bank messages 3/9 > Income 4/9 (Add my salary) > Subscriptions 5/9 > Savings 6/9 > Debts 7/9 > Goals 8/9 > Budget 9/9 > Reminders modal > "You're set up" list > Pro trial card > Flow (7 of 9 done: Bank messages and Budget "Later"). There is no screen called "money map" in the code or the tour; the closing "You're set up, Mona" checklist is the nearest.

| # | Sev | Finding and steps | Shot |
|---|---|---|---|
| 1 | P1 | Cold start unpadded: header, tour bar, Skip, counter drawn under the status bar. WebView height 2340 px (unpadded) vs 2202 (padded). Count over 5 timed cold starts (fresh user, Flow): **1 of 5 bad** (cold 3). Other measured starts this session: 3 more bad (after seed relaunch, reminder run cold 5, AR login start), so 4 of 9 measured. In the unpadded state the mascot also overlaps the first card and Skip/pause sit in the status-bar zone (tap target risk). | 07, 90-cold3, 105 |
| 2 | P2 | Hardware Back at a tour stop is inconsistent: Pause prompt on Flow beat 1 and 2, Accounts, Savings, Debts, Budget; but Back on "Snap a receipt" (Add menu) advances to the next beat; Back at Bank messages stop silently skips it; Back at Income and Subscriptions (menu stops) closes the menu and leaves the bubble with no ring (dead end until the avatar is reopened). | 56, 58, 68, 69 |
| 3 | P2 | O-06 still FAIL: the Subscriptions, Income and Goals bubbles sit over the profile menu and hide the Insights/Settings row. | 74, 81 |
| 4 | P3 | Counter vs pause text mismatch: top bar "Flow 1/9" on beat 2 while the prompt says "2 of 9 done"; ring 78% at 7 of 9. | 56 |
| 5 | P3 | Debts asked on the intro screens ("No debts") and again as the Debts stop ("No debts / Take me there"). | 51, 80 |
| 6 | P3 | Bubbles cover content: "Add mine" covers Add subscription row; Savings bubble covers Property/Crypto; Budget bubble covers the page title; two mascots visible at Budget stop; "Income added" toast covers the wordmark. | 75, 78, 84, 73 |
| 7 | P3 | Touch targets under 44 px: Budget icon 36x36, tour sheet Close 32x32, frequency/category pills 36 high, Delete-expense icon 32x32, "Forgot your password?" 24 high and its checkbox 16x16. | lists |
| 8 | P3 | First tap right after a screen or sheet appears is often ignored (Welcome "I'll explore on my own", reminders sheet): needs a second tap. | 04 |
| 9 | P2 | Landscape: the app has no orientation lock (manifest has none); when the phone was tilted the tour sheet at 384 dp tall was cramped and the coach bubble covered the sheet title. Returned to portrait when the phone was upright. | 62 |
| 10 | P3 | Welcome after sign-in shows a Samsung Pass "Save sign-in info" OS sheet over the first screen (OS, declined with Cancel). | 40 |

Verified PASS: keyboard on each input (name, goal target, balance, salary amount): CTA above keyboard, field visible; coachmarks match their ring for Flow, Accounts, Bank account, Bank, Goals, Budget; tour Example data labelled "Example"; Pro trial card OK; AR + dark (user p2): language carries, counter "1/9", "2/9" readable (but under the status bar on that unpadded start, finding 1), RTL punctuation fine.

### 3. Builder (old Studio, since planner_v3 is absent)
| # | Sev | Finding | Shot |
|---|---|---|---|
| 11 | P1 | P-14 FAIL: Budget > Blank then close builder with no changes leaves a `budget_plans` row "My own budget · December 2026" status draft (checked in the DB right after). | 113, 114 |
| 12 | P3 | "Copy a plan" greyed with no plans and no explanation; Template > "Use my data / Start empty" leaves the lower 60% of the screen empty. | 115, 116 |
| 13 | P2 | The Studio opener's Continue is disabled until 12+ characters and calls the AI, so the intent cards (Save more / Plan a big goal / Get out of debt) cannot reach structured questions without free text. | 111 |
Not run: oracle P1/P2/P4, Accept/approve/Undo, "what changed" (planner absent).

### 4. Card scenario (steps run: setup, 1, 2, 3, 8; not run: 4, 5, 6, 7, 9)
Setup: CIB 20,000; Cash could not be tracked at 0 (Save disabled at 0, P3); NBE credit limit 10,000 added under bank NBE, paid from CIB. Accounts CIB 20,000, NW 20,000: MATCH.
| Step | Screen | Expected | Seen |
|---|---|---|---|
| 1 purchase 2,400 | card owed / available | 2,400 / 7,600 | MATCH |
| | CIB, free to spend, NW | 20,000 (avail 17,600), 17,600 | MATCH ("2,400 owed on cards") |
| 2 pay 400 then 2,000 | owed, CIB, NW | 2,000 / 19,600 / 17,600, then 0 / 17,600 / 17,600 | MATCH; "Nothing owed", available 10,000; Flow spent 2,400; Debts "100% cleared" |
| 3 add 1,000 on card, pay 400 from Debts untouched | Paid from | starts on CIB | MATCH (CIB). Owed 600, CIB 17,200, NW 16,600 (payment does not move NW) |
| 8 delete card with 600 owed | confirm text, CIB, NW, Flow | debt removed, payments stay, CIB unchanged, NW +600 | MATCH: CIB 17,200, NW 17,200, spent 3,400 kept, confirm text as expected |
| Extra | 14 P2 | Card "Default for new expenses" ON, yet Add expense still opens with "Paid with Cash"; the toggle later read OFF with no action by me. | 142, 146 |
| Extra | 15 P2 | S-10 FAIL: Add credit card pinned preview takes about 40% of the sheet; Limit and Owed now are hidden under it and need 3 swipes to reach. | 127-130 |
| Extra | 16 P2 | S-11 card likely FAIL: after choosing type, bank and pays-from, Back closed the Add card sheet with no discard prompt. | (no shot) |

### 5. Ledger re-checks (onboarding/builder, FIXED-UNVERIFIED)
O-02 PARTIAL (AR language, counter OK; Pro card/Goals menu in AR not re-seen). O-06 FAIL (Subscriptions bubble hides menu row). O-07 PARTIAL (Android Back gives the Pause prompt on most stops; gaps in finding 2). O-11 PARTIAL (Basics Continue above keyboard PASS; double-tap not tried). P-13 NOT RUN. P-14 FAIL. P-18..P-20 NOT RUN (cloud). L-15 PASS (number keypad everywhere seen). L-12, L-13, L-14, L-16 NOT RUN. S-10 FAIL, S-11 account PASS in R2, card likely FAIL.

### 6. Notification, reminder and alarm prompts
| Surface | Appears | Shot |
|---|---|---|
| In-app sheet "Payday and bill reminders" (Allow reminders / Not now), bottom sheet over Flow | Fresh user p0: NOT on the 1st launch (sign-in, "explore on my own"), appeared on cold start 2 (first relaunch). Declined with Not now (needed a second tap). | 05 |
| In-app modal "Reminders that matter" (Allow reminders / Not now) | At the end of the tour (after stop 9 "Later"), user p1. Declined once. | 85 |
| OS notification permission dialog / Android settings page for alarms | Never appeared (I never tapped Allow). | none |
After declining the sheet: 3 further cold starts (and 5 more timed cold starts, 8 in all): **0 returns**. After "Reminders that matter" declined: 5 cold starts, 0 returns. Both are separate surfaces for the same permission (two asks per journey, P3).
