# W1 discovery: onboarding journey (from code, HEAD 7e3fb65b)

Read-only. Nothing was run. Paths are relative to `src/` unless noted. Verdict labels: **confirmed-by-code**, **refuted-by-code**, **needs-runtime**; "hypothesis" marks anything not provable from code.

Short names: `FO/` = `components/features/onboarding/`, `LO/` = `lib/onboarding/`.

## 0. Wiring in one paragraph

`AppShell.tsx:368` mounts `OnboardingGate` (`FO/OnboardingGate.tsx:13`). When `useOnboardingState` says `new` or `resume` and `ready`, it `navigate('/start', {replace:true})` once per user id per session (module `Set`, :10). `/start` = `app/(app)/start/page.tsx:7` -> `OnboardingRoute` -> `OnboardingJourney`. Progress is one record at `profile.financialProfile.onboarding` (`OnboardingRecord`, `lib/store/types.ts:524`): `{v:1, step, startedAt, goals?, incomeSourceId?, push?, pushLaterAt?, doneAt?, skippedAt?}`. It syncs with the profile. `/start` is a shell route with its own header (`lib/navigation/ownsHeader.ts:6`, `shellRoutes.ts:27`). No `data-testid` exists anywhere in the onboarding components.

## 1. Steps per platform

`STEPS = about, goals, accounts, income, automate, budget` (`LO/steps.ts:4`). `visibleSteps(native)` drops `automate` on the web (:8). `native` = `isNative()` (`OnboardingJourney.tsx:29`), so web = 5 steps, iOS/Android = 6. Progress bar = `total` segments, `role="img" aria-label="Step n of m"` (`FO/JourneyFrame.tsx:36`).

Common chrome (`JourneyFrame.tsx`): Back icon button (`aria-label` "Back", only when index>0, :29), Skip text button (:44) which is `chrome.onSkip = leave` (`OnboardingJourney.tsx:64`), footer actions. Leave = set `skippedAt`, track `onboarding_skipped`, `navigate('/flow',{replace:true})` (`useOnboarding.ts:38-42`). **No confirm dialog**: `leaveTitle/leaveBody/leaveStay/leaveGo` exist in `lib/i18n/onboardingCopy.ts:126-129` and have no consumer (grep). Hardware back (Android) via `registerBackGuard` (`OnboardingJourney.tsx:53-61`): index>0 -> `goBack`, index 0 -> `leave()` (i.e. back on step 1 abandons the whole journey, same as Skip).

`next()` (`:45-49`): fires `onboarding_step_complete{step}` then `goTo(STEPS.indexOf(next visible))`. `goTo` writes `record.step` (clamped 0..5) (`useOnboarding.ts:33`). `begin()` writes the record on first mount if absent and fires `onboarding_started` (:26-31).

| # | Step | Platform | Inputs | Validation | Persisted on Continue | Alternate exits |
|---|---|---|---|---|---|---|
| 1 | about `StepAbout.tsx` | all | name (`Input`, label "Your name", maxLength 40, :62); country chip EG/AE/SA/Other (:68); if Other: currency chip USD/EUR/GBP/EGP/AED/SAR (`OTHER_CURRENCIES`, steps.ts:17); language SegmentedControl ar/en (:87) | `canGo = name.trim().length>0` (:36). Prefill blanked when stored name lower-cased is `''`, `user`, `local` (:18,31). The word "user"/"local" typed by hand is accepted | `save` (:38-42): `profile.name = trim`; `profile.country = EG/AE/SA` **only if country != OTHER** (:39); `settings.baseCurrency = currency` (:40). **Language is written immediately on toggle** (:90), not on Continue | Skip, Back absent (index 0) |
| 2 | goals `StepGoals.tsx` | all | 5 toggle cards (aria-pressed): see, runout, save, debt, budget (:17-23). `toggleGoal` keeps max 2, third replaces oldest (`steps.ts:35-38`) | none: Continue always enabled, 0 goals allowed (:43) | `record.goals` (`setGoals`, :33) and `profile.financialProfile.priorities = prioritiesFor(goals)` (:35): save->goals, debt->debt, runout->safety, see/budget->[] (`steps.ts:22-28`) | Skip, Back |
| 3 | accounts `StepAccounts.tsx` | all | chips Cash / Bank account / Wallet open `AddAccountSheet key=kind initialKind` (:84-86,108). Sheet: Type radiogroup bank/wallet/cash, provider picker, identifier none/last4/label, currency, "Balance today" `AmountField` (`AddAccountSheet.tsx`) | Continue disabled while `rows.length===0` (:70); rows = open, parentless, set-up accounts, so the untracked system Cash is not counted (`useAccounts.ts:96`, `kinds.ts:48`). Sheet: `canSave = hasBalance && digitsOk && (isCash || provider.trim()!=='')` (:63-65); balance accepts `0`; minus sign is stripped by `analyse()` (`lib/ui/amountParse.ts:42`) and `AmountField` here passes no negative mode, so a negative opening balance cannot be typed | accounts are written by the sheet (`addPaymentMethod` + `setOpeningBalance`, or `ensureCashAccount`+`setOpeningBalance`, `actions.ts:11,31`). Continue -> reveal screen (local `useState`, :35) -> Continue -> `next()` | "I'll add balances later" -> `chrome.next` (:73) with no reveal; Back from reveal -> form (:47) |
| 4 | income `StepIncome.tsx` | all | amount `AmountField` "Take-home pay each month" (currency = base); day chips 1/15/25/28 (`QUICK_DAYS`, :23) + free "Other" digits input (maxLength 2, :129-142); Steady/It varies SegmentedControl (:148) | `valid = finite && value>0` (:43). Custom: `sanitizeAmount(...,'integer')`, `>0` -> `clampDay` 1..31 (:26,137-141); 0/empty leaves previous `day` | `save` (:45-60): `existing` (looked up by `record.incomeSourceId`) updated, else `addIncomeSource({name:'Salary', amount, currency:base, monthly, dayOfMonth:day, paydayDays:[day], sourceType:'salary'})` and `record.incomeSourceId = last source id` (:51-55); `financialProfile.incomeStability = varies?'variable':'fixed'` (:58). Then reveal (:59). Reveal Continue -> `next()` | "I don't have regular income" -> `settings.noIncomeDeclared=true` + `next()` (:62-65). `addIncomeSource` resets `noIncomeDeclared=false` (`useFinanceStore.ts:395`) |
| 5 | automate `StepAutomate.tsx` | **native only** | SMS card (Turn on / Not now), push card (Allow reminders / Not now), footer Continue | none; Continue always enabled (:66) | SMS: Android `sms.toggle(true)` after `SmsBrandIntro` CTA (:129); iOS `SmsSetupGuide` -> `sms.completeIosSetup` (:139). Push: `registerPushNotifications` -> `record.push='allowed'` or `'later'+pushLaterAt` (:49-58); card Not now -> `record.push='later'` (:60) | see section 2/5(e) |
| 6 | budget `StepBudget.tsx` | all | "Build my budget" / "Maybe later" | none | `finish(openBudget)` (`useOnboarding.ts:50-55`): `doneAt=now`, `skippedAt=undefined`, `onboarding_completed{budget}`; if true `requestBudgetStudio()` then `navigate('/budget-setup',{replace})`, else `/flow` | Skip here = leave (not done) |

