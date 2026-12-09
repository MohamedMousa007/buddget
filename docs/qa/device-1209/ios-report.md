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
