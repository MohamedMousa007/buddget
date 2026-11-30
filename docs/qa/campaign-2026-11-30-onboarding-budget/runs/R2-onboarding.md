# R2: onboarding browser specs (round4 `onb-*`) against dev.buddget.app

Run 2026-11-30 by a cloud `qa-runner` session. Specs from `claude/buddgy-qa-campaign-plan-833337` @ `2fdde4b`. No product code and no spec was edited.

## Verdict

| | |
|---|---|
| Stop rules triggered | **None.** No "email-capable auth endpoints were attempted", no "round4 runs only against", `--check-mine` = 0 after every file |
| Synthetic users created | **44** (ledger: onb-1 9, onb-2 6, onb-3 9, onb-4 12, onb-5 0, onb-6 8), all deleted; final `--check-mine`: `ledger 44, still on the server 0` |
| Synthetic users at once | ≤ 1 (workers 1, one user per test, deleted by the fixture at test end). Not sampled live; inferred from the setup |
| Budget AI | 0 calls, 0 real, in every test that started (`qa-ai` annotations) |
| Confirmed known defects | **4 of 4** expected-fail tests failed on the defect's own assertion: ONB-02 (B8), ONB-05 (C2), ONB-03 (I5, I6) |
| New likely product defect | **1**: C9, a double tap on the account sheet's Add taps through to "I'll add balances later" (see below) |
| Unexpected failures | 29, of which 28 are harness/selector problems (15 of them are onb-5, which never started) |

## Preflight

1. Grep gate `signupOtp|generateLink|signInWithOtp|resetPasswordForEmail` in `e2e/journeys/specs/round4`: **no output** (pass).
2. `git ls-remote origin refs/heads/dev`: `7e3fb65bdc14abfe1a395e75f2db74c7869d95c8`. `gh` works: GitHub deployments for that SHA are Production `8147958000` (2026-11-29 16:28Z) and Preview `8148011500` (16:32Z, state success, `buddget-kbkn3akmx-…vercel.app`). The two newer Preview deployments (`a1bae7fa`, `f80bdad8`) are other branches. Whether the `dev.buddget.app` alias points at the `7e3fb65b` Preview could not be read from GitHub (no Vercel API here), so: **SHA matches the dev HEAD deployment; the alias mapping is unverified.** The app bundle talks to `tzioppxwsljhlglyducm` (runner env).
3. `cleanup.ts --check-mine` before the run: `ledger 0, still on the server 0` (pass).

Command per file (as briefed, plus a JSON reporter for annotations and `--trace off`):
`QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 npx playwright test -c e2e/journeys/playwright.config.ts round4/onb-<n> --project=mobile --reporter=line,json --trace off`, then `cleanup.ts --mine`, `--check-mine`, a 30 s pause.

## Per file

| File | Passed | Failed | Expected-fail | Skipped | `--check-mine` after |
|---|---|---|---|---|---|
| onb-1-about | 7 | 1 | 1 | 0 | 0 |
| onb-2-goals | 3 | 3 | 0 | 0 | 0 |
| onb-3-accounts | 3 | 5 | 1 | 0 | 0 |
| onb-4-income | 6 | 4 | 2 | 0 | 0 |
| onb-5-budget-handoff | 0 | 15 | 0 | 0 | 0 |
| onb-6-resume-nav | 7 | 1 | 0 | 0 | 0 |
| **Total (59)** | **26** | **29** | **4** | **0** | |

