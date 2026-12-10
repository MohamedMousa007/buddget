# Cloud wave 1 triage (PRs #185, #186, #187, #188) against origin/dev 980428bc

Read-only triage of the four cloud QA report PRs. Reports ran on older dev builds (64a383d8 for #185/#187/#188, 3e23cf3e for #186); 125 commits have landed since 64a383d8. Statuses: FIXED-ON-DEV, STILL-OPEN (file:line shows why), CANNOT-TELL (what would settle it). Test-infrastructure problems are listed apart from product bugs. "no fix commit" means `git log 64a383d8..origin/dev` has no commit touching the area; absence of a commit is the only evidence, not a code reading.

Totals (product findings only): FIXED-ON-DEV 1, STILL-OPEN 15, CANNOT-TELL 29. Test/infra items are tabulated separately.

## #185 Wave 1C (UI, a11y, perf), report `docs/qa/prelaunch/wave1c/REPORT.md`

| ID | Sev | Report evidence | Status | Basis |
|---|---|---|---|---|
| P1-1 | P1 | Lighthouse mobile perf 39-42, LCP 11.5-13.2 s, TBT 2.6-3.0 s on main tabs | STILL-OPEN | No perf or bundle fix commit since 64a383d8 (only unrelated `a92fac3f` dev-watcher change). Needs a re-run of `e2e/perf/lighthouse-app.mjs` to quantify |
| P2-1 | P2 | Arabic `أنجزت 25%` renders `25أنجزت%` | STILL-OPEN | `src/lib/i18n/goalsLtCopy.ts:288` and `:323` still emit `${pct}%` with no `<bdi>`/`dir`. `f846b9b1` isolates amounts only in Buddgy replies |
| P2-2 | P2 | Arabic "Is CIB ••5521 your CIB Current?" scrambled | STILL-OPEN | `src/lib/i18n/topUpMergeCopy.ts:107-108` plain template, no isolation; row at `MergePromptRows.tsx:50` |
| P2-3 | P2 | Buddgy orb covers row content on every tab at 360-430 | CANNOT-TELL | `useOrbLowMarker` (`src/lib/navigation/orbLow.ts`) is mounted only by `CreateChooser.tsx:43`. `988907c6` hides the orb while a builder page is open. Settle with a sweep re-run at 393 |
| P2-4 | P2 | Zakat prompt covers header; Snooze 32x32; late in tab order | CANNOT-TELL | Prompt is a banner from `ZakatBasisPrompt.tsx`; snooze is `IconButton size="sm"` (`PromptBanner.tsx:104`), 32 px visual with a 44 px `after:` overlay per `IconButton.tsx:58`. Cover/tab-order unverified |
| P2-5 | P2 | Notification switches 44x24, hit area 44x24 | CANNOT-TELL | `src/components/ui/switch.tsx:26` gives `size=touch` an `after:-inset-y-2.5` (about 44 tall), which a bounding-box measure would miss. Settle with `elementFromPoint` 10 px above/below the switch |
| P2-6 | P2 | Goals "New goal" 4.19:1 (#0D8578 on #F4F7F6) | STILL-OPEN | `src/app/(app)/goals/page.tsx:169` `variant="link"`; `buttonVariants.ts:19` is `text-primary`. No commit since |
| P2-7 | P2 | Legal links told apart by colour only | STILL-OPEN | `PrivacyDocument.tsx:29,53` and `PrivacyDataSections.tsx:12,156...` use `hover:underline` only |
| P2-8 | P2 | Debts "Installments" truncated at 360 | CANNOT-TELL | Label unchanged (`debtsSubsLtCopy.ts:251`); layout needs a 360 px screenshot |
| P2-9 | P2 | /settings/pro and /rewards stay on skeletons | CANNOT-TELL | No commit touches them since 64a383d8; intermittent, needs repeated loads on dev |
| P2-10 | P2 | 3,000 expenses: Flow 3.1 s, save 2.7 s | STILL-OPEN | No fix commit; re-run `e2e/perf` `10-journeys` large user |
| P3-1..8, 10 | P3 | Arabic date order, mixed `%`/`٪`, register mix, left chevrons, 36 px header icons, small links/inputs, 360 px truncation, late Membership, blank `/start` | CANNOT-TELL | Not checked individually; `f38d5bef`/`dd78f578` touched `/start` but not the blank case |
| P3-9 | P3 | `sheet-cta.spec.ts` fails on own harness | STILL-OPEN (test) | Spec unchanged since the run |
| P3-11 | P3 | "3.2 of 3 months covered" | CANNOT-TELL | Wording unchanged (`wealthLtCopy.ts:62`, `en.ts:3724`); report asks for an owner call |

Infra notes: `20-commits` perf spec not run (types a password); other `e2e/ui/*.mjs` target localhost and were not run. Sweep had one false stop from a hidden-copy guard, fixed in-run.

## #186 Builder S1-S10, report `docs/qa/builder-s1-s10/report.md`

| ID | Sev | Report evidence | Status | Basis |
|---|---|---|---|---|
| F1 | P3 | `data-planner-flow` never in DOM | STILL-OPEN | `PlannerPage.tsx:326,343,350` pass it; `src/components/layout/PageContainer.tsx:39-45` `PageBody` takes only `narrow/className/children` |
| F2 | P2 | `/budget-setup` skeleton sometimes never resolves | STILL-OPEN | `src/app/(app)/budget-setup/page.tsx:12,16` `ready={hasPlans \|\| (loaded && synced)}`, no timeout; last change `5870745a` predates |
| F3 | P2 | Arabic error `املأ "Day it is due"` | STILL-OPEN | `plannerEngineAr.ts:362` calls `lab()` (`:339-349`) which consults only `CAT_AR`; the label sits in the exact map (`:40`, `:312`) so it stays English. Engine message from `fields.ts:367,375` |
| F4 | P2 | Dark theme reverted once (1 in 10) | CANNOT-TELL | `7dc45123`/`980428bc` fix a pull overwriting the profile, not settings. Settle by repeating the ar-dark walk |
| U1 | P2 | First question offers only "Other money in" | CANNOT-TELL | `plannerCopy.en.ts:200` still says "Other money in"; whether a Salary row exists was not checked |
| U2 | P2 | Orb overlaps Continue / "4 kinds" | CANNOT-TELL | `988907c6`, `bd5edb07`, `22897724` touch orb/overlaps; no run since |
| U3 | P2 | Skeleton plus toast after chat hand-off | STILL-OPEN | Same cause as F2 |
| U4 | P3 | "Nothing to measure yet" repeats | STILL-OPEN | `plannerCopy.en.ts:118` |
| U5 | P3 | "Tell me about your month" twice | STILL-OPEN | `plannerCopy.en.ts:247,249` |
| U6 | P3 | "8 quick ones" | STILL-OPEN | `plannerCopy.en.ts:176-178` |
| U7 | P3 | Hard-to-parse chat card helper | STILL-OPEN | `src/lib/buddgy/tools/copy.ts:16` |
| U8 | P3 | 36 px header buttons, 99x36 chips | CANNOT-TELL | See #185 P3-5 |
| U9 | P3 | Continue enabled before due day | CANNOT-TELL | Not checked; `fields.ts:367` still validates on submit |

Test infrastructure (not product): 4 of 19 pass as written. All of these are STILL-OPEN because the four planner specs are unchanged since `e8fe1fc9`:
- Exact `Skip` locator vs "Skip this question..." (`approve.spec.ts:34`; also `q-flow` Q3, Q5): A1-A4, Q3, Q5.
- Mic button name regex (`q-flow.spec.ts:35`): Q1 x3.
- `seedIncome` writes localStorage, server pull wipes it (`blank.spec.ts:14,52`): B2, plus A2, A3, B5 in the probe.
- `/^Food/`, `/^Transport/`, `/^Housing/` match two buttons: B3, B4, B5.
- Q6 looks for a language radio; it is a toggle.
- Sign-in timeouts at 60 s (A1, Q6 in probe) while two runs shared dev: environment.
- Not verified at all: approval/Undo, ActivateSheet, rank, leave confirm. Note `cbc32d2d`, `c22328e5`, `0212e85c` changed Undo/first-plan behaviour since, so the specs need a re-run after the locator fixes.

## #187 Wave 1B backend, report `docs/qa/prelaunch/wave1b-backend-dev-64a383d8.md`

| ID | Sev | Report evidence | Status | Basis |
|---|---|---|---|---|
| F-1 | P2 | 7 unit tests fail on dev, pass on main (`no table mock`, `deletedIds`, `language`) | FIXED-ON-DEV | `33ddddd0` adds `preAuthLanguageToKeep` mock (`financeSync.test.ts:42`) and `plannerAnswers` to the fixtures (`reconcileAchievedGoals.test.ts:23`, `adoptLogged.test.ts:30`). Not re-run here |
| F-5 | P3 | SMS parse answered no JSON body once; one user delete failed once | CANNOT-TELL | Transient; recovered on rerun. Needs the status code captured on a repeat |
| F8b | P3 | `referral_evaluate` 8 parallel calls returned 0/0/0 once | CANNOT-TELL | Report traces it to `skip locked`; flaky, nothing paid twice |

Test/infra (not product): F-2 Vercel returns 403 for `alg:none` (stale expectation on hosted target); F-3 month-end burst split over two windows by latency; F-4 check-email 32 x 200 from rotating egress IPs (design note: per-IPv4 buckets); D8 depends on earlier tests in its file; money-rpc "remaining 1000, expect 900" is a retired column; `pro-rewards/teardown.mjs` sweeps the shared `qa-e2e-pr-` prefix and can delete another runner's users; 56 `qa-e2e-pr-*` users alive for 2 minutes after `testDir: '.'` pulled pro-rewards in. Not run: H1-H8 (webhook secret/sandbox, Blocked), F4b, F15 (user cap). Passed: sync 21/21, new planner RLS/stale-guard/pull 7/7, SMS 50/50 and 56 posts, support 6/6, admin-devices 4/4, pro-rewards 71.

## #188 Wave 1A journeys, report `docs/qa/prelaunch/wave1A/REPORT.md`

292 tests: 265 pass, 26 fail, 1 skip. 11 failures passed on rerun.

| ID | Sev | Report evidence | Status | Basis |
|---|---|---|---|---|
| P2-1 | P2 | Client writes sometimes take over 30 s to reach the server (N3 3 of 4, H1, K1, R02, R04c) | CANNOT-TELL | Only sync commits since are `7dc45123`/`980428bc` (profile flush race), not push latency. Report notes 3 runners shared the DB. Needs a time-to-server probe on a quiet DB |
| P2-2 | P2 | ONB-06: double tap on Add account taps through to "later" | STILL-OPEN | `StepAccounts.tsx:74` (later button) and `:108` (sheet closes on save); the only commit since (`6331de49`) is a currency format change. C9b spec still pins it (`onb-3-accounts.spec.ts:130-140`) |
| P2-3 | P2 | N9: iOS Automate shows "Turn on" when bridge says set up | CANNOT-TELL | `StepAutomate.tsx:32-33` unchanged; `useSmsTracking` unchanged. Fake bridge, so needs a device |
| P2-4 | P2 | T1: code screen shows "Too many attempts" before a code is typed | CANNOT-TELL | `8a28749b` (after the run) made the OTP a single input drawn as six boxes, so the T1 count of textboxes equal to `code.length` (`t-two-step-new-device.spec.ts:46`) cannot pass on dev: test is stale. The rate-limit alert is unexplained; settle by re-running T1 after fixing the locator |
| P3-1 | P3 | A3: unfinished onboarding pulls user back | CANNOT-TELL | Owner decision (intended resume vs redirect) |
| P3-2 | P3 | Q3: no pocket preselected | CANNOT-TELL | `AddSavingsSheetV3.tsx:60` uses `pockets[0]`; owner decision |
| P3-3 | P3 | J12: later payday first | CANNOT-TELL | Owner decision; weekend rule `f2701841` suspected |
| P3-4 | P3 | Intermittent skeletons (B7, R10, L-hang-tab, J6, D5) | CANNOT-TELL | Same family as #186 F2 (`budget-setup/page.tsx:16`), which is STILL-OPEN, but the shared-DB load cause is unproven |

Stale tests (infra, STILL-OPEN since `e2e/` has no relevant commit): L1/L2 (`l-lifecycle.spec.ts:38` expects "17,000 free"; app shows "Available", `b6c8506c`), V3 (same), W8/W10 (net worth with money owed, `6263a572`), E1 en/ar (pocket opens a sheet, not a menu), H2b (discard confirm). Blocked: `ios-1-scroll-prefill` (no WebKit on runner).

## STILL-OPEN items by area

Product bugs only; P1/P2 first.

- **Auth:** none confirmed STILL-OPEN. T1 "Too many attempts" (P2) is CANNOT-TELL until the spec is fixed and re-run.
- **Sync/backend:** none STILL-OPEN. #188 P2-1 (slow writes) and #187 F-5/F8b (P3) are CANNOT-TELL.
- **Builder:**
  - F2 (P2) `src/app/(app)/budget-setup/page.tsx:16`, no timeout on the skeleton; U3 is the same.
  - F3 (P2) `src/lib/i18n/planner/plannerEngineAr.ts:339-349,362`, field label not translated.
  - F1 (P3) `src/components/layout/PageContainer.tsx:45`, `data-*` dropped.
  - U4-U7 (P3) copy: `plannerCopy.en.ts:118,176-178,247-249`; `src/lib/buddgy/tools/copy.ts:16`.
- **Onboarding:** ONB-06 (P2) `src/components/features/onboarding/StepAccounts.tsx:74,108`.
- **UI/a11y:**
  - #185 P2-1 `src/lib/i18n/goalsLtCopy.ts:288,323` Arabic percent order.
  - #185 P2-2 `src/lib/i18n/topUpMergeCopy.ts:107-108` Arabic merge question.
  - #185 P2-6 `src/app/(app)/goals/page.tsx:169` contrast.
  - #185 P2-7 `src/app/(app)/legal/privacy/PrivacyDocument.tsx:29,53` links without underline.
- **Perf:** #185 P1-1 (LCP/TBT on main tabs) and P2-10 (3,000-expense ledger on Flow and save): no fix commit; no single file:line.