Transitions: forward = `next()`; back = `goBack()` (`goTo(index-1)`), reveal screens override `onBack` to close the local reveal only (`StepAccounts.tsx:47`, `StepIncome.tsx:73`). **Hardware back is not reveal-aware**: the guard registered by the Journey (`OnboardingJourney.tsx:53`) always calls `goBack()` (previous step), while the on-screen Back closes the reveal. Android back on a reveal therefore skips one level (needs-runtime, but the code path is unambiguous).

## 2. Eligibility, resume, skip, done

`useOnboardingState` (`FO/useOnboardingState.ts:14`): `flagOn = useFeatureFlag('onboarding_v1', !!user)` (fetches `/api/flags?platform=`, cached module-wide, failure reads as off, `lib/flags/useFeatureFlag.ts:10-36`). `profileLoaded = serverSyncedFor===user.id && dataReady && profile.id===user.id` (:18-21). `ready = user && flagOn!==null && profileLoaded` (:26).

`onboardingState` (`LO/eligibility.ts:30-37`), in order:
1. `record.doneAt || record.skippedAt` -> `hidden`.
2. `flagOn !== true || !profileLoaded` -> `hidden`.
3. `record` exists -> `resume` (bypasses the created-at and held-data checks).
4. `Date.parse(accountCreatedAt) >= 2026-11-29T00:00Z` else `hidden` (:23).
5. any of openAccounts/incomeSources/incomeEvents/expenses/plans/others (debts+goals+subs+savings+recurring+holdings, `held.ts`) >0 -> `hidden`, else `new`.

Gate (`OnboardingGate.tsx:18-23`): redirect once per user id per page session when state != hidden and ready. A module-level `Set` means: skip/finish/sign-out-sign-in of a different user is handled, but a hard reload re-offers if still eligible (e.g. record exists, not done, not skipped).

Route (`OnboardingRoute.tsx:14`): `open = state!=='hidden' || (record && !record.doneAt)`. So after Skip the journey is still reachable at `/start` (deep link or the Flow card), while the automatic offer is off. When `ready && !open` it redirects to `/flow`. **`open` ignores `ready`**: a cached local record opens the journey before the first pull; `begin()` (Journey :31) can then write a fresh record that the pull overwrites. This matches the comment in `e2e/journeys/specs/a-onboarding.spec.ts:57` ("went back to step 1 right after the first pull") (hypothesis, needs-runtime).

Resume: `STEPS[min(record.step,5)]`; if that step is not visible on this platform it moves to the next visible one with a higher index, else the last (`OnboardingJourney.tsx:34-35`): record at `automate` on web resumes at `budget`; record `step` 5 on native resumes at budget. Reveal screens, name draft, goals draft, income draft are local `useState`, not in the record (income is re-hydrated from `incomeSourceId`, goals from `record.goals`). Flow card (`FlowSetupState.tsx:51,138`): `journeyOpen = record && !doneAt`; Continue setup -> `resume()` clears `skippedAt` (`useOnboarding.ts:45-48`) and `navigate('/start')`. The Flow card's checklist (`hooks/useSetupProgress.ts`) is separate from the journey record: accounts = any set-up account, payday = any recurring income source, budget = a live plan with amounts, sms = `useSmsArmed()` (armed, **not** verified), expense = any expense/income event.