(Playwright's line reporter counts expected-fails as "passed": its onb-1 line read "8 passed, 1 failed".)

## Failures

Root causes, so the spec author can fix by pattern:

- **H-A (upper case):** the reveal labels render with CSS `text-transform: uppercase`, and `innerText` returns the upper-cased text ("IN 1 ACCOUNT", "BALANCE 0"). Use `/In 1 account/i`-style case-insensitive matches.
- **H-B (debounced persist):** the finance store persists through `createDebouncedJsonStorage` (`src/lib/store/useFinanceStore.ts:16`), so one `localState` read right after a click sees the previous value. A `localWait` whose predicate is "a value exists" has the same race once a value exists. Poll for the *expected* value (`localWait(page, s => s.profile.name === 'user')`) or assert on the server row.
- **H-C:** `toStep(page, id, 'goals', { goals })` returns at the goals step **before** applying `goals` (`onb-helpers.ts:204`).

### onb-1

**B3 'user' and 'local' typed by hand are accepted; the prefill blanks them when stored.** Harness (H-B).
```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "user"
Received: ""

  37 |     await cont(page).click()
  38 |     await expectStep(page, 'goals')
> 39 |     expect((await localState(page)).profile.name).toBe('user')
     |                                                   ^
  40 |     // Back to step 1: the stored 'user' is a default name, so the field starts empty again.
  41 |     await backBtn(page).click()
  42 |     await expectStep(page, 'about')
    at onb-1-about.spec.ts:39:51
```
Reason: a single, immediate localStorage read after Continue. `updateProfile` is a plain merge (`useFinanceStore.ts:2273`), and B4/B5, which assert on the server row, pass. Fix: `await localWait(page, s => s.profile?.name === 'user' && s)` or `serverProfile(user.id, p => p.name === 'user')`.

### onb-2

**G3 a third pick replaces the oldest: see, runout, save keeps runout and save.** Harness (H-B).
```
Error: expect(received).toEqual(expected) // deep equality

Expected: ["runout", "save"]
Received: undefined

  37 |     await expectStep(page, 'accounts')
  38 |     const rec = await onbRecord(page)
> 39 |     expect(rec.goals).toEqual(['runout', 'save'])
     |                       ^
  40 |     const p = await serverProfile(user.id, ...)
  41 |     expect(p.financial_profile.priorities).toEqual(['safety', 'goals'])
    at onb-2-goals.spec.ts:39:23
```
Reason: `onbRecord` (`onb-helpers.ts:54`) resolves as soon as the onboarding record exists (from step 1), before the debounced write with `goals` (an optional field in `OnboardingRecord`, `types.ts:529`). The UI's pressed-state check right before it passed with `['runout','save']`, and G6 shows goals reach the server. Fix: `localWait(page, s => s.profile?.financialProfile?.onboarding?.goals?.length === 2 && s.profile.financialProfile.onboarding)`.

**G4 unselecting back to zero persists empty goals and empty priorities.** Harness (H-C).
```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: /What brings you here/ })
Expected: visible
Timeout: 30000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: /What brings you here/ }) with timeout 30000ms
  - waiting for getByRole('heading', { name: /What brings you here/ })

   at round4/onb-helpers.ts:50
```
Reason: `toStep(..., 'goals', { goals: ['debt','save'] })` stops on the goals step without picking, so the following `backBtn` goes to About and `expectStep('goals')` times out. Fix: `toStep(page, user.id, 'accounts', { goals: ['debt', 'save'] })`, then Back.

**G5 goals restored after Continue; an unsaved pick is dropped when going Back without Continue.** Harness (H-C), the same error and fix as G4 (`toStep(..., 'accounts', { goals: ['see'] })`).

### onb-3

**C3 cash only: reveal shows the balance, "In 1 account", one cash row on the server.** Harness (H-A).
```
Error: expect(received).toContain(expected) // indexOf

Expected substring: "In 1 account"
Received string:    "Skip IN 1 ACCOUNT Starting point 1,000 EGP BANK ACCOUNT 0 WALLET 0 CASH 1 That's your starting point, Qa. ..."

  37 |     const r = await accountsReveal(page)
  38 |     expect(r.total).toBe(1000)
> 39 |     expect(r.text).toContain('In 1 account')
     |                    ^
  40 |     const m = await serverMethods(user.id, ...)
    at onb-3-accounts.spec.ts:39:20
```
Reason: the content is right (total 1,000, "1 account", Cash 1); only the case differs. Fix: `expect(r.text).toMatch(/In 1 account/i)`.

**C4 bank and wallet: each lands as its own type; the list names the provider; Back from reveal returns to the form.** Harness (H-A). Received `"Skip ACROSS 2 ACCOUNTS Starting point 2,300 EGP BANK ACCOUNT 1 WALLET 1 CASH 0 ..."`, expected `"Across 2 accounts"` (`onb-3-accounts.spec.ts:51`). The rest of the test did not run.

**C7 three kinds together: "Across 3 accounts" and one of each in the cells.** Harness (H-A). Received `"Skip ACROSS 3 ACCOUNTS Starting point 1,150 EGP BANK ACCOUNT 1 WALLET 1 CASH 1 ..."` (`:97`). The later `/Bank account\s*1/` checks need `/i` too.

**C8 mixed currency: a USD account is converted into the EGP headline, not summed raw.** Harness/selector (marked UNVERIFIED in `README-onb.md`).
```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for getByRole('radio', { name: /^USD\b/ }).or(getByRole('button', { name: /^USD\b/ })).first()

   at round4/onb-helpers.ts:138

  136 |       await d.getByRole('button', { name: /currency|^[A-Z]{3}$/i }).first().click()
  137 |       const cur = new RegExp(`^${a.currency}\\b`)
> 138 |       await page.getByRole('radio', { name: cur }).or(page.getByRole('button', { name: cur })).first().click()
      |                                                                                                        ^
  139 |     }
  140 |   }
    at addAcct (onb-helpers.ts:138:104)
```
Reason: no USD option with that accessible name opened from the account sheet's currency control. The right selector needs a look at the account sheet's currency picker (the screenshot is in evidence); it was not determined here. The product's conversion path exists (`StepAccounts.tsx:41-42`, `tryConvertCurrency`), so the behaviour is untested, not failed.

**C9 double-tapping Add account saves one account, not two.** **Likely product defect** (tap-through), with medium confidence.
```
Error: expect(locator).toContainText(expected) failed

Locator: locator('main')
Expected substring: "QNB Alahli"
Received string:    "SkipWhen does your money arrive?Your salary or main income. I'll count the days to payday for you.Take-home pay each monthE£Which day does it land?1152528Is it the same every month?SteadyIt variesIf it varies, ..."
Timeout: 20000ms

Call log:
  - Expect "toContainText" locator('main') with timeout 20000ms
  - waiting for locator('main')
    43 × locator resolved to <main tabindex="-1" id="main-content" ...>…</main>

  117 |     await toStep(page, user.id, 'accounts')
```
Reason: after `dblclick()` on the sheet's Add button, the journey left the Accounts step for **Income with no reveal** (screenshot). The only path from Accounts to Income with no reveal is the ghost button "I'll add balances later" (`StepAccounts.tsx:73`, `onClick={chrome.next}`), which sits low on the page under the sheet's footer. So the first tap saves and closes the sheet, and the second lands on "later": a user who double-taps skips the balance reveal. Whether the account itself was saved was not reached. Caveat: Playwright fires both clicks within milliseconds at one point (`hasTouch`, not a real touch device), so confirm by hand on a phone before filing. Severity if real: low-medium (data is likely kept; the reveal and the step event are wrong).

### onb-4

**I1 amount validation: 0, blank and exponent are rejected; .5 and Arabic digits are accepted; no accounts gives no per-day figure.** Harness (H-A).
```
Error: expect(received).toMatch(expected)

Expected pattern: /Balance\s*0/
Received string:  "Skip YOU CAN SPEND ABOUT 25 days to payday 0 EGP BALANCE 0 PAYDAY Dec 25 INCOME 5,000 There it is, Qa: ..."

  35 |     const rev = await incomeReveal(page)
  36 |     expect(rev.perDay, 'no accounts: plain balance, no per-day figure').toBeNull()
> 37 |     expect(rev.text).toMatch(/Balance\s*0/)
     |                      ^
  38 |     const rows = await serverIncome(user.id, (r) => r.length === 1)
  39 |     expect(Number(rows[0].amount)).toBe(5000)
  40 |   })
    at onb-4-income.spec.ts:37:22
```
The validation part of the test (before line 35) passed. Fix: `/Balance\s*0/i`.

**I2 amount shapes: decimal, 12 digits, 13 digits (truncated) and a typed minus (dropped) persist as shown.** Harness (H-B).
```
Error: typed 999999999999

expect(received).toBe(expected) // Object.is equality

Expected: 999999999999
Received: 2500.5

  47 |       await saveAndBack(page)
  48 |       const src = await sources(page)
> 49 |       expect(Number(src[0].amount), `typed ${typed}`).toBe(saved)
     |                                                       ^
  50 |     }
    at onb-4-income.spec.ts:49:55
```
Reason: `sources` (`onb-4-income.spec.ts:11`) waits only for "a source exists". The first loop (2500.5) passed, and the second read the previous value before the debounced write. Fix: wait for `Number(src[0].amount) === saved` inside the `localWait` predicate, or read `serverIncome` with that predicate.

**I3 payday chips 1/15/25/28 and custom 29/30/31 save the day and paydayDays as chosen, on one source.** Harness (H-B), the same race: `chip 15` expected `[15,[15]]` and received `[1,[1]]`, the previous chip's value. Chip 1 passed.

**I7 reveal maths: days to payday and per-day number follow the rule (balance 3,000, payday chip).** Harness (H-A). The per-day maths assertions right before passed (`1 day to payday`, `3,000 EGP a day`). Only `/Balance\s*3,000/` failed on "BALANCE 3,000" (`:119`); `/Income\s*5,000/` at `:120` needs `/i` too.

### onb-5 (all 15: H1-H5, M1-M9, M11)

Harness, at setup. No synthetic user was created (the ledger did not move).
```
Error: use() was not called in fixture "ai"
```
Reason: `onb-5-budget-handoff.spec.ts:10` sets `test.use({ ai: (op) => ... })`. Playwright treats a function given to `test.use` as a **fixture body** `(deps, use) => ...` and not as the option's value, so `use()` is never called. Fix: `test.use({ ai: [(op) => (...), { option: true }] })` (the tuple form passes the function as the value), or `ai: async ({}, use) => use((op) => ...)`. ONB-01 (H3) is therefore **not confirmed or refuted in this run**. Per `README-onb.md`, run H4 first once fixed.

### onb-6

**R6 the browser back gesture on step 1 abandons the journey like Skip.** Harness (setup), product behaviour **unverified**.
```
Error: page.evaluate: SecurityError: Failed to read the 'localStorage' property from 'Window': Access is denied for this document.
    at UtilityScript.evaluate (<anonymous>:372:16)
    at UtilityScript.<anonymous> (<anonymous>:1:44)
    at UtilityScript.evaluate (<anonymous>:372:16)
    at UtilityScript.<anonymous> (<anonymous>:1:44)
    at localState (e2e/journeys/lib/fixtures.ts:84:15)
    at _test.expect.poll.timeout.timeout (e2e/journeys/lib/fixtures.ts:123:51)
    at localWait (e2e/journeys/lib/fixtures.ts:123:3)
    at onb-6-resume-nav.spec.ts:84:15
```
Reason: in a fresh context `/start` is the first in-app history entry, so `page.goBack()` leaves the app (to `about:blank` or the pre-sign-in page), where localStorage is denied. Fix: navigate to an app page first (for example `/flow`, which redirects or loads, then `/start`), so Back has an in-app entry, and assert on `serverProfile(... onboarding.skippedAt)` instead of localStorage.

## Annotations

`known-bug`: none emitted (these specs use `test.fail`, annotation type `fail`). The `fail` annotations, all four of which failed on the defect assertion itself:

| Test | Annotation | Failed at |
|---|---|---|
| B8 | ONB-02: Other never clears or sets profile.country (StepAbout.tsx:39), so a stale AE stays while the currency becomes EGP | `:122` country still `AE` with base_currency `EGP` |
| C2 | ONB-05: onboarding_step_skip is declared but never emitted; every skip path calls chrome.next, which reports step_complete (events.ts:6,24) | `:29` events were only `step_complete`/`step_view` |
| I5 | ONB-03: custom payday 32 clamps the saved day to 31 while the field keeps showing 32 (StepIncome.tsx:139-140) | `:95` saved 31, shown 32 |
| I6 | ONB-03: clearing the custom field does not reset day (StepIncome.tsx:140 needs >0), so the earlier 17 is saved with nothing highlighted | `:106` saved 17 |

`qa-ai`: `calls 0, real 0` on all 44 tests that started (onb-1, 2, 3, 4, 6). onb-5 emitted none (setup failed before the guard ran).

## Evidence

`runs/R2-evidence/`: the 14 failure screenshots (one per unexpected failure outside onb-5, which made none), named after the Playwright result folder.

## Not covered by this run

- onb-5 entirely (budget handoff, ONB-01, matrix rows M1-M11): rerun after the `ai` option fix.
- C8 currency conversion, R6 browser back, and the parts of C4, C7, I2, I3, I7, G3-G5 after their first failing assertion.
