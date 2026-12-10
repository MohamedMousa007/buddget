# Wave 1 re-run on dev 6035316 (2026-12-10)

Re-run of the wave 1 findings marked CANNOT-TELL in `docs/qa/prelaunch/cloud-wave1-triage.md` (branch `claude/buddget-financial-planning-arch-d0a0d2`) and of every spec that failed in the wave 1 reports: #185 (1C UI/a11y/perf), #186 (builder S1-S10), #187 (1B backend), #188 (1A journeys).

## Build and setup

- Target `https://dev.buddget.app`. `/api/health` answers `commit: 6035316`, equal to `origin/dev` HEAD `603531661501614885399d1fc2712d21939edfb9`. The CSP names Supabase project `tzioppxwsljhlglyducm`.
- Fix commits on dev since the triage base (980428bc): c1907163 (Arabic copy, contrast, legal links, onboarding double tap), 2c72f92b (budget-setup never stuck loading), 69ad5732 (Flow ledger page cap), aff729e8 (planner `data-planner-flow`, U4-U7 copy).
- Playwright from this cloud session against dev: workers 1, retries 0, `--trace off`. Sign-in through the auth API, with the cookie written by `@supabase/ssr`. Every run waits for seeded data first (fixture `waitSynced`, and the Carrefour row in the ws3 sweep).
- Users: synthetic `qa-e2e-rr-*` only (`QA_TAG_PREFIX=rr-`, new in this run), at most 4 alive at once (other device rounds share the project). Deleted by the fixtures and teardown; see "Cleanup".
- Other runners shared the database throughout, so the latency numbers are from a busy DB, not a quiet one.

Legend: **NOW PASSES**, **STILL FAILS** (with evidence), **TEST BUG** (spec was stale or wrong, fixed here, result after the fix given), **NOT RE-RUN** (reason given).

## New finding (P1): onboarding crashes on About -> Continue

- Seen in #188 A3 (`a-onboarding`), C9b and N9 (`round4/onb-8-native-sim`), and reproduced by the new case `e2e/journeys/specs/round4/onb-9-continue-crash.spec.ts` (`test.fail` while open; it recorded the expected failure).
- Screen: "buddget hit a problem", reports 85944ff5, ae399b7d, b5819a6b. Console: `TypeError: i is not a function` in the react-dom chunk. Evidence: `evidence/onboarding-crash-about-continue.png`.
- Cause, read from the code: dd78f578 added `useEffect(() => window.scrollTo(0, 0), [key])` at `src/components/features/onboarding/OnboardingJourney.tsx:38` and `useEffect(() => window.scrollTo(0, 0), [screen])` at `src/components/features/tour/start/TourStart.tsx:52`. The arrow returns what `scrollTo` returns; in this Chromium (158) that is a Promise, React treats it as the effect's cleanup and calls it on the next step. A block body (`() => { window.scrollTo(0, 0) }`) avoids it. Which shipping WebViews return a Promise was not checked.
- Every wave 1 onboarding journey that goes past About is blocked by this until it is fixed.

## New finding (P2): Blank can open the old builder while the flag loads

- Planner B4: "Blank" on `/budget-setup` opened the old builder ("My own budget · December 2026") in 2 of 5 runs. `BudgetPlanPage.tsx:99` treats a `planner_v3` flag that is still loading (`null`) as off, and the Blank handler (:202) then creates an old draft. See the B4 row below. `evidence/B4-blank-opens-old-builder.png`

## CANNOT-TELL items from the triage (29)

### #185 (wave 1C)

