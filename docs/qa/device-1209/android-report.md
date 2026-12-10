# Android device QA (Pixel 7 emulator, API 35, debug build of dev bcebb02e), 2026-12-09

Shots: `docs/qa/device-1209/android/`. One synthetic user `qa-e2e-android-*@buddget-qa.test` (seeded: 7 accounts, expenses, 3 debts, goal, pockets, 2 budget plans, salary source and event). Deleted at the end; count query: 0 `qa-e2e-android-%` users left.
Sign-in: email, then "Forgot password" path (admin-created user has no password, so the app asks for one first), recovery OTP from `generate_link`.

## Findings (severity: P1 broken, P2 wrong/confusing, P3 polish)
| # | Sev | Screen | Finding | Shot |
|---|---|---|---|---|
| 1 | P1 | All, cold start | Status bar icons (clock, signal, battery) are white on a near-white bar after launch, invisible. Fixed only after toggling theme in-app. In app-dark with system-light the bar is white while the app is dark; system-dark gives a #2f2f2f band (not the app colour) with dark icons. logcat on every start: `Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style')` (likely cause). | statusbar-cold-start-light.png, statusbar-sys-dark-app-dark.png |
| 2 | P2 | Debts > Cards, card sheet > Delete | "QNB Credit Credit deleted" toast, but the debt row stays in Debts (8,420 owed, hero unchanged) and DB rows stay live; the card disappears from Accounts (Banks 4 to 3). Orphaned debt. BUD-118/120/121 NOT confirmed fixed on this path. Confirm text also does not say the owed amount stays. | carddebt-delete-after.png |
| 3 | P2 | Buddgy summary | "Transport as your top category" while Groceries (3,040) is top and Transport is 700. Suggestion chip "I'm over on Transport" has the same issue (Transport 700 of 2,000). | buddgy-dark2.png |
| 4 | P2 | Sign-in, Forgot password | Rate limit ("you can only request this after N seconds") is logged as `[auth] unmapped` and nothing shows on screen; the button looks dead. Also "Welcome back, qa-e2e-android-..." greets with the email local part. | (log) |
| 5 | P2 | App start | React error #418 (hydration mismatch) logged at launch. | (log) |
| 6 | P3 | Savings | After dismissing the zakat prompt a "Snoozed, back at 17:42" pill overlaps the header title "Savings" for about 2s. Prompt banners also cover the page header and hero while shown. | savings-light2.png |
| 7 | P3 | Income | "Next Salary on Dec 24" and "Due Dec 25" on one screen, "Next salaries: Thu Dec 24" for salary day 25; no explanation of the weekend shift. | income-light.png |
| 8 | P3 | Flow vs Budget | Flow hero "6,865 left of 15,500" vs Budget tab "2,760 left of 6,500" (different scope, unlabelled). | flow-light.png, budget-light.png |
| 9 | P3 | Arabic | Hero cards, the Add menu grid (Expense stays on the left) and header logo are not mirrored while lists are; "4 من 5" renders as "من 5 4" on Settings Finish setup. | ar-*.png |
| 10 | P3 | Add card sheet + keyboard | The pinned card preview takes about half the visible area; only the Name row shows above the keyboard. | addcard-kb.png |
| 11 | P3 | Add account / Add card / New goal | Back closes with typed data and no discard prompt (Add debt, Add to goal and income sheets do prompt). Inconsistent. | |
| 12 | P3 | Amount fields | Android shows a full QWERTY keyboard for amounts (no numeric pad). | addexp-amt-kb.png |
| 13 | P3 | Setup sheet | "Get budget running" title repeated twice; step badge shows "2" for step 5. Add income: "Bi-wee..." label truncated. Debts hero card has empty space at its bottom. Card title "Credit" suffix duplicates when the name contains it. | finish-setup.png |
| 14 | P3 | Buddgy chat | Typed draft "hello" kept after close and a quick-action message was sent without my tapping a chip (opened from mascot tap in dark). | buddgy-dark.png |

## 1. Sheet buttons (PR #157): PASS
Checked with scroll to end and back, focus, type, back key (first back only closes the keyboard, sheet stays): Add expense (description, amount, note), Money-in/Cash on hand, Add income source (name, salary-day picker with Done), income Confirm received, Edit income source, Add debt, Add account, Add card, bank picker with search, Payment methods carousel (Select card), Goal detail, Add to goal, New goal (Buddgy field), Budget line sheet. The primary button stayed visible above the keyboard and at rest; nothing jumped or clipped. Add-card: see #10. Not reachable: a number picker (other than salary day) was not found.

