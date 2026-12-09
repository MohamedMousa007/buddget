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