Push policy (`LO/pushPolicy.ts`): journey open -> boot never prompts (`deferPushPrompt` true); `push==='later'` suppresses the pre-prompt for 30 days; OS-granted -> silent register; OS-denied -> skip. Boot computes `journeyOpen` itself (`lib/native/NativeBootstrap.tsx:70-77`); a skipped journey is `hidden`, so the pre-prompt is allowed again after Skip.

Funnel events (`LO/events.ts`): started, step_view, step_complete, step_skip, completed, skipped, permission. **`onboarding_step_skip` is never emitted** (only declared at `events.ts:6,24`; grep over `src`). "I'll add balances later", "I don't have regular income" and SMS "Not now" all call `chrome.next`, which emits `step_complete`, so skips are indistinguishable from completions in the funnel (confirmed-by-code).

## 3. Domain sizes and pairwise matrix

### 3.1 Real domain sizes

| Step | Dimension | Size | Values |
|---|---|---|---|
| platform | web / iOS native / Android native | 3 | web has no step 5 |
| language | ar / en | 2 | segmented control, applied at toggle time |
| 1 | name | free text | blank, whitespace, `user`, `local`, 40, 41 (paste truncates at 40), Arabic, emoji |
| 1 | country | 4 | EG, AE, SA, OTHER |
| 1 | other currency | 6 | USD, EUR, GBP, EGP, AED, SAR (shown only for OTHER) |
| 2 | goal subsets | **16** | 1 empty + 5 singles + 10 pairs; a 3rd pick drops the oldest (so 3-pick sequences are an extra set of cases) |
| 3 | add-account kind | 3 | cash, bank, wallet (kind can also be switched inside the sheet) |
| 3 | identifier mode | 3 | none, last 4, label |
| 3 | provider | catalogue + custom text | `PAYMENT_BRANDS` (`lib/payment/paymentMethodDefaults.ts:348`, size not counted here); quick list per country `QUICK_ADD` EG 7 / SA 7 / AE 7 else blend |
| 3 | account currency | CurrencyField list | default from provider country or base |
| 3 | Continue path | 2 | with reveal / "later" |
| 4 | amount | free | 0, negative (cannot be typed), decimal, 12 digits (`MAX_DIGITS`, `amountSanitize.ts:6`) |
| 4 | payday | 31 values | chips 1/15/25/28 + custom 1..31; also empty custom |
| 4 | stability | 2 | Steady / It varies |
| 4 | skip | 1 | "I don't have regular income" |
| 5 | SMS | Android: grant / deny / not now (3); iOS: guide complete / guide close / not now (3) | |
| 5 | push | allow-granted / allow-denied / not now (3) | |
| 6 | exit | 2 | build (true) / later (false) |
| exit | Skip (top right) at any step | 1 per step | |

### 3.2 Pairwise matrix (hand-built, 48 rows; every option of every dimension appears at least once; every pair of {platform, language, country} and {platform, SMS, push} appears; the matrix is a starting point, not tool-verified pairwise-complete)

Legend: P web/ios/and; L en/ar; Country EG/AE/SA or `O:cur`; Goals as letters s=see r=runout v=save d=debt b=budget (`-` none); Acct: list of kind[:cur:bal]; Inc: amount/day/steady (S) or varies (V) or `none`; SMS/Push as in 3.1 (`n/a` on web); Exit B=build, M=maybe later.

