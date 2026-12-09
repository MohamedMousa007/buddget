# Open PR inventory and merge order (read-only, 2026-12-09)

origin/main 34c27249, origin/dev ahead of main by 109 commits; main is ahead of dev by 12 (2-step/auth, Android UX, vercel build config; PRs #124, #125, #128, #129). Dev holds no migration that main lacks.

| PR | Title (short) | Head -> base | Draft | Mergeable | Files | Migration | Head in dev |
|---|---|---|---|---|---|---|---|
| 141 | Onboarding tour core p1 | onboarding-tour-p1 -> main | no | clean | 17 | none | yes |
| 142 | p2 start, questions, Flow | p2 -> p1 | no | clean | 34 | none | yes |
| 143 | p3 Accounts, Bank messages | p3 -> p2 | no | clean | 24 | none | yes |
| 144 | p4 Income, Subscriptions | p4 -> p3 | no | clean | 28 | none | yes |
| 145 | p5 Savings, Debts, Goals | p5 -> p4 | no | clean | 22 | none | yes |
| 146 | p6 Budget, finish, Pro reveal | p6 -> p5 | no | clean | 36 | none | yes |
| 153 | QA #147 fixes, council verdicts | p7 -> p6 | no | clean (checks unstable) | 56 | none | yes |
| 139 | Owed to you is an asset (D43) | owed-to-you-d43 -> main | no | clean (unstable) | 18 | 0378_debt_write_off | no (2 commits) |
| 140 | Cards cash advances owed (D45/D46) | card-owed-d45-d46 -> main | no | clean | 17 | 0379_confirmed_card_payoff_repair | no (4 commits) |
| 151 | D47 card credit ladder | card-credit-ladder -> #140 branch | no | clean (unstable) | 30 | 0379 (same file as #140, identical) + 0380_card_credits | no (10 commits) |
| 131 | SMS queue audit | claude/sms-queue-audit -> main | no | clean | 38 | 0377_sms_audit_signal_and_match_stamp | no (19 commits) |
| 148 | SMS card kind settles shared last four (QA-165) | qa-165-shared-card-tail -> main | no | clean | 3 | none | no (14 commits) |
| 149 | 44x44 tap target amount hero (BUD-115) | bud-115-amount-tap -> main | no | clean | 2 | none | no (14 commits) |
| 150 | Prompt card swipe no jerk (QA-130) | qa-130-prompt-swipe -> main | no | clean | 2 | none | no (13 commits) |
| 137 | Onboarding v2 design (docs only, 0 non-doc files) | buddget-onboarding-redesign-99c340 -> main | yes | clean | 142 | none | n/a |
| 147 | [QA report] onboarding v5 tour on dev 638c5d0c | qa-report/onboarding-v5-tour-dev-638c5d0c -> dev | yes | conflicting | 24 | none | close after reading |
| 154 | [QA report] onboarding tour fixes on dev 00c3fea | confident-thompson-vbnmol -> dev | yes | clean | 10 | none | close after reading |
| 116-120, 126, 127 | [QA report] 1201 S1/S1b/S2/S2b/S3/L2/L4 (older) | qa-report/* -> main | yes | clean/unstable | 7-30 | none | close after reading |
| 133, 134, 135, 136, 152 | Dependabot (sentry 11, eslint 10, framer-motion 14, revenuecat 15, minor group) | -> main | no | clean | 2 each | none | no; memory says ESLint 10 / TS 7 blocked upstream, native-bridge bumps deferred |

#131 head is claude/sms-queue-audit (9038800c), NOT claude/sms-queue-audit-b2a5cf (ec2d7dd2). The b2a5cf branch is a separate line (neither is an ancestor of the other); it is not #131's head, so merging #131 does not bring it in. I did not scan fixtures for the real SMS; do that on #131's diff before merge if unsure.

## Conflict checks

`git merge-tree --write-tree` run for every pair among {153, 151, 139, 131, 148, 149, 150}, plus each against origin/main and origin/dev: all 21 pairs and 14 base checks clean, no textual conflicts. Overlapping files that merge cleanly but deserve a semantic look: #139 and #151 (store/types.ts, monthlyStats.ts, database.types.ts, liveLinks.ts); #148 and #151 (createSmsExpense.ts); #131 and #151 (i18n en/ar/types). #147 is CONFLICTING against dev but is a report PR to close.

Migration numbers: 0377 (#131), 0378 (#139), 0379 (#140, repeated in #151), 0380 (#151). No collision with main (latest 0376). The only duplicate is 0379 shared by #140 and #151 and it is the same file: merge #140 first and #151 adds only 0380.

## Recommended merge order to main

1. Onboarding stack, in order: #141, #142, #143, #144, #145, #146, #153 (retarget each to main after the previous merges, or merge the stack top-down into one). No migrations. Everything behind onboarding_v2 (off).
2. #131 (SMS) migration 0377.
3. #139 migration 0378.
4. #140 migration 0379, then #151 migration 0380 (needs #140 first).
5. #148, #149, #150 (independent, small, no migrations; any time).
6. Dependabot last or hold; close #147, #154, #116-#120, #126, #127 after reading; #137 is design-only, keep as draft or merge docs.

## Not yet on dev

#131, #139, #140, #151, #148, #149, #150 (and dependabot). The onboarding stack #141-#146 and #153 is already on dev. Also main has 12 commits dev lacks (#124, #125, #128, #129): merge main into dev when promoting.

## Migrations to apply live (execute_sql on tzioppxwsljhlglyducm), in number order

0377 (#131), 0378 (#139), 0379 (#140), 0380 (#151, title says apply before merge). Apply each before its PR's code ships, then regenerate database.types.ts check (#139 and #151 both edit it; verify merged types include both changes) and run get_advisors. None are applied yet (nothing of them is in main or dev).
