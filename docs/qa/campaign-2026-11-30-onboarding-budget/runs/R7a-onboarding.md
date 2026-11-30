# R7a: round-5 onboarding browser specs (round4 `onb-1` … `onb-8`) against dev.buddget.app

Run 2026-11-30, 12:30–13:01 UTC, by a cloud `qa-runner` session. Specs from `claude/buddgy-qa-campaign-plan-833337` @ `a4f31f3` (after "round5 browser specs" `e3fb6d9`). No product code and no spec was edited.

## Verdict

| | |
|---|---|
| Stop rules triggered | **None.** No guard hit on an email endpoint (0 in all 8 files), `--check-mine` = 0 after every file, this runner never had more than 1 synthetic user at once |
| Synthetic users created | **87** in the ledger (smoke 9, full run 76, E2 reruns 2), all deleted; final `--check-mine`: `ledger 87, still on the server 0` |
| Synthetic users at once | Sampled every ~11 s for the whole run (164 samples, counts only). **This runner: max 1.** All `qa-e2e-*` users on the project: max **3**. Other runners work in parallel on the same project, and the count was already 1–2 before this runner made any user (first samples: `all 1 mine 0`, `all 2 mine 0`). The "more than 2 at once" rule was applied per runner, as R2b did. If the owner meant the project-wide count, that line was crossed by the parallel runners together, not by this one |
| Deployed build | `dev` HEAD `7e3fb65b` (the same as R2b); its Vercel deployments for that SHA are in state `success`. The runner env talks to `tzioppxwsljhlglyducm` |
| Budget AI | 0 real calls. H3 and H4 made 1 call each, served by the stub (`calls 1, real 0`); the other 74 tests `calls 0, real 0` |
| Known defects still holding | **ONB-01** (H3), **ONB-02** (B8), **ONB-03** (I5, I6), **ONB-05** (C2), **ONB-06** (C9a) all pass, and each asserts today's buggy behaviour. **ONB-04**: N4's record checks hold (push left unset); see N4 below |
| **C9b (human double tap)** | **Red: a 150 ms two-tap also triggers ONB-06.** The journey lands on Income ("When does your money arrive?", step 4 of 5), not on the accounts step. See C9b below |
| Unexpected failures | **8 of 76**: C9b = ONB-06 at human speed (product); A1, A2 = spec premise (Arabic is LTR by design); N2, N4-ios, N4-android, N6 = harness (fake bridge / web host); E2 = intermittent (passed 2 of 2 on rerun) |

## Preflight

1. Grep gate `signupOtp|generateLink|signInWithOtp|resetPasswordForEmail` on `e2e/journeys/specs/round4`: **no output** (pass).
2. `cleanup.ts --check-mine` before the run: `ledger 0, still on the server 0` (pass).
3. `git ls-remote origin refs/heads/dev`: `7e3fb65bdc14abfe1a395e75f2db74c7869d95c8`.

## Smoke (1 test per file, `-g` on the first test id)

| File | Test | Result |
|---|---|---|
| onb-1 | B1 | passed |
| onb-2 | G1 | passed |
| onb-3 | C1 | passed |
| onb-4 | I1 | passed |
| onb-5 | H1 | passed (failed in R2b) |
| onb-6 | R1 | passed |
| onb-7 | A1 | **failed** at `onb-7-arabic.spec.ts:51`, `html[dir]` is `ltr`, not `rtl`. The failure is an expected value, not a selector or a wait. I left it alone and ran it again alone with the same result |
| onb-8 | N1-ios | passed |

**Selector and wait fixes: none.** Nothing in the specs or helpers was changed.

Full-run command per file:
`QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 npx playwright test -c e2e/journeys/playwright.config.ts round4/onb-<n> --project=mobile --reporter=line,json --trace off` (the JSON written to a file through `PLAYWRIGHT_JSON_OUTPUT_NAME`, everything under `timeout -s INT`), then `cleanup.ts --mine`, `--check-mine`, a 30 s pause.

## Per file

| File | Tests | Passed | Failed | Skipped | `--check-mine` after |
|---|---|---|---|---|---|
| onb-1-about | 9 | 9 | 0 | 0 | 0 |
| onb-2-goals | 6 | 6 | 0 | 0 | 0 |
| onb-3-accounts | 10 | 9 | 1 (C9b) | 0 | 0 |
| onb-4-income | 13 | 13 | 0 | 0 | 0 |
| onb-5-budget-handoff | 15 | 15 | 0 | 0 | 0 |
| onb-6-resume-nav | 9 | 8 | 1 (E2) | 0 | 0 |
| onb-7-arabic (new) | 2 | 0 | 2 (A1, A2) | 0 | 0 |
| onb-8-native-sim (new, `@native-sim`) | 12 | 8 | 4 (N2, N4-ios, N4-android, N6) | 0 | 0 |
| **Total** | **76** | **68** | **8** | **0** | |