## 2. Reported bugs
- BUD-115 (#149, amount hero tap target): FIXED. Input bounds 132x118 px (44 CSS px), tap at the left edge opens the field, "250" entered.
- #157 CTA: FIXED (above).
- BUD-118/120/121 (#155, card debt delete): STILL BROKEN from the card sheet path (finding 2). The debt-level delete was not reachable from the UI (no swipe or menu on the debt row).
- QA-130 12A (#150, swipe jerk): NOT TESTED, never got two stacked prompt cards (only one at a time).
- QA-165 (#148, SMS card kind): BLOCKED, needs SMS on a device with a real or injected message; emulator has no SMS pipeline set up.
- Store-submission items in memory (ENG-21 no-income dead end, IOS number pad): not exercised; the synthetic user skipped the budget flow.

## 3. Onboarding
`onboarding_v2` has no row in `feature_flags` (only `onboarding_v1`, 100%). `/api/flags` evaluates only existing rows (staff bypass applies to a row that is enabled), and `useFeatureFlag` has no client override, so it cannot be turned on for one user without inserting a global row. Not done. The current onboarding was not shown to the synthetic user (admin-created account): it landed on Flow with the "Pick up where you left off" checklist ("Get budget running", 4 of 5). Only the checklist was viewed; no full tour walk.

## 4. Visual sweep
Light and dark: Flow, Accounts, Savings, Debts, Goals, Budget, Income, Insights, Settings, Buddgy chat; Arabic dark: Flow, Accounts, Savings, Debts, Settings, Add menu, money-in sheet. No clipping beyond the notes above; bottom gesture bar and tab bar clear. Back button: closes keyboard, then picker, then sheet, never exits from a sheet; from a tab it walks tab history (Accounts to Debts to Flow) and exits the app from Flow. Not covered: Arabic light, Insights "Looking ahead" sections, SMS setup guide, subscriptions, paywall.

## Round 2 (dev e2dcc686)

Emulator `buddget_api35` (1080x2400, dpr 2.625), debug APK, `app.buddget`. Shots in `docs/qa/device-1209/android/round2/`. Users: synthetic `qa-e2e-and2-*` only (s1 seeded, t1 staff, t2 staff, b1 staff+seeded), deleted at the end, 0 left.

### Verdicts

| Item | Verdict | Shot |
|---|---|---|
| Sheet primary button above keyboard (Add expense, edit income, confirm received, borrow, add account, add card, budget line, add line, add to goal, new goal, PM picker, salary day picker) | FIXED | addexp-note-kb, addexp-amt-kb, income-confirm-kb, editincome-name-kb, adddebt-for-kb, addacct-opt-kb, addcard-kb, budgetline-kb, addline-amt-kb, goal-addmoney-kb, newgoal-kb, pm-picker, daypicker |
| Focused field visible with keyboard (sheets) | FIXED (Note field about 4 px under footer, P3) | addexp-note-kb |
| Android back (1st closes keyboard, 2nd closes sheet or discard prompt; never exits from a sheet) | FIXED | carddelete-debts |
| OTP fast typing, auto-submit | FIXED | n/a |
| Card delete text names debt; debt removed | FIXED | card-delete-confirm, carddelete-debts |
| Card delete Undo | Not tested (toast expired); plan Undo tested OK, see builder | act-toast |
| Insights opens at top; tab scroll reset | FIXED | insights-top, accounts-after-tab |
| Search autocapitalize none (bank picker) | FIXED | bankpicker-kb |
| Buddgy "where did money go" (Groceries 3,040 top), no wrong over-budget chip | FIXED | buddgy-* |
| Status bar, sign-in screen | NOT FIXED (white bar, white icons, clock invisible) | cold-2, signin-cold-2, ar-signin2 |
| Status bar, dark theme in app | NOT FIXED (bar and bottom strip stay #fafafa) | flow-dark, accounts-dark |
| Status bar, light theme in app | OK | |
| Amount fields use full QWERTY keyboard | NOT FIXED (P3) | bq-amt-kb |
| Card title "QNB Credit Credit 6019" duplicate word | NOT FIXED (P3) | |
| Flow "10,060 left of 15,500" vs Budget "2,760 left of 6,500", unlabelled | NOT FIXED (P3) | bld-1, bld-3 |
| Buddgy opened from Insights mascot auto-sends a prompt | Possibly NOT FIXED (P3, uncertain if intended) | buddgy-* |

### React error #418 (verbatim)

logcat, 19:16:27:
`E/Capacitor/Console: File: https://localhost/_next/static/chunks/7771-7d6128ccd60e1f69.js - Line 3 - Msg: Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`
then `...chunks/0937d497-6d27d1045639180b.js - Line 3 - Msg: Uncaught Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`

CDP stack, `0937d497-6d27d1045639180b.js` line 2: r4 (col 37781), ia (79791), iy (89707), sE (130966), anonymous (125881), sf (125982), s1 (152535); then `1858-f5d0cafbba610b1e.js` line 32 col 10669 (`A`). A second `[object Object]` error from `5435.0f64061718106223.js` line 15 appears at the same moment. Fires on every fresh sign-in (OTP confirm to app transition), seen on s1 and t2; not on a signed-in cold start.

### Onboarding tour (fresh staff user)

- Starts on first load: NOT FIXED. After first sign-in the old "Pick up where you left off" checklist shows (60 s+); `/api/flags` already returns onboarding_v2 true. Tour starts only after a force-stop and relaunch (tour-first-load2, tour-relaunch).
- Bar geometry: OK. "Flow 1/9" label, progress, Skip (65x44), pause (44x44); no overlap.
- Pause dims the content area; bottom tab bar stays lit (tk-pause, ar-dark-pause). The status bar strip is not dimmed.
- All 9 stops reached in EN: Flow 1, Accounts 2, Bank messages 3, Income 4, Subscriptions 5, Savings 6, Debts 7, Goals 8, Budget 9 (tk3 to tk9, tg3, tg4). Debts 7/9 has its spotlight on the Debts tab, no blank box: FIXED.
- Dark contrast (AR, dark picked on basics): label 7.7:1, Skip and X 8.8:1, counter "1/9" 4.2:1 (P3, below 4.5) (ar-dark-stop1).
- Arabic picked at sign-in stays Arabic: FIXED through first load, tour, and cold restart (ar-first-load2, ar-tour-intro, ar-dark-*). `<html dir>` stays `ltr` while `lang=ar`; layout is mirrored in content.
- Basics page: Continue is behind the keyboard (bottom 1734 vs keyboard top ~1520), P3.

### Budget Builder (planner_v3, staff + seeded)

Opens from Budget, Plan, New plan. Chooser shows Save more, Plan a big goal, Get out of debt, plus Blank, Template, Copy a plan (bld-chooser). Walked Save more across 5 parts (Home, Everyday, Debts and cards, Goals and savings, Your plan).
- Back, leave and return: draft kept; Save more resumes on the same question (bld-resume). No visible "resume" cue.
- Review: "first sketch" with this-month card, next three moves, every line by kind, details. Line explain sheet (Rent: source, step) works (rv-explain). The ranking, trims and what-if sections did not appear for this data (no deficit); only "If income or prices move: Income 10% lower: still covered" and "Money that frees up later" were visible. Not verified further.
- ActivateSheet (replace): compares savings rate, everyday spending, extra payoff; Make active works; toast Undo restores the previous plan (act-toast, und1, und2). Undo button is 65x28 (P3).
- Blank path: "Build it yourself" opens with the guided answers carried in, field currency prefix "E£" while everywhere else "EGP" (blank1).
- Not covered: Buddgy chat "Open the budget builder" (Buddgy stayed on "Checking Debts" for 30 s+, typed text truncated to "Open"); full AR and dark pass of the builder; keyboard pass on every builder screen.
- The word "loans" did not appear in any text read.

### Issues (builder and tabs)

P1
- Builder question pages and Blank: with the keyboard open the bottom tab bar floats above the keyboard and covers the focused field and Continue; the page does not scroll to the field (bq-kb, bq-amt-kb, blank-kb). Sheets are fine, these full pages are not.
- Tour not started on first load after sign-in (above).
- Status bar invisible on sign-in and wrong in dark in-app (above).

P2
- Buddgy mascot overlaps primary content: Continue and Blank buttons on the builder, "Ask Buddgy" chip, "Budget groups", line rows (bld-chooser, bq1, rv-change).
- Review labels truncated: "Goals, and money owe…", "Paying down expensive d…", "Money left over, with no…" (rv-lines1).
- The same question twice: "Something in "Cash" could not be used: no amount given" appears twice, phrased as a question about the untracked system Cash; answering once leaves a second and still blocks "Everything is covered" (rv2, rv4).
- Everyday-spending questions duplicated: "going out, clothes and fun" and "what do you spend on yourself" offer the same options.
- Skipped answers become 0: activating the plan shows everyday spending 6,500 to 0 and savings rate 18% to 36.4% (act1). Misleading.
- After OTP sign-in the app stays on `/reset-password/confirm` with header and tab bar hidden until relaunch (b-home).
- "Goals, and money owed to family 37%" next to "What you owe, and to family 4%" reads as contradictory; "No job yet" 29% is unclear.

P3
- Header logo and title not visible on Budget, Income, Accounts; header pixel noise (likely emulator GPU).
- Icon-picker buttons expose raw ids ("car", "heart-pulse") as names.
- Sign-in submit arrow, password toggle, sheet close buttons are 32x32.
- Progress segments change width when Skip appears.
- Budget "Savings 5,400 left of 5,40…" truncated under tab bar.
- "9 Dec ... On pay day" move is dated today, not a pay day.

### Design critique

- Hierarchy: Flow, Accounts and Budget hero cards are strong; the Budget tab mixes "left of" figures with Flow's without labels. Review screen hierarchy is clear (income, must pay, left after).
- Consistency: "E£" vs "EGP"; plan lines all use the same wallet icon after activation; two different heading scales on question pages.
- Contrast: tour counter 4.2:1 in dark; header on dark theme unreadable status bar.
- Touch targets under 44: sign-in arrow and password toggle 32x32, sheet close 32x32, Undo 65x28, header Budget and Profile 36x36.

## Round 3 (dev 4d741a8e)

Emulator `buddget_api35` (API 35), debug APK `app.buddget`. Shots in `docs/qa/device-1209/android/round3/`. Users: synthetic `qa-e2e-and3-*` only (s1 seeded: 3 accounts, QNB credit card with 8,420 debt, 5 expenses with Groceries 3,040 highest, a plan with 4 lines, a goal, salary; t1 and t2 fresh staff, role viewer, one `admin_staff` row each, made before first sign-in). Rows and users deleted at the end; 0 users and 0 staff rows left. Sign-in path: the app offers only password for a passwordless user ("Sign me in") with "Forgot your password?", so every sign-in used Forgot password with a recovery code from `generate_link` type `recovery`. Seeded data confirmed on screen first (Flow 5,620 spent, Accounts 61,500 net worth).

### Verdicts

| # | Item | Verdict | Shot |
|---|---|---|---|
| 1 | Tour on first load, no old checklist | NOT FIXED (t1 and t2: "Pick up where you left off" shows and stays 60 s+; the tour/onboarding starts only after force-stop and relaunch) | t1-firstload-30s, t2-firstload-45s, t1-relaunch2 |
| 2 | Tour counter "1/9" readable in dark | FIXED (dark text on teal bar, 7.74:1) | tour-dark-stop1 |
| 3 | Status bar | PARTLY. Sign-in, code and welcome: dark bar with light icons, FIXED. System dark + app dark: FIXED. Dark-OS cold start: no light strip, FIXED. System dark + app light: NOT FIXED, dark bar with dark icons, clock invisible. System light + app dark: NOT FIXED, light bar with white icons, invisible. The bar follows the OS, not the in-app theme | s1-sysdark-inapp, s1-syslight-appdark, s1-sysdark-appdark, dark-cold-1..3 |
| 4 | After code sign-in lands home with header and tabs | NOT FIXED. Stays on `/reset-password/confirm/` with skeleton or home content, no header, no tab bar (t1, t2, s1); no new-password page appears; relaunch is needed | s1-firstload, s1-firstload2 |
| 5 | React #418 | PRESENT on every fresh sign-in (t1 22:01:56, t2 22:10:45, s1 22:17:25); gone on signed-in cold starts (incl. dark-OS). Text below | |
| 6 | Amount fields numeric keyboard | FIXED in the DOM: `inputmode="decimal"` on Add expense, goal Add money, budget line, add-account balance, prepaid card balance; `numeric` on last-4 and the OTP box. The emulator keyboard cannot confirm the layout: a plain `<input type=tel>` also shows QWERTY (WebView reports inputType 0 on this image), so a real device check is needed | addexp-kb, tel-test, goaladd, line |
| 7 | "EGP" everywhere, no "Credit Credit", Flow "of N budget" | FIXED. Card sheet "QNB Credit", row "Credit 6019", sheet "EGP a month", Flow "of 9,500 budget". Flow "3,880 left of 9,500" vs Budget "510 left of 4,500" still differ (Budget counts everyday lines only), P3 | s1-cardsheet, s1-line, s1-home |
| 8 | Code input | FIXED. Wrong code: error shown, boxes cleared, first box refocused. Correct code: signed in, no "page couldn't load". Number of submits not countable from the WebView. Wording: a wrong code says "This code has expired. Request a new one." (P3) | wrongcode |
| 9 | Card-delete Undo | FIXED. Delete: free to spend 64,500 to 66,500 (debt gone); Undo within 1 s: card back under CIB, "2,000 owed on cards", Debts > Cards "CIB Credit ••4412 2,000", You owe 5,000 | s1-undo-toast, s1-undo-result, s1-debts-cards |

### Item 1 data (tour failed)

First `/api/flags?platform=android` request (resource timing, same host the app uses): t1 at 5.3 s after the sign-in screen, t2 at 1.85 s after the code was typed (after `auth/welcome` 200 and the second `app-config` 200): status 200. No `/api/flags` call before sign-in, so no 401 first call. Body fetched with the user's bearer right after sign-in, on both `buddget.app` and `dev.buddget.app`: `{"flags":{"onboarding_v1":true,"onboarding_v2":true,"subs_sms_scan":false}}`. Unauthenticated call: 401 `{"error":"Not authenticated"}`. Logcat has no flag or `serverSyncedFor` lines (Capacitor console prints only `[object Object]`/`undefined`). The flag is on and the route is `/reset-password/confirm/` at that moment, so the cause is likely the gate that waits on `serverSyncedFor`/shell (item 4), not the flag value. The native app calls `https://buddget.app/api`, not dev.

### React #418 (verbatim, same each time)

`E/Capacitor/Console: File: https://localhost/_next/static/chunks/7771-7d6128ccd60e1f69.js - Line 3 - Msg: Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`
then `...chunks/0937d497-6d27d1045639180b.js - Line 3 - Msg: Uncaught Error: Minified React error #418; ...` and a `[object Object]` error from `5435.0f64061718106223.js` line 15 about 1 s later.

### New issues

P1
- Status bar unreadable whenever the OS theme and the in-app theme differ (clock and icons invisible); a new user defaults to app Light, so any dark-OS user hits it.
- Item 4 and item 1 above.

P2
- None new.

P3
- Wrong OTP says "expired".
- Typing an email with `adb input text` dropped chars twice right after cold start (".test" lost; field kept "...buddget-qa"); likely adb timing, not confirmed.
- Zakat prompt and "Link it?" salary prompt cover the top of Savings and Flow on first view.
- Seed note: my goal had no currency, so it showed AED (goal Add money "AED", Goals hero 176,368 EGP of 734,866); a seed gap, not an app bug.

## Round 3b (password sign-in, dev 4d741a8e)

Question: does the onboarding tour start on first load for a brand-new staff user who signs in with email + password (not Forgot password)? Emulator `buddget_api35`, debug APK `app.buddget`, `pm clear` before each user. Users: `qa-e2e-and4-<ts>-1` and `-2` (created by the admin API with a password and `email_confirm: true`, one `admin_staff` row each, role `viewer`, made before first sign-in); deleted afterwards, 0 users and 0 staff rows left. Shots in `docs/qa/device-1209/android/round3b/`.

| User | Tour/onboarding starts on first load | Route | Header and tabs | React #418 in logcat |
|---|---|---|---|---|
| 1 | YES. Welcome splash 5 s after "Sign me in", then "Hi, I'm Buddgy" (onboarding v2) at 15 s and 30 s; "Let's go" opens "A few basics" | `/start` (WebView devtools URL) | None (full-screen onboarding, no header, no tab bar) | No (0 "Minified React" lines) |
| 2 | YES, same sequence and timing | `/start` | None | No |

Finding: with a normal password sign-in the first load goes straight to `/start`, never stuck on `/reset-password/confirm`, and no #418. The failures in rounds 2 and 3 (checklist shown, tour only after relaunch, #418) are specific to the Forgot-password recovery-code path. Not walked: the 1/9 spotlight tour that follows the basics page, only that onboarding begins. Sign-in typing was done with `adb input text`.

## Round 4 (dev b86715b3)

Emulator `buddget_api35`, debug APK `app.buddget`. Shots in `docs/qa/device-1209/android/round4/`. Users: synthetic `qa-e2e-and5-*` (s1 staff + seeded: 3 accounts, QNB credit card 8,420, "Rent help" personal 3,000, "Phone installment" 9,000 left, expenses, salary, goal; t1 staff fresh; f1 plain, forgot-password only), created with a password and `email_confirm: true`, staff row (viewer) made before first sign-in. Flag row `planner_v3` (enabled, rollout 0) inserted for the run and deleted. Cleanup: 3 users deleted, 0 users, 0 staff rows, 0 flag rows left. React #418: 0 lines in logcat on every sign-in (f1 recovery, t1, s1).

### Verdicts

| # | Check | Verdict | Shot |
|---|---|---|---|
| 1 | Forgot-password: code, reset page, new password, home | PARTLY. Code accepted, reset page shows in its own layout (no header/tabs, mascot visible). "Update my password" fails with "Something went wrong. Try again." although the password DID change (`POST /api/auth/password/change` 502 `sessions_not_revoked`; password grant with the new password = 200, old = 400). A second tap gives 401 and the page "Reset link expired". Home with header and tabs only after force-stop and relaunch. #418: GONE | f-code, f-reset-filled, f-expired, f-relaunch |
| 2 | Status bar, OS and app theme differ | FIXED. OS light + app dark and OS dark + app light: clock and icons readable on Settings, Accounts, Flow, after the switch and after cold start. Dark app also fine in Arabic | sb-osL-appD-*, sb-osD-appL-* |
| 3 | Tour for fresh staff user (password) | FIXED on first load: welcome, "Hi, I'm Buddgy", basics, questions, then tour. 9 stops walked to the end with the top "Skip" (1 Flow, 2 Accounts, 3 Bank messages, 4 Income, 5 Subscriptions, 6 Savings, 7 Debts, 8 Goals, 9 Budget), ends on a "Reminders that matter" popup. Without Skip every stop wants a real action (Add bank account, Open Goals) | tour1-tour10 |
| 4 | Builder | see below | |

### 4. Builder

Starts verified: chooser (Save more, Plan a big goal, Get out of debt, Blank, Template, Copy a plan), Blank, Template ("Use my data"), Copy a plan, Buddgy chat ("Open the budget builder" gives an "Open Budget Builder" card, opens the setup). Question flow, skipped answers, back, leave and return (Leave dialog "Your answers are saved", chooser then shows "Continue New budget, your unfinished draft"), review, first plan activated, replace via ActivateSheet, Arabic + dark pass.
- Keyboard on input pages: tab bar hidden and field visible everywhere (FIXED vs round 2). Continue visible above the keyboard on amount pages without extra rows (food, card payment); on the rent page (amount + due-day row + error) the button only peeks over the keyboard; on the free-text first page Continue is fully hidden (debt-q3-kb, debt-q1-kb).
- Skipped answers show "Skipped" / "Not known yet", never 0, including on the ActivateSheet (FIXED). "Saves —" on cards. Review has the "may already be spoken for" note.
- "EGP" in the Blank path (FIXED); no "loans" seen.
- Undo: this run the toast was gone before the tap (about 2 s), not re-verified; round 2/3 verified it.

P1
- Review in a deficit (income 5,500, must pay 5,800 or 8,300): text says "Below is what can be paid, and what would help", but no trims, no debt ranking, no what-if beyond "Income 10% lower: short". The "When each debt is cleared" list shows dates only ("not within three years").
- Save more: food answer 3,000 did not reach the plan (no everyday line, "short by 300" unchanged, open questions stayed 24). Same answer counted in Get out of debt (must pay 8,300). Not understood, repro unclear.
- Move amounts in the deficit review make no sense: "Keep EGP 12,842 back for bills after your next pay" with an income of 5,500 (Arabic run).
- Forgot-password finish (check 1).

P2
- Header sits at top 0 under the status bar on several screens after a cold start (profile ring over the wifi/battery icons, logo and title missing; Flow, Budget, chooser). Other loads the header is correctly below it. Onboarding pages `/start` (Hi I'm Buddgy, basics) draw the logo, back arrow and EN/AR toggle under the clock (start-hdr, sb-onb-basics).
- Mascot overlaps content: "Blank" and "Copy a plan" on the first chooser, "Grow & give" rows (template and copy review), "Budget" rows (bld-chooser, template2, copy2).
- "Copy a plan" lists three plans all called "New budget"; every plan from the builder is named "New budget". Abandoning the Template start leaves a third plan on the Budget screen.
- Copied plan says "6,942 EGP, 77% of income" while income is 5,500 (126%); it used the old 9,000.
- Blank: "You have planned EGP 5,800" but only Rent 5,000 listed; the QNB 800 is not shown. "LEFT TO ASSIGN EGP 300" red beside "-300 left over" reads as positive.
- Template: "Home & bills" label cut to "Hom..." by the "Start here" chip; "4 debts" for 3 debts.
- Everyday-spending questions still duplicated ("going out, clothes and fun" and "what do you spend on yourself", same options).

P3
- Two buttons "See my plan" (primary and text) after the first plan.
- Arabic review shows "(this text waits for legal review before translation)" to the user next to the English disclaimer.
- Buddgy opened from the mascot still auto-sends "Where did most of my money go" (answer correct: Food 3,290).
- Review labels "Money left over, with no job yet", "Goals, and money owed to family" still unclear.
- Zakat/"Link it?" prompts cover the top of Flow on first view.

### 5. Design critique (builder)
- First impression: chooser is clear (three intents + three quiet starts); the Template step is a mostly empty page with a lone mascot.
- Hierarchy: review header card (income, must pay, short by) is strong; the long page below repeats the same lines in "next three moves", the lines list and the details; headline claims (what would help) are not delivered.
- Consistency: "New budget" for every plan, mixed "EGP 5,500" (review) and "5,500 EGP" (template, plan cards); "Skip" in the top bar next to a 44px checklist button crowds the progress.
- Contrast: dark and Arabic fine; small grey helper text and "Skipped" labels are light on the card.
- Targets: Undo pill about 28 px tall; progress segments change width when Skip shows.

## Round 5 (dev 11c606eb, dev API)

Emulator `buddget_api35`, debug APK `app.buddget` (dev API). Shots in `docs/qa/device-1209/android/round5/`. Users `qa-e2e-and6-*`: f1 plain (forgot/change password), t1 staff fresh (onboarding, tour, cold starts), s1 staff seeded with income 5,500 vs must-pay 6,800 (QNB credit card 8,420, "Rent help" 3,000, "Phone installment" 9,000 left), s2 staff seeded with income 30,000. Staff rows (viewer) made before first sign-in; flag row `planner_v3` (enabled, rollout 0) inserted and deleted. Cleanup: 0 `and6` users, 0 staff rows, 0 flag rows left. React #418: 0 lines in logcat for the whole run.

### Verdicts

| # | Check | Verdict | Shot |
|---|---|---|---|
| 1 | Forgot password | PARTLY. Code accepted; reset page in its own layout (no header/tabs); "Update my password" no longer shows "Something went wrong" and the password changes (grant with new = 200, old = 400); sign-in with the new password works; #418 absent. NOT FIXED: after the update the app reloads to the signed-out sign-in screen (spinner 1.5 s, no success message, no home with header and tabs). Done twice | f-code, f-reset-page, f2-u1..u6, f2-after, f-signin-new |
| 2 | Change password in Settings | FIXED. Update succeeds (new = 200), user stays signed in and returns to Sign-in and security. No success toast seen | f-chg-filled, f-chg-after |
| 3 | Header below status bar | FIXED. 5 cold starts (force-stop, relaunch) + `/start` pages (welcome, basics, questions) all sit below the status bar; spot check OS dark + app light: icons readable | cold1..5-a/b, sb-osD-appL, t1-a, t1-basics |
| 4 | Tour | FIXED. Starts on first load after the basics for a fresh staff user: 9 stops (Flow, Accounts, Bank messages, Income, Subscriptions, Savings, Debts, Goals, Budget) walked to the end with the top Skip, ends on "Reminders that matter" | tour2..tour10 |
| 5 | Builder | PARTLY, see below | |
| 6 | Amounts "5,500 EGP" | PARTLY. Debts, Flow rows, budget hero, Blank/Template cards, Buddgy card fine, Arabic order right (Debts, Flow `-3,290 EGP`). Still code-first or bare: builder review ("EGP 5,500"), Plan and billing ("EGP 499.99"), Insights "Debts and cards 12,000 / 1,000 / mo", Buddgy answer "16264 EGP" with no separator | amt-debts, amt-flow, amt-insights3, bd-ans |

### 5. Builder re-checks

FIXED
- Deficit review: has a "Choose who is paid first" step and a ranking sheet ("This is my suggested order", up/down arrows, "Use this order"); the "Use this plan" button is disabled until chosen; Rent help and CIB overdraft listed as "not ranked: no payment planned". No promise left unkept.
- Save more food 3,000: typed, field shows 3,000, Continue visible; "short after what you must pay" went 2,500 to 500 (rent 2,000 + food 3,000), review "What you need to live EGP 5,000", Groceries "3,000 left of 3,000" on the plan.
- Move amounts bounded: deficit plan puts 500 to debts (short by 1,300); surplus plan moves 2,061 and 3,549 of income 30,000.
- Copy uses current income: after changing s2's income to 20,000 the copy showed 4,482 = 22% of income.
- Blank lines add up (2,000 + 3,000 + 1,000 + 800 = planned 6,800, left over -1,300); "EGP" shown.
- Plan names "Save more · December 2026", "Get out of debt · December 2026", "Big goal · December 2026", copy "... copy".
- Everyday questions asked once (each question once in both users' lists).
- Continue visible above the keyboard on amount pages, rent page (amount + day) and the free-text field (medicine "what it is for").
- Mascot hidden inside the builder (chooser with a plan, questions, review, template, blank) and gone from the chooser's lower edge; one "Use this plan" button (no double "See my plan"; the toast + "Your first plan is ready" + one "See my plan").
- Arabic (dark): chooser, first questions, bills list: no placeholder text, labels not truncated. Replace via ActivateSheet works ("Make Get out of debt · December 2026 your active plan?"), Undo tapped 0.8 s after Make active restored the old plan as Active (3 plans remain).
- Starts verified: Save more, Plan a big goal, Get out of debt, Blank, Template ("Use my data"), Copy a plan, Buddgy chat ("Open the budget builder" gives an "Open Budget Builder" card that opens the questions).

NOT FIXED
- A tapped Buddgy tip (e.g. "Will my money last until the end of the month?") is sent at once, not filled into the input; the mascot still opens with "Where did most of my money go this month?" auto-sent.
- Mascot still shown on the no-plan Budget chooser and overlaps the left edge of the "Blank" chip; it also covers list icons on the Budget and Flow lists.

### New findings

P1
- Forgot-password finish lands on the sign-in screen (check 1), not on home.

P2
- Review "When your safety net is ready" shows a raw placeholder: "A fuller one of EGP 20,400 ({b})".
- Review "If income or prices move" expands into overlapping text ("Income 10% lower" over "What you must pay would be EGP 1,850 more than comes...") and the page becomes wider than the screen (header, tab bar shifted right).
- "When each debt is cleared" lists 1 CIB overdraft, 2 Rent help, 3 Phone installment, 4 QNB, not the order the user chose (Phone installment, QNB).
- Activation copy "Your first plan is ready. It covers everything you must pay this month" shown for a plan that is short by 1,300.
- Abandoning Template or finishing a flow leaves extra drafts all named "New budget" (draft shown as "Continue New budget", Copy list "New budget", Plans 2 then 3).
- Cold start Flow header shows only the profile ring and filter icon, no logo/title (logo appears only when the profile menu opens).

P3
- "Reminders that matter" popup returns on every cold start after "Not now" and sits over Flow; "Payday and bill reminders" sheet and "Salary 14 days late" card stack on first load.
- ActivateSheet compares "Not known yet" for everyday spending although 3,000 food was entered; Get out of debt review is identical to Save more (same numbers) for a deficit.
- Rent page copy "what I know went from 51% to 50%" reads as worse; first Continue tap with a keyboard open sometimes only closes the keyboard (rent page).
- "Typical General guidance dining out" in the line sheet; Template "Grow & give" card shows "Planned 0 EGP" twice; template ignores the answers just given (Groceries 627 EGP).
- "LEFT TO ASSIGN EGP 1,300" in red beside "Left over EGP -1,300" still reads as positive; ranking sheet labels "1. Phone instal..." truncated; arrows about 32 px wide.
- Arabic: plan names and line names ("Big goal · Decem...", "Phone installment payment") stay English; plan cards show income 30,000 after income changed to 20,000 (cache until refresh).
- "Money left over, with no job yet 85%" label unclear.

### 7. Design critique (builder)
- Chooser: clear; with an existing plan the "Continue New budget, your unfinished draft" row competes with the three intents and names the draft generically.
- Review hierarchy now works: header card (income, must pay, short by), one action card ("Choose who is paid first" / "Answer it"), next three moves. The long "details" stack still repeats the same lines and hides the broken what-if card and the placeholder text.
- Consistency: three number formats on one flow (EGP 5,500 / 5,500 EGP / bare 12,000); Skip in the top bar beside the 44 px checklist button crowds the progress segments, whose width changes when Skip appears.
- Questions: strong single-question pages; the "Short after what you must pay" strip is a good live cue but its red/strike-through update is easy to miss; "Skipped" labels and helper text are light grey on the card.
- Template/segment editor: 7-step "Finish and review" repeats segment cards with identical empty states; the lone-mascot template step is mostly blank.
- Targets: Undo pill about 28 px tall and visible about 2 s (blocked behind the "Your first plan is ready" modal on the first plan).

## Round 6 (dev c1ae2fcd, dev API)

Emulator `buddget_api35`, debug APK `app.buddget` (dev API). Shots in `docs/qa/device-1209/android/round6/` (frame bursts pruned). Users `qa-e2e-and7-*`: f1 plain, t1 staff fresh, s1 staff deficit (income 5,500 then 3,500; food 3,000; card QNB Credit 8,420 with NO card payment method, Rent help 3,000, Phone installment 9,000), s2 staff surplus (income 30,000, same debts), b1 staff with Groceries 2,400 in 4 items, Transport 700 (plan row capped 1,000), Food 500. Staff rows (viewer) made before first sign-in; flag `planner_v3` (enabled, rollout 0) inserted and deleted. Cleanup: 0 `and7` users, 0 staff rows, 0 flag rows. React #418: 0 lines in logcat for the whole run. Arabic text was entered through CDP `Input.insertText` (adb text cannot send Arabic).

| # | Check | Verdict | Shot |
|---|---|---|---|
| 1 | Forgot password | PARTLY. Code accepted, update works, lands on home signed in with tabs (s2/b1, no relaunch; a fresh user lands in onboarding), #418 absent. NOT FIXED: no "Your password is updated" toast in 26 burst frames from the spinner to home (toast may sit under the "Salary late" card) | f-filled2, fd-end |
| 2 | Settings password after out-of-band change | FIXED. "Sign in again to change your password." plus a Sign in button that opens the sign-in modal | chg5, chg6 |
| 3 | Reminders popup | FIXED. Dismissed once, 3 cold starts: not back (first sign-in of a staff user still shows the "Payday and bill reminders" sheet once) | rem-dismissed, cs1-b..cs3-b |
| 4 | Flow header logo | NOT FIXED on 3 cold starts: only the ring and filter icon, no logo/title; the logo shows only while the profile menu opens. The whole top strip (header, builder top bar) is also garbled for a moment on the emulator (compositor glitch suspected, not blank) | cs1-b, gd-kb |
| 5 | Income without a name | FIXED. Saved ("Income added", +750 in), stored name "Other" | inc-toast, inc-in |
| 6 | Amounts "5,500 EGP" | FIXED in Plan and billing (499.99 EGP, 41.67 EGP a month), Insights ("12,000 EGP", "1,000 EGP / mo"), Buddgy ("2,400 EGP"), builder review ("5,500 EGP comes in"); Arabic Flow rows "-3,290 EGP" in the right order. Not checked: billing history (trial user has none), store prices (no purchase flow), Arabic negative amount in a toast (none triggered) | plan1, ins-s1b, ar-ans, ar-flow |
| 7 | Buddgy Arabic | PARTLY. "أعلى فئة صرف لديك هذا الشهر هي Groceries بمبلغ 2,400 EGP." Amount right and in the right order; category stays English (not البقالة) | ar-ans |
| 8 | Builder | PARTLY, below | |
| 9 | Tour first load | FIXED. Fresh staff user, after basics and 3 questions: Flow 1/9, "Add" sheet 1/9 (receipt), Accounts 2/9, Bank messages 3/9, ends on "Reminders that matter", then "You're set up", Pro trial card | tour1, tour3, sum-done |

### 8. Builder
FIXED
- Card debt with no card method appears: "Your cards: QNB Credit carries a balance", "Extra to QNB Credit 351" (surplus), "QNB Credit payment" line once a payment is known.
- Short (income 3,500, must pay 4,600): "Choose who is paid first" shows, ranking sheet (Phone installment 1,000, QNB 600; Rent help and overdraft "not ranked"); after moving QNB first, "When each debt is cleared" lists 1. QNB Credit, 2. Phone installment, 3. overdraft, 4. Rent help. Headline "Short this month", activation text "...1,100 EGP more than what comes in" (no "covers everything").
- No "{b}" or any raw "{...}" (regex over the page text); safety net reads "A fuller one of 12,000 EGP (3 months)". What-if card opens with no overlap, page width 412 = viewport.
- Abandoned run leaves a named draft ("Continue Get out of debt · December 2026"), no "New budget" drafts. Tip tapped in Buddgy (Flow and Budget tab) fills the input, nothing sent. Mascot sits below the Blank chip on the no-plan chooser. Continue sits above the keyboard (food 3,000). Everyday spending in the activate sheet shows "At least 3,000 EGP". Approve (toast + "Your first plan is ready" + See my plan), replace via Set active/Make active, Undo restores the old Active plan. Arabic and dark (chooser, plans sheet) have no truncation or overflow.

NOT FIXED / still open
- With competing debts unranked or a deficit, Get out of debt equals Save more (same amounts; only the order of lines differs). In the surplus run (30,000) both leave "Money left over, with no job yet" 22,056 EGP (74%) and give the card only 351 of 8,420.
- Builder-tab Buddgy tip not checked separately (same component as Flow and Budget tab).

### New findings
P2
- Surplus plan (Get out of debt) leaves 74% of income unassigned and pays the card 351/month; "Money left over, with no job yet" is unclear.
- Get out of debt equals Save more in amounts for both a deficit and a surplus.
- Forgot-password finish shows no "password updated" message.
P3
- Header logo missing on cold start (check 4).
- After approving, an older abandoned draft of the same name stays in Plans (Active + Draft + Ready).
- Buddgy answers in Arabic with English category names.
- Mascot still covers list rows on Budget lists.
- Plan and line names stay English in Arabic; QNB plan line says 500 while the move list says 600 when short.

## Round 7 (dev 3f0f7148, dev API, final regression)

Emulator `buddget_api35`, debug APK `app.buddget` (dev API). Shots in `docs/qa/device-1209/android/round7/`. Users `qa-e2e-and8-*` (t1/t2 fresh staff, a surplus with card 8,000, b deficit, g Buddgy data, forgot-password user). Staff rows (viewer) created before first sign-in; flag `planner_v3` (enabled, rollout 0) inserted, then deleted. Cleanup: 0 `and8` users, 0 staff rows, 0 flag rows. React #418: 0 lines in logcat for the whole run.

| # | Check | Result |
|---|-------|--------|
| 1 | Onboarding EN, 9-stop tour with Next; AR first 3 steps | PASS (Arabic carried in, no truncation or placeholders; `ar-*`, `tour-*`) |
| 2 | Forgot password, home signed in, no #418 | PARTIAL: reset to signed-in home with header and tabs PASS, #418 absent PASS; the "password is updated" toast was NOT captured (DOM polled every 150 ms through the transition; the splash showed, then home). Toast may be hidden behind the splash; `f-1..f-6` |
| 3 | Buddgy "Where did most of my money go this month?" | PASS: "Groceries at 2,400 EGP"; splash has no email-derived name (`splash-en-noname`, `splash-ar-noname`); `bchat-2` |
| 4 | Builder D48 user A | PASS: Get out of debt proposes to the card first, nothing moves until Accept, Accept includes it, Undo works; Save more goes to the reserve, different proposal; AR checked (`d1-*`, `d2-review1`, `ar-d48-*`) |
| 5 | Builder user B (deficit) | PASS: no proposal, "Choose who is paid first", "Not funded this month: ..." once, replace + Undo work, Blank lines add up; tapped Buddgy tip fills input, nothing sent (`tip-2`). Short Arabic and dark pass for B NOT done |
| 6 | Header, popup, status bar | PASS: 3 cold starts all `innerHeight*dpr` 2202, header below status bar, reminders popup absent; OS dark with app light keeps a readable light status bar (`cold-grid`, `theme-grid`). Opposite direction (app dark, OS light) NOT tested |
| 7 | Design critique | see findings |

### Findings
- P2: header strip sometimes sits under the status bar after a login or a long session (`hdr-under-statusbar-b1`, 3 reproductions; webview height 2402 and `env(safe-area-inset-top)` 0). Fixed by a cold start or a keyboard open/close. No cold start reproduced it.
- P3: Undo toast after the first plan activation did not respond to my tap (worked on replace); not confirmed, retest by hand.
- P3: forgot-password success toast not observable; verify by eye on device.
- P3: compositor glitch garbles the top header strip on the emulator (known, emulator only).

## Round 8 (dev 73428603, native padding)

Emulator `buddget_api35`, debug APK `app.buddget` (dev API, built after the 73428603 commit). Shots in `docs/qa/device-1209/android/round8/`. Users `qa-e2e-and9-*` (t1 and t2 fresh staff, f1 forgot-password); staff rows (viewer, active) made before first sign-in; flag `planner_v3` (enabled, rollout 0) inserted, then deleted. Cleanup: 0 `and9` users, 0 staff rows, 0 flag rows (SQL count). React #418: 0 lines in logcat. The `__qa` seed helpers do not exist in the native bundle, so data was entered through the UI (income 30,000, NBE account 5,000, one 250 expense). Measured with CDP: `innerHeight` 839 (= 2202 px / 2.625) at rest, `env(safe-area-inset-top/bottom)` 0, tab bar bottom = 839 (flush above the nav bar, no extra gap). Strip colours sampled from the screenshots.

| # | Check | Result |
|---|-------|--------|
| 1 | No double gap, no overlap | PASS light and dark: header (Flow, Budget, Settings, Accounts, Debts, Plan and billing), tab bar, Add sheet, nested sheets (currency, payment methods, bank picker, category), reminders sheet, "setup saved" full-screen page, /start pages, sign-in; tour bar, spotlight on the + button, toasts and the Buddgy orb sit where they should (`21`, `22`, `48`, `50`, `54`, `36..40`, `20`, `18`, `57`) |
| 2 | Keyboard | PASS: amount in the income sheet (`33`), balance in the account sheet (`42`), expense amount (`52`), builder rent page (`46`, Continue above the keyboard), builder free text (`25`), onboarding free text (`10`), Buddgy composer (`94`), bank search (`39`). Closing restores the layout on all but two: see findings 2 and 3 |
| 3 | Bar strips = app theme | PASS: light (244,247,246) and dark (10,16,15) strips equal the page background in all four OS x app pairs; status icons stay readable (dark on light, light on dark), nav pill contrasts. Live OS switch while open repaints without a gap (`70`, `71`). Cold start flash: system splash follows the OS, not the app (see finding 4) |
| 4 | Header after sign-in, 5 min, 3 cold starts | PARTIAL: after sign-in (06:29) and at 06:34 header below the status bar, height 839 (`92`, `107`); cold starts 1-3, 5-9 and after live OS switches all 839. One cold start (OS dark, app light, right after a theme change) came up with height 915 (2402 px): header under the status bar and the tab bar under the nav bar (`72-cold4-final`). Not reproduced in 8 more cold starts |
| 5 | Forgot password | PASS: code, new password, "Your password is updated." visible for ~20 frames on the /start screen (fresh user) (`88`, `89`) |
| 6 | Other | tour spotlight, toasts, orb: OK. App dark with OS light (opposite of Round 7) tested: strips and icons correct |

### Findings
- P1/P2 (intermittent, 1 of 12 cold starts): the Round 7 bug is not gone. Cold start with OS dark and app light, right after switching the app theme: window not padded (`innerHeight` 915), status icons draw over the header ring, the tab bar sits under the nav bar. `72-cold4-final.png`, `61`/`73` frames. No `SafeAreaPadding` log line to confirm; cause not found.
- P2: onboarding (/start) pages scroll by 144 px (AppShell `pb-[9rem]` on a page with no tab bar). Open the keyboard on the free-text page and close it: `scrollY` stays 144, the back arrow is gone and every following page sits 144 px high with a blank band above the nav bar (`13`, `14`, `113`). Same after the basics name field.
- P3: Buddgy chat card stays tall after the keyboard closes (top 45 vs 150 at rest) until it is closed and reopened (`97` vs `98`).
- P3: cold start flash: OS-light with app-dark shows the light system splash for ~4 s before the dark app; OS-dark with app-light shows dark splash, the dark Buddgy splash, then light (`62`, `73`).
- P3: onboarding basics: with the keyboard open the Continue button is below the fold (page 769 px tall, window 527); the user must scroll (`06`).
- P3: tab bar stays hidden while a field keeps focus after the keyboard is closed with Back (builder free text, `27`); returns on blur.
- P3: "Your password is updated" toast covers the wordmark on /start; Buddgy orb shows on the reset-password page.
- P3 (emulator compositor glitch, known): garbled strips at the header and ghost duplicates during sheet transitions.

## Round 9 (dev 4e7dc728)

Emulator `buddget_api35`, debug APK `app.buddget` (dev API, 4e7dc728). Shots in `docs/qa/device-1209/android/round9/`. Users `qa-e2e-and10-a/b-<ts>` (a: onboarding, cold starts, Buddgy, sheets, first plan; b: first-activation Undo); staff rows (viewer, active) before first sign-in; flag `planner_v3` (enabled, rollout 0) inserted, then deleted. Cleanup: 0 `and10` users (admin API and SQL), 0 staff rows, 0 flag rows. Measured over CDP: `innerHeight` 839 = padded, 915 = unpadded; app theme switched through Settings > Appearance (a localStorage edit does not stick, the app rewrites it), OS theme with `cmd uimode night`.

| # | Check | Result |
|---|-------|--------|
| 1 | 15 cold starts (force-stop, OS theme flipped right before launch) | FAIL: 3 of 15 unpadded (starts 3, 4, 15) |
| 2 | /start for a fresh staff user | PASS |
| 3 | Buddgy sheet and keyboard | PASS; open-with-keyboard-up edge noted below |
| 4 | No double gap, light and dark | PASS |
| 5 | Builder Undo and Blank-then-leave | PASS with P3 findings |

### 1. Cold starts

| # | OS | App | innerHeight | Result |
|---|----|-----|-------------|--------|
| 1 | light | light | 839 | ok |
| 2 | dark | light | 839 | ok |
| 3 | dark | light | 915 | UNPADDED (`cold3-*`: sheet and header run under the status bar and nav bar) |
| 4 | light | light | 915 | UNPADDED (`cold4-*`) |
| 5 | dark | light | 839 | ok |
| 6 | light | light | 839 | ok |
| 7 | dark | light | 839 | ok |
| 8 | light | light | 839 | ok |
| 9 | dark | dark | 839 | ok |
| 10 | light | dark | 839 | ok |
| 11 | dark | dark | 839 | ok |
| 12 | light | dark | 839 | ok |
| 13 | dark | dark | 839 | ok |
| 14 | light | dark | 839 | ok |
| 15 | dark | dark | 915 | UNPADDED (`cold15-*`), still 915 four seconds later |

Header button top is 10 and the Quick add bottom is 817 on padded starts, 893 on unpadded ones (tab bar under the nav bar). Shot names for starts 3 to 5 say "dark-app" but the app theme was still light then (my localStorage switch had not stuck); the table is the true state. `dumpsys window` shows the same padded frame on good and bad starts, so it is useless as a check; `dumpsys activity top` shows `CapacitorWebView 0,0-1080,2400` when unpadded and `0,0-1080,2201` when padded. The unpadded state recovers on its own after a window focus change (notification shade down and up): innerHeight went 915 to 839. So the `SafeAreaPadding.reapply` on launch and focus still misses the first inset pass sometimes; focus-gained after the shade works. Rate 3 of 15 (20%), worse than Round 8 (1 of 12). No clear OS/app pattern.

### 2. Onboarding /start
- Intro, basics, "before we start", the three question pages: `scrollHeight` = `innerHeight` (839) on all; a swipe up on basics leaves `scrollY` 0. The old 144 px overflow is gone (`05`, `11`, `14`, `15`).
- Scroll resets on each step: `scrollY` 0 on every page.
- Free-text page: keyboard up (`ih` 527, `scrollY` 100 for focus), Back closes it, `ih` 839 and `scrollY` 0, back arrow present, the next pages sit correctly (`12`, `13`, `14`).
- Basics: Continue bottom 515 with the keyboard up (window 527), above the keyboard (`06`); closing restores 839 (`07`). With the keyboard up the page can still scroll about 105 px (`scrollHeight` 632), harmless.

### 3. Buddgy sheet
- Opens at 163-763 (`30`). Keyboard up: sheet 12-515 inside the 527 window, composer visible (`31`). Back closes the keyboard, sheet returns to 163-763 and stays open (`32`). Round 8 P3 (card stays tall) is fixed.
- Edge, keyboard already up: the orb sits at top 620, below the 527 visible area, so it cannot be tapped with the keyboard up (`35`). A programmatic click opens Buddgy; the keyboard hides and the sheet is normal (`36`); after Back closes the sheet the keyboard comes back for the focused field (`37`).

### 4. Double gap
Header (strip at the status bar, content 10 px below), tab bar (flush above the nav bar), reminders sheet (`22`), Add sheet, Expense sheet and nested payment-methods sheet, light and dark: no extra gap and no overlap (`40`-`43`, `50`-`53`). The emulator compositor garbles the header strip (known).

### 5. Builder
- User b, Blank, Rent 3,000, Use this plan (review) then Use this plan (activate). Undo tapped right away: plan back to draft in the UI ("Budget - not applied"), DB: 1 plan `draft`, the activation row soft-deleted, no extra plan (`82`, `83`). PASS.
- Plan activation shows a "Your first plan is ready." dialog about 1 s later; its scrim covers the Undo toast (user a, `70`). After an Undo the dialog still appears with the plan back in draft (`83`).
- User a, active plan, then New plan > Blank > Leave: the new draft is soft-deleted, 1 live plan (`74`, `75`). PASS. The Blank builder opened with the active plan's Rent 3,000 already in it, not blank (`73`).

### Findings
- P1/P2: cold start comes up unpadded in 3 of 15 starts (`cold3`, `cold4`, `cold15`); window height 915, header under the status bar, tab bar under the nav bar. Recovers after a window focus change. The launch-time reapply is not enough.
- P3: "Your first plan is ready." dialog shows after an Undo of the first activation, with the plan back in draft; it also covers the Undo toast.
- P3: Blank with an active plan starts with that plan's lines, not blank.
- P3: Undo toast button is 65x28.
- P3: Buddgy orb unreachable while the keyboard is up.
- P3: reminders sheet appears on the first cold starts of a new user.