| # | P | L | Country | Goals | Accounts | Income | SMS | Push | Exit |
|---|---|---|---|---|---|---|---|---|---|
| 1 | web | en | EG | s | cash:1000 | 5000/25/S | n/a | n/a | B |
| 2 | web | ar | AE | r | bank:AED:2000 | 8000/1/V | n/a | n/a | M |
| 3 | web | en | SA | v | wallet:SAR:300 | 3000/15/S | n/a | n/a | B |
| 4 | web | ar | O:USD | d | cash:0 | 1/28/V | n/a | n/a | M |
| 5 | web | en | O:EUR | b | bank:EUR:500+cash:50 | 2500.5/29/S | n/a | n/a | B |
| 6 | web | ar | O:GBP | - | later | 0.5/30/V | n/a | n/a | M |
| 7 | web | en | O:EGP | s+r | bank:EGP:1200 (last4 1234) | 999999999999/31/S | n/a | n/a | B |
| 8 | web | ar | O:AED | s+v | bank:AED:100 (label) | none | n/a | n/a | M |
| 9 | web | en | O:SAR | s+d | wallet:SAR:75+bank:SAR:25 | 4000/custom 32 (clamps 31)/S | n/a | n/a | B |
| 10 | web | ar | EG | s+b | cash:10 | 6000/custom then cleared/V | n/a | n/a | M |
| 11 | web | en | AE | r+v | bank:AED:3000+bank:USD:500 (mixed) | 12000/15/S | n/a | n/a | B |
| 12 | web | ar | SA | r+d | cash:200+wallet:SAR:50+bank:SAR:900 | 7000/today's day/S | n/a | n/a | M |
| 13 | web | en | EG | r+b | bank:EGP:5 | 7000/tomorrow's day/V | n/a | n/a | B |
| 14 | web | ar | AE | v+d | cash:1 | 9000/last day of short month (30/31)/S | n/a | n/a | M |
| 15 | web | en | SA | v+b | bank:SAR:1000 | 15000/28/V | n/a | n/a | B |
| 16 | web | ar | O:USD | d+b | later | 100/1/S | n/a | n/a | M |
| 17 | web | en | EG | s,r,v (3rd drops s) | cash:500 | 5000/25/S | n/a | n/a | B |
| 18 | ios | en | EG | s | bank:EGP:2000 | 5000/25/S | guide complete, verified | allow granted | B |
| 19 | ios | ar | AE | r | wallet:AED:100 | 8000/1/V | guide complete, not verified ("Not confirmed yet") | allow denied | M |
| 20 | ios | en | SA | v | cash:300 | 3000/15/S | guide close | not now | B |
| 21 | ios | ar | O:USD | d | bank:USD:400 | 1/28/V | not now | allow granted | M |
| 22 | ios | en | O:EUR | b | later | 2500/29/S | not now | not now | B |
| 23 | ios | ar | O:GBP | - | bank:GBP:50+wallet:GBP:10 | none | guide complete, verified | allow denied | M |
| 24 | ios | en | O:EGP | s+r | cash:20 | 6000/30/V | guide close | allow granted | B |
| 25 | ios | ar | O:AED | s+v | bank:AED:900 | 5000/31/S | not now | not now | M |
| 26 | ios | en | O:SAR | s+d | wallet:SAR:12 | 4500/25/S | guide complete, verified | not now | B |
| 27 | ios | ar | EG | s+b | bank:EGP:1 | 20000/1/V | not now | allow denied | M |
| 28 | ios | en | AE | r+v | cash:5000+bank:AED:1 | 3000/15/S | guide close | allow granted | B |
| 29 | ios | ar | SA | r+d | bank:SAR:700 | 7000/28/V | guide complete, not verified | not now | M |
| 30 | ios | en | EG | r+b | wallet:EGP:50 | 9000/custom 29/S | not now | allow denied | B |
| 31 | ios | ar | AE | v+d | later | 1500/25/V | guide complete, verified | allow granted | M |
| 32 | ios | en | SA | v+b | cash:99 | 11000/custom 31/S | not now | not now | B |
| 33 | ios | ar | EG | d+b | bank:EGP:300 | 2000/15/S | guide close | allow denied | M |
| 34 | and | en | EG | s | wallet:EGP:80 | 5000/25/S | grant | allow granted | B |
| 35 | and | ar | AE | r | bank:AED:100 | 8000/1/V | deny | allow denied | M |
| 36 | and | en | SA | v | cash:7 | 3000/15/S | not now | not now | B |
| 37 | and | ar | O:USD | d | bank:USD:2000+cash:100 | 12/28/V | grant | not now | M |
| 38 | and | en | O:EUR | b | bank:EUR:10 | 4000/29/S | deny | allow granted | B |
| 39 | and | ar | O:GBP | - | later | none | not now | allow denied | M |
| 40 | and | en | O:EGP | s+r | cash:0+bank:EGP:0 | 6000/30/S | grant | not now | B |
| 41 | and | ar | O:AED | s+v | wallet:AED:1 | 2500/31/V | deny | allow granted | M |
| 42 | and | en | O:SAR | s+d | bank:SAR:1000 | 5000/custom cleared/S | not now | not now | B |
| 43 | and | ar | EG | s+b | bank:EGP:50 (last4+label) | 5000/25/S | grant | allow granted | M |
| 44 | and | en | AE | r+v | cash:1000 | 1000/1/V | deny | allow denied | B |
| 45 | and | ar | SA | r+d | bank:SAR:1+wallet:SAR:1+cash:1 | 8000/15/S | not now | not now | M |
| 46 | and | en | EG | r+b | bank:EGP:100 | 3000/28/V | grant | not now | B |
| 47 | and | ar | AE | v+d | bank:AED:100 | 9000/custom 29/S | not now | allow granted | M |
| 48 | and | en | SA | v+b, d+b | wallet:SAR:100 | 15000/31/V | deny | allow denied | B |

Combos not covered by the 48 that must be added as single cases: goals d+b and d+b (rows cover most; add `-`, `b`, `s` per platform once), resume/leave/back flows (3.4), double-tap (5h).

### 3.3 Individual edge cases

Name: blank; spaces only; `user`/`USER`/`local` typed by hand (accepted, `StepAbout.tsx:36`, prefill logic only blanks them when preloaded); `user` preloaded (field starts empty); 40 chars (accepted); 41 chars typed (browser stops at 40) vs 41 pasted (truncated); Arabic name; emoji / ZWJ sequence (the 40 limit counts UTF-16 code units, so a 20-emoji name may truncate mid-glyph, hypothesis); leading/trailing space (trimmed on save); then name shown in `goals.title(name)`, reveal titles, Flow card.

Country/currency: Other + each of USD/EUR/GBP/EGP/AED/SAR (see suspect b); EG chip after Other (country written again); switching country after choosing Other keeps `other` state; initial chip is `countryOf(settings.baseCurrency)` so a prior base of EGP preselects EG, not Other (:20-22); language toggle applied immediately and persists even if the user skips.

Goals (16 classes + 3-pick replacement): 0 goals; each single; each pair; pick a, b, c in order (a dropped); unselect to 0; Back then forward (draft lost if not Continued, `record.goals` restored only after Continue).

