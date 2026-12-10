# Open PR merge order to main (2026-12-10)

Base: the 2026-12-09 inventory at `docs/product/financial-planner-discovery/qa/pr-order.md`, refreshed from `gh` and the branches. origin/main `4f874c6a`; origin/dev `980428bc` (331 commits ahead; main is an ancestor of dev). Every non-draft PR below, #131 to #193, has its head in dev (checked with `git merge-base --is-ancestor`), except the five Dependabot PRs. All 53 open non-draft PRs in range report MERGEABLE.

Facts that shape the order
- A stacked PR's branch contains its parents. Merging the top of a stack to main brings every parent in; the parents then close as merged. Retarget or merge bottom-up to keep each PR reviewable.
- `gh pr view --json files` caps at 100 files: #158, #165, #174, #178, #193 show exactly 100 (real count is higher).
- Migrations: 0377 to 0385 are all in `supabase/migrations/` on dev and not on main (main stops at 0376). Live DB (tzioppxwsljhlglyducm) checked 2026-12-10: the 0377 function, the 0378 `debts.written_off_at` column, the 0380 `card_credit_rules` table, the 0384 `budget_plans.planner` column and the 0385 `planner_answers` table all exist. 0379 (data repair), 0381, 0382, 0383 leave no object I checked; PR bodies #155/#159 say 0381 and 0382 are applied, #172 says 0383-0385 live. Nothing is left to apply before merge, but merging code to main must come after these (they are).

## Per PR

