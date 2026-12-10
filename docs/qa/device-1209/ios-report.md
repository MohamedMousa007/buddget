# iOS device QA (iPhone 17 simulator, debug build of dev), 2026-12-09

Shots: `docs/qa/device-1209/ios/`. Users: `qa-e2e-ios-*` (seeded: 4 accounts, 5 expenses, salary event and source, 2 debts, 2 goals) and `qa-e2e-iostour-*` (brand new, staff viewer row for the flag). Both users and the admin_staff row were deleted; check: 0 `qa-e2e-ios%` users, 0 admin_staff rows for them.
Sign-in: email, then "Forgot password" and recovery OTP from `generate_link` (admin-created users have no password; same as Android).
Seed note: goals inserted without a currency default to AED, so goal totals showed 220,460 and "AED" in Add to goal; that is a seed artifact, not an app bug.
Tool note: the simulator keyboard flips to "hardware keyboard" after typing, so keyboard screenshots were taken after `set_keyboard show`. `set_keyboard hide` leaves the web view in a stale layout (not counted as a bug); the accessory check mark was used to close the keyboard.

## Findings (P1 broken, P2 wrong/confusing, P3 polish)
| # | Sev | Screen | Finding | Scope | Shot |
|---|---|---|---|---|---|
| 1 | P1 | All, cold start (light) | Status bar clock/signal/battery are white on a near-white page, almost invisible (Android #1 on iOS too). Dark theme is fine. | both | statusbar-cold-start-light.png |
| 2 | P1 | After the OTP step (both sign-ins) | Viewport stays shifted after the code screen's keyboard goes away: hero card sits under the status bar and Dynamic Island, header and tab bar are gone, bottom has no inset. Stays until the app is relaunched (reproduced twice). The same stale state also appears if the keyboard is hidden without blur. | iOS-only | flow-top.png, tour-1.png |
| 3 | P1 | Tour: "A few basics", "Before we start", "Debts free", etc. | The full-screen tour pages have no bottom safe-area padding: the Continue / Let's go button is cut by the screen edge (about 40 percent below the bottom). | iOS-only | tour-basics-continue-clipped.png |
| 4 | P1 | Add to goal sheet (amount focused) | Primary "Add to goal" button is not visible with the keyboard open (only the warning text peeks behind the accessory bar). | iOS-only | goal-addmoney-kb.png |
| 5 | P1 | Add to Bills (budget line) sheet, amount focused | "Add line" button is under the keyboard accessory bar, not tappable. | iOS-only | budgetline-kb.png |
| 6 | P1 | Add account (Name focused, from Accounts) | "Add account" button is covered by the accessory bar. In the tour copy of the same sheet it is visible. | iOS-only | addacct-name-kb.png |
| 7 | P1 | Add debt (borrow), Person/For focused, after scrolling | "Add borrow" is hidden behind the accessory bar (visible when the sheet is not scrolled, as in the tour). | iOS-only | adddebt-kb3.png |
| 8 | P2 | Add expense, Note focused | The focused note field is scrolled out of view (hidden under the footer), typing is blind. Description and amount are fine. | iOS-only | addexp-note-kb2.png |
| 9 | P2 | Onboarding v2 flag | First load after sign-in shows the old "Pick up where you left off" checklist, not the tour. The tour starts only after the app is relaunched. Staff bypass works once the flag is fetched after sign-in. | iOS (likely both) | tour-1.png |
| 10 | P2 | Add account, Add card swipe-back | Edge swipe closes with typed data and no discard prompt; Add expense and Add debt prompt (Android #11, same on iOS). | both | swipeback-addacct.png |
| 11 | P3 | Tour coachmarks | Coachmark card covers the rows it explains (Accounts bank option, Subscriptions "Add", menu tiles Insights and Settings), and covers the sheet's Bank row in "Add an account". Mascot floats over the dim layer. | both | tour-addacct-kb.png |
| 12 | P3 | Tour | Debts is asked in the intro ("No debts"), then asked again as stop 7/9. Reminders card truncates "3 days before, an...". Menu shows role "Admin" for a viewer row. Money map was never shown; the tour ended with the "You're set up" list and Start using buddget. | iOS | tour-end.png |
| 13 | P3 | Search fields and text inputs | Keyboard opens in capitals (shift on) in the bank search and name fields. Amount fields correctly open a decimal pad (Android #12 is Android-only). | iOS | bankpicker-kb.png |
| 14 | P3 | Tab switch | Scroll offset carries over between tabs: Accounts hero is half under the sticky header. Stacked prompt cards (Salary link, Zakat, Buddgy bubble) cover header and hero. | both | accounts-light.png, savings-light.png |
| 15 | P3 | Arabic | Hero cards, filter tabs, tab order and header logo are not mirrored; "3 من 5" on Settings Finish setup renders in the wrong order (Android #9). Lists and settings rows mirror correctly. | both | ar-flow-dark.png, ar-settings-dark.png |
| 16 | P3 | OTP code boxes | Fast typing fills only the first box (each box takes one character); one character at a time works. Digit pad is numeric. | iOS | after-code.png |

## Android findings re-check (14)
1 status bar: same (iOS #1; dark fine). 2 card delete orphan debt: not exercised (no card debt in seed). 3 Buddgy top category: not exercised. 4 forgot-password rate limit: not hit. 5 hydration error: no log access. 6 Savings prompt overlap: same (#14). 7 Income Dec 24 vs Dec 25: same (income-light.png). 8 Flow vs Budget numbers: not compared (Budget has no plan). 9 Arabic: same (#15). 10 pinned card preview: iOS-different, the preview scrolls away and the button stays visible. 11 no discard prompt: same (#10). 12 QWERTY amounts: iOS-different, decimal pad. 13 setup sheet titles: not viewed. 14 Buddgy chat draft: not exercised.

## 1. Sheets with a primary button
Pass (button visible above the accessory bar): Add expense (description, amount), Add card (Name), New goal (Buddgy field), Confirm received (amount), tour New goal and Add debt. Fail: #4 to #8. Not reached: payment method setup, payment methods picker carousel, number/day pickers (salary day), Edit income event amounts beyond Confirm received.
Swipe-back: closes keyboard/picker/sheet one level at a time, no ghost overlay, Discard prompts appear for expense and debt; goal detail closes in one swipe.

## 2. iOS-only
Safe areas: top is fine on normal pages (#2 and #3 are the failures); tab bar clears the home indicator. Status bar: light cold start fails (#1); after theme toggle to dark fine.

## 3. Visual sweep
Light: Flow, Accounts, Debts, Savings, Goals, Income (+edit), Budget builder, Settings. Dark: Settings, Flow (Arabic). Arabic dark: Settings, Flow, Accounts (empty state). Not covered: Insights, Subscriptions page proper, paywall, Arabic light, dark for most tabs.

## Tour verdict
Walked on a brand-new staff account in English: intro, basics (name typed), goal intro (sheet from the tour, swipe-back closed the sheet first), debts (sheet with keyboard), then 9 stops Flow, Accounts (add-account sheet + keyboard), Bank messages, Income, Subscriptions, Savings, Debts, Goals, Budget, pause (card), resume, skip per stop, finish list. Works end to end; blockers: #3 (clipped buttons) and #9 (not shown until relaunch). Arabic tour not completed (only the Accounts page in Arabic was seen). Money map not reached.

## Tour round 2 (Arabic, money map)

Build: dev 888acad4 + PR #153 fixes (69bdcdc5), iPhone 17 simulator. Users: `qa-e2e-iostour2-*-a` (English), `-b` (Arabic). Shots: `docs/qa/device-1209/ios/tour2/` (a-* English, b-* Arabic).

### Fixes under test
- Fix 1, Continue / Let's go fully visible with home-indicator padding: CONFIRMED on every start page, English and Arabic (a-01, a-02, b-02, b-03, b-04).
- Fix 2, tour starts on first load after sign-in: NOT CONFIRMED for either user. The first load shows the old checklist (with the shifted viewport); the tour starts only after a relaunch (a-first-load, b-first-load, b-01-relaunch).
- Money map: ABSENT in this build (no such screen or string in 888acad4); not testable. After the tour the app shows the "Finish setup" checklist plus the Pro trial page, then Flow (b-35, b-36, b-37).

### Arabic tour findings
P2
- Language: Arabic chosen on the sign-in screen is not carried into the app; the tour opens in English until the language is set again.
- RTL not mirrored on the start pages (b-02..b-06): back chevron on the left pointing "<", labels and Arabic input text and caret left-aligned, goal rows and the Light/Dark control keep LTR order.
- Bubble buttons: primary button sits on the left of the bubble (b-25, b-26, b-31, b-33); in RTL the primary should be on the right.
P3
- Number order scrambled: Debts tile "4 12 من", profile-menu strip "2 منجزة 9 من" read wrongly; reminders sheet "%عند 25 و50 و75 و100" has the percent sign misplaced (b-34).
- Pause bubble overlaps and clips the Flow segmented tabs and filter button (b-10).
- Debts stop (7/9): the spotlight on the Debts tab renders a blank white box with no icon or label (b-31).
- Stop bubbles have no arrow, only a spotlight ring.
- Progress fill in the tour bar starts from the left; tab bar keeps Flow on the left; chevrons ">" not mirrored on Accounts and Income tiles; Add-sheet title on the left.
- Pro trial card: English "PRO TRIAL" and "9 DEC 2026" in the Arabic UI, and the column labels do not line up with their values (b-36).
- Goals stop (8/9) opens the profile menu over the page and leaves it open under the next stop; sheet X closes it (b-28..b-30).

### Works
Pause bubble count "1 من 9 منجزة" and resume correct; swipe-back opens the pause prompt; Skip and "لاحقًا" advance; Add and bank-message sheets, keyboard in sheet, sheet X return to the stop; no text clipped or overflowing in bubbles; finish list, Pro page and landing on Flow work (b-35..b-37).

### Not covered
Dark mode: the app ignores the simulator appearance (stays light, b-38), so dark tour stops could not be checked.

### Verdict
Tour completes end to end in Arabic with no blockers; fix 1 confirmed, fix 2 not; RTL polish and the Debts spotlight need work.

## Round 3 (re-test, dev 48a18acb)

Shots: `docs/qa/device-1209/ios/round3/`. Synthetic `qa-e2e-ios3-*` users only; deleted, 0 left (admin_staff row removed).

| Item | Verdict | Shots |
|---|---|---|
| #157/#168 sheet buttons, Add expense (incl. Note), Add account, Add card, Add borrow, New goal, Edit budget line, Income Confirm received, Cash on hand setup | FIXED (button visible above accessory bar) | addexp-note-kb, addacct-name-kb3, addcard-kb, adddebt-kb, newgoal-kb, budgetline-kb, income-confirm-kb, pm-setup-kb |
| #157/#168 Add to goal (amount focused) | NOT FIXED, button hidden behind keyboard | goal-addmoney-kb |
| Add to Bills "Add line" with amount focused | NOT FIXED, button hidden behind the accessory bar | budgetline-kb (Add to Bills) |
| Payment methods picker, day picker | FIXED | pm-picker, daypicker |
| #169 screen after sign-in code | NOT FIXED, viewport shifted (header under status bar), seen again on staff user | after-code1..3, staff2-first-load |
| #163/#173 status bar light and dark | FIXED on app and auth screens in light; dark system appearance renders correct | sb-signin-light, sb-dark-system |
| #153 tour bar geometry | FIXED | tour-f |
| #153 tour on first load, new staff user | NOT FIXED (old "Pick up where you left off" checklist shown, twice) | staff2-first-load |
| #162 over-budget chip (Groceries top, Transport not over) | FIXED | buddgy-over |
| #162 "top category" answer | NOT FIXED (still Transport 700) | buddgy-top |
| #155 card delete, debt gone, Undo restores both | FIXED | carddelete-debts, carddelete3-undo |
| #171 OTP fast typing, search not capitalised, tab scroll reset | FIXED, with one flaky OTP miss (see below) | code-typed, tabcarry-flow |
| Arabic/light sweep: Settings, Flow, Accounts, Savings, Debts, menu | OK, RTL correct | ar-* |

New findings
- P2: focused field hidden or a sliver in Add borrow, Add account, Add card (scroll area collapses above the keyboard; Add card header and Name scroll off top).
- P2: OTP boxes dropped digits on fast typing twice more (2 of 6 accepted); needed re-entry. Code screen does not auto-submit.
- P3: pages stopped scrolling after sheet/keyboard sequences until relaunch (seen once).
- P3: Insights opened from menu while Flow scrolled opens partly scrolled.
- P3: card delete confirm does not mention the owed debt.
- P3: onboarding name and account Name auto-capitalise; paste not testable in simulator.
- Not exercised: BUD-115 hero tap target, #150 swipe jerk, discard-prompt consistency, Buddgy draft persistence.

## Round 4 (dev 64a383d8)

Debug build, bundle `app.buddget`, iPhone 17 simulator. Shots in `docs/qa/device-1209/ios/round4/`. Users `qa-e2e-ios4-s1`, `-s2` (synthetic, one active viewer `admin_staff` row each, inserted before the first sign-in); both users and both staff rows deleted at the end (0 left). Console.log is not forwarded to os_log and Safari Web Inspector is unavailable, so no client flag / serverSyncedFor log lines exist; the flags API was queried directly.

| # | Check | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | Tour on first load, new staff user | FIXED (s1 and s2) | s1: `s1-t4.png`, `s1-t12.png` show the v5 tour intro. s2: `s2-t4.png`, `s2-t12.png` show the Buddgy intro. `GET /api/flags` returned `{"onboarding_v1":true,"onboarding_v2":true,"subs_sms_scan":false}` (200, 1.55 s for s1; same values for s2) |
| 2 | Arabic chosen on sign-in stays Arabic | FIXED | Sign-in, code and intro all Arabic; still Arabic at 45 s (`s2-ar-t45.png`), after tab switch (`s2-ar-tabs.png`) and after cold restart (`s2-ar-cold.png`) |
| 3 | Tour pause dims evenly, Debts stop spotlight | FIXED | `pause.png` (even dim, bubble above, Flow tabs not cut), `debts-stop.png` (7/9 spotlight on the Debts item, no blank box) |
| 4 | Buddgy top category | NOT FIXED (AR) / partly (EN) | see below |

### Check 4 (Groceries 2400 over 4 items, Transport 700, Food 500; Transport cap 1000)
Note: the `expense_category` enum has no "Dining", so Food 500 was used.

- (a) Plan with a Transport row only (no Groceries/Food/Other row):
  - EN: "Your top category this month is Transport at 700 EGP." (Instant) - `buddgy-a-en.png`
  - AR: "أعلى فئة صرف لديك هذا الشهر هي النقل بمبلغ 3600 جنيه." (Quick) - `buddgy-a-ar.png`. It names Transport at 3600, which is the total spend, and disagrees with the EN answer.
- (b) Same plan plus a Groceries row (cap 3000):
  - EN: "Your top category this month is Groceries at 2,400 EGP." (Instant) - `buddgy-b-en.png`
  - AR: "أعلى فئة صرف لديك هذا الشهر هي البقالة بمبلغ 2400 جنيه." (Quick, Checked: Month summary) - `buddgy-b-ar.png`
- Hypothesis confirmed for EN: without a Groceries plan row the Groceries spend is dropped and Transport 700 is named top; with the row, Groceries is named. AR without the row returns the total spend as Transport 3600. Flow hero counts all spend against the plan cap (3,600 of 1,000 in (a)).

## Round 5 (dev 42945f40)

Debug build (bundle `app.buddget`, includes #180), iPhone 17 simulator, shots in `docs/qa/device-1209/ios/round5/`. Partial run: the host was at load average 20-38 (other sessions), the simulator lagged badly, and only one synthetic user (`qa-e2e-ios5-s1`, plus a viewer `admin_staff` row) was used. User and staff row deleted; 0 `qa-e2e-ios5-*` left (3 `qa-e2e-pr-*` users belong to another session and were not touched).

| # | Check | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | #180 header and tab bar below status bar after the code step | NOT FULLY TESTED. Header and tab bar sit correctly after sign-in (cold start, one user). The keyboard was already hidden when the code completed (no software keyboard appeared on the code screen), so the "keyboard was up" case, warm start and the second user were not run | `post-reload.png`, `post-skip.png` |
| 2 | #184 single-input code | Digits: FIXED (183792 and 508886 typed fast, all 6 kept, LTR). Auto-submit: NOT FIXED (waited 15 s, nothing happened) | `code-typed2.png`, `code-typed3.png`, `after-code-s1c.png` |
| 3 | Buddgy top category (#178) | EN FIXED: "Your top category this month is Groceries at 2,400 EGP." (Instant). AR NOT RUN: the control tool refuses non-ASCII text and the pasteboard route timed out | `buddgy-top-en.png` |
| 4 | Status bar | Light system: dark text on light screens, white on the dark sign-in and code screens, OK. Dark system: in-app screen keeps its light theme and dark text, OK. Welcome screen in dark system not captured | `app-dark-buddgy.png`, `cold-splash.png` |

Other findings
- P2: Confirm on the code screen does nothing and shows no error when the code is rejected (tapped twice, 15 s each, no message). It happened with a magiclink-type code for an unconfirmed signup user; a signup-type code worked.
- P2: right after the code was accepted the app showed "This page couldn't load" (Reload fixed it). May be load-related.
- P3: tapping the code boxes does not raise the keyboard; only the first box focuses reliably (software keyboard hidden, hardware keyboard likely attached).
- P3: cold-start splash is light with a white status bar clock (unreadable) before the sign-in screen (`cold-splash.png`).
- P3: sign-in tagline cross-fade overlaps two lines mid-transition, and the tagline shows through the keyboard accessory bar.
- P3: Over-budget hero shows "over by 2,600 of 1,000" with 0/day for a Transport-only plan (all spend counted against the plan cap).

## Round 6 (dev b86715b3)

Debug build (bundle `app.buddget`), iPhone 17 simulator, shots in `docs/qa/device-1209/ios/round6/`. One synthetic user `qa-e2e-ios6-*` (seeded: Groceries 2400 in 4 items, Transport 700, Food 500, plan with a Transport row cap 1000 and no Groceries row, salary 15,500). Deleted; 0 `qa-e2e-*` users left. Host load was high (screenshots lag several seconds). This build calls the production API (buddget.app/api), so server-side fixes are not in it: the Buddgy answers below are "prod API".

| # | Check | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | Buddgy top category in Arabic (prod API) | FIXED on prod API: Groceries named with 2,400 | `buddgy-top-ar-en.png` |
| 2a | Code input: 6 digits typed fast, all kept, screen submits on its own | FIXED (6 digits typed in one burst; screen submitted with no tap on Confirm and signed in, which needs all 6 digits) | `code-wrong.png`, `home-after-code.png` |
| 2b | Wrong code: error, clears, refocuses | FIXED (111111 auto-submitted, error shown, boxes empty, first box focused). Wording says "This code has expired. Request a new one." for a wrong code (P3) | `code-wrong.png` |
| 2c | After correct code, header and tab bar below the status bar, no "page couldn't load" | NOT FIXED: no "page couldn't load", but the Flow header card starts under the status bar (clock overlaps the hero card and the "Over budget" chip sits under the island), and there is no tab bar on screen at all. Still the same 6 s and 60 s later, and after closing Buddgy the page was scrolled further up | `home-after-code.png`, `home-layout-late.png` |
| 3 | Cold-start splash status bar | FIXED: light splash with dark clock and icons (a later frame on the dark sign-in screen shows light icons) | `splash-light.png` |

Notes
- Sign-in path: the email was an existing user, so the app offered password only; used "Forgot your password?" -> 6-digit reset code (recovery code obtained through the admin API after the app sent it). The "email code for new users" path was not exercised.
- Arabic answer (prod API), verbatim: "أعلى فئة صرف عندك هذا الشهر هي فئة البقالة (Groceries) بمبلغ EGP 2,400.00." (Quick).
- English (suggestion chip "Where did most of my money go this month?"): "Most of your 3,600.00 EGP went to Groceries at 2,400.00 EGP, followed by Transport at 700.00 EGP and Food at 500.00 EGP." (Quick, Checked: Spending breakdown). The exact English top-category question was not asked.
- Buddgy input does not take focus on tap until the simulator keyboard setting is set to show (hardware keyboard attached); chips work.
- Pasteboard needs `LC_ALL=en_US.UTF-8` or the Arabic text arrives garbled.

## Round 7 (dev 11c606eb, dev API)

Debug build (bundle `app.buddget`), iPhone 17 simulator, shots in `docs/qa/device-1209/ios/round7/` (intermediate frames pruned). Users `qa-e2e-ios7-a/b/c-*` (a and c with one active viewer `admin_staff` row each, inserted before first sign-in; b plain). Flag `planner_v3` inserted (enabled, rollout 0) for the run. Everything deleted in the end: 0 `qa-e2e-*` users, 0 staff rows, 0 `planner_v3` rows left. Host load average was 50-75, so typing dropped characters often (select-all and retype fixed it); that is the simulator driver under load, not an app bug. The control tool refuses non-ASCII text; the Arabic question was pasted through `simctl pbcopy` (worked once with the long-press Paste menu).

| # | Check | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | Forgot password | FIXED: after the code the app shows the "Choose a new password" page (no tab bar, expected for the bare reset page), the update works, then it lands on the sign-in screen (signed out). No success message was visible in the frames taken (the sign-in screen shows nothing like "password updated"), so the success-message sub-check is NOT FIXED / not seen. New password signs in (API 200 and in-app); header and tab bar sit below the status bar after that sign-in | frames pruned (none kept); `pwchange-b.png` is the caveat page |
| 2 | Wrong code message | FIXED: "This code is wrong or has expired. Check it or request a new one." | `wrongcode.png` |
| 3 | Settings change password stays signed in | FIXED on a fresh session (password changed, back on Sign-in & security, still signed in). Caveat: if the account's password was changed through the admin API after the session started, the in-app change shows "Reset link expired" (server 401 maps to that page), the password is not changed and the session stays | `pwchange.png` (the caveat page) |
| 4 | Tour on first load, fresh staff user, password sign-in | FIXED: Buddgy intro -> basics -> 3 questions -> tour 1/9 to 9/9 (Flow, +, Accounts, Bank messages, Income, Subscriptions, Savings, Debts, Goals/Budget) -> "You're set up" summary -> Pro trial card -> Flow. Reminders sheet appears after the tour | `tourend.png`, `tourend2.png`, `tourend3.png` |
| 5 | Buddgy top category, Arabic | FIXED: Groceries with 2,400 | `buddgy-top-ar.png` |
| 6 | Builder walk | see below | |
| 7 | Amounts "5,500 EGP" order | FIXED on Flow rows, Insights/reports, Debts (number then EGP, in Arabic); NOT FIXED in the Buddgy chat answer, which writes "EGP 2,400" (currency first); the Flow hero shows bare numbers | `ar-flow.png`, `ar-debts.png`, `ar-reports.png` |

Arabic answer (verbatim, pasted question "ما هي أعلى فئة صرف عندي"): "أعلى فئة صرف لديك هذا الشهر هي Groceries بإجمالي EGP 2,400." (Quick). The same chat's earlier chip answer: "ذهب معظم أموالك هذا الشهر في قطاع Groceries بإجمالي EGP 2,400، تلاه قطاع Transport بـ 700 EGP، ثم Food بـ EGP 500." Category stays in English (not البقالة) and the currency comes first.

### Check 6 (staff user c: salary 8,000, spending 8,100, credit card 18,000, car loan 3,200/month, personal 3,000)
- Keyboard on input pages (food 3,000 typed, home bills 3,500, income amount): Continue stays visible and the tab bar is replaced by the keyboard accessory bar. OK. On the Add income sheet the primary button hid behind the accessory bar while the field had focus.
- Save more: 14 questions skipped, then the "Nothing more to ask right now" list marks skipped ones "Skipped"; the plan review and the replace dialog show "Not known yet" for skipped answers. No raw "{...}" placeholder anywhere. Review: This month EGP 8,000, Must pay 6,200, Left after 1,800, Unplanned 238; "One answer still needed"; lines Groceries 3,000, Car loan 3,200, Repay Ahmed 250, safety nets 715/596. Approve -> toast "Save more - December 2026 is now active" with Undo, modal "Your first plan is ready". `save-review-top.png`, `save-lines.png`, `kb-home.png`, `kb-food.png`
- Replace + Undo: "Make Get out of debt active?" dialog shows Not known yet -> Not known yet rows; Make active then Undo tapped at once: Save more stayed Active, Get out of debt stayed Ready (Undo worked). `replace1.png`, `undo1.png`
- Get out of debt: the first screen is "Tell me about your month" (with 72% already known), NOT "Choose who is paid first", which never appeared in the whole walk. The resulting plan is identical to Save more (same 6,200/1,800/238 and same lines).
- Blank: opens "Build it yourself" prefilled with the guided plan (Groceries 3000, Car loan 3,200; Left to assign 1,800), not an empty plan. (frame pruned)
- Buddgy "Open the budget builder": reply card "Build your budget" with Open Budget Builder / Not now, the button opens the builder. `bchat3.png`
- Arabic and dark pass (in-app theme and language): Budget, builder home and first question render with no overflow or truncation. The plan carousel starts at the left edge in Arabic (not mirrored). `ar-builder.png`, `ar-builder2.png`

### New findings
- P2: the credit card debt (QNB 18,000) is missing from the plan: "When each debt is cleared" counts 2 debts of 3 and no card payment line exists; seeded without a minimum payment, so check whether a card with no minimum should still get a line.
- P2: Get out of debt builds the same plan as Save more, with no debt ordering step ("Choose who is paid first" never shows).
- P2: reset-password success: no "password updated" message on the sign-in screen after the reset.
- P3: Settings change password after an out-of-band password change shows "Reset link expired" (misleading wording for a 401).
- P3: Buddgy answer: currency before the number ("EGP 2,400") and English category name in an Arabic reply.
- P3: Blank prefilled; skipped list wording "Skipped" vs "Not known yet" elsewhere; add-income primary button disabled with no hint until a name is typed (hint "Enter an amount to continue" disappears).
- P3: transient light spinner after the reset shows a white status bar clock (unreadable) for a moment.
- P3: Insights shows the raw word "circle" next to a category (seed icon name; may be a seed artifact).

## Round 8 (dev c1ae2fcd, dev API)

Debug build (bundle `app.buddget`), iPhone 17 simulator, shots in `docs/qa/device-1209/ios/round8/` (intermediate frames pruned). Users `qa-e2e-ios8-t1/s1/b1-*` (t1 fresh, s1 deficit: income 5,500, card QNB Credit 8,420 with NO card payment method, Rent help 3,000, Phone installment 1,000/month, food/rent typed in the builder; b1: Groceries 2,400 in 4 items, Transport 700 with a plan row capped 1,000, Food 500), each with one active viewer `admin_staff` row inserted before first sign-in. Flag `planner_v3` inserted for the run. Cleanup: 0 `ios8` users, 0 staff rows, 0 flag rows; simulator shut down; no qemu. Arabic was pasted with `simctl pbcopy` under `LC_ALL=en_US.UTF-8` (without it the text arrives as mojibake) and inserted with the keyboard's "Paste from CoreSimulatorBridge" suggestion.

| # | Check | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | Forgot password | PARTLY. Code accepted, reset page, new password, lands on home signed in, header and tab bar below the status bar. NOT FIXED: no "Your password is updated" in a 40-frame burst from the tap on Update (spinner, white frame, dark splash, home). | `pw-spinner`, `pw-splash`, `pw-home`, `pw-burst-sheet` |
| 2 | Settings password after admin-API change | FIXED. "Sign in again to change your password." plus a Sign in button that opens the sign-in modal; signing in again returns to Sign-in & security | `l8`, `l9` |
| 3 | Reminders popup over 3 cold starts | FIXED. Shown on every cold start until "Not now" is tapped once, then absent on 3 cold starts | `cs4`-`cs6` |
| 4 | Add income without a name | FIXED. "Income added", row "Other" +750; Save income enabled with only an amount | `inc3` |
| 5 | Amounts "5,500 EGP" | FIXED on Flow rows ("-600 EGP", Arabic "-3,290 EGP"), builder ("Against 5,500 EGP coming in", "5,500 EGP comes in", "2,000 EGP more than what comes in"), what-if ("2,550 EGP short"). NOT FIXED in the Buddgy chat answer ("EGP 2,400", currency first). Insights was in its learning state with no real amounts to check; store prices not reachable | `flow`, `b21`, `whatif`, `buddgy-ar` |
| 6 | Buddgy Arabic | PARTLY. Category now Arabic (البقالة), amount 2,400 correct, but currency before the number | `buddgy-ar` |
| 7 | Builder | see below | |
| 8 | Tour on first load | FIXED. After basics and 3 questions: Flow 1/9, "+" 1/9 (Tap + to log anything), Add sheet "Snap a receipt and I fill it in" 1/9, then Accounts 2/9. Closing mid-tour shows "Pause the tour?" and a saved-setup summary with the Pro trial card | `tour1`-`tour3` |

Arabic answer (verbatim, pasted question "ما هي أعلى فئة صرف عندي"): "أعلى فئة صرف لديك هذا الشهر هي البقالة بـ EGP 2,400." (Quick, "Checked: Spending breakdown").

### 7. Builder (s1: income 5,500, rent 3,500, food 3,000, no card payment known)
FIXED
- Card debt in the plan: "Extra to QNB Credit" line, "Your cards: QNB Credit carries a balance", QNB listed 4th in "When each debt is cleared" (4 debts); plus "Phone installment payment" and "Repay Rent help" lines.
- Short state: headline "Short this month", Must pay 7,500 / Short by 2,000 / Unplanned 0, text "You must pay this month is 2,000 EGP more than what comes in", "Left after what you must pay" turned "Short after what you must pay 2,000 EGP" once food 3,000 was entered. No "covers everything" wording. No raw "{...}" anywhere in the walk (questions, list, plan, dialogs).
- What-if card opens with no overlap (Income 10% lower 2,550 EGP short, 20% lower 3,100 EGP short).
- Continue sits above the keyboard on the amount pages (rent, food); the Add income primary button too.
- No stray "New budget" drafts: Plans shows 1 then 2 (the copy), both named "Get out of debt · December 2026".
- Approve: toast "Get out of debt · December 2026 is now active" with Undo, modal "Your first plan is ready". Replace: dialog "Make ... copy your active plan?" (Not known yet / 2,000 EGP rows), Make active, toast "... copy is now active" with Undo; Undo restored the original plan as Active (card "Saves —" instead of "0%").
- Short Arabic and dark pass: Settings and Flow in Arabic + dark render with no truncation (`st3`, `ar-flow-dark`). The Arabic builder was not walked.

NOT FIXED / not seen
- "Choose who is paid first" never appeared: in this case must-pay (7,500, with rent and food) already exceeds income, so nothing is left to rank, and the card has no known payment; the cleared order is a fixed list (overdraft, Rent help, Phone installment, QNB). The Android scenario (income 3,500, QNB payment known) was not reproduced, so this is "not exercised", not proof of a regression.
- Tip tapped in Buddgy fills the chat without sending: no tip bubble appeared on Flow or Budget, so not checked.
- Undo tapped on the very first activation (modal still on screen) left the plan Active; a second tap may have missed the toast, so unproven.

### New findings
- P2: reset-password success: still no "Your password is updated" message (40 frames, same as Android round 6).
- P3: Buddgy chat answers "EGP 2,400" (currency first) in Arabic and English.
- P3: the post-sign-in splash greets the email local part ("Good morning, qa-e2e-ios8-b1-mxgvscat") instead of the name.
- P3: Budget plan lines include "Extra to QNB Credit 0 left of 0" and "Phone installment payment 0 left of 0" when short; zero-planned rows add noise.
- P3: Flow hero shows bare numbers (3,600.00, "of 1,000 budget") with no currency, unlike the rows.
- P3: the Buddgy chat input sits behind the keyboard accessory bar for a moment after focus (settles after about 2 s).
- P3 (test note): after an out-of-band password change the sync banner "1 change not saved yet, retrying" shows until sign-in; expected.

## Round 9 (dev 3f0f7148, dev API, final regression)

Debug build (bundle `app.buddget`), iPhone 17 simulator. Users `qa-e2e-ios9-t1/t2/a/b/g2-*` (t1 fresh EN, t2 fresh AR, a surplus: income 30,000, card QNB 8,420 with no card payment method, Rent help 3,000, Phone installment 1,000/month; b deficit: income 5,500; g2 Buddgy data: Groceries 2,400 in 4 items, Transport 700 with a plan row capped 1,000, Food 500). One viewer `admin_staff` row each, inserted before first sign-in; flag `planner_v3` inserted for the run. Cleanup: 0 `ios9` users, 0 staff rows, 0 flag rows; simulator shut down; no qemu. Shot loss: an over-broad `rm` at the end deleted the round-9 screenshots; only `pw-updated-toast.png` and `pw-home.png` survive, so every other row below is evidence from what was seen on screen, not from a stored shot.

| # | Check | Verdict |
|---|-------|---------|
| 1 | Onboarding fresh staff user, EN | PASS. Welcome on first load, basics, questions intro, goal (Vacation 20,000), debts ("No debts"), then the 9-stop tour (Flow 1/9 ... Budget 9/9, walked with the per-stop Skip; Flow/Add/Accounts bubbles have their own buttons, not Next), "Reminders that matter", "You're set up" list, Pro trial card, Flow. |
| 1b | Second fresh user, Arabic switched before sign-in | PASS for the first 3 steps: Arabic carried through welcome, basics, questions intro and goal pick, no placeholders or truncation. Back chevron still points "<" on the left (P3, known RTL). |
| 2 | Forgot password | PASS (toast seen). After Update, the home screen shows "Your password is updated." as a toast over the Flow hero in the first frames I captured (about 8 s after the tap; the spinner and splash before it were missed because my burst started late). Home signed in, header and tab bar below the status bar. Reminders sheet appears over the reset page first. `pw-updated-toast.png`, `pw-home.png` |
| 3 | Buddgy | EN PASS: "Most of your 3,600 EGP spent this month went to: Groceries: 2,400 EGP across 4 transactions; Transport: 700 EGP; Food: 500 EGP." AR PARTLY: البقالة correct, amount "EGP 2,400" (currency first). Post-sign-in splash shows "Good morning" with no email-derived name (the profile name was empty at that moment). |
| 4 | Builder D48, user A | NOT REPRODUCED / FAIL. Get out of debt (income 30,000, rent "with family", food 3,000, everything else skipped) never showed a spare proposal first: the plan goes straight to a sketch with "Extra to QNB Credit 351 EGP", "Left over 22,056 EGP", must-pay 4,000, and one card question "Answer it". No "7,800 EGP" and no "estimated" label; Save more produced the same lines ("move 2,334 EGP to savings and goals"), no ~9,050 reserve proposal. "Use this plan" activates at once and shows "Your first plan is ready". Undo on that first activation: see finding P2. Replace of a second plan ("Make Save more your active plan?" dialog) then Undo immediately in the same step: the original plan stayed Active, Undo works there. Arabic and dark pass of the review not done for A. |
| 5 | Builder, user B (income 5,500, rent 3,500, food 3,000) | PARTLY. No proposal: PASS. Short state: "Short this month", Must pay 7,500, Short by 2,000, Unplanned 0, "Rent help gets nothing this month: it comes after the safety net". "Choose who is paid first": NOT SEEN (the cleared order is the fixed list overdraft, Rent help, Phone installment, QNB; the card payment was skipped, as in round 8). Budget page shows "Not funded this month: Phone installment payment, Extra to QNB Credit, Repay Rent help, Safety net, Emergency fund" instead of "0 left of 0": PASS. Replace and Undo: PASS (user A). Blank: "Build it yourself" with Comes in 5,500, planned 7,500, left over -2,000, lines add up: PASS (it opens the active plan, no new plan is created). Tip ("Add 500 to savings") fills the box without sending, Preview changes enabled: PASS. Keyboard: on the food page Continue is visible and the tab bar hidden (PASS); on the rent page (with a "Day it is due" row) Continue and the due-day row are hidden behind the keyboard until the page is scrolled (P3). Arabic + dark: Settings, Budget and the Plans sheet render with no truncation; the review itself was not walked in Arabic. |
| 6 | Header and tab bar | PASS. After every sign-in (t1, t2, a, g2, b) the header sat below the status bar with the tab bar at the bottom; after about 5 minutes of use on g2 including chat and keyboard open/close it was still correct. |

Arabic answer (verbatim, pasted question "ما هي أعلى فئة صرف عندي"): "أعلى فئة صرف لديك هذا الشهر هي البقالة بـ EGP 2,400." (Quick).

### Findings
- P2: D48 spare proposal for the debt intent is absent in this scenario (see row 4); either the trigger needs inputs I did not give (costs entered for rent/bills) or it is not shipped on this build.
- P2: Undo on the very first plan activation: the toast disappears on tap but the plan stays Active (two attempts, users A and B, with the "Your first plan is ready" modal on screen). Undo on a replace works.
- P3: Buddgy answers "EGP 2,400" (currency first) in Arabic, "2,400 EGP" in English.
- P3: Arabic Budget page: "Not funded this month" line lists plan lines in English ("Phone installment payment, Extra to QNB Credit, ...").
- P3: the rent amount page hides Continue behind the keyboard until the page is scrolled.
- P3: the amount field on the food page showed "0,003,000" after the first typed value landed late (leading zeros); cleared and retyped fine.
- P3: Blank under an active plan edits the active plan instead of making a new one (no "New plan" in Plans).
- P3 (test note): the paste menu in password fields appears only on the second tap and applies a few seconds later; soft keyboard must be enabled with `set_keyboard show` or the page shows only the accessory bar.

## Round 10 (dev ba44f83e, dev API)

Debug build, iPhone 17 simulator. Users `qa-e2e-ios10-a/b/g2/l-*` (a surplus, b deficit income 5,500, g2 Buddgy data, l surplus for the skip run). One viewer `admin_staff` row each; flag `planner_v3` inserted for the run. Cleanup: 0 `ios10` users, 0 staff rows, 0 flag rows; simulator shut down; no qemu. Shots in `docs/qa/device-1209/ios/round10/`. Check 6 (legacy path, flag deleted) was NOT run: out of time.

| # | Check | Verdict |
|---|-------|---------|
| 1 | D48 user A, all questions answered (card payment 400 on day 25, interest 36, pay-in-full No) | PARTLY. The proposal card shows FIRST on the review: "19,875 EGP is left after everything. Buddgy suggests 8,050 EGP more to QNB Credit each month ... reaches 0 only if what you charge to it each month is paid in full." Accept works ("Accepted: 8,050 EGP a month to QNB Credit", Undo, left-over 11,825). No "estimated" wording on the card; 8,050 not ~7,800 (inputs differ). Save more proposes "more to your safety net" 13,950 (5,925 left), not ~9,050. `d48-review1`, `d48-review2` |
| 1b | Same, card payment question skipped (user l) | PASS. One line "No suggestion for your spare money yet: answer the open question first." plus "Answer it". `skip-review-top` |
| 2 | Undo after FIRST activation | FAIL / not working. Toast "Get out of debt is now active" with Undo shown over the "Your first plan is ready" modal; tapping Undo (burst-timed, user b) left the plan Active in the UI and the activation row in the DB (plan status `ready`, 1 activation) after 15 s. `undo1`, `undo2` |
| 3 | Blank with an active plan (user a) | PARTLY. Opens "Build it yourself" as a copy of the active plan's lines; active plan unchanged (PASS). Leaving ("Leave") with no changes left an extra DRAFT row "My own budget" (8 lines) in `budget_plans` (FAIL: orphan draft, hidden from the Plans list). `blank1`, `blank3` |
| 4 | Rent page, keyboard open | PASS. Continue is visible above the keyboard without scrolling; it overlaps the amount and the "Day it is due" row (P3). `rent-kb` |
| 5a | Arabic "Not funded this month" (user b) | PASS. Line is Arabic for builder lines ("دفعة إضافية على QNB Credit, سداد Rent help, شبكة الأمان, صندوق الطوارئ"); only user-entered names stay Latin. `ar-budget` |
| 5b | Buddgy chat in Arabic | PASS. "2,400 EGP" order. `g-answer` |
| 6 | Legacy path (flag deleted), approve first plan, Undo | NOT RUN |

Arabic answer (verbatim, pasted question "ما هي أعلى فئة صرف عندي"): "أعلى فئة صرف لديك هذا الشهر هي البقالة بـ 2,400 EGP." (Quick, Checked: Spending breakdown).

### Findings
- P1/P2: Undo on the first plan activation does nothing (plan stays Active, activation row kept). Same as round 9.
- P2: leaving a Blank draft with no changes leaves an orphan draft plan in `budget_plans`.
- P2: Save more reserve proposal (13,950) and spare proposal (8,050) differ from the brief's ~9,050 / ~7,800, and the "estimated" label is absent; may be input-dependent.
- P3: Continue floats over the amount and due-day row on the rent page with the keyboard open.
- P3 (test note): `simctl pbcopy` of Arabic can paste as mojibake on a first paste; pasting again after `LC_ALL=en_US.UTF-8` worked. The paste menu needs a second long-press.

## Round 11 app-wide (dev 9cea5d63)

Debug build, iPhone 17 simulator, dev API. Users `qa-e2e-ios11-*` (A seeded: 5 accounts incl. a credit card, 90 expenses over 2 months, salary, 2 goals, 3 debts; B created, unused). One viewer `admin_staff` row each. The owner stopped the app-wide sweep after R1-R5 and the builder re-checks; only Flow, Add-income, Installment, Debts, Savings, Accounts and the Budget builder were seen. No Arabic, no dark mode, no other screens: NOT RUN. Shots in `docs/qa/device-1209/ios/round11/`. Note: simulator screenshots lag the screen by 1-3 s, so every shot was taken after a wait; the soft keyboard did not always show (the `set_keyboard` tool failed twice with SIGTERM), see R5.

| # | Check | Verdict |
|---|-------|---------|
| R1 | Flow: delete an entry, confirm | FAIL (3 of 3). After Delete the list stops scrolling (touch scroll does nothing) while taps still work. Try 1: stayed dead across Flow, Accounts, Savings until relaunch. Try 2: dead after Delete; opening any row sheet and closing it brought scrolling back. Control after a fresh relaunch (no delete): scrolls fine. Steps: Flow, tap row, trash icon, Delete, drag up on the list. `r1-confirm`, `r1b-confirm`, `r1b-scroll`, `r1-control`, `r1b-after-close` |
| R2 | Add income: amount, Type, Received in, then the note | PASS. Save income stays visible with the keyboard open (above the accessory bar) and after closing it; saving was not pressed. Amount keyboard alone: CTA visible. `r2-amount-kb4`, `r2-note-kb3`, `r2-kb-closed` |
| R3 | Unsaved input, X / swipe-down, Keep editing / Discard | PASS for X: prompt "Save your changes?" with Save income / Discard changes / Keep editing; Keep editing (3 times) returns to the intact sheet, no blank dimmed screen; Discard closes cleanly. Swipe-down on a dirty sheet (2 tries) does nothing: no prompt, no dismiss (P3, X is the only exit). `r3-prompt`, `r3-keep1`, `r3-swipe-prompt2`, `r3-discard` |
| R4 | New installment: is the name clearly editable | PASS, weak. Name shows as italic "Type a name here" with a dashed underline and a pencil icon, but nothing says "What did you buy?"; Add plan is disabled with only the small hint "Name the item to add it." (P3). `r4-inst-sheet` |
| R5 | Installment 28,000, 12 payments, every Quarter | PASS with a data bug. Add plan is visible at the bottom with no keyboard and saves; with the name keyboard the accessory bar covers the bottom ~15 px of the button (CTA still tappable above the bar; soft keyboard itself could not be shown, so a full keyboard is NOT verified). After saving, the Debts row says "28,000 a month" although Every is Quarter (P2). `r5-rest`, `r5-name-kb`, `r5-saved` |

### Builder re-checks
- Undo right after the FIRST activation: PASS. After "Use this plan" the modal "Your first plan is ready." shows "Undo: not active yet"; tapped, the plan list showed the plan as Draft and the DB row went `ready` -> `draft` (1 activation row kept, plan_id unchanged). Log lines: NOT captured; the WKWebView console does not reach `log stream` for `process == "App"` (0 lines containing `[budget] undo activation` or `budget_plan_activations`). `act1`, `act2`
- Blank then leave (fresh user, no active plan): PASS. Blank opens "Build it yourself" (copy of 1 line); X then Leave; `budget_plans` stayed at 0 rows before and after. Odd copy: the Leave dialog says "Your answers are saved" though none were given (P3). Not re-run with an active plan. `blank1`, `blank2`, `blank3`
- /budget-setup loads: PASS via New plan on the Budget page (the guided entry shows "Continue Save more" draft plus the three intents within 6 s, no endless skeleton). The URL itself was not opened. `setup1`

### Findings
| Sev | Finding | Shot / steps |
|-----|---------|--------------|
| P1 | Flow list stops scrolling after deleting an entry (see R1); may persist across tabs until relaunch | `r1b-scroll`; Flow, open row, trash, Delete, drag up |
| P2 | Installment row says "28,000 a month" for a quarterly plan | `r5-saved`; New installment, Per payment 28,000, 12, Every Quarter, name, Add plan |
| P2 | Installments empty state is blank (header "Plans 0" and Add only, no message or illustration) | `inst-empty`; Debts, Installments with a fresh user |
| P3 | Dirty sheet ignores swipe-down (no prompt, no dismiss) | `r3-swipe-prompt2` |
| P3 | With the keyboard open on the note, the sheet slides under the status bar (amount and X off screen) and shows list content through a translucent gap between CTA and accessory bar | `r2-note-kb3` |
| P3 | Installment name has no "What did you buy?" prompt; disabled CTA hint is small | `r4-inst-sheet` |
| P3 | Plan Review page: after Skip-ing every question, "20 open" questions and an "Extra to CIB Credit" not-funded line; Blank leave dialog says "answers are saved" | `save14`, `blank2` |
| P3 | Savings first load shows a "Zakat on silver or gold?" popover that overlaps the header | `t-sav` (steps: sign in, open Savings) |
| P3 | Accounts: two stacked "Cash is short ..." warning cards with large buttons push the account list below the fold | `r1-tab` |

### Per-screen PASS (seen only)
Flow (list, transaction sheet, delete confirm), Add sheet, Add income sheet and nested Income type / Payment methods sheets, discard prompt, Debts (Borrow, Installments), New installment sheet and How often sheet, Budget builder entry, Blank builder, guided Save more flow (home, bills, day-to-day, debts, goals, plan), plan review, activation modal, Undo. Everything else: NOT RUN.

## Round 12 onboarding + builder (dev 60353166)

Installed debug build of dev 60353166 (dev has newer fixes; not re-tested), iPhone 17 simulator, dev API. Users `qa-e2e-ios12-t1/t2/p3-*` (one viewer `admin_staff` row each, before first sign-in); flag `planner_v3` inserted by me (enabled, rollout 0) and deleted; `onboarding_v2` already existed and was not touched. Cleanup: 0 `ios12` users, 0 staff rows, `planner_v3` gone, simulator shut down. Shots in `docs/qa/device-1209/ios/round12/` (many intermediate frames). Host load was 100-165 at the start, so typed digits were dropped often (re-typed). NOT RUN: oracle profiles P1, P2, P4, P5a, P5b (budget of the session ran out), builder P1 extras (Accept proposal, approve, what changed, Blank-leave, Copy, the four starts), second tour pass in EN dark, AR end of tour (Debts to Pro reveal). Part B was run for P3 only.

### Part A: onboarding
EN light, user t1, full v5 tour to the end: sign-in -> "Hi, I'm Buddy" -> basics (name, country, currency, look) -> "I've got a few questions" -> goal question (Not right now) -> debts question (No debts) -> "Debt-free" -> tour 9 stops: Flow 1/9 (3 beats), Accounts 2/9 (add account CIB 20,000), Bank messages 3/9 (Later), Income 4/9 (salary 30,000 added), Subscriptions 5/9 (none), Savings 6/9 (none), Debts 7/9 (No debts), Goals 8/9 (Skip), Budget 9/9 (Later) -> Reminders sheet (Not now) -> "You're set up" summary -> Pro trial reveal -> Flow with "Finish setting up 6 of 9". PASS end to end. Shots `t1-00-first` ... `t1-42`.
- Money map at the end: NOT shown (summary list + Pro card only). Fact, no spec checked.
- Debts asked twice: YES. Question screen "Do you have any debts?" and then tour stop Debts 7/9 "Debts live here ... No debts / Take me there" (`t1-07`, `t1-35`); a third time in the builder ("Do you owe money to anyone?", `p3-43`, user who skipped the tour).
- Back / swipe-back: tap Back on the goal question returns to "before we start" (PASS `t1-05-back`). iOS edge swipe-back at Accounts 2/9 opens "Pause the tour? 3 of 9 done" with Keep going / Pause (PASS `t1-21-swipeback`); the same prompt in AR (`t2-ar-07-pause`).
- Dark tour counter: readable. White "1/9 المعاملات" on the teal bar (`t2-ar-14-resume-dark`).
- Coachmarks: Accounts bubble covers the NBE example row (explained row is partly hidden, `t1-14-accounts`); Subscriptions empty-state bubble covers the title and text of the card it explains (`t1-32`); Income bubble covers the profile menu rows (`t1-23`); Budget bubble covers the Budget page heading (`t1-38-budget`); bank picker bubble covers "Banque Misr" row (`t1-18-bankpick`). Rings land on the right element in each stop.
- Keyboard: Basics Continue bottom ~15 px under the accessory bar (`t1-02-basics-kb`); Add account sheet "Add account" and Add income source CTA hidden behind the accessory bar (`t1-17-addacct-kb`, `t1-27-income-kb`, `p3-12-acct-kb`); builder pages keep Continue visible above the bar (`p3-19-rent-kb`, `p3-22-bills-kb`). On builder pages the first tap on Continue only dismisses the keyboard, a second tap is needed (`p3-23`, `p3-36`).
- Counter vs prompt: step label "Accounts 2/9" while the prompt says "3 of 9 done" and the ring 33% (`t1-21-swipeback`).

### Part B: builder, P3 (Plan a big goal), oracle vs app
Start type C (explore on my own), income sheet needed a name and an account before "Add income source" enabled (account created through card flow "Add method" -> "Next: the account").
| Line | Oracle | App (`p3-64-review`, `p3-65-review2`, `p3-66-lines`) | Result |
|---|---|---|---|
| Needs | 11,300.00 | What you need to live 11,300 (25%) | MATCH |
| Lifestyle | 4,500.00 | 4,500 (10%) | MATCH |
| Starter reserve | 0 | not a line; "A first safety net is in place" | MATCH |
| Wedding pace | 21,428.58 | 21,429 (48%) | MATCH (display rounded, AMBIGUOUS-8) |
| Fuller reserve | 579.17 | 579 (1%) | MATCH (rounded) |
| Free | 7,192.25 | Left over after everything 7,192 (16%), "Unplanned 7,192" | MATCH |
| Status | ok | "Everything you must pay is covered" | MATCH |
| Spare-money proposal | none | "No suggestion for spare money: what is left over stays as your cushion" | MATCH |
| Wedding on time (Feb 2028) | on time | "10 Feb 2028, in 14 months", "needs 0 EGP a month" | DIFFERS: date 10 Feb (entered 20 Feb 2028, chip "Sun, 20 Feb"), pace shown 0 |
| Pay-day transfer | goal 21,428.58 + reserve 579.17 = 22,007.75 | "28 Dec 2026 On pay day, move 28,993 EGP to savings and goals" | DIFFERS (not oracled; 28,993 equals neither 22,008 nor 29,200) |
Other: "Must pay 11,300 E..." truncated in hero (`p3-64-review`). Builder said "enough for a solid plan" after income, rent and bills with "14 more" questions. "Left after what you must pay" ran 45,000 -> 40,000 -> 39,200 -> 35,700 -> 33,700 as rent, bills, groceries, transport were entered. Bills asked twice ("monthly bills", then "Any other small bills?" with the same rows). Goal name field kept "WWedding" (my typing under load). Goal date chip shows day and month without the year.
Undo after the first activation: PASS in this path (Use this plan -> "Your first plan is ready" -> Undo: not active yet -> `budget_plans` row status `draft`), `p3-70-activate`, `p3-71-undo`.

### Part C: ledger re-checks (FIXED-UNVERIFIED rows)
| Row | Result |
|---|---|
| O-02 | AR Pro trial card is Arabic (PASS, `t2-ar-09`); AR language carried from sign-in; Goals stop in AR not reached: NOT RUN. Date on card "10 ديسمبر, 2026" renders month-first/garbled order (FAIL, bidi) |
| O-06 | Budget beat ring on mobile PASS (`t1-38-budget`); Subscriptions tall-sheet overlap and Pro shadow not reproduced/checked: NOT RUN |
| O-07 | iOS swipe-back during a ring beat opens pause prompt: PASS (`t1-21-swipeback`); Android hardware Back: NOT RUN |
| O-11 | Basics Continue still partly under the accessory bar (FAIL, minor, `t1-02-basics-kb`); double-tap on Add account: NOT RUN |
| P-13 | PASS on the Plan-a-goal path (see above) |
| P-14 | NOT RUN |
| P-18..P-20 | cloud/web rows: NOT RUN; "Nothing to measure yet" appears once ("Nothing to measure yet. Your answers fill this in.", `p3-04`); "Tell me about your month" appears once |
| U-02 | tour counter "1/9 المعاملات" fine; card dates garbled; back chevrons and the header not mirrored (see findings) |

### Findings
| Sev | Finding | Shot / steps |
|---|---|---|
| P2 | Goal shown "10 Feb 2028 ... needs 0 EGP a month" in "When each goal is reached" though entered 20 Feb 2028 | `p3-68-goal`; goal Wedding 300,000, 20 Feb 2028, build plan, Review > When each goal is reached |
| P2 | Accessory bar covers the CTA on Add account, Add income source and Add account (builder card sheet) | `t1-17-addacct-kb`, `t1-27-income-kb`, `p3-12-acct-kb` |
| P2 | Basics "Look: Dark" toggle does nothing (3 taps, AR); dark works later from Settings | `t2-ar-03-dark` |
| P2 | Pay-day transfer 28,993 differs from plan lines | `p3-65-review2` |
| P2 | Debts asked on question screen, again as tour stop 7/9 (and in the builder) | `t1-07`, `t1-35` |
| P2 | Pause prompt is not modal: avatar tap opened the profile menu behind it | `t2-ar-08-menu` |
| P3 | Add sheet beat "Snap a receipt" has no Next; swipe-down does nothing, only tapping the backdrop advances | `t1-10-showme`, `t1-11b` |
| P3 | Income sheet in the builder: Add disabled until a name is typed, hint says only "Enter an amount to continue"; "Into" needs an account first, opening the card flow | `p3-07`, `p3-09` |
| P3 | Hero "MUST PAY 11,300 E..." truncates | `p3-64-review` |
| P3 | AR: back chevron stays at left and points left, tab bar and header not mirrored, card dates garbled | `t2-ar-01`, `t2-ar-06-tour1`, `t2-ar-09` |
| P3 | Tour coachmarks cover the content they explain (Subscriptions empty state, Budget heading, NBE row) | `t1-32`, `t1-38-budget`, `t1-14-accounts` |
| P3 | Step label "2/9" vs "3 of 9 done" | `t1-21-swipeback` |
| P3 | Bills question asked twice | `p3-24` |
| P3 | Goal date chip without year | `p3-60` |