| Item | Result | Evidence |
|---|---|---|
| P2-3 orb covers row content | STILL FAILS | At 393 the orb sits at x8 y620, 56x56. At rest it covers: Flow "Sunday" heading and the Uber row; Settings "Privacy & lock"; Invite link `buddget.app/i/…`; Wealth "Savings goals only…" note; Accounts rows. At the end of the scroll it covers Flow's last rows, Settings "Sign out", Wealth "Emergency fund 3.2 of 3 months covered". Debts: nothing. `evidence/orb-flow-393.png` |
| P2-4 Zakat prompt | STILL FAILS | Fixed at y3, 232 tall, over the header: at the Profile button's centre the hit test returns the prompt. Snooze: 32x32 box, 43x43 hit area. Reached at Tab 12 of about 20. `evidence/zakat-wealth-360.png`, `evidence/ar-wealth-zakat-orb.png` |
| P2-5 notification switches | STILL FAILS | `/settings/notifications`: Subscription reminders, Price-rise alerts, Goal milestones and Behind-plan alerts are 44x24, and `elementFromPoint` 10 px above and below each misses it (hit area 44x24). Master switch 65x41; Settings SMS tracking 65x35/41 |
| P2-8 "Installments" cut at 360 | STILL FAILS | en, 360: truncated. `evidence/en-debts-360-installments.png` |
| P2-9 Pro/Rewards skeletons | STILL FAILS | After about 8 s: `/settings/pro` still on skeletons in 6 of 8 loads, `/settings/rewards` 4 of 8. `/api/entitlements/me` called directly answered 200 in 5521, 836, 2056, 770 ms. The pages wait on `billingStore.me`. `evidence/settings-pro-skeleton.png`, `evidence/settings-rewards-skeleton.png` |
| P3-1 Arabic dates | STILL FAILS | "ديسمبر 8" order; settings progress renders "من 4 3 · أكمل الإعداد". `evidence/ar-settings-chevrons-progress.png` |
| P3-2 mixed `%` | STILL FAILS | Reports "18%", Wealth "25%". (Goals now isolated "⁦25%⁩"; Debts hero still renders "%شُدد 0", `evidence/ar-debts-percent.png`, `evidence/ar-goals-percent.png`) |
| P3-3 register mix | STILL FAILS | Reports in Egyptian register: "هتكفي", "مثلًا: الأكل زاد 18%" |
| P3-4 left chevrons in Arabic | STILL FAILS | Settings rows. `evidence/ar-settings-chevrons-progress.png` |
| P3-5 36 px header icons | STILL FAILS | Box 36x36; hit area 43x43 on Flow, Accounts, Debts; 36x36 on Wealth |
| P3-6 small links and inputs | STILL FAILS | Terms 35x16, Privacy 42x16, See Pro 47x19; reset-password inputs 40 px tall |
| P3-7 360 truncation | STILL FAILS | Flow subtitles "Food · NBE Payroll •• 7713…", Budget eyebrow "LEFT TO SPEND · DECEMBER…", Settings email |
| P3-8 late Membership | STILL FAILS | Membership row never shown on `/settings` in 8 of 8 loads (user on `plus_trial`) |
| P3-10 blank `/start` | STILL FAILS | ar-light: `main` empty at 360, 393 and 430; other locale/theme combinations redirect to `/flow`. `evidence/ar-start-blank.png` |
| P3-11 "3.2 of 3 months covered" | STILL FAILS (wording unchanged) | "3.2 من 3 أشهر مغطاة" / "3.2 of 3 months covered". Owner call |

Sweep: 16 routes x en/ar x light/dark x 360/393/430 (`e2e/ui/prelaunch/sweep.mjs`), 0 console or HTTP errors. axe: only `link-in-text-block` on `/legal/privacy` (en 10 nodes, ar 13), so P2-7 is still flagged by axe after c1907163.

### #186 (builder)

| Item | Result | Evidence |
|---|---|---|
| F4 dark theme reverted | NOW PASSES | 8 of 8 loads of `/budget-setup` in ar-dark: `html.dark`, body `rgb(10,16,15)` |
| U1 first question offers only "Other money in" | STILL FAILS | New `planner/u-checks` U1, user with no income: question `income.any` "What money comes in, and how often?", choices `["Other money in"]` |
| U2 orb over Continue / "4 kinds" | NOW PASSES (opener); Blank not measured | U2: no orb on the builder opener (`{"orb":null}`), Continue clear. The spec did not reach Blank in that run (after the opener, `/budget-setup` did not offer Blank) |
| U8 36 px header, 99x36 chips | STILL FAILS | See #185 P3-5 |
| U9 Continue enabled before due day | NOT RE-RUN | No spec covers it; not checked |

### #187 (wave 1B)

| Item | Result | Evidence |
|---|---|---|
| F-5 SMS parse without a JSON body; one user delete failed | NOW PASSES | `e2e/sms/multi-split.mjs` 3 runs, 13/13 checks each; `e2e/sms/first-sms.mjs` 3 runs, 9/9 each. No non-200 post (the script now logs status, body and `x-vercel-id` of any) |
| F8b `referral_evaluate` 8 parallel calls 0/0/0 | NOW PASSES | 5 of 5 runs passed |

### #188 (wave 1A)