Accounts: later with zero accounts; cash only (`ensureCashAccount` is id-stable, a second Cash add overwrites its opening balance, no duplicate, `actions.ts:31-40`); bank with provider picker/custom text; wallet; mixed currency bank EGP+USD with base EGP (reveal converts via `tryConvertCurrency`, `StepAccounts.tsx:42`; an account with no rate is skipped by `accountTotals` but weighted raw in the share bar); zero balance (allowed); negative (cannot be entered); decimal; 12-digit; last4 `isSavableTail`; label only; add several same-provider accounts (allowed); reveal Back; excluded accounts.

Income: amount 0 (Continue disabled), blank, `.5`, `5.`, `1,500` (parsed as 1500) vs `1,5` (1.5), Arabic digits `٥٠٠٠`, 12 digits, 13+ digits (truncated), negative (minus stripped, so becomes positive), exponent (`1e5` rejected -> empty, `amountParse.ts:43`). Payday: each chip; custom 1, 15, 29, 30, 31, 32 (day clamps to 31 but the field still shows `32`, `StepIncome.tsx:139-140`), 0/00 (ignored, previous day stays), empty after typing (previous day stays, nothing highlighted), custom equal to a quick chip, chip after custom clears custom (:125), today as payday (`days=0`), tomorrow, last day of month, 31 in a 30-day month and Feb (clamps to month end, `payday.ts:3-6`). Steady/varies. "I don't have regular income". Back from reveal and re-save (edit path via `incomeSourceId`).

Automate: SMS grant/deny/not now; iOS guide complete/close/not verified; push allow/deny/not now; Continue without touching anything; relaunch mid-step; revoke permission in OS settings afterwards.

Finish/exit: Build (Studio opens), Maybe later, Skip on each step, hardware back on step 1, Back to step 1 then forward, reload at every step, second device resume, web resume of a native record.

### 3.4 State/flow cases
Fresh account (created after 2026-11-29) with flag on -> `/start`; same account after Skip -> no auto offer, Flow card -> Continue setup; Finish -> never again; account created before 2026-11-29 and empty -> no offer; account with any held record -> no offer; started record on a pre-rollout account -> resume; flag off -> hidden even for a started record; deep link `/start` as existing user -> `/flow`; `/start` after `doneAt` -> `/flow`; sign-out/in as another user in one session (`offered` Set keyed by user id); slow first sync (flag settled, profile not): nothing offered until `profileLoaded`.

## 4. Reveal-screen maths (exact)

Accounts reveal (`StepAccounts.tsx:40-62`):
- `withBalance = rows.filter(a => a.balance)`.
- Per-account share input: `inBase_i = max(0, tryConvertCurrency(balance_i, currency_i, base, rates) ?? balance_i)` (:42). A missing rate falls back to the **raw unconverted balance** (a dollar balance weighed as base units).
- `total = Σ inBase_i`; `shares_i = inBase_i/total` if `total>0` else `[1]` (:43-44). Negatives are floored to 0 **only in the share bar**.
- Headline number is **not** that: `big = fmt(model.totalInBase)` with `fmt = Math.round(n).toLocaleString('en-US')` (:25,50). `totalInBase` (`lib/accounts/useAccounts.ts:43-60`) sums `convert(balance)` over accounts with a balance and `!excluded`, **skips** an account whose conversion is null (marking `approx`), and does **not** floor negatives. So the headline can be negative and can disagree with the bar (the bar includes excluded accounts and weighs unconverted amounts; the total omits them). Label uses `rows.length` (includes accounts with no balance and excluded ones).
- Provable arithmetic bug (unreachable from onboarding inputs because negatives cannot be typed): `Math.round(-0.4)` is `-0`, and `(-0).toLocaleString('en-US')` prints `-0`, so a total in (-0.5, 0) renders "-0". Reachable only with pre-existing/synced negative data (hypothesis).
- Cells: counts by `method.type` over `rows`.

Income reveal (`StepIncome.tsx:67-94`, `LO/payday.ts`):
- `nextPayday(today, day)`: `t = startOfDay(today)`; `thisMonth = dayInMonth(y, m, day)` where `dayInMonth` clamps to the month's last day (`payday.ts:3-6`); result `thisMonth >= t ? thisMonth : dayInMonth(y, m+1, day)`. Today counts as payday.
- `days = Math.round((payday - startOfDay(today)) / 86_400_000)` (DST-safe via rounding).
- `perDay = days>0 && balance>0 ? floor(balance/days) : null`, where `balance = model.totalInBase` (the **total**, not `freeInBase`; the code comment calls it a first estimate). Hypothesis: with cards owing money or money set aside, "you can spend about" overstates; in onboarding none of those exist yet.
- Display: `big = perDay ?? fmt(totalInBase)`, unit `"<base> a day"` or `base`. If `days===0` title/lead switch to "Payday is today" (`todayTitle`). Day count chip: `c.reveal.chip(days)`.
- Bar: `[max(0.05, 1 - days/31), min(0.95, days/31)]` then `BandBar` re-rounds each to `max(2, round(share*100))%` (`RevealScreen.tsx:67`): on payday day the widths are 100% + 2% (overflow hidden; cosmetic).
- Examples: payday 31 on 30 Nov -> `dayInMonth(Nov,31)=30 >= today` -> days 0 (payday "today"); payday 30/31 on 28 Feb (non-leap) -> days 0; payday 29 on 15 Feb 2027 -> 28 Feb, days 13; payday 1 on 30 Nov -> 1 Dec, days 1; no accounts (Later) -> balance 0 -> `perDay null`, big shows `0 <base>`.
- Duplicate logic: `FlowSetupState.tsx:79-102` reuses `dailyAllowance` with `incomeSources.find(isRecurring).dayOfMonth`.
- Income save does not set `accountId`; `effectiveStart` = today (`addIncomeSource`, `useFinanceStore.ts:389`).

