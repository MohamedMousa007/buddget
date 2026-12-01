# R2b: onboarding browser specs (round4 `onb-*`) re-run against dev.buddget.app

Run 2026-11-30, 09:56–10:11 UTC, by a cloud `qa-runner` session. Specs from `claude/buddgy-qa-campaign-plan-833337` @ `9f43ad7` (after the R2 harness fixes). No product code and no spec was edited.

## Verdict

| | |
|---|---|
| Stop rules triggered | **None.** No guard hit on an email endpoint, `--check-mine` = 0 after every file, never more than 2 synthetic users at once |
| Synthetic users created | **60** (ledger: onb-5 15, onb-1 9, onb-2 6, onb-3 9, onb-4 13, onb-6 8), all deleted; final `--check-mine`: `ledger 60, still on the server 0` |
| Synthetic users at once | Sampled every 20 s for the whole run (44 samples, counts only): this checkout's users **max 1**; all `qa-e2e-*` users **max 2** (1 = the pre-existing baseline user that is not this campaign's). A 20 s sampler can miss a sub-20 s peak, but with workers 1 and one user per test the ceiling is 1 |
| Budget AI | 0 real calls. H3 and H4 made 1 call each, served by the stub (`calls 1, real 0`); every other test `calls 0, real 0` |
| Confirmed known defects | **ONB-01** confirmed (H3 asserts today's "mixed" intent and passed). The 4 expected-fail tests failed on the defect's own assertion again: ONB-02 (B8), ONB-05 (C2), ONB-03 (I5, I6) |
| ONB-06 (C9 double tap) | **Reproduced a second time**, same tap-through to Income. Still needs a device confirm |
| Unexpected failures | **4** (R2: 29). H1 harness; C8 undetermined (leaning harness); C9 = ONB-06; R6 harness premise (the web has no browser-back hook) |

## Preflight

1. Grep gate `signupOtp|generateLink|signInWithOtp|resetPasswordForEmail` in `e2e/journeys/specs/round4`: **no output** (pass).
2. `git ls-remote origin refs/heads/dev`: `7e3fb65bdc14abfe1a395e75f2db74c7869d95c8`, the same as R2. The runner env talks to `tzioppxwsljhlglyducm`.
3. `cleanup.ts --check-mine` before the run: `ledger 0, still on the server 0` (pass).

Order as briefed: onb-5 `-g H4`, onb-5 `-g H3`, onb-5 rest (`--grep-invert 'H3|H4'`), then onb-1, 2, 3, 4, 6. Command per file:
`QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 npx playwright test -c e2e/journeys/playwright.config.ts round4/onb-<n> --project=mobile --reporter=line,json --trace off`, then `cleanup.ts --mine`, `--check-mine`, a 30 s pause.

## Per file

| File | Passed | Failed | Expected-fail | Skipped | `--check-mine` after |
|---|---|---|---|---|---|
| onb-5-budget-handoff (H4, H3, rest) | 14 | 1 | 0 | 0 | 0, 0, 0 |
| onb-1-about | 8 | 0 | 1 | 0 | 0 |
| onb-2-goals | 6 | 0 | 0 | 0 | 0 |
| onb-3-accounts | 6 | 2 | 1 | 0 | 0 |
| onb-4-income | 11 | 0 | 2 | 0 | 0 |
| onb-6-resume-nav | 7 | 1 | 0 | 0 | 0 |
| **Total (60)** | **52** | **4** | **4** | **0** | |

(60 = R2's 59 plus the new I13. Playwright's line reporter counts expected-fails as passed.)

## Failures

### onb-5

**H1 Build my budget opens the studio, marks the journey done and sums up what was entered.** **Harness.**
```
Error: expect(locator).toContainText(expected) failed

Locator: locator('main')
Expected pattern: /Income\s*5,000/
Received string:  "SkipWant me to build your budget now?It takes about two minutes. I already know a lot from what you told me, so I'll only ask a few things.I'll start fromIncome E£ 5,0001 accountSave for somethingA sample of what your plan will look likeYou review everything before it starts. Nothing changes until you say so.Build my budgetMaybe later"
Timeout: 20000ms

Call log:
  - Expect "toContainText" locator('main') with timeout 20000ms
  - waiting for locator('main')
    44 × locator resolved to <main tabindex="-1" id="main-content" ...>…</main>
       - unexpected value "SkipWant me to build your budget now?..."

  30 |     const events = watchEvents(page)
```
Reason: the summary chip is right ("Income E£ 5,000", "1 account", "Save for something"); the regex does not allow the currency symbol between the label and the amount. Fix: `/Income\s*(E£\s*)?5,000/`. The rest of H1 (Build my budget → `/budget-setup`, `doneAt`, `onboarding_completed` with `budget:true`) was not reached, so it is untested in this run. H2 shows the "Maybe later" exit works.

### onb-3

**C8 mixed currency: a USD account is converted into the EGP headline, not summed raw.** **Undetermined, leaning harness.**
```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 0
+ Received  + 1

  Array [
    "EGP",
+   "EGP",
    "USD",
  ]

  108 |     await addAcct(page, { kind: 'bank', provider: 'first', balance: 100, currency: 'USD' })
  109 |     const m = await serverMethods(user.id, (x) => x.some((y) => y.currency === 'USD'))
> 110 |     expect(m.map((y) => y.currency).sort()).toEqual(['EGP', 'USD'])
      |                                             ^
```
Reason: the R2 selector problem is fixed (the currency sheet opened and USD was picked; the screen lists exactly two accounts, "QNB Alahli E£ 1,000" and "NBE $100"). But the server has **three** top-level, not-deleted `payment_methods` rows: two EGP and one USD. The assertion prints only currencies, so the extra EGP row's name and type are not known. Two readings: (a) harness: the account carries a default EGP method the spec does not expect (C3/C4/C7 pass because they filter by type and never count all rows); (b) product: the second account was first written as EGP and then a USD row was added instead of updating it, leaving an orphan EGP row the list does not show. The UI showing 2 accounts against 3 rows makes (a) more likely but does not rule out (b). Next step: print `JSON.stringify(m)` in the assertion message (names and types) and rerun C8 alone. The headline conversion check after line 110 was not reached.

**C9 double-tapping Add account saves one account, not two.** **Product defect ONB-06 (reproduced again), needs a device confirm.**
```
Error: expect(locator).toContainText(expected) failed

Locator: locator('main')
Expected substring: "QNB Alahli"
Received string:    "SkipWhen does your money arrive?Your salary or main income. I'll count the days to payday for you.Take-home pay each monthE£Which day does it land?1152528Is it the same every month?SteadyIt variesIf it varies, I'll plan on a quieter month, so good months are a bonus.This becomes your first payday on the calendar. Nothing is shared with anyone.ContinueI don't have regular income"
Timeout: 20000ms

Call log:
  - Expect "toContainText" locator('main') with timeout 20000ms
  - waiting for locator('main')
    43 × locator resolved to <main tabindex="-1" id="main-content" ...>…</main>
       - unexpected value "SkipWhen does your money arrive?..."

  118 |     await toStep(page, user.id, 'accounts')
```
Reason: identical to R2. After `dblclick()` on the sheet's Add, the journey is on Income with no balance reveal, so the second tap went through to "I'll add balances later". The spec now carries a `known-bug` ONB-06 annotation but is not `test.fail`, so it still counts as a failure. Same caveat as R2: Playwright's two clicks arrive within milliseconds with `hasTouch`; confirm on a phone before filing.

### onb-6

**R6 the browser back gesture on step 1 abandons the journey like Skip.** **Harness (the spec's premise); the native path is Native verification required.**
```
Error: server profiles select=name,country,base_currency,financial_profile

server profiles select=name,country,base_currency,financial_profile

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 30000ms exceeded while waiting on the predicate

   at ../lib/server.ts:13

  11 |       return ok(last)
```
Reason: the R2 setup error is fixed (no more localStorage `SecurityError`). After `page.goBack()` the page is still on `/start` step 1 (screenshot), and `skippedAt` is never written. In the code, the journey's back handler is a `registerBackGuard` (`OnboardingJourney.tsx:53-60`), and `runBackGuards` is called only from the Android hardware back listener (`AppShell.tsx:256-267`, `isAndroid()` only) and `EdgeSwipeBack.tsx:54`. Nothing listens to the browser's `popstate`, so a desktop/mobile-web browser Back never runs the guard; the spec comment's "on the web this relies on the same history hook" does not match the code. Also, `/flow` redirects a not-onboarded user to `/start`, so the extra history entry is itself `/start` and Back stays there. Not a defect by the spec's own design note; whether web browser Back *should* abandon the journey is a product question. The Android back path needs a device (or a test that drives the edge swipe).

## Annotations

`known-bug`:

| Test | Annotation | Outcome |
|---|---|---|
| H3 | ONB-01: finish(true) calls requestBudgetStudio() with no intent, so the studio always starts as mixed (useOnboarding.ts:53, StudioPage.tsx:78) | passed (asserts the current, buggy "mixed" intent): **ONB-01 confirmed** |
| C9 | ONB-06 (needs device confirm): double tap on Add account taps through to "I'll add balances later" | failed at `:119` (landed on Income): reproduced |

`fail` (all four failed on the defect assertion, as in R2):

| Test | Annotation |
|---|---|
| B8 | ONB-02: Other never clears or sets profile.country (StepAbout.tsx:39), so a stale AE stays while the currency becomes EGP |
| C2 | ONB-05: onboarding_step_skip is declared but never emitted; every skip path calls chrome.next, which reports step_complete (events.ts:6,24) |
| I5 | ONB-03: custom payday 32 clamps the saved day to 31 while the field keeps showing 32 (StepIncome.tsx:139-140) |
| I6 | ONB-03: clearing the custom field does not reset day (StepIncome.tsx:140 needs >0), so the earlier 17 is saved with nothing highlighted |

`qa-ai`: present on all 60 tests. H3 and H4 `calls 1, real 0`; the other 58 `calls 0, real 0`.

## Diff versus R2

- **Now passing (25):** B3 (H-B), G3 (H-B), G4 and G5 (H-C), C3, C4, C7 (H-A), I1, I7 (H-A), I2, I3 (H-B), and 14 of the 15 onb-5 tests that never started in R2 (H2, H3, H4, H5, M1-M9, M11) after the `ai` option fix. Plus the new I13 (Back from the budget step keeps the amount), first run, passed.
- **Still failing, new failure point:** C8 (selector fixed; now fails on an unexpected third `payment_methods` row), R6 (setup fixed; now fails because web Back does not run the guard).
- **Still failing, same point:** C9 (ONB-06).
- **New failure:** H1 (first run; currency symbol in the summary chip).
- **Matrix rows M1-M11:** all ten pass (M10 is not in the spec).

## Evidence

`runs/R2b-evidence/`: the 4 failure screenshots (H1, C8, C9, R6), named after the Playwright result folder.

## Not covered by this run

- H1 after the summary chip (Build my budget → studio, `doneAt`, completed event with `budget:true`).
- C8 headline conversion, and the identity of the extra EGP row.
- C9 server row count after the double tap.
- R6 on Android hardware back / edge swipe (Native verification required).