| Item | Result | Evidence |
|---|---|---|
| P2-1 writes take over 30 s to reach the server | STILL FAILS (intermittent, busy DB) | Time from client write to the row on the server (`QA_SERVER_TIMING`), 3 rounds: H1 payment_methods 2662-14000 ms (6 waits, no timeout); K1 expenses 1639-5659 ms; R02 savings_transactions 3847-11311 ms; N3 expenses 1114, 1243 ms and 1 timeout (30 s); R04c expenses 5717 ms and 2 timeouts. L1 also timed out once on `savings_accounts` (step 1). Supabase edge logs in the window: `sync_changed_since` 500 at 07:16:30, `sync_pull_v2` 401 x3, `/auth/v1/token` 504 at 07:22:39, admin users 504 x2 |
| P2-3 N9 iOS Automate shows "Turn on" | STILL BLOCKED by the P1 crash | N9 re-run: "buddget hit a problem" (report b5819a6b) before the Automate step; a device is still needed for the real bridge |
| P2-4 T1 "Too many attempts" before a code is typed | NOW PASSES (after TEST BUG) | Spec fixed for the single OTP input (8a28749b). Mobile and desktop pass; `alert-before-typing: none`. In the failed first run: `/auth/v1/verify` 403 at 07:22:01, `/auth/v1/otp` 429 at 07:25:53 and 07:27:36 (project-wide). `SecondFactorGate.tsx:42-58` sends a code on every mount, so a reload within 60 s gets GoTrue's 429: the likely source of the wave 1 alert |
| P3-1 A3 unfinished onboarding pulls back | STILL BLOCKED by the P1 crash | A3 re-run: crash screen (report ae399b7d). Owner decision still open |
| P3-2 Q3 no pocket preselected | NOW PASSES | Q3 passes on dev |
| P3-3 J12 later payday first | NOW PASSES | J12 passes on dev |
| P3-4 intermittent skeletons (B7, R10, L-hang-tab, J6, D5) | NOW PASSES in this run; one related failure | B7, R10, L-hang-tab, J6, D5 all pass. Planner B5 once showed "Could not load your budget. Check your connection and try again." (the 2c72f92b fallback) with the seeded income not in the store after 30 s: `evidence/B5-could-not-load-budget.png` |

## Specs that failed in wave 1

### #188 (wave 1A journeys)

| Spec | Result | Note |
|---|---|---|
| D5, H1, K1, Q3, iOS-SMS "Working", R02, J12, B7, R10, L-hang-tab, J6 | NOW PASSES | |
| N3 (mobile and desktop) | NOW PASSES, 1 of 3 latency runs timed out | see P2-1 |
| R04c Undo 6 s after delete | STILL FAILS (3 of 3) | Two runs: the deleted expense never reached the server in 30 s. One run: Undo after 6 s shows the row again but the server still has it deleted 5 s later (`server live=false, shown=true`) |
| T1 (mobile, desktop) | TEST BUG, now passes | single OTP input |
| W8, W10 | TEST BUG, now passes | net worth 15,000 -> 20,000: D43 (6263a572) counts money owed to you as an asset |
| E1 en, ar | TEST BUG, now passes | `z-evidence` reaches pocket actions through the pocket sheet / "More actions" |
| V3 | TEST BUG, now passes | Source row reads "From NBE Available 31,400 EGP" |
| H2b | TEST BUG, now passes | answers the "Discard this?" dialog after closing the card sheet |
| L2 | TEST BUG, now passes | free amount read from "Available …" (textContent has no space: "EGPAvailable") |
| L1 | TEST BUG, now passes | lending keeps net worth at 30,000 (D43). One earlier run timed out on a server wait at step 1 (see P2-1) |
| A3, C9b, N9 | STILL FAILS | P1 onboarding crash |

### #186 (builder S1-S10)