## 5. Suspect verdicts

**(a) "Save more" / "Pay off debt" goals open Studio with intent `mixed` -- confirmed-by-code.** Goals only map to priorities (`steps.ts:22-28`, saved at `StepGoals.tsx:35`). `finish(true)` calls `requestBudgetStudio()` with no argument (`useOnboarding.ts:53`; `useSettingsStore.ts:268`), `useBudgetTakeover.ts:34-39` sets `studio = {intent:null}`, and `StudioPage.tsx:78` does `createFlow((intent ?? 'mixed'), known)`. So `save`/`debt`/`goal` module orders (`flow.ts:6-11`), the `FOCUS` weighting (:15-20) and the pre-set `hasDebts`/`hasGoal` answers (`flow.ts:25-26`) never apply from onboarding, and `toFacts.ts:134-136` only adds the implied priority when `intent` is set. Whether the saved `financialProfile.priorities` prefill the Studio priorities question: needs-runtime (`'priorities'` is in `NOT_CARRIED`, `known.ts:6`, which only affects the carried `budgetProfile`; `factsFromStore.ts:214` does read `fp.priorities` into facts). A stale `budgetStudioDraft` could also be resumed instead of a fresh flow (`StudioPage.tsx:78` `resumeStudioDraft`, needs-runtime).

**(b) Other + EGP/AED/SAR keeps previous `profile.country` -- confirmed-by-code, impact partly mitigated.** `StepAbout.tsx:39` writes `country` only when `country !== 'OTHER'`; the Other branch never clears or sets it. Chips EGP/AED/SAR under Other therefore leave a stale code from an earlier visit (or a seeded one) and a never-set `country` stays undefined even though the currency is EGP. `getBenchmark(country, base)` (`lib/budget/benchmarks.ts:133-137`) returns the country's benchmark with `absolute: null` when the currency differs from the base, so stale EG/AE/SA data drops the absolute costs but keeps that country's `ratios` (e.g. Saudi `housingCap 0.33`). With no country it returns GENERIC even for EGP. Also an Other+EGP user gets Generic where the EG chip would give Egyptian absolutes. Initial state at `:32` maps a base of EGP/AED/SAR to the country chip, never to Other, so Other+EGP is reached only by tapping it.

**(c) Custom payday 29-31 / clear / change -- confirmed-by-code for three defects, needs-runtime for UI.**
1. Custom `32` or higher clamps `day` to 31 but `custom` keeps the typed digits (`StepIncome.tsx:139-140`), so the field shows 32 while 31 is saved.
2. Clearing the field or typing `0`/`00` does not change `day` (:140 requires `>0`), so a custom day such as 17 stays selected invisibly: no chip is highlighted, field empty, 17 is saved. Choosing a quick chip resets `custom` (:125) but clearing does not reset `day` to the default.
3. 29/30/31 are saved as `dayOfMonth` + `paydayDays:[day]` as typed; short months are resolved at display time by `dayInMonth` (`payday.ts:3`). Whether downstream (`projectedIncomeForMonth`, Paydays page) clamps equally: needs-runtime.
4. Editing after Back updates the same source and overwrites `paydayDays` with `[day]` and the name with the localised "Salary" (`:47-51`); a source edited elsewhere (multi payday) would be reset (hypothesis).
5. Steady toggle initial reads only `incomeStability==='variable'`; a stored `mixed` becomes `fixed` on save (:40,58).

**(d) Known onboarding income shows the Studio confirm card; declining must re-ask -- confirm card: confirmed-by-code; decline re-ask: confirmed-by-code at logic level, UI needs-runtime.** `buildFactsFromStore` takes `monthlyIncome` from `incomeSources` (`factsFromStore.ts:159-160`), `knownFromStore` sets `known.income` when >0 (`known.ts:15`), and node `confirmIncome` has `when: known.income !== undefined` (`nodes.ts:21`). `answer(..., false)` on a `confirm*` id deletes `known.income` (`flow.ts:81-85`), so `income` is no longer `isKnown` (`flow.ts:34`) and the real question becomes pending. Caveat: `isKnown` is evaluated on `s.known`, but `income` answers coming from a saved draft `a.income` are independent. `noIncomeDeclared` with zero sources zeroes income (`factsFromStore.ts:159`), so "I don't have regular income" -> no confirm card, income question asked. Test: onboarding income 5000, Studio shows "about 5,000 a month. Right?", click "That's not right" (label to confirm in UI), expect the income amount question.

**(e) Automate SMS "Not now" skips the push question -- confirmed-by-code.** The SMS card's "Not now" is `onClick={chrome.next}` (`StepAutomate.tsx:101`), i.e. it leaves the whole step; the push card below is never answered, `record.push` stays unset, and the 30-day suppression does not apply. Only the push card's own Not now (`laterPush`, :60) records `push:'later'`. Leaving the step with Continue without choosing is also allowed (:66). Same for the iOS guide: `onClose` just closes the sheet (:139).