| PR | Base | Stacked | Depends on | Migration | Overlaps (same files) |
|---|---|---|---|---|---|
| 131 SMS queue audit | main | no | none | 0377 | i18n en/ar/types with #140 #151 #159 #164 #170 #182 #184 |
| 139 Owed to you asset (D43) | main | no | none | 0378 | store/types.ts, useFinanceStore, database.types.ts with #151 #161 #170 #172; #155 |
| 140 Card cash advances owed | main | no | none | 0379 | i18n with #151 #159 #164; createSmsExpense with #148 #159 |
| 151 D47 card credit ladder | #140 branch | yes | #140; #139 (shared types/liveLinks/database.types) | 0380 (0379 repeated, same file) | i18n with #131 #159 #164 #170 #182 #184; CardDetailSheet with #166 #182 |
| 148 SMS shared last four | main | no | none | none | createSmsExpense with #140 #159 |
| 155 Card debt delete | main | no | none | 0381 | useFinanceStore with #139 #146 #153 #161 #170 #172 #176 |
| 182 Card delete copy (r3) | #155 branch | yes | #155 | none | i18n with #131 #140 #151 #164 #184 |
| 159 Salary prompt BUD-122 | main | no | none | 0382 | i18n with #131 #140 #151 #164 #182 #184; createSmsExpense with #148 |
| 158 Available (BUD-119) | main | no | none | none | docs only overlap with #178/#193 branches |
| 141 Tour core p1 | main | no | none | none | tour files with #142-#146 #153 (parents); store/types.ts |
| 142 p2 | #141 | yes | #141 | none | tour files #143-#146 #153 |
| 143 p3 | #142 | yes | #142 | none | tour files |
| 144 p4 | #143 | yes | #143 | none | tour files; ProfileDropdown with #145 #146 |
| 145 p5 | #144 | yes | #144 | none | tour files |
| 146 p6 | #145 | yes | #145 | none | e2e/README, store/types.ts with #153 #161 #170 #172 #189 |
| 153 p7 QA fixes | #146 | yes | #146 | none | ModalShell with #157 #168 #170 #179; store/types.ts, useFinanceStore |
| 160 Planner S1 engine | main | no | none | none | tests with #165 |
| 161 Planner S3 data | main | no | none (0383-0385 live) | 0383 0384 0385 | sync, store/types.ts, database.types.ts with #139 #170 #172 #175 |
| 165 Planner S2 intake | #160 | yes | #160 | none | fixtures with #174 |
| 172 Planner S4 mapping | #165 | yes | #165; contains #161 | 0383-0385 (carried) | SupabaseFinanceSync, delta.ts with #175 |
| 167 Planner S5 variants | #153 branch (p7) | yes | #153 | none | LedgerRow with #189 #190 #192 |
| 170 Planner S6 sheets | #167 | yes | #167 | 0383-0385 (carried) | ModalShell with #157 #168 #179; confirmAnswer with #161 #172 |
| 174 Planner S7 flow | #170 | yes | #170; contains #160 #165 #172 | none | PlannerPage with #176 #177 #189-#192 |
| 176 Planner S8 review | #174 | yes | #174 | none | PlannerPage, BudgetPlanPage with #177 #189-#192 |
| 177 Planner S9 blank | #176 | yes | #176 | none | BlankBuilder, PlannerPage with #189-#192 |
| 181 Planner S10 chat | #177 | yes | #177 | none | useBudgetTakeover with #176 #177; useBuddgyChat with #192 |
| 189 Planner QA fixes | #181 | yes | #181 | none | PlannerPage, LedgerRow with #190-#192 |
| 190 Planner UI r4 | #189 branch | yes | #189 | none | PlannerPage, LedgerRow, AIChatBubble with #191 #192 |
| 191 Planner engine r4 | #189 branch | yes | #189 | none | PlannerPage, BlankBuilder, PayDatesSheet with #192 |
| 192 Planner r5 | #189 branch | yes | #189 | none | 13 to 18 files shared with #189 #190 #191 |
| 193 Planner spare (D48) | #192 branch | yes | #192 | none | branch contains S1-S10, p7, #157; docs overlap with #158 #178 #166 |
| 149 Amount tap 44px | main | no | none | none | none |
| 150 Prompt swipe | main | no | none | none | BannerStack with #166 |
| 157 Sheet CTA keyboard | main | no | none | none | ModalShell with #153 #168 #170 #179 |
| 168 iOS accessory bar | #157 | yes | #157 | none | ModalShell with #179 |
| 179 iOS keyboard r3 | #168 | yes | #168 | none | ModalShell |
| 162 Buddgy top category stats | main | no | none | none | none |
| 178 Buddgy top r3 | #162 | yes | #162 | none | docs overlap only |
| 163 Status bar at cold start | main | no | none | none | PlatformBodyClass with #169; capacitor.config.ts with #178 branch |
| 173 Sign-in status bar | #163 | yes | #163 | none | statusBar.ts; SecondFactorGate with #169 #170 |
| 164 Auth rate limit message | main | no | none | none | i18n with #131 #140 #151 #170 #182 #184 |
| 166 Device QA polish P3 | main | no | none | none | CardDetailSheet with #151 #182; PaydayFormBody with #170 |
| 169 iOS viewport reset | main | no | none | none | PlatformBodyClass with #163 |
| 180 Header safe-area r3 | #169 | yes | #169 | none | 1 file |
| 171 iOS OTP paste, caps | main | no | none | none | AuthOtpRow with #184 |
| 184 OTP fast typing r3 | #171 | yes | #171 | none | i18n with #131 #140 #159 #164 #182 |
| 175 Sync language first pull | main | no | none | none | delta.ts, SupabaseFinanceSync with #161 #170 #172 |
| 183 Insights scroll r3 | main | no | none | none | accountFormParts with #170 |
| 133 sentry/react 11 | main | no | none | none | package files only |
| 134 eslint 10 | main | no | none | none | package files only |
| 135 framer-motion 14 | main | no | none | none | package files only |
| 136 purchases-capacitor 15 | main | no | none | none | package files only |
| 152 minor-and-patch group | main | no | none | none | package files only |

## Ordered merge list for main

Merge a stack bottom-up. Where dev is already tested, the alternative is one merge of dev into main (main is an ancestor, so it is a fast-forward-shaped merge); it also brings dev-only commits that no PR carries.