Round 5 has no `test.fail` left (the earlier expected-fails are now pinned with `known-bug`), so every pass is a real pass.

## Failures

### onb-3 C9b: two real taps 150 ms apart on Add account save one account and stay on the accounts step. **Product defect ONB-06, now shown at human speed.** Still needs a device confirm.
```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: /Where does your money live?/ })
Expected: visible
Timeout: 30000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: /Where does your money live?/ }) with timeout 30000ms
  - waiting for getByRole('heading', { name: /Where does your money live?/ })

   at round4/onb-helpers.ts:51
  > 51 |   await expect(page.getByRole('heading', { name: typeof h === 'string' ? new RegExp(h) : h })).toBeVisible({ timeout: 30_000 })
        at expectStep (onb-helpers.ts:51:96)
        at onb-3-accounts.spec.ts:154:11
```
The test fails at `:154`, the step check right after the two `page.touchscreen.tap` calls 150 ms apart. The page snapshot shows "When does your money arrive?" with "Step 4 of 5", an empty amount and Continue disabled. The second tap went through the closing sheet to "I'll add balances later", the same landing as the `dblclick` in C9a. **Answer to the round's question: yes, a human-speed double tap (150 ms) triggers ONB-06**, not just Playwright's millisecond `dblclick`. Two caveats remain. The taps are synthetic CDP touch events on desktop Chromium, so a phone's touch handling and click delay are not proven. And the server row count after the taps (`:156`) was not reached. Severity goes up because this is no longer a dblclick-only artefact.