**(f) A permission marked completed when it is not.**
- iOS armed-but-no-SMS must say "Not confirmed yet" -- **refuted-by-code for the onboarding card**: `smsDone = isIOS() ? isEnabled && setup.verified : isEnabled` and `smsUnconfirmed = isIOS() && isEnabled && !verified` render `guide.notConfirmed` (`StepAutomate.tsx:33-34,96-97`). Residual: that state shows plain text with **no action** to reopen the guide (no button in :96-97); needs-runtime for UX.
- **Inconsistency, confirmed-by-code:** the Flow setup checklist marks SMS done on `useSmsArmed()` (armed intent, `hooks/useSmsTracking.ts:29-55`) via `useSetupProgress.ts`, with no `verified` condition, so Flow can show SMS done while onboarding says "Not confirmed yet".
- **Telemetry false positive (hypothesis, needs-runtime):** `allowSms` reports `granted = settings.smsTrackingEnabled` (`StepAutomate.tsx:46`). `toggle(true)` returns early on an Android denial without touching the setting (`useSmsTracking.ts:218-222`), so if the synced setting was already true from another device the event says `granted:true` for a denial. The iOS path never emits `onboarding_permission` for SMS (only `allowSms` does, and iOS goes through `completeIosSetup`).
- Push: `record.push='allowed'` whenever `registerPushNotifications` returns true; it returns true early if `registeredUserId === userId` without re-checking OS permission (`pushNotifications.ts:65`) and after `PushNotifications.register()` without awaiting the iOS FCM token (:124-127). An OS denial reports `later`, so the 30-day suppression is stored even though the OS denial already skips (`pushBootAction`). Web never reaches this card.

**(g) Resume/back after reopening -- partly confirmed-by-code, rest needs-runtime.** Persisted: `step`, goals, `incomeSourceId`, push, skip/done. Not persisted: name draft (read back from profile after Continue), reveal screens (always reopen on the form), goals draft before Continue, "later" choices (indistinguishable from not-yet-visited). Hardware back on step 1 = leave (`OnboardingJourney.tsx:57-58`) and is not reveal-aware (see section 1). Cross-device: `skippedAt: undefined` relies on the profile JSON merge dropping the key (`useOnboarding.ts:46`); a merge that keeps the old server value would resurrect `skippedAt` (hypothesis). `begin()` before first pull can overwrite (section 2). Web opening a native record: handled (`OnboardingJourney.tsx:34-35`).

**(h) Duplicate creation on double-tap -- mostly refuted-by-code for accounts, needs-runtime for income.**
- Accounts: `StepAccounts.tsx:108` renders the sheet only while `adding` is set and `onClose` clears it (`Button onClick={() => { if (save()) onClose() }}`, `AddAccountSheet.tsx:131`); React flushes a discrete click synchronously, so a second tap normally hits an unmounted button. There is no re-entrancy guard in `save()` (:78-99), so any gap (slow device, a mounted sheet kept for an exit animation) would add two `addPaymentMethod` rows with the same name; Cash is idempotent by id (`actions.ts:31-40`). Same-provider duplicates by deliberate repeat are allowed.
- Income: `save` (`StepIncome.tsx:45-60`) closes over `existing`; two clicks before the re-render would both take the `addIncomeSource` branch (no guard); the button disappears on `setReveal(true)`. `patch({incomeSourceId: incomeSources.at(-1)?.id})` assumes the new row is last (true for `addIncomeSource`, `useFinanceStore.ts:382-396`). Duplicate also possible when the record synced from another device before the income row did (`existing` undefined -> adds another, hypothesis).
- Tests: rapid double click via `dblclick` / two `click()` calls with no await between them on step 3 Add account (bank) and step 4 Continue, then count `paymentMethods`/`incomeSources`.

Extra findings:
- Funnel: `onboarding_step_skip` never emitted; skip paths report `step_complete` (section 2).
- Unused leave-confirmation copy (section 1).
- "Later"/none paths set nothing, so the Flow card re-asks accounts/payday (`useSetupProgress`).
- `noIncome` after a saved income leaves the source and sets `noIncomeDeclared=true`; `incomeBlocked` requires zero sources so Studio still sees income (`factsFromStore.ts:159`), but the flag is inconsistent with the data.
- Existing e2e `fillAccountSheet(kind:'Cash')` waits for a dialog named "Cash on hand" (`e2e/journeys/lib/ui.ts:152`), but onboarding's Cash chip now opens `AddAccountSheet` titled "Add an account" with the Type radiogroup preset to Cash (`StepAccounts.tsx:84,108`; `dictionaries/en.ts:415`). A2 and A3 `onboardingAccounts()` (`a-onboarding.spec.ts:71-72`) very likely fail at that step (hypothesis, needs-runtime; the in-repo comment still says "onboarding's Cash button opens a Cash on hand sheet").

## 6. Test coverage and gaps

