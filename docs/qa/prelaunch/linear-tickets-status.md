# Linear tickets status, 2026-12-10

27 tickets created or updated since 2026-11-29 (Cairo), any state.

| Linear status | Count |
|---|---|
| Backlog | 6 |
| Todo | 8 |
| In Progress | 3 |
| In Review | 4 |
| Passed QA | 6 |
| **Total** | **27** |

How to read:
- Reporter type comes from the creator account: `owner` = the owner's account; `QA` = an account that posts QA pass/fail results in Linear; `unknown` = anything else.
- "On origin/dev" is `git merge-base --is-ancestor` after a fetch; `n/a` = no fix commit. Open PRs on dev are not on main.
- Reports are in `docs/qa/device-1209/` on `origin/claude/buddget-financial-planning-arch-d0a0d2`: A = `android-report.md` (Pixel emulator), I = `ios-report.md` (iPhone simulator), P = `android-phone-report.md` (real phone, partial); R = round. Emulator and simulator runs are not real devices.
- `unknown` = not proven.

| id | title | reporter type | Linear status | fix PR + commit | on origin/dev | verified on a device | root cause |
|---|---|---|---|---|---|---|---|
| BUD-68 | Cycling Quotes \| Quotes are disabled while the email textbox is active | QA | Passed QA | PR none found; 08b31020 (earlier try b353c0b7) | yes | no report; Linear "Passed QA" comment 11-29, device not named | Quotes line was pinned to the screen bottom, hidden with the keyboard up or covering the form. |
| BUD-107 | You devices \| Same device duplicates | owner | Passed QA | #38 (merged); 0bc3e710 | yes | no report; Linear tester comment 11-29 describes reinstall and re-login, device not named | Per comment: no install key surviving reinstall, so each install added a device row. |
| BUD-110 | Payment methods \| The old payment methods ( previous deleted cards) are still showen in the app as current payment methods | QA | Passed QA | PR none found; 92bc7af6 | yes | no report; Linear "passed QA" comment 11-29, device not named | Per comment: screenshot was from an older build; two lists still showed closed cards. |
| BUD-111 | (NEW) Sign up \| 6-digit confirmation code module is broken | QA | Passed QA | PR none found; 92bc7af6 | yes | no report; Linear "Passed QA" comment 12-03, device not named | Typing over a filled box sent two characters, read as autofill. |
| BUD-112 | Salary received notification \| app asks if the salary was received and let you choose a date in the future | QA | Passed QA | PR none found; 92bc7af6 | yes | no report; Linear "Passed QA" comment 11-29, device not named | "Money arrived" date pickers allowed future days. |
| BUD-113 | (NEW) Payment Methods \| Add a card \| Card is movable while the user scrolls down (on PC) | QA | Passed QA | PR none found; 92bc7af6 | yes | no report; Linear "passed QA" comment 11-29 (PC bug) | Add account > Add a card path did not keep the card preview fixed. |
| BUD-114 | Debts \| App doesn't log the transferred money to the Credit card into the debt field. | QA | Backlog | #140 (open) per comment, "already covered", not proven; head 1f924f17 | yes | no | Repayment SMS was held unconfirmed; the hold was not reproduced. |
| BUD-115 | Accounts \| User can't add how much he has in each account he creats | QA | In Review | #149 (open); 3b732361, f3bc7fe3 | yes | emulator only: A R1, fixed (bcebb02e) | Likely (not reproduced): tap target on the balance "0" too small, saved as 0. |
| BUD-116 | Transfer between two accounts doesn't work | unknown | Backlog | none | n/a | no | unknown (no reproducible code bug per comment). |
| BUD-117 | (Beta) Expenses \| User cannot add the expenses manually | QA | Backlog | unknown (nothing linked) | n/a | not for this ticket; related, not linked: Add expense Save visible after #157/#168 (A R1; I R3) | unknown |
| BUD-118 | Debts \| The credit card in the debt section can't be deleted. | QA | In Progress | #155 (open); 8a21615b (dev merge 320dd557); comment: migration 0381 needed before main | yes | emulator/simulator only: card-sheet delete fixed (A R2, e2dcc686; I R3, 48a18acb), Undo fixed (A R3); Debts-section delete not shown as tested | deleteDebt on a card debt closed the card and kept the debt. |
| BUD-119 | Total amount left in a soecific account | QA | In Progress | #158 (open); b6c8506c | yes | no | Per comments: wording only ("Free" became "Available" plus set-aside line). |
| BUD-120 | Credit card debts remain after card deletion | QA | Backlog | #155 (open, title and BUD-118 comment name it); 8a21615b | yes | no own check; see BUD-118 (card-sheet path, emulator/simulator) | Marked on BUD-118 as a duplicate. |
| BUD-121 | Debts / debts can't be manually deleted even after removing the creditcard from the account section | QA | Todo | #155 (open, title and BUD-118 comment name it); 8a21615b | yes | no own check; see BUD-118 | Marked on BUD-118 as a duplicate. |
| BUD-122 | Salary l Notification about salary should include will not receive it options | QA | In Progress | #159 (open); 31ba4d40, 2d3cb970; comment: migration 0382 before merge | yes | no | Options existed but poorly labelled; a salary SMS after "Missed" was dropped. |
| BUD-123 | Boxes for the numbers and descripttion | QA | Backlog | none | n/a | no | unknown (needs steps; BUD-115 noted as related). |
| QA-74 | [P3] NAT-011: iPad allows all orientations while the app is a portrait phone layout | owner | In Review | PR none found; 92bc7af6 | yes | no (tester: could not test on iPad) | iPad plist listed all four orientations. |
| QA-130 | Device QA: Flow prompt cards, income prompts on All, transaction time, multi-device notify prompt (QA bugs 8, 12, 13, 14) | owner | In Review | #150 (open, 12A only); 92d063d8 | yes | ticket comment 11-26, Samsung A36: 8, 12B, 13, 14 pass, 12A fail; 12A fix not verified (A R1 not tested, I R3 not exercised) | 12A: the leaving card stayed in layout while the next arrived. |
| QA-159 | [Logic] Budget Studio asks the right questions after a changed answer (STU-01/02/03/07/08/16) | owner | Todo | #100 (merged); aeebb864 | yes | no | Per campaign report: changed or early answers skipped or kept stale follow-ups; car counted twice. |
| QA-160 | [Logic] Budget amounts you type are never changed by the AI; no double counts (ENG-01/02/03/09/11/23) | owner | Todo | #99, #105 (merged); 06afdc1f, ab9fcdf3 | yes | no | Per campaign report and PR titles: repair trimmed stated lines and some costs were counted twice. |
| QA-161 | [Logic] No regular income: you can build and activate a budget (ENG-21) | owner | Todo | #103 (merged); d0ca7681 | yes | no (A R1: not exercised) | The no-income journey could not complete; exact cause unknown. |
| QA-162 | Device QA: phone keyboard for amounts instead of the custom number pad (IOS-01, IOS-02) | owner | Todo | #101, #104 (merged); f7aebae3, bbe3dfdf | yes | no (A R1: not exercised); related, not linked: other add sheets open the phone keyboard (P R1, A R1, I R1) | Custom pad appended to prefilled amounts and cleared values snapped back. |
| QA-163 | [Logic] Leaving the Studio mid-build leaves no half-made budget (STU-11) | owner | Todo | #101 (merged); f7aebae3 | yes | no (ticket cites browser runs only) | Leaving mid-build still wrote a draft plan. |
| QA-164 | [Logic] New benchmark amounts: Egypt utilities, Saudi dependants, housing warning | owner | Todo | #106 (merged); bb4ceb5f | yes | no | Not a bug: benchmark update. |
| QA-165 | Debts \| App doesn't count the tracked purchases with Credit card done by sms tracking as debt. | QA | In Review | #148 (open); ea91bd96, c5b5047b | yes | no (A R1: blocked, no SMS on emulator) | Debit and credit card shared last four digits, so no card was assigned. |
| QA-166 | Debts\| when the user pay for the debt manuelly in the app. the account field doesn't track it and count it as missing | QA | Todo | none | n/a | no | Likely, not proven: paying account had balance 0, so it showed overdrawn. |
| QA-167 | Scroll down isn't working in an efficient way | QA | Backlog | unknown (nothing linked) | n/a | no; related, not linked: scroll stalls seen in P R1 and I R3 | unknown |
