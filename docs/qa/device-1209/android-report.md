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