Group A, deps and infra
1. Nothing to merge. Hold #133 to #136 and #152 (see below). Reason: no dependency update is needed by any other PR, and all fail CI.

Group B, money logic and SMS (migrations already live)
2. #131. Independent; the i18n files it shares are touched later by many PRs, so land it first to make later textual conflicts surface once.
3. #139. Independent; must precede #151 (shared store types, liveLinks, database.types.ts: check the merged types keep both changes).
4. #140. Base for #151.
5. #151. Needs #140 (its base) and #139.
6. #148. After #140 (createSmsExpense overlap), small.
7. #155. Needs 0381 (live); before #182.
8. #182. On #155.
9. #159. Needs 0382 (live); after #148 and #140 (createSmsExpense, i18n).
10. #158. Independent, large (100+ files, mostly docs/mockups).

Group C, onboarding stack (all behind onboarding_v2)
11. #141, 12. #142, 13. #143, 14. #144, 15. #145, 16. #146, 17. #153. Strict chain: each is based on the previous. Placed after group B because they overlap store/types.ts and useFinanceStore with #139, #151, #155.

Group D, planner stack (behind planner_v3, migrations 0383-0385 live)
18. #160 (S1), 19. #161 (S3 data), 20. #165 (S2), 21. #172 (S4; contains #161). Independent of onboarding; #172 shares sync files with #175, so land #175 first if sync conflicts show.
22. #167 (S5; based on #153, so after group C), 23. #170, 24. #174 (S7; contains S1-S4), 25. #176, 26. #177, 27. #181, 28. #189, then #190, #191, #192 (each on #189's branch; merge in the order #192, #190, #191 is not required, but they overlap heavily, so land one at a time and re-check), then #193 (on #192's branch).
Reason: #193's branch contains S1 to S10, p7, and #157; it is the top of the chain.

Group E, device fixes (independent unless noted)
After group D: #149, #150, #162, #178, #163, #173, #164, #166, #169, #180, #171, #184, #175, #183, #157, #168, #179.
- #157 then #168 then #179 (chain). Note #153, #170 and #193 touch ModalShell, so if #157 lands after the planner stack its commits may already be present; it then merges as a no-op.
- #162 then #178; #163 then #173; #169 then #180; #171 then #184.
Reason: small, no migrations, no dependencies on the other groups.

## Do not merge

- `claude/sms-queue-audit-b2a5cf` (`ec2d7dd2`): never merge. Evidence: it is not in dev and has no open PR; it carries the same commit subject as #131's branch but a different line; its migration is `0376_sms_audit_signal_and_match_stamp.sql`, a number main already uses for `0376_card_debt_repair.sql`. #131 (`claude/sms-queue-audit`, `9038800c`) is the right one and uses 0377.
- #133 sentry/react 10 to 11: CI failing (lint, typecheck, test x2, build, hygiene, pg-admin-tests).
- #152 minor-and-patch group (14 updates): CI failing (same list as #133, including build and typecheck).
- #134 eslint 9 to 10: lint and lint-test-build fail; the repo's own notes say ESLint 10 is blocked upstream.
- #135 framer-motion 12 to 14: both test jobs and hygiene fail.
- #136 purchases-capacitor 14 to 15: both test jobs and hygiene fail; the PR body lists breaking changes; this is the purchase path, so not before the owner's device purchase check and a native build.
Failures are the PR check results at the time of writing; GitHub Actions is otherwise not relied on in this repo, so re-run locally before deciding to close or retry.

## Drafts and reports (out of the list)

Drafts in range are not merge candidates (#137 design docs; QA-report PRs #147, #154, #116-#120, #126, #127 close after reading).

## Post-merge steps
- After #212 is merged to main and deployed: apply `supabase/migrations/0388` (revoke anon on `referral_inviter_first_name`). Not before: production still calls it signed out.