Existing unit (Vitest, no browser): `LO/eligibility.test.ts` (8), `events.test.ts` (3), `payday.test.ts` (nextPayday incl. 31 in short month, dailyAllowance), `pushPolicy.test.ts`, `steps.test.ts` (web drops automate, priorities map, 2-goal cap), `FO/OnboardingGate.test.ts`, `FO/useOnboarding.test.ts` (record merge, leave/finish/resume), `FO/onboarding.render.test.ts` (static render of steps 1,2,3,4,6, Flow card, EN/AR copy shape), plus `components/onboarding/smsGuide*.test.ts`, `sms/smsSetupGuide.test.ts`, `app/api/analytics/onboarding/route.test.ts`.

Existing e2e `e2e/journeys/specs/a-onboarding.spec.ts`: A1 UI sign-up with OTP (local only), A2 accounts -> income -> Studio -> net worth 1,400, A3 one Cash in every picker, A4 (non-onboarding) account/income/budget consumption. Reusable: `onboardingAccounts()` (after fixing the Cash sheet selector), the `test.use({onboarding:true})` fixture (`forceFlags`), `localState/localWait`, `serverRows`, `waitSynced`.

Gaps (nothing covers): name validation edges; Other currency + country persistence; goal subsets and 3-pick replacement; goals -> priorities persistence; Back/Skip/leave/resume (Flow card), cross-device and web-resume-of-native; custom payday clamp/clear; stability persistence; "no income"; reveal numbers (accounts total and per-day, today-is-payday, mixed currency); Studio hand-off (confirm card, intent); double-tap; Arabic/RTL screens; the whole native step 5 (needs a device, Native verification required); funnel events (`step_skip` unused); push 30-day suppression E2E; eligibility pre-rollout/created-at cases against a real account.

Email risk flags:
- `e2e/journeys/lib/admin.ts:64-70` `signupOtp` calls GoTrue `/auth/v1/admin/generate_link` (`type:'signup'`), and `a-onboarding.spec.ts:27-53` (A1) also drives the UI "Create my account" sign-up, which makes GoTrue send a real confirmation email to a `@buddget-qa.test` address. Both are email-risk. A1 is skipped on hosted runs (`test.skip(HOSTED)`, :29), so it only runs against a local server. Do **not** run A1 in this campaign (campaign must send no auth emails); keep it excluded.
- No other spec/helper in `e2e/` or `scripts/` references `signInWithOtp`, `resetPasswordForEmail`, magic links or recovery (grep). `createConfirmedUser` uses `/auth/v1/admin/users` with `email_confirm:true` (no email). `signIn` on hosted runs uses `signInWithPassword` through `@supabase/ssr` cookies (`fixtures.ts:48-61`); on local runs it types the synthetic password into the local app (`fixtures.ts:63-75`), which the dev rule only allows against localhost, so for dev.buddget.app the hosted path is the compliant one.

## 7. Proposed stable selectors (all present today, none are test ids)

- Journey chrome: `getByRole('button',{name:'Back'})`, `getByRole('button',{name:'Skip'})`, `getByRole('img',{name:/^Step \d+ of \d+$/})`, `getByRole('button',{name:'Continue',exact:true})`.
- Step 1: `getByRole('textbox',{name:'Your name'})`; country `getByRole('button',{name:'Egypt'|'UAE'|'Saudi Arabia'|'Other'})` (OptionChip, `aria-pressed` only for toggle variant, verify); currency chips `getByRole('button',{name:'USD'...})`; language `getByRole('radiogroup',{name:'Language'})` -> radios `English` / `العربية` (`aria-checked`); currency line text `Currency EGP · Egyptian pound`.
- Step 2: five buttons named by label (`See where my money goes`, `Stop running out before payday`, `Save for something`, `Get out of debt`, `Build a budget that fits my life`), state via `aria-pressed` (existing e2e already uses it).
- Step 3: buttons `Cash`, `Bank account`, `Wallet` (exact), `I'll add balances later`; sheet `getByRole('dialog',{name:'Add an account'})`, radiogroup `Type` (radios Bank/Wallet/Cash), provider button (accessible name starts with "Bank or wallet"), textbox `Balance today`, button `Add account` (exact). Reveal: heading text "That's your starting point, <name>."; chip `Starting point`; label `In 1 account` / `Across N accounts`.
- Step 4: textbox `Take-home pay each month`, chip buttons `1`,`15`,`25`,`28`, textbox `Other` (aria-label), radiogroup `Is it the same every month?` -> radios `Steady` / `It varies`, button `I don't have regular income`. Reveal chip `N days to payday`, unit text `EGP a day`, cells `Balance` / `Payday` / `Income`.
- Step 5 (native): buttons `Turn on`, `Allow reminders`; two buttons both named `Not now` (scope by card: SMS card contains the `aria-label="Bank text capture"` block; push card contains `Payday and bill reminders`); status texts `Done`, `Not confirmed yet`.
- Step 6: buttons `Build my budget`, `Maybe later`. Flow card: heading `Pick up where you left off`, button `Continue setup`.
- Studio confirm card: button `Looks right, continue` (used by A2 `:96`).
- Suggest (not requesting code changes in this campaign): none of these are stable against copy changes or Arabic; for AR runs select by position within the group or by `aria-pressed` state instead of label, since all names above are localised. Run EN for functional assertions and AR for layout/RTL screenshots.
- State assertions: `localState(page).profile.financialProfile.onboarding`, `.settings.baseCurrency`, `.profile.country`, `.incomeSources`, `.paymentMethods`, `.profile.name`; server side `rows('profiles', id)` and `serverRows(...)`.
