# QA report: onboarding v5 guided tour on dev (638c5d0c)

Date: 2026-12-03. Target: https://dev.buddget.app. The build was checked before testing: `/api/health` reports `commit: 638c5d0`, and dev.buddget.app serves the same Vercel deployment (`dpl_2YhsT3nz…`) as the GitHub deployment for SHA `638c5d0c`, which has state `success`.

Method: Playwright `e2e/journeys/playwright.config.ts`, `mobile` project at 390x844, `Africa/Cairo`, 1 worker, retries 0. Sign-in used an API session cookie, so no password was typed. The users were synthetic `qa-e2e-*` users, deleted by the fixture: the ledger lists 5 and 0 are left on the server (`cleanup.ts --check-mine`). The only DB writes were these users. `onboarding_v2` was forced on in the browser only, through the `tour: true` fixture.

## Summary

| Item | Result | Source PR |
|---|---|---|
| `o-tour.spec.ts` O1: explore, resume, skip, pause and resume, back during a stop, finish on Flow | **PASS** (one run) | #141-#146 (phase 6 spec) |
| `a-onboarding.spec.ts` A1: register through the form | SKIPPED: hosted build, it types a password (by design) | n/a |
| `a-onboarding.spec.ts` A2: v1 journey, accounts > income > studio, net worth 1,400 | **PASS** | v1 path still works behind the #141 flag split |
| `a-onboarding.spec.ts` A3: one Cash in every picker | **FAIL**, 2 of 2 runs. Test bug that was already known, not a stack regression (see below) | none (pre-existing) |
| `a-onboarding.spec.ts` A4: account > income > budget > expense | **PASS** | n/a |
| Unit tests (16 files, 141 tests) in Africa/Cairo | **PASS** | see table below |
| Same unit tests in America/New_York | **PASS** | |

## Unit tests (all pass in Cairo and New York)

| File | Tests | Phase / PR |
|---|---|---|
| `src/lib/onboarding/tour.test.ts` | 15 | 1, 5, 6 (#141, #145, #146) |
| `src/components/features/tour/geometry.test.ts` | 7 | 1, 6 (#141, #146) |
| `src/lib/navigation/navLock.test.ts` | 5 | 3, #143 |
| `src/hooks/__tests__/voicePractice.test.ts` | 4 | 2, #142 |
| `src/app/api/voice/transcribe/route.test.ts` | 12 | 2, #142 |
| `src/lib/onboarding/accountsBeat.test.ts` | 6 | 3, #143 |
| `src/lib/onboarding/smsStop.test.ts` | 3 | 3, #143 |
| `src/lib/onboarding/menuStopBeat.test.ts` | 7 | 4, #144 |
| `src/components/layout/ProfileDropdown.test.tsx` | 11 | 4, 5, 6 (#144-#146) |
| `src/hooks/useSetupProgress.test.ts` | 23 | 1, 5, 6 (#141, #145, #146) |
| `src/lib/onboarding/eligibility.test.ts` | 8 | existing (v1) |
| `src/lib/onboarding/events.test.ts` | 3 | existing |
| `src/lib/onboarding/exhaustive.qa.test.ts` | 22 | existing |
| `src/lib/onboarding/payday.test.ts` | 5 | existing |
| `src/lib/onboarding/pushPolicy.test.ts` | 7 | existing |
| `src/lib/onboarding/steps.test.ts` | 3 | existing |

All the requested paths exist in `git ls-files`, and none had moved. Phase labels come from the commits that touched each file between `8b5476f` and `638c5d0` (`git log`), mapped to PRs by the phase number in each commit title.

## Failure: A3 "pay-debt method picker lists Cash once"

- **Error:** `TimeoutError: locator.click: Timeout 30000ms exceeded`, waiting for `getByRole('button', { name: /^QA A3 loan/ })` (`a-onboarding.spec.ts:165`).
- **Screenshot:** [a3-onboarding-gate.png](a3-onboarding-gate.png). The page is the v1 journey's "Where does your money live?" (step 3 of 5) at `/start`, not Debts. Cash shows E£ 1,100, so the 100 borrow was saved. The app was then pulled back into onboarding.
- **What happened (from the trace):** the user stays mid-journey for the whole test (A3 never finishes onboarding). Each `page.goto` is a full page load, so `OnboardingGate`'s once-per-load `offered` set is empty again, and about 1.5-2.5 s after load the gate sends the user to `/start`. This happened twice in one run: after the expense-picker step on `/flow`, and right after "Add borrow" on `/debts` (via `addBorrow`'s `page.goto('/debts')`). The first step, "expense method picker lists Cash once", passed. The second step loses a race with the gate.
- **Likely cause:** a test bug that was already documented. `docs/qa/ws3/journeys-report.md` records the same failure ("`addBorrow` does a full `page.goto('/debts')` mid-onboarding, and #58's `OnboardingGate` … sends the account back to `/start`"). It passed once in WS3 round 2 because of timing. `OnboardingGate.tsx` is unchanged in the stack. The stack's only change on this path (`useOnboardingState`, #142, commit `190b73c`) adds `tourOn !== null` to `ready`. With `onboarding_v2` off, that only waits for one more flags fetch, which can shift the gate's timing slightly but does not change its behaviour. **Not attributed to #141-#146.**
- **Suggested fix (not done here, report-only):** in A3, either finish or leave the journey before the pay-debt step (for example "I'll add balances later" or Skip, which sets `skippedAt` and hides the offer), or move between screens inside the app instead of `page.goto`. A2 and A4 pass, so the v1 journey itself is fine with the flag split.

## Not covered

- Anything native: iOS swipe-back, Android back, microphone permission for voice practice. These need a device (**Native verification required**).
- O1 ran once. It is a single long serial journey, so a repeat run would be needed to call it flake-free.
- The Pro card at the first pause shows only for a running trial. The spec handles either case, and this report does not record which one showed.

## Labels

- **Automated verification:** tour core, pause/resume, back during a stop, skip, finish and no restart (O1); v1 journey regression (A2, A4); 141 unit tests (all six phases).
- **Manual verification required:** tour visuals against the v5 mockup (not part of these specs).
- **Native verification required:** see "Not covered".
- **Blocked:** none.