### onb-6 E2: with onboarding_v1 off, a new account is never sent to /start. **Intermittent (1 of 3). Not called a product defect.**
```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/flow/
Received string:  "https://dev.buddget.app/start"
Timeout: 30000ms

Call log:
  - Expect "toHaveURL" with timeout 30000ms
    63 × locator resolved to <html lang="en" dir="ltr" translate="no" data-locale="en" data-theme="light">…</html>
       - unexpected value "https://dev.buddget.app/start"

  141 |       await expect(page).not.toHaveURL(/\/start/)
  142 |       await page.goto('/start', { waitUntil: 'domcontentloaded' })
> 143 |       await expect(page).toHaveURL(/\/flow/, { timeout: 30_000 })
```
The first half held: the account was not sent to `/start`. After the direct `goto('/start')`, the page stayed on `/start` for 30 s with an empty `<main>`. `OnboardingRoute` rendered nothing (the journey was not open) but never redirected. It redirects only once `ready` is true (`OnboardingRoute.tsx:16-18`), and `ready` needs the flag answer and the first server sync (`useOnboardingState.ts`). So after the full document load, the flag (served through the harness's `forceFlags` route) or the first sync never settled within 30 s. **E2 passed in R2b and passed 2 of 2 on an isolated rerun here.** Most likely a slow sync on the shared project or a harness flag-route timing. A product race (a `/start` that stays blank when the sync is slow) is not ruled out: an empty screen with no redirect is what a user would see. Worth one more look if it repeats.

### onb-7 A1 (whole journey in Arabic) and A2 (Back chevron on the right). **Spec premise: Arabic is LTR by product design. Not a defect as the code is written.**
```
Error: expect(locator).toHaveAttribute(expected) failed

Locator:  locator('html')
Expected: "rtl"
Received: "ltr"
Timeout:  20000ms

Call log:
  - Expect "toHaveAttribute" locator('html') with timeout 20000ms
  - waiting for locator('html')
    43 × locator resolved to <html lang="ar" dir="ltr" translate="no" data-locale="ar" data-theme="light">…</html>
       - unexpected value "ltr"

  49 |   await page.getByRole('radio', { name: 'العربية' }).click()
  50 |   await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
> 51 |   await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
```
Both tests fail in the shared `toArabic` helper at `:51`, before any journey step. The language switch works (`lang="ar"`, `data-locale="ar"`). But the app sets `dir="ltr"` on purpose: `src/lib/i18n/index.tsx:42-43` ("Keep layout mirror-identical to English; Arabic is language + text alignment only") and `src/lib/i18n/dictionaries/ar.ts:15-16` (`dir: 'ltr'`). The spec expects an RTL layout, and A2 expects the Back chevron on the right and pointing right. Both contradict the documented design. The fix is in the spec (expected values: `dir="ltr"`, and Back placement as in English), which this job may not change. **So none of the Arabic journey was exercised**: Arabic copy, the Arabic name, ٣٠٠٠ / ٥٠٠٠ saved as numbers, reveal maths, the Studio opener in Arabic, Back with values kept. If the owner wants a mirrored Arabic layout, that is a product decision, not this run's finding.

### onb-8 N2: Android "Turn on" with SMS permission granted arms capture and shows Done. **Harness (a native build simulated on the web host). Native verification required.**
```
Error: token stored, then the native gate flipped

expect(received).toEqual(expected) // deep equality

Expected: ArrayContaining ["SmsCapacitorPlugin.saveToken", "SmsCapacitorPlugin.setEnabled"]
Received: ["SmsCapacitorPlugin.getStatus", "SmsCapacitorPlugin.getStatus", "SmsCapacitorPlugin.peekPendingQueue", "SmsCapacitorPlugin.getStatus", "SmsCapacitorPlugin.getStatus", "SmsCapacitorPlugin.peekPendingQueue", "SmsCapacitorPlugin.getStatus", "PushNotifications.checkPermissions", "SmsCapacitorPlugin.getStatus", "SmsCapacitorPlugin.checkPermission", …]

  69 |     const calls = await nativeCalls(page)
  70 |     expect(calls.some((c) => /SmsCapacitorPlugin\.(checkPermission|requestPermission)/.test(c)), calls.join(', ')).toBe(true)
> 71 |     expect(calls, 'token stored, then the native gate flipped').toEqual(expect.arrayContaining(['SmsCapacitorPlugin.saveToken', 'SmsCapacitorPlugin.setEnabled']))
```
The visible outcome passed: the card shows "Done" (snapshot) and the permission check ran (`:70`). The missing call is `saveToken`. `saveSmsToken` (`smsTracker.ts:312-318`) builds the API base with `apiUrl('')`. On a deployed web host `apiUrl` returns the relative path (`apiBase.ts`, `onDeployedWebHost()`), so the base is empty and `isAllowedSmsApiUrl` refuses it. The function then sets a native error and returns before calling the plugin. A real app has `NEXT_PUBLIC_API_BASE_URL` and is not on the web host, so this path is an artefact of faking native on dev.buddget.app. Playwright truncated the received list ("…"), so whether `setEnabled` was also there is not visible. The steps after `:71` were not reached: `smsTrackingEnabled` in the store, the `onboarding_permission` event, staying on the step. Fix for the harness (not made: it is neither a selector nor a wait): expect `saveToken` only when the base URL is allowed, or check `setEnabled` alone, and print the full list.

### onb-8 N4-ios and N4-android: ONB-04, the SMS card's "Not now" leaves the step and the push question is never answered. **Harness (the fake bridge reports push already granted). ONB-04 itself still holds.**
```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "PushNotifications.requestPermissions",
+ ]

   99 |       expect(r.push ?? null, 'today: push left unset').toBeNull()
  100 |       expect(r.pushLaterAt ?? null).toBeNull()
> 101 |       expect((await nativeCalls(page)).filter((c) => c.startsWith('PushNotifications.requestPermissions'))).toEqual([])
```
The ONB-04 behaviour is confirmed on both platforms: `:99` and `:100` passed, so after the SMS "Not now" the journey moved on with `push` and `pushLaterAt` unset. The extra `requestPermissions` comes from app boot, not from the step. The fake bridge answers `checkPermissions` with `granted` by default (`onb-helpers.ts:281, 297-299`, `push: o.push ?? 'granted'`). `NativeBootstrap.tsx` then gets `pushBootAction(...) === 'register'` (`pushPolicy.ts:29`: an OS grant means "register"), and `registerPushNotifications` calls `requestPermissions` (`pushNotifications.ts:71`). On a fresh install the OS answers `prompt`, not `granted`. Fix for the harness (not made): the fake's `checkPermissions` should answer `prompt` until a `requestPermissions` has been answered.

### onb-8 N6: Android push "Not now" records later with a time and asks nothing of the OS. **Harness (same cause as N4).**
```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 6

- Array []
+ Array [
+   "PushNotifications.checkPermissions",
+   "PushNotifications.checkPermissions",
+   "PushNotifications.requestPermissions",
+   "PushNotifications.register",
+ ]

  120 |     const r = await record(user.id, (x) => x.push === 'later')
  121 |     expect(Date.parse(r.pushLaterAt), 'pushLaterAt is a time').toBeGreaterThan(Date.now() - 10 * 60_000)
> 122 |     expect((await nativeCalls(page)).filter((c) => c.startsWith('PushNotifications.'))).toEqual([])
```
The product behaviour passed: `push: 'later'` and a fresh `pushLaterAt` (`:120-121`). `laterPush` in `StepAutomate.tsx` only patches the record and makes no native call. The four calls are the boot-time check-and-register described under N4, caused by the fake's default `granted`. The rest of the test (staying on the step, `:123`) was not reached.

## `known-bug` annotations (today's behaviour still holds?)

| Test | Annotation | Outcome | Still holds |
|---|---|---|---|
| B8 | ONB-02: Other never clears or sets profile.country (StepAbout.tsx:39), so a stale AE stays while the currency becomes EGP | passed | **Yes** |
| C2 | ONB-05: onboarding_step_skip is declared but never emitted; every skip path calls chrome.next, which reports step_complete (events.ts:6,24) | passed | **Yes** |
| C9a | ONB-06: the second click of a dblclick reaches "I'll add balances later" under the closing sheet (needs a device confirm) | passed (lands on Income, one bank row) | **Yes**; C9b extends it to a 150 ms tap pair |
| I5 | ONB-03: custom payday 32 clamps the saved day to 31 while the field keeps showing 32 (StepIncome.tsx:139-140) | passed | **Yes** |
| I6 | ONB-03: clearing the custom field does not reset day (StepIncome.tsx:140 needs >0), so the earlier 17 is saved with nothing highlighted | passed | **Yes** |
| H3 | ONB-01: finish(true) calls requestBudgetStudio() with no intent, so the studio always starts as mixed (useOnboarding.ts:53, StudioPage.tsx:78) | passed (`mixed`) | **Yes** |
| N4-ios, N4-android | ONB-04: the SMS card's Not now is chrome.next (StepAutomate.tsx:101): it leaves the step, the push card is never answered and the 30-day push suppression is not stored | failed at `:101` (harness, above) | **Yes**: the record assertions before `:101` passed on both platforms |

Other notes:
- **N8** (`UI-06`): passed. `registerPushNotifications` catches a plugin rejection, so the stuck-busy path is not reachable from the plugin.
- **N9** (`finding`): passed. The "Not confirmed yet" state offers no action to reopen the iOS guide.
- `Native verification required` is on all 12 onb-8 tests.
- `qa-ai` is on all 76 tests.

## C9b result

**A human-speed double tap triggers ONB-06.** Two `touchscreen.tap` 150 ms apart on the sheet's Add account left the journey on Income (step 4 of 5) instead of the accounts step with the account listed. This matches C9a (`dblclick`), which passed as pinned. Not yet proven on a real phone (synthetic CDP touch on desktop Chromium). The server row count after the taps was not reached.

## Synthetic users

- Ledger 87: smoke 9 (8 files plus one A1 rerun), full run 76, E2 reruns 2. All deleted.
- `--check-mine` was 0 after every file and at the end.
- This runner: max 1 at once. Project-wide `qa-e2e-*`: max 3, with parallel runners.

## Diff versus R2b

| | R2b (60 tests, onb-1…6) | R7a (76 tests, onb-1…8) |
|---|---|---|
| Passed / failed | 52 / 4 (+4 expected-fail) | 68 / 8 |
| onb-1…6 only | 52 passed, 4 failed, 4 expected-fail | **58 of 62 passed, 2 failed** (C9b, E2) |

- **Now passing:** H1 (the chip regex now allows `E£`; Build my budget → studio and the rest of H1 ran and passed), C8 (counts without the system Cash row; the headline conversion check passed), R6 (rewritten as the iOS edge swipe: step 2 → 1, then step 1 leaves like Skip).
- **Converted from `test.fail` to pinned `known-bug`, all passing on today's behaviour:** B8, C2, I5, I6.
- **C9 split:** C9a (dblclick) passes as pinned ONB-06; C9b (new, human-speed) fails, so ONB-06 is reproduced at human speed.
- **New in R7a, first run:** R8 (Skip on steps 2 and 3, resume) passed. onb-7: A1 and A2 failed on the RTL premise. onb-8: 8 of 12 passed (N1-ios, N1-android, N3, N5, N7, N8, N9, N10); 4 failed on harness causes.
- **New failure in an old test:** E2 (passed in R2b), intermittent; 2 of 2 passed on rerun.
- ONB-01, ONB-02, ONB-03, ONB-05, ONB-06 are unchanged on the same dev SHA `7e3fb65b`.

## Evidence

`runs/R7a-evidence/`: the 8 failure screenshots (C9b, E2, A1, A2, N2, N4-ios, N4-android, N6), named after the Playwright result folder.

## Not covered by this run

- The whole Arabic journey (A1/A2 stopped at the RTL check before step 1).
- N2 after `:71` (store flag, permission event, staying on the step). N6 `:123`.
- C9b server row count.
- Everything in onb-8 on a real OS (permission dialogs, real plugins, Shortcut): Native verification required.

## Proposed spec fixes (not made: these change expected values or fake-bridge behaviour, outside "selectors and waits")

1. onb-7 `toArabic`: expect `dir="ltr"` (the product design) and drop or invert A2's right-side chevron check, unless the owner wants RTL.
2. onb-helpers fake push: `checkPermissions` answers `prompt` until `requestPermissions` has been answered (fixes N4 ×2 and N6).
3. onb-8 N2: drop `saveToken` from the call check on the web host, or make the fake build report an allowed API base; print the full call list in the message.