| Spec | Result | Note |
|---|---|---|
| chat-handoff H1, H2 | NOW PASSES | `data-planner-flow` present (aff729e8) |
| q-flow Q1 (x3), Q2-Q5 | TEST BUG, now passes | Skip is "Skip this question…"; mic label; Q5 leaves through the bar's Close (Stay/Leave), resumes on the same question |
| q-flow Q6 Arabic | TEST BUG, now passes | language switched through `user_settings` (`planner/seed.ts` `useArabic`), direct `page.goto` |
| blank B1-B3 | TEST BUG, now passes | income seeded on the server (`planner/seed.ts`), not only in the persisted store |
| blank B4 | STILL FAILS (old builder in 2 of 5 runs; the other 3 failed on spec bugs, now fixed: group chip, a lost `.click()`) | "Blank" opened the old builder ("My own budget · December 2026", "Finish and review") instead of the lines page (`[data-blank-builder]`). `src/components/features/budget/BudgetPlanPage.tsx:99` sets `plannerV3 = plannerFlag === true`, and the Blank handler at :202 runs `openBuilder(planActions.createDraft(null), true)` when it is not true, so a tap before `useFeatureFlag('planner_v3')` resolves (still `null`) creates an old draft. The spec's flag shim fetches the real flags first, which widens that window. `evidence/B4-blank-opens-old-builder.png` |
| blank B5 | TEST BUG, now passes (2 of 2) | the review keeps lines in the closed "Every line, by kind" fold; earlier failure: see P3-4 |
| approve A1 | TEST BUG, now passes | store persists through a debounced writer, so the spec polls; the tour record is written only once the tour has started (`src/lib/onboarding/tour.ts:78`); Undo is in the cheer |
| approve A2 | TEST BUG, now passes | with a plan in use, a second plan starts from the strip's "New plan" |
| approve A3 | TEST BUG, now passes | debts seeded on the server; button "Move up: …" |
| approve A4 | TEST BUG, now passes | a plan built from skipped questions has 0 lines; the spec seeds one debt so a step lists a line |

### #185 (wave 1C)

| Spec | Result | Note |
|---|---|---|
| `ui/sheet-cta.spec.ts` (P3-9) | TEST BUG, now passes (2 of 2: 393 and 360) | filler goes inside the sheet's scroller, the spec fills Amount, Description and Category so Save is enabled, and waits for the sheet to settle. Add expense Save and Payment methods CTA reachable at rest, scrolled and with the keyboard both ways |
| sweep | see the #185 table above | |

### #187 (wave 1B)

| Spec | Result | Note |
|---|---|---|
| F-1: 7 unit tests (`financeSync`, `reconcileAchievedGoals`, `adoptLogged`, `goalsP5`) | NOW PASSES | 54/54 in Africa/Cairo and in America/New_York on dev 6035316 |
| F-2 `alg: none` token | STILL FAILS (hosting, unchanged) | `GET /api/notifications` with an `alg: none` JWT: 403 `server: Vercel` (edge, iad1), not the app's 401; no token: 401 |
| F-3 month-end 429, F-4 check-email limit | NOT RE-RUN | `e2e/api/round2` uses the fixed users `qa-api-1..3`, outside this run's `qa-e2e-rr-*` rule. Wave 1 classed both as runner artifacts |
| D8 | NOT RE-RUN | passed as a file in wave 1 (isolation artifact) |
| F-5, F8b | NOW PASSES | see above |

## Spec and tooling changes in this PR

- `e2e/journeys/lib/admin.ts`, `e2e/ui/ws3/lib.mjs`, `e2e/sms/*.mjs`, `e2e/api/round2/pro-rewards/lib.ts`: `QA_TAG_PREFIX` in synthetic emails (pro-rewards teardown then deletes only that run's users); `QA_USER_LEDGER` for ws3.
- `e2e/journeys/lib/server.ts`: `QA_SERVER_TIMING` logs each server wait.
- `e2e/sms/first-sms.mjs`, `multi-split.mjs`: log status, body and `x-vercel-id` of a non-ok post (F-5).
- Spec fixes listed in the tables (T1, W8, W10, E1, V3, H2b, L1, L2, planner q-flow, blank, approve, sheet-cta).
- New: `e2e/journeys/specs/planner/seed.ts`, `planner/u-checks.spec.ts`, `round4/onb-9-continue-crash.spec.ts`, `e2e/ui/prelaunch/rerun-probes.mjs`; `e2e/ui/prelaunch/sweep.mjs` and `summ.mjs` taken from #185's branch. All listed in `e2e/README.md`.

## Verification labels

- **Automated verification:** every NOW PASSES, STILL FAILS and TEST BUG row above (run on dev 6035316 in this session).
- **Native verification required:** #188 P2-3 (N9, real iOS bridge); whether shipping iOS/Android WebViews hit the P1 crash.
- **Manual verification required:** P3-11 and #188 P3-1 wording/behaviour are owner calls.
- **Blocked / not run:** #186 U9 (no spec), #187 F-3, F-4, D8 (fixed-user suite).

## Cleanup

- Every journey ledger of this run (10 files, 106 entries): `cleanup.ts --check-mine` reports 0 still on the server for each.
- Live count, `select count(*) from auth.users where email like 'qa-e2e-rr-%'`: **0**.
- At most 4 `qa-e2e-rr-*` users alive at any time (jobs chained so they did not overlap above that).
- The temporary `.env.local` used for the SMS drivers was deleted at the end of that job.
