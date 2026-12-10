# Bug ledger since the store submission (2026-11-29)

Built 2026-12-10 from: `docs/qa/device-1209/android-report.md` (rounds 1-9), `ios-report.md` (rounds 1-10 plus tour round 2), `cloud-wave1-triage.md`, `PLAN.md`, cloud report branches (#147, #154, #156, #185-#188, #198, #199), fix PRs #148-#201, and ten reports quoted from chat (U1-U10). origin/dev at time of writing: `60353166`.

## How statuses were decided

- VERIFIED: fix commit is an ancestor of `origin/dev` (`git merge-base --is-ancestor`) AND a named later round reports PASS or FIXED at a dev SHA that contains the fix. "device" rounds are the Pixel 7 emulator and the iPhone 17 simulator; none of this is a real phone. Items the cloud Playwright runs checked are marked "(cloud web)".
- FIXED-UNVERIFIED: fix commit on `origin/dev`, no later round saw it work (or no round re-checked it, or the last round that checked it predates the fix).
- IN-PR: fix exists, branch not on `origin/dev` (only PR #201; all other fix PRs #148-#200 have their head on dev, #152 Dependabot excluded).
- OPEN: no fix commit found, or the last round after the fix still failed. Cause given where a report states one.
- BY-DESIGN: an owner decision is cited.
- Latest device builds: Android round 9 = `4e7dc728`; iOS round 10 = `ba44f83e`. Commits after those (e.g. `0212e85c`, `7dc45123`, `980428bc`, `c1907163`, `2c72f92b`, `69ad5732`, `aff729e8`) have no device round yet. `docs/qa/device-1209/ios/round11/` and `android-phone/r1/` hold screenshots only (untracked, no report), so they count for nothing here.
- Real phone: `docs/qa/device-1209/android-phone-report.md` (Samsung S938B, dev 9cea5d63, real hardware) is a source; rows cite it as "Phone R1".
- Linear: all 27 tickets are in the Linear section below, taken from the Linear session's status file.
- Round names: A1-A9 Android, I1-I10 iOS, IT2 iOS tour round 2, W1A/W1B/W1C/W2A/W2B cloud waves, B186 builder report #186, ON1/ON2/ON3 onboarding reports #147/#154/#156.

## Owner/user reports from chat (verbatim summaries)

| ID | Report | Ledger row |
|---|---|---|
| U1 | Android: deleting an entry from the Flow page freezes the page, it won't scroll | S-07 |
| U2 | Add income sheet: after typing in a field the Done CTA disappears, user stuck | S-01 |
| U3 | Back / "Keep editing" on the discard prompt leaves a blank dimmed screen | S-08 |
| U4 | Installment sheet: "What did you buy?" name has no sign it is editable | S-09 |
| U5 | Installment sheet: Save CTA disappears, user stuck | S-01 |
| U6 | Android users: CTAs in sheets disappear on scroll or when the keyboard opens (both platforms) | S-01, S-02 |
| U7 | Android header/tab bar unpadded on some cold starts | T-02 |
| U8 | Tour shown on first load (wording ambiguous; read as "tour does not start on first load", the device finding. If it means the tour appears when it should not: `onboarding_v2` is staff-only, rollout 0, per PLAN.md) | O-01 |
| U9 | Status bar wrong with OS/app theme mismatch | T-01 |
| U10 | Reset password page / React #418 | A-02, A-03 |

## Ledger

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| S-01 | Sheets, Android | Primary CTA vanishes on scroll or after typing / when keyboard closes with Back (Add income, Installment, Add debt, others) | U2, U5, U6, A1 s1, A2 | VERIFIED | #157 `a41fcd63` (also `6bd55338`). A2 (e2dcc686) verdict FIXED on 13 sheets; A1 (bcebb02e) PASS. Emulator only; user's store build vc15 predates the fix Real phone SM-S938B, dev 9cea5d63 (android-phone-report R2): Save income visible on amount/name/note and after Back, 3 of 3; R5 Add plan visible, 3 of 3). |
| S-02 | Sheets, iOS | CTA hidden behind keyboard accessory bar: Add expense Note, Add account, Add card, Add borrow, New goal, Budget line, Confirm received | U6, I1 #4-#8, I3 | VERIFIED | #168 `5eb7aa1d`, `a4dc4ae9`. I3 (48a18acb) FIXED for these sheets |
| S-03 | Sheets, iOS | Add to goal and Add to Bills "Add line" CTA hidden with amount focused | I1 #4/#5, I3 NOT FIXED | FIXED-UNVERIFIED | #179 `ebf89d32`, `93c7c4c4` on dev; no iOS round re-ran these two sheets |
| S-04 | Sheets, iOS | Add income primary button hid behind accessory bar with field focused (I7 at 11c606eb) | I7 | VERIFIED | I8 (c1ae2fcd) lists it visible above the keyboard; fixing commit not isolated |
| S-05 | Sheets | Focused field hidden under the footer or only a sliver (Add expense Note, Add borrow, Add account, Add card; Android Note 4 px under footer) | I1 #8, I3 P2, A2 | FIXED-UNVERIFIED | #179 `ebf89d32` "focused field in view", `93c7c4c4`; no later device check of these fields |
| S-06 | Sheets, iOS | Page stops scrolling after sheet/keyboard sequences until relaunch | I3 P3 | FIXED-UNVERIFIED | #179 `ebf89d32` (scroll-lock leak); not re-observed or re-tested |
| S-07 | Flow, Android | Deleting an entry (tap row, Delete, confirm) leaves `<body>` overflow hidden: Flow won't scroll. Cause: ModalShell lock and Base UI AlertDialog lock race | U1 | OPEN | #201 `6d83c58b` (`scrollLock.test.ts`). Not on dev. Device check: Flow, tap expense, Delete, confirm, scroll Real phone SM-S938B, dev 9cea5d63 (android-phone-report R1): stall reproduced 3 of 5 (swipes ignored while the Undo toast shows; one case 2 min until relaunch; recovers after a sheet open/close). Build lacks #201; #201 `6d83c58b` is the proposed fix, not on dev, so not yet tested on a device). |
| S-08 | Sheets | Back or "Keep editing" on the discard prompt leaves a dimmed blurred screen with the sheet panel off-screen. Cause: drag release leaves the panel lowered | U3 | VERIFIED | #201 `6d83c58b` (`sheetDrag.test.ts`). Not on dev Real phone SM-S938B, dev 9cea5d63 (android-phone-report R3): Keep editing 3 of 3 and Discard on the Expense sheet, no blank dimmed screen, on 9cea5d63 without #201. #201 `6d83c58b` still carries a drag-release fix; the Add income path was not tried). |
| S-09 | Sheets, installment | "What did you buy?" name shows no edit affordance | U4 | VERIFIED | `6bd55338` `HeroNameField` (on dev and main, in every Android build from A1). No round names it; user build vc15 predates Real phone SM-S938B, dev 9cea5d63 (android-phone-report R4): pencil, dashed underline, "Type a name here", 3 of 3). |
| S-10 | Add card sheet | Pinned card preview takes half the visible area with the keyboard up | A1 #10 | FIXED-UNVERIFIED | `d39d07ff` (preview folds while typing); A2 shows the CTA fine, preview not specifically checked |
| S-11 | Add account / Add card / New goal | Back or edge swipe closes with typed data and no discard prompt | A1 #11, I1 #10 | FIXED-UNVERIFIED | `d39d07ff`. A2 says the 2nd Back shows a discard prompt on sheets generally; account/card not named |
| S-12 | Amount fields, Android | Full QWERTY keyboard for amounts | A1 #12, A2 | OPEN | `1590756b` (`inputmode=decimal`, DOM confirmed in A3). Emulator keyboard cannot show it; needs a real device Real phone SM-S938B, dev 9cea5d63 (android-phone-report R1 finding 3): amount fields still open the full QWERTY keyboard on a real Samsung phone, so `inputmode=decimal` is not enough). |
| S-13 | Sheets | Buddgy orb cannot be tapped while the keyboard is up | A9 P3 | OPEN | A9: orb at top 620 below the 527 px visible area. No fix commit |
| S-14 | Touch targets | Under 44 px: sign-in arrow and password toggle 32, sheet close 32, Undo pill 65x28, header Budget/Profile 36, ranking arrows 32, auth inputs and Google/Apple buttons 40, Remember-me 16, income dots 24 | A2, A5, A9, W2A B4 P2-3/4/5, P3-1/2/3, V8 | OPEN | No fix commit. Wave 2A static audit lists the file causes |
| S-15 | Sheets | Zakat and "Link it?" prompts cover the header and hero on Savings/Flow first view (Arabic: 6 lines) | A3 P3, A5, A6, I1 #14, W1C P2-4, W2A V4 | OPEN | Still present at 9cea5d63 (W2A). No fix commit |
| S-16 | Savings | "Snoozed" pill overlaps the "Savings" title for about 2 s | A1 #6 | FIXED-UNVERIFIED | `205ea66c`; not re-checked |

### Status bar, safe area, startup

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| T-01 | Status bar | Clock and icons unreadable: white icons on light bar at cold start; also when OS theme and app theme differ | U9, A1 #1, A2, A3, I1 #1, I3, I5 | VERIFIED | #163 `1fe59081`, #173 `6c3952d1`/`7d672e1f`, `55d19eb7`, `ea44538c`. A4 (b86715b3) mismatch FIXED, A8 (73428603) PASS in all four OS x app pairs, I3 FIXED. Remaining cold-start flash: T-06 |
| T-02 | Android startup | Window comes up unpadded (header under status bar, tab bar under nav bar, innerHeight 915 vs 839) on some cold starts; recovers after a window focus change | U7, A4 P2, A7, A8, A9 | OPEN | Fixes `73428603` (native padding), `ecceb2b9` (reapply when window up) are both in A9's build; A9 still 3 of 15 unpadded (A8: 1 of 12). Cause per A9: launch-time `SafeAreaPadding.reapply` misses the first inset pass. Owner check #9 pending |
| T-03 | Android | Flow header logo and title missing on cold start (only profile ring and filter) | A2 P3, A5, A6 #4 | OPEN | Not fixed in A6 (3 cold starts). A7-A9 do not mention the logo. A report suspects an emulator compositor glitch. Owner check #8 pending |
| T-04 | iOS | After the OTP code step the viewport stays shifted: hero under status bar and island, no header or tab bar, until relaunch | I1 #2, I3, I5, I6 #2c | VERIFIED | #169 `62c03d76`, #180 `e87703fd`/`8763cac1`, `d0c79dd4` (per-route index.html). I6 (b86715b3) still failed; I7 (11c606eb), I8, I9 (3f0f7148) PASS after every sign-in. Owner check #8 asks for a real-phone look |
| T-05 | iOS | Full-screen start/tour pages have no bottom safe-area padding: Continue cut by the screen edge | I1 #3 | VERIFIED | #153 `69bdcdc5`; IT2 fix 1 CONFIRMED on every start page |
| T-06 | Startup | Cold-start system splash follows the OS theme not the app (light splash ~4 s before a dark app; white clock on spinner after reset) | A8 P3, I7 P3 | OPEN | No fix commit |
| T-07 | Android /start | Onboarding pages scroll 144 px (`pb-[9rem]`), blank band after the keyboard closes, back arrow gone | A8 P2 | VERIFIED | `f38d5bef`, `dd78f578`. A9 (4e7dc728) PASS, scrollHeight = innerHeight |
| T-08 | Android | Buddgy chat card stays tall after the keyboard closes | A8 P3 | VERIFIED | `dd78f578`; A9 check 3 PASS |
| T-09 | Android /start | Basics page: Continue below the fold with keyboard open | A2, A8 P3 | VERIFIED | `dd78f578`; A9 "Continue above the keyboard" |
| T-10 | Android | Tab bar stays hidden while a field keeps focus after Back closes the keyboard (builder free text) | A8 P3 | OPEN | No fix commit; returns on blur |
| T-11 | Cold start | "Reminders that matter" / payday sheet returns on every cold start; stacks with "Salary late" card | A5 P3, A9 P3, I8 | VERIFIED | `4b1698bc`. A6 and I8 PASS (shown once until dismissed). A9: still shown on the first cold starts of a new user (P3, accepted) |

### Auth and account

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| A-01 | Sign-in | Forgot-password rate limit ("only request after N seconds") logged and nothing on screen | A1 #4 | FIXED-UNVERIFIED | #164 `084590db`; "not hit" in I1, never re-triggered |
| A-02 | Auth | Code sign-in stays on `/reset-password/confirm` with no header/tabs; after a reset the app signs out or "something went wrong"; tour only after relaunch | A2, A3 #4, A4 #1, A5 #1, U10 | VERIFIED | `55d19eb7`, `318b9c84`, `83c0f243`, `aa1f5790`, `054fe170`, `3f3c0e9d`. A6 lands home signed in; A8 and I9 PASS; I8 PASS |
| A-03 | Start | React error #418 (hydration) on every fresh sign-in | A1 #5, A2, A3, U10 | VERIFIED | No isolating commit (#163 could not locate it). 0 lines in logcat in A4-A9 on every sign-in; present in A2/A3 on the recovery path. Fixed as a side effect of the redirect changes (unproven) |
| A-04 | Auth | "Your password is updated" success note never seen | A5 #1, A6 #1, I7, I8 #1 | VERIFIED | `3f3c0e9d`, `4b770cf3`. A8 (~20 frames) and I9 (toast over Flow) PASS. A8 P3: toast covers the wordmark on /start; orb shows on the reset page (see U-06) |
| A-05 | Auth | Settings change password fails or shows "Reset link expired" after an out-of-band change | A4, A5 #2, I7, I8 #2 | VERIFIED | `aa1f5790`, `83c0f243`. A5 FIXED, A6 and I8 show "Sign in again" |
| A-06 | OTP | Boxes drop digits on fast typing, no auto-submit; rejected code gives no error; "page couldn't load" after code | I1 #16, I3, I5 | VERIFIED | #171 `67bfa78b`, #184 `8a28749b`/`79ce9605`, `665644e5`. A3 #8, I6 2a/2b PASS |
| A-07 | OTP | Wrong code says "expired" | A3 P3, I6 | VERIFIED | `d0c79dd4`; I7 #2 shows the new wording |
| A-08 | Auth | Greeting uses email local part ("Welcome back, qa-e2e-...") | A1 #4, I8 | VERIFIED | `084590db`, `f85ff2a7`. A7 and I9 splash show no email name |
| A-09 | Language | Arabic chosen on the sign-in screen is not kept in the app | IT2 | VERIFIED | #175 `3fa78ac4`, `cb256537`. A2, I4 #2 FIXED (also after cold restart) |
| A-10 | iOS | Keyboard-cap: search and email inputs open capitalised | I1 #13, I3 | VERIFIED | `67bfa78b`. I3 FIXED |
| A-11 | Sync | A pull sent before the device's profile flush overwrites the profile (theme or settings reverted once; Undo race) | B186 F4, `7dc45123` | FIXED-UNVERIFIED | `7dc45123`, `980428bc` on dev, no device round after |

### Tour and onboarding

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| O-01 | Onboarding | Tour does not start on first load after sign-in (old "Pick up where you left off" checklist, tour only after relaunch) | U8, A2, A3, I1 #9, IT2, I3 | VERIFIED | `239eb0f9`, `74e83a73`, `69bdcdc5`. A4 #3 FIXED, A5 #4, A7, A8; I4 #1, I7, I8, I9. Password sign-in path verified; recovery path fixed by A-02 |
| O-02 | Tour | Arabic first-load: language, numbers, Pro trial card English, Goals stop leaves profile menu open | IT2 | FIXED-UNVERIFIED | `74e83a73`. I4 verified language carry; Arabic Pro card and Goals menu not re-seen. I9 Arabic first 3 steps PASS |
| O-03 | Tour | Debts stop (7/9) spotlight is a blank white box; pause dims unevenly and covers Flow tabs | IT2 | VERIFIED | `74e83a73`. I4 #3 FIXED, A2 FIXED |
| O-04 | Tour | Tour counter "1/9" 4.2:1 contrast in dark; bar geometry; Skip/X pills | A2, I3 | VERIFIED | `239eb0f9`, `f330d0f2`, `5f3d3b1e`. A3 #2 FIXED (7.74:1), I3 tour-f FIXED |
| O-05 | Tour | Defects D1-D13: start padding, orb over tour, 44 px close, bubble under bar on tall sheets, toasts over bar, X and Skip inert over sheets, pause matrix, Later row, finish/Pro as dialogs | ON1 | VERIFIED (cloud web) | `9f44b3ee`, `77b85b70`, `c455555d`, `734ad644`, `f45a0a5e`. ON2 pause matrix FIXED; ON3 all specs PASS |
| O-06 | Tour | Subscriptions bubble overlaps tall sheet by 53 px; Pro card shadow cut at x=16/374; desktop Budget beat has no ring | ON3 F1-F3 | FIXED-UNVERIFIED | `aa8667f3` on dev after ON3 (34c27249); no re-run |
| O-07 | Tour | Hardware Back during ring beats and the pause confirm (native) | ON1, ON2 | FIXED-UNVERIFIED | `registerBackGuard` per ON2; web-only checks. IT2: swipe-back opens the pause prompt OK on iOS. Android hardware Back not named |
| O-08 | Tour | Coachmark covers the rows it explains; Debts asked in intro and again at stop 7; role shows "Admin" for a viewer row; Reminders text truncates | I1 #11/#12 | OPEN | No round or commit addresses the Debts double-ask or the Admin label; layout part overlaps O-05 |
| O-09 | Tour | Money map never shown (tour ends on "You're set up" then Pro card) | I1 #12, IT2 | OPEN | Absent in IT2 (888acad4), I4, I7-I9. Whether it ships is not stated in any report |
| O-10 | Tour (Arabic) | RTL not mirrored on start pages: back chevron "<" on the left, hero cards, tab order, primary button side | IT2, I1 #15, A1 #9, I9 | BY-DESIGN | Owner decision `af1f2dee`: `<html>` stays ltr (#166 body). Mirroring "needs an owner call" |
| O-11 | Tour | Basics Continue behind keyboard; ONB-06 double tap on Add account taps through to "later" | A2, W1A P2-2 | FIXED-UNVERIFIED | `c1907163` (`tapGuard`, 400 ms) on dev after W1A; C9a/C9b e2e still pin the old behaviour |
| O-12 | Tour (owner questions) | Ring distance definition, dim only with a ring, Wealth page default changed for everyone, `AddCreditCardSheet`/`deleteDebt` changes in the stack, "loan" in reused UI, D12 AR "top right" | ON1 Part 3 | OPEN | Questions, not defects; dim-on-every-beat answered by `c455555d`. Others have no recorded owner answer |

### Money logic and cards (store and QA)

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| M-01 | Cards | Card delete: toast says deleted but the debt row stays (orphaned debt); closed card delete is a silent no-op; Undo loses links | BUD-118/120/121 (#155), A1 #2, A2, A3 #9, I3 | VERIFIED | `4ff8ca57`, `077bf26a`, `8a21615b`. A2 (e2dcc686) debt removed, A3 Undo restores card and debt; I3 FIXED |
| M-02 | Cards | Delete confirm does not say the owed debt is removed | A1 #2, I3 P3 | VERIFIED | #182 `aa65e201`; A2 verdict FIXED |
| M-03 | Accounts | BUD-119 "Available" and where the rest is | BUD-119 (#158) | FIXED-UNVERIFIED | `b6c8506c`; PR says owner device check pending, no round names it |
| M-04 | Income | BUD-122: skipped payday later adopted by its salary SMS stays "missed", salary dropped; prompt labels hard to find | BUD-122 (#159) | FIXED-UNVERIFIED | `31ba4d40`, `2d3cb970` (mig 0382 live). No device round. "Later" CTA follow-up not built |
| M-05 | SMS | QA-165: card purchase logged as Cash when two cards share a last four | QA-165 (#148) | FIXED-UNVERIFIED | `ea91bd96`, `c5b5047b`. A1: BLOCKED (no SMS pipeline on emulator) |
| M-06 | Flow | QA-130 12A: swiping a prompt card away jerks | QA-130 (#150) | FIXED-UNVERIFIED | `92d063d8`. A1: not tested. Opus note: next card still slides down from above |
| M-07 | Accounts | BUD-115: cannot enter balance on a new account (hero tap target) | BUD-115 (#149) | VERIFIED | `3b732361`, `f3bc7fe3`. A1 (bcebb02e) FIXED (44 CSS px). Diagnosis rated weak by review; empty balance still saves as 0 (owner UI decision open) |
| M-08 | SMS and cards | Queue audit patterns, owed-to-you asset (D43), card cash advances owed (D46), card credit ladder (D47) | #131, #139, #140, #151 | FIXED-UNVERIFIED | On dev; no device round exercised them (no SMS pipeline on either emulator) |
| M-09 | Income | Income due "Dec 24" next to "Dec 25" (weekend shift unexplained) | A1 #7, I1 | FIXED-UNVERIFIED | `f2701841`; not re-checked. W1A J12 same family (owner decision) |
| M-10 | Flow | Flow "left of X" vs Budget "left of Y" unlabelled | A1 #8, A2, A3 #7 | OPEN | `055c3389` fixed the label ("of N budget", A3 #7 VERIFIED). Totals still differ because Budget counts everyday lines only (A3 P3); no decision recorded |
| M-11 | Goals/Accounts | Wedding goal "30,510 saved" with "54,000 in NBE Payroll"; NBE "Short 23,490" | W2A | OPEN | Reported as a money-math question; may come from the seed. Not investigated |
| M-12 | Debts | Card with no payment method missing from the plan; zero rows "0 left of 0"; "4 debts" for 3 | I7 P2, I8, A4 P2 | VERIFIED | `a4125a84`, `817a42c3`. I8/I9 and A6 PASS |
| M-13 | Android | ENG-21 no-income dead end; "IOS number pad" (store-time items) | memory, A1 s2 | OPEN | Not exercised in A1; no later mention. see L-14 |

### Buddgy

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| G-01 | Buddgy | "Top category" says Transport (700) while Groceries (3,040) is top; chip "over on Transport" | A1 #3, I3, I4, I5, I6 | VERIFIED | #162 `444e7c3e`, `810a7453`, #178 `bef47a9d`, `42945f40`. A2 FIXED, I5 EN FIXED, I7-I10 PASS (Arabic too) |
| G-02 | Buddgy (Arabic) | Category stays English; currency before the number ("EGP 2,400") | I7, I8 | VERIFIED | `7db12d70`, `4b770cf3`, `f85ff2a7`, `f846b9b1`. I10 5b PASS ("2,400 EGP") |
| G-03 | Buddgy | Tip tap sends at once instead of filling the input | A5, A6 | VERIFIED | A6 #8 and A7 PASS (tip fills input). `#162` body had called it by design; later rounds changed behaviour |
| G-04 | Buddgy | Mascot open auto-sends "Where did most of my money go this month?" | A1 #14, A2, A4, A5 | OPEN | A5 NOT FIXED; A6-A9 do not retest the mascot path separately |
| G-05 | Buddgy | Typed draft kept after close | A1 #14 | BY-DESIGN | #162 body: draft persistence is intentional |
| G-06 | Buddgy | Over-budget hero "over by 2,600 of 1,000, 0/day" for a Transport-only plan (all spend counted against the plan cap) | I5 P3 | OPEN | No fix commit |
| G-07 | Buddgy | Stuck on "Checking Debts" for the "Open the budget builder" ask | A2 | VERIFIED | A4 card opens the builder; A5, I7 confirm. #181 `e8fe1fc9` |
| G-08 | Buddgy | `get_insights` tool name in seed text in the input box; English-only AI errors reach Arabic users | W2A C3 | OPEN | No fix commit since 9cea5d63 |

### Budget Builder (flag planner_v3)

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| P-01 | Builder | Tab bar floats over the keyboard and covers the focused field and Continue; Continue hidden on rent / free-text pages | A2 P1, A4 P1 | VERIFIED | `988907c6`, `bd5edb07`. A5 FIXED on every input page; A8 PASS |
| P-02 | Builder | Skipped answers become 0 (income 6,500 to 0, savings rate); "Skipped" shown | A2 P2, I7 | VERIFIED | `084eedfa`, `3fb92152`, `ecab6566`. A4 FIXED |
| P-03 | Builder | Deficit review promises trims, ranking and what-ifs it does not show; no "Choose who is paid first" | A4 P1 | VERIFIED | `b179c04b`. A5 FIXED, A6/A7 PASS |
| P-04 | Builder | Food 3,000 answer lost in Save more; move amounts nonsense (12,842 on income 5,500) | A4 P1 | VERIFIED | `b179c04b`, `04fec357`. A5 FIXED |
| P-05 | Builder | Mascot covers Continue, Blank chip, plan rows, "Grow and give" | A2 P2, A4 P2, A5 | VERIFIED | `988907c6`, `22897724`. A6/A7 PASS inside the builder. Lists on Budget and Flow: see U-03 |
| P-06 | Builder | Duplicate questions (Cash "could not be used" twice, everyday spending twice); truncated review labels | A2 P2, A4 | VERIFIED | `988907c6`, `bd5edb07`. A5 "everyday asked once". The Cash duplicate is not named again |
| P-07 | Builder | Every plan named "New budget", stray drafts after Template, Copy uses old income, Blank lines do not add up | A4 P2 | VERIFIED | `bd5edb07`, `b179c04b`. A5/A6 FIXED |
| P-08 | Builder | After approving, an older abandoned draft of the same name stays in Plans | A6 P3 | OPEN | No fix commit |
| P-09 | Builder | Raw "{b}" placeholder; what-if card overlaps and widens the page; debt cleared order ignores the chosen order; "covers everything" shown for a short plan | A5 P2 | VERIFIED | `5055d124`. A6 FIXED |
| P-10 | Builder | Arabic review shows "(this text waits for legal review...)"; two "See my plan" buttons | A4 P3 | VERIFIED | A5 FIXED |
| P-11 | Builder | Get out of debt equals Save more; spare-money proposal (D48); surplus leaves 74 percent unassigned | A6 P2, I7 P2, I9 | VERIFIED | `349dcc26`, `90980255`. A7 #4 PASS (card first, Accept, Undo). I10 PARTLY: shows first, Accept works |
| P-12 | Builder | D48 numbers: reserve proposal 13,950 vs brief 9,050, spare 8,050 vs 7,800, no "estimated" label | I10 | OPEN | Reported as possibly input-dependent; no fix commit |
| P-13 | Builder | Undo after the FIRST plan activation does nothing / toast hidden by "Your first plan is ready" dialog | A7 P3, A9 P3, I7, I8, I9 P2, I10 P1/P2 | FIXED-UNVERIFIED | `c22328e5`, `cbc32d2d` (in I10 build, still FAIL), `0212e85c` (after I10). A9 Blank path Undo PASS; I10 Get-out-of-debt path FAIL. No round after `0212e85c` |
| P-14 | Builder | Blank draft left with no changes leaves an orphan draft ("My own budget") in `budget_plans`; Blank under an active plan opens a copy of its lines | A9 P3, I9, I10 | FIXED-UNVERIFIED | `0212e85c` "no draft on Blank open"; I10 FAIL before it. Opening with the active plan's lines is kept (A9/I10 P3) |
| P-15 | Builder | Rent page: Continue floats over amount and due-day row; first Continue tap with keyboard open only closes it; food field "0,003,000" | I10 P3, A5 P3, I9 P3 | OPEN | No fix commit (`0212e85c` made Continue visible: I10 #4 PASS) |
| P-16 | Builder | Review in a deficit: "Typical General guidance dining out", template shows "Planned 0 EGP" twice and ignores answers, "Money left over, with no job yet 85%" unclear, "Goals, and money owed to family 37%" reads contradictory, ranking labels truncated | A5 P3, A6, A2 | OPEN | No fix commit |
| P-17 | Builder | Plan names and line names stay English in Arabic; plan cards show stale income until refresh | A5 P3, A6 P3, I9 | OPEN | I10 5a: builder-line names are Arabic now (`f846b9b1` family); only user-entered names stay Latin. Stale income cache not re-checked |
| P-18 | Builder (cloud) | `/budget-setup` skeleton never resolves; chat hand-off skeleton plus toast | B186 F2/U3, W1A P3-4 | FIXED-UNVERIFIED | `2c72f92b` (8 s retry state) |
| P-19 | Builder (cloud) | Arabic error `املأ "Day it is due"` untranslated field label | B186 F3 | FIXED-UNVERIFIED | `2c72f92b` |
| P-20 | Builder (cloud) | `data-planner-flow` never in DOM; copy: "Nothing to measure yet" repeated, "Tell me about your month" twice, "8 quick ones", chat card helper | B186 F1, U4-U7 | FIXED-UNVERIFIED | `aff729e8` (#200); no re-run |
| P-21 | Builder (cloud) | First question offers only "Other money in"; Continue enabled before due day; 36 px header buttons | B186 U1, U9, U8 | OPEN | Not checked since (triage: CANNOT-TELL) |
| P-22 | Builder (cloud) | Undo, ActivateSheet, rank, leave confirm specs not verified; 4 of 19 specs pass as written (test infra) | B186 | OPEN | Spec locator fixes not done (#200 "Not in this PR") |
| P-23 | Builder | Review "Move" dated today ("On pay day"), Budget "Savings 5,400 left of 5,40..." truncated, progress segments change width, header 'Skip' crowds progress | A2 P3 | OPEN | No fix commit |
| P-24 | Builder | EGP vs "E£", amounts "5,500 EGP" order, bare numbers | A2, A5 #6, I7, I8 | VERIFIED | `1590756b`, `6331de49`, `a634abbe`, `5aac967d`. A6 #6 and I8 FIXED. Flow hero bare numbers "3,600.00 / of 1,000 budget": U-07 |

### UI, copy, accessibility (cloud and device)

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| U-01 | Arabic bidi | Goals "أنجزت 25%" and merge row order | W1C P2-1/P2-2 | VERIFIED (cloud web) | `c1907163`; W2A (9cea5d63) shows isolates. Merge sheet title still not isolated: U-02 |
| U-02 | Arabic bidi | Debts hero "%0 سُدد", debt rows, Budget hero, Savings hero "%10", Goals card, merge sheet title, short dates month-first, about 100 `N%` strings, account names in prompts; "4 من 5" and tour counters | W2A V1/V2/P3-V3, C3 P2-1..6, A1 #9, IT2, I1 #15 | OPEN | No fix commit after 9cea5d63. `69a75199` isolated the setup progress count and `74e83a73` tour numbers (FIXED-UNVERIFIED) |
| U-03 | Buddgy orb | Orb covers row content at rest on Flow, Insights, Invite, Accounts, Budget lists at 360 | W1C P2-3, W2A V3, A5, A6 | OPEN | Still present at 9cea5d63. `useOrbLowMarker` mounted only by `CreateChooser` |
| U-04 | Debts | "Installments" tab truncated at 360 px; Debts hero bottom empty | W1C P2-8, W2A V5/V9, A1 #13 | OPEN | No fix commit. V9 may be correct for the seed |
| U-05 | Legal | Body links told apart by colour only | W1C P2-7, W2A V6 | OPEN | `c1907163` underlined only the intro link; body links remain (W2A) |
| U-06 | Reset page | Buddgy orb shows on /reset-password/confirm and /offline | W2A P3-V6, A8 | OPEN | No fix commit |
| U-07 | Money format | "EGP 500" at five sites; Flow hero bare numbers; Arabic-Indic digits in quota copy; "Credit" suffix duplicates | W2A C3, I8 P3, A1 #13 | OPEN | `6331de49` covered outside the builder; W2A still found five sites at 9cea5d63. Card-title duplicate VERIFIED (`0ca3bcfe`, A3 #7) |
| U-08 | Copy | "loan" wording: Add debt sheet "bank loan", earlier budget studio creates debts named Loan/Car loan, composer and flow questions, marketing site | W2A C-P1-1/2, C3 P1-1..5 | OPEN | No fix commit after 9cea5d63 |
| U-09 | Copy (Arabic) | Debts tab "سلف"; colloquial register on Debts, payment-method sheet, accounts, chat; "تشطيب البطاقة Connector"; Plan and billing English; Budget line sheet shows the engine's English rationale | W2A C3 P1-6, P2-7..9, V7, P3-V5 | OPEN | No fix commit |
| U-10 | Design system | Auth inputs 40 px, Budget planner inputs 32 px, voice recap 38 px, profile inputs 38 px, hard-coded rgba, `glass-card`, chip without selected state (9 P2, 15 P3) | W2A B4 | OPEN | Static audit; no fix commit |
| U-11 | Accessibility | Goals "New goal" 4.19:1 contrast | W1C P2-6 | VERIFIED (cloud web) | `c1907163`; W2A axe clean |
| U-12 | Accessibility | Setting switches hit area 65x41 (3 px short); icon-picker raw ids; Insights chart legend English in Arabic | W1C P2-5, W2A V7/P3-V4, A2 | OPEN | Icon-picker raw ids: `5934e980` FIXED-UNVERIFIED. Switch and legend: no fix |
| U-13 | UI | Insights opens partly scrolled; tab scroll carries over | I1 #14, I3 | VERIFIED | `7f57d01a`. A2 FIXED, I3 FIXED |
| U-14 | UI | Insights shows raw word "circle" beside a category | I7 P3 | OPEN | Unconfirmed; may be a seed artifact |
| U-15 | UI | Plan and billing: "Refills at -", Keep Pro purchase lacks Terms/Privacy/Restore, renewal terms | W2A P3-V1, W2B P2-C | OPEN | No fix commit |
| U-16 | Sign-in (iOS) | Tagline cross-fade overlaps; white spinner clock | I5 P3, I7 P3 | OPEN | No fix commit |
| U-17 | Header | "Next Salary Dec 24" etc. and card title "Credit Credit", "Bi-wee..." truncated, repeated setup title | A1 #13 | VERIFIED | `0ca3bcfe`, `69a75199`; A3 #7 confirms the card title; others FIXED-UNVERIFIED |

### Real-phone findings (Samsung S938B, dev 9cea5d63)

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| N-01 | Debts, installments | Plan created with Every = Quarter (12 x 28,000) is listed as "28,000 a month" (the Budget builder treats it as quarterly, 9,333 per month) | Phone R1 finding 1 | OPEN | New; no fix commit. Steps: Debts, Installments, Add, Every Quarter |
| N-02 | Debts, installments | Empty Installments tab: only "Plans 0 / 0 + Add" and a blank area; Buddgy tip ("smartest order") does not apply | Phone R1 #4 | OPEN | No fix commit |
| N-03 | Toasts and sheets | Toast sits over the header; Undo under 44 px; sheet header icons about 30 dp; installment name half clipped under the sticky header after the keyboard closes | Phone R1 #5-#7 | OPEN | No fix commit. Overlaps S-14 |
| N-04 | Phone P3 | Installment row "Oth" avatar and truncated subtitle; Insights "Pharmacy 1,..." tile; "Copy a plan" clipped; Template page sparse and CTA tight to tab bar; display name "User", "Admin" label for viewer, icon-only Preferences chips; income note not shown on the row; Budget page restored scrolled down | Phone R1 #8-#14 | OPEN | No fix commit |
| N-05 | Buddgy orb | Orb covers Blank button, "Charged to cards", MEMBERSHIP heading, list icons on a real phone | Phone R1 #2 | OPEN | Same as U-03; confirmed on hardware at 9cea5d63 |

### Linear tickets (27 since 2026-11-29; source `docs/qa/prelaunch/linear-tickets-status.md` on `origin/claude/linear-tickets-status`, commit 1f7b75fa)

Covered by earlier rows (Linear status in brackets): BUD-115 (In Review) M-07; BUD-118, BUD-120, BUD-121 (In Progress / Backlog / Todo, duplicates of BUD-118) M-01; BUD-119 (In Progress) M-03; BUD-122 (In Progress) M-04; QA-130 (In Review) M-06; QA-165 (In Review) M-05. BUD-120/121: the Debts-section delete path was not shown as tested on a device. Linear "Passed QA" is a tester comment, not a device round here.

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| L-01 | Linear BUD-68 | Sign-up quotes line hidden with keyboard up | BUD-68 | FIXED-UNVERIFIED | 08b31020 (b353c0b7). Linear Passed QA 11-29, no device report |
| L-02 | Linear BUD-107 | You devices: same device duplicates after reinstall | BUD-107 | FIXED-UNVERIFIED | #38 merged, 0bc3e710. Linear tester comment only |
| L-03 | Linear BUD-110 | Deleted cards still shown as payment methods | BUD-110 | FIXED-UNVERIFIED | 92bc7af6. Linear Passed QA, no device report |
| L-04 | Linear BUD-111 | Sign-up 6-digit code box broken (typing over a filled box) | BUD-111 | FIXED-UNVERIFIED | 92bc7af6; OTP later reworked (A-06 VERIFIED covers the code screen) |
| L-05 | Linear BUD-112 | Salary received prompt allows future dates | BUD-112 | FIXED-UNVERIFIED | 92bc7af6. Linear Passed QA, no device report |
| L-06 | Linear BUD-113 | Add card: card preview movable while scrolling (PC) | BUD-113 | FIXED-UNVERIFIED | 92bc7af6; see also S-10 |
| L-07 | Linear BUD-114 | Transfer to credit card not logged into the debt | BUD-114 | OPEN | Linear Backlog; #140 1f924f17 on dev, 'already covered' not proven; hold not reproduced |
| L-08 | Linear BUD-116 | Transfer between two accounts does not work | BUD-116 | OPEN | No fix, no reproducible code bug per Linear comment |
| L-09 | Linear BUD-117 | (Beta) cannot add expenses manually | BUD-117 | OPEN | Nothing linked; related: Add expense Save visible after #157/#168 (A1, I3) |
| L-10 | Linear BUD-123 | Boxes for numbers and description | BUD-123 | OPEN | No fix; needs steps (related to BUD-115) |
| L-11 | Linear QA-74 | iPad allows all orientations | QA-74 | FIXED-UNVERIFIED | 92bc7af6; tester could not test on iPad |
| L-12 | Linear QA-159 | Budget Studio stale follow-ups after a changed answer (old studio) | QA-159 | FIXED-UNVERIFIED | #100 aeebb864 on dev; no device report |
| L-13 | Linear QA-160 | Budget amounts changed by the AI / double counts (old studio) | QA-160 | FIXED-UNVERIFIED | #99, #105 on dev; no device report |
| L-14 | Linear QA-161 | No regular income: can build and activate a budget (ENG-21) | QA-161 | FIXED-UNVERIFIED | #103 d0ca7681 on dev; A1 did not exercise it. Same as M-13 |
| L-15 | Linear QA-162 | Amount fields use the phone keyboard instead of the custom pad (IOS-01/02) | QA-162 | FIXED-UNVERIFIED | #101, #104 on dev; not exercised in A1; real phone shows QWERTY (S-12) |
| L-16 | Linear QA-163 | Leaving the Studio mid-build leaves a draft | QA-163 | FIXED-UNVERIFIED | #101 f7aebae3 on dev; browser runs only |
| L-17 | Linear QA-164 | New benchmark amounts (Egypt utilities, Saudi dependants) | QA-164 | FIXED-UNVERIFIED | #106 bb4ceb5f; a benchmark update, not a bug |
| L-18 | Linear QA-166 | Manual debt payment: paying account shows overdrawn | QA-166 | OPEN | No fix; likely balance-0 account, not proven |
| L-19 | Linear QA-167 | Scroll down not working efficiently | QA-167 | OPEN | Nothing linked; related to S-07 and S-06 |

### Performance, backend, store compliance, tests

| ID | Area | Bug | Sources | Status | Evidence |
|---|---|---|---|---|---|
| X-01 | Performance | Main routes LCP 12-13 s, score 37-46, 1.6 MB JS before first render | W1C P1-1, W2B | OPEN | W2B confirms at 9cea5d63. #197 is a diagnosis only (no fix); needs source maps and bundle analysis |
| X-02 | Performance | 3,000 expenses: Flow 3.1 s, save 2.7 s | W1C P2-10, W2B | FIXED-UNVERIFIED | `69ad5732` (#197) on dev after W2B (2.0 s / 2.6 s then); not re-measured |
| X-03 | Performance | /settings layout shift 0.200; full sync pull 3.3 MB for 3,000 expenses; ledger scroll drops frames | W2B P2-A/P2-B | OPEN | No fix commit |
| X-04 | Store compliance | STORE_PRIVACY out of step; paywall prices hard-coded before store answers; tombstone purge reads all `expenses`; leaked-password protection off; 25 security-definer functions callable by authenticated, 1 by anon | W2B P3-A..E | OPEN | No fix commit |
| X-05 | Backend tests | 7 unit tests fail on dev | W1B F-1 | FIXED-UNVERIFIED | `33ddddd0` on dev; "not re-run" per triage |
| X-06 | Backend | Client writes sometimes take over 30 s to reach the server; SMS parse no JSON body once; referral 8 parallel calls 0/0/0 | W1A P2-1, W1B F-5, F8b | OPEN | Not reproduced; cannot tell |
| X-07 | Onboarding | Unfinished onboarding pulled back; no pocket preselected; later payday first; intermittent skeletons; T1 "Too many attempts" before a code; iOS Automate shows "Turn on" | W1A P3-1..4, P2-3, P2-4 | OPEN | Owner decisions or device-only; T1 spec is stale after `8a28749b` |
| X-08 | Wave 1C P3 | Arabic date order, `%` vs `٪`, left chevrons, 36 px icons, 360 px truncation, late Membership, "3.2 of 3 months covered" | W1C P3-1..11 | OPEN | Not individually checked; Arabic date order confirmed still open (W2A) |
| X-09 | Test infra | Stale e2e specs: L1/L2/V3 ("17,000 free"), W8/W10, E1, H2b, planner locators; `pro-rewards/teardown` sweeps other runners' users | W1A, B186, W1B | OPEN | No `e2e/` fix commit; not product bugs |

## Counts

145 rows: BY-DESIGN 2, FIXED-UNVERIFIED 38, OPEN 57, VERIFIED 48

## To verify on device (for the next rounds)

Grouped by screen/flow. "A" = Android emulator, "I" = iOS simulator; items marked "real phone" cannot be settled on a simulator.

**Flow page**
- S-07 (OPEN, #201 untested): on the real phone, delete 5 entries, swipe within 2 s each time (no screenshot first): tap an expense, Delete, confirm, then scroll at once. Both platforms.
- M-06: two stacked prompt cards, swipe the top one up hard. Android.
- T-03: cold start 5 times, light and dark; logo and title visible. Both, real phone.
- G-06: Transport-only plan with Groceries spend, hero text.

**Sheets (Add income, Installment/Add debt, Add expense, Add account, Add card, Goal, Budget line)**
- S-03 (I): Add to goal and Add to Bills "Add line" with amount focused, CTA visible.
- S-05 (I and A): focused Note / Name field fully visible above the footer.
- S-06 (I): open and close sheets and keyboards repeatedly, page still scrolls.
- S-08 (IN-PR #201): Add income, type an amount, pull the sheet down, "Keep editing": sheet returns. Also a short slow pull.
- S-09: New installment shows the pen and dashed hint.
- S-10, S-11: Add card preview folds while typing; Back and edge swipe ask before discarding (account, card).
- S-12 (real Android phone): amount fields show a numeric keypad.

**Sign-in, code, reset password**
- A-01: trigger Forgot password twice quickly; message shows.
- A-02/A-04 (real phones): recovery code, new password, home with header and tabs, success note visible.
- T-04 (real iPhone): header and tab bar below the island right after the code step.
- T-02 (real Android): 20 cold starts, count unpadded ones (open bug, expect failures).

**Onboarding and tour**
- O-02: Arabic first load Pro trial card and Goals stop menu closing.
- O-06: Subscriptions bubble vs tall sheet; Pro card shadow; desktop Budget ring.
- O-07 (A, real Android): hardware Back during a ring beat and the pause confirm.
- O-11: Add account double tap does not skip to "later".
- O-08, O-09: Debts asked twice; money map; "Admin" label for a viewer.

**Budget Builder**
- P-13: first activation, tap Undo on the toast over "Your first plan is ready"; plan returns to draft. I first (I10 failed), then A.
- P-14: Blank, then Leave with no change, no extra draft row; Blank under an active plan.
- P-18/P-19/P-20: `/budget-setup` retry state after 8 s offline; Arabic field error; the five copy lines.
- P-11/P-12: D48 proposal with a card and no card payment known; "estimated" label and numbers.

**Money, cards, SMS**
- M-03: Accounts row "Available X" and the sheet legend.
- M-04: late payday prompt: "Won't get it" / Received; skipped payday adopted by salary SMS.
- M-05, M-08: shared last four SMS (needs SMS on a real phone or injected).
- M-07: new account, tap the balance digits.
- M-09: income due date next to the hero date.

**Status bar and theme**
- T-01 (real phones): OS light x app dark and OS dark x app light, cold start and live switch.
- T-06: cold-start splash colour.

**Arabic and cloud web**
- U-02: Debts hero, debt rows, Budget hero, Savings hero, dates (open bugs, re-test after a fix).
- U-01: Goals percent and merge row on a device.
- X-02: 3,000-expense user, Flow and save timing (cloud perf run).
- A-11: change theme, pull and Undo on a slow network; settings stay.
