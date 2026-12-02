# Audit A: onboarding core, settings/permissions, Pro trial (2026-12-02)

Read-only. Evidence is `file:line` from this worktree (main at f7b70a68) plus two count-only reads of live Supabase `tzioppxwsljhlglyducm`.

## 1. Onboarding core

**Gate.** `AppShell.tsx:368` mounts `OnboardingGate` (`OnboardingGate.tsx`). Once per user per session (module-level `offered` Set, `:9`), when `useOnboardingState().ready` and state is not `hidden`, it `navigate('/start', {replace:true})`. `/start` (`src/app/(app)/start/page.tsx`) renders `OnboardingRoute`, which bounces to `/flow` when hidden and no unfinished record exists.

**Eligibility** (`src/lib/onboarding/eligibility.ts:24-36`), in order:
1. `record.doneAt` or `record.skippedAt` -> hidden.
2. Flag `onboarding_v1` not true, or profile not loaded -> hidden.
3. `record` exists (started, not done/skipped) -> `resume`.
4. Account `created_at` < 2026-11-29 -> hidden (the new-accounts-only guard, `:16`).
5. Holds any data (open accounts, income sources/events, expenses, plans, debts/goals/subs/savings/recurring/holdings; `held.ts`) -> hidden, else `new`.

`ready` (`useOnboardingState.ts:25`) needs: user, flag resolved (not null), `serverSyncedFor === user.id`, `dataReady`, and `profile.id === user.id`. The flag is `onboarding_v1`: live row enabled, rollout 100%, all platforms. A failed flag fetch reads as off (`useFeatureFlag.ts`), so a network blip silently suppresses onboarding.

**State shape.** One record, no table: `profile.financialProfile.onboarding` (`types.ts:526`, `OnboardingRecord`): `{v:1, step:number (index into STEPS), startedAt, goals?: OnboardingGoal[] (max 2), incomeSourceId?, push?:'allowed'|'later', pushLaterAt?, doneAt?, skippedAt?}`. Written only by `writeOnboardingRecord` (`useOnboarding.ts:14`) via `updateProfile`, so it syncs with the profile and resumes across devices. Local-only extras: the `offered` Set. **There is no `onboardingComplete` local marker in `src/`** (grep: zero hits); the memory note is stale. Completion = `doneAt`.

**Steps** (`steps.ts:4`): `about, goals, accounts, income, automate (native only), budget`. What each writes:
| Step | Writes | Via |
|---|---|---|
| about | `profile.name`, `profile.country` (not for Other), `settings.baseCurrency` (from country EG/AE/SA or an Other chip), `settings.language` | `updateProfile`, `updateSettings` (`StepAbout.tsx:36-40`) |
| goals | `record.goals`; `financialProfile.priorities` from `prioritiesFor` | `setGoals`, `updateProfile` |
| accounts | cash/bank/wallet rows | `AddAccountSheet` (real accounts sheet, reused) |
| income | one recurring salary `incomeSource` (`dayOfMonth`, `paydayDays:[day]`), `record.incomeSourceId`, `financialProfile.incomeStability`; or `settings.noIncomeDeclared=true` | `addIncomeSource`/`updateIncomeSource` (`StepIncome.tsx:46-64`) |
| automate | SMS arm (`useSmsTracking.toggle`), push (`registerPushNotifications`), `record.push` | see section 3 |
| budget | `doneAt`; optionally `requestBudgetStudio()` then `/budget-setup` | `finish()` (`useOnboarding.ts:44`) |

`leave()` sets `skippedAt` and goes to `/flow`; `resume()` (Flow card) clears it. `RevealScreen` and the `payday.ts` daily-allowance math are shared reveal pieces. Back button: `registerBackGuard` in `OnboardingJourney.tsx:52`.

**After onboarding.** `FlowSetupState` (on `/flow`, `flow/page.tsx:297`) and `SetupChecklist`/`SetupProgressChip` share `useSetupProgress` (`hooks/useSetupProgress.ts`): derived steps accounts, sms (native), payday, budget, expense. Derived from data, not stored, so a tour can reuse it as a progress source of truth. Setup chip also appears in ProfileDropdown, AuthNavButtons, ProfileBanner.

## 2. Settings and preferences

| Item | Field | Where edited | Persistence |
|---|---|---|---|
| Name, country | `profile.name`, `profile.country` | Profile screens, StepAbout | Synced (`profiles`) |
| Primary currency | `settings.baseCurrency` | `PreferencesCard` currencies sheet, `useBaseCurrencySwitch`, `BaseCurrencyChangeSheet` | Synced (`user_settings`, `delta.ts:190`); changing it later has a guard sheet, onboarding sets it raw |
| Secondary | `secondaryCurrency` + `showSecondaryCurrency` | `PreferencesCard` `pickSecond` | Synced |
| Language | `settings.language` 'en'\|'ar' | `useLocale().setLocale` -> `updateSettings` (`i18n/index.tsx:35`); also `PreferencesCard` tile | Synced; locale cookie also written (`:46`) |
| Theme | `settings.theme` 'dark'\|'light' | `PreferencesCard` tile toggles only two values | Synced; applied by `applyTheme` and `useThemeSync` |
| Biometric login / app lock | Capacitor Preferences keys `buddget.biometric.*` (`biometricAuth.ts:6-12`), secure item store | `BiometricLoginToggle`, `AppLockToggle` | **Device-local**, not in any store |
| Notifications | `settingsStore.pushOptOut` (persisted, local), per-alert toggles registered in `settings/registry.ts:75-79` | `NotificationsCard` | Opt-out local (also mirrored server-side per `NativeBootstrap`); alert toggles via `useSettingToggle` |
| SMS tracking | `settings.smsTrackingEnabled` (intent, synced) + native bridge state (device) + `sms_parse_log`/device facts | `SettingsSmsTrackingSection`, `SmsCard`, `useSmsTracking` | Three facts: device wired, account intent, armed now |

**Theme gap.** `applyTheme` accepts `'system'` (`applyTheme.ts:1`), but `AppSettings.theme` is `'dark'|'light'` (`types.ts:1030`) and the store merge coerces to those two (`useFinanceStore.ts:2711`). No system option is reachable. Light is the default.

**RTL.** Confirmed LTR always: `i18n/index.tsx:42-43` sets `dir="ltr"` unconditionally and `useLocale().dir` is the literal `'ltr'`; Arabic changes `lang`, `data-locale` (font switch) and text alignment only. Matches `DESIGN_SYSTEM.md:146`. Onboarding sets `dir="ltr"` on example SMS text (`StepAutomate.tsx`).

## 3. Permissions

- **Platform:** `isNative()`, `getPlatform()` -> `'ios'|'android'|'web'`, `isIOS()/isAndroid()` (`lib/native/isNative.ts`). Web journey omits `automate`.
- **Push:** two entry points. (a) `StepAutomate.allowPush` calls `registerPushNotifications` (`pushNotifications.ts:62`, which calls the OS `requestPermissions`), writes `record.push='allowed'` or `{push:'later', pushLaterAt}`, tracks `onboarding_permission`. (b) `NativeBootstrap` boot path: `pushBootAction` (`pushPolicy.ts`) skips while the journey is open or opted out/denied, registers silently if already granted, else shows `PushPrePromptSheet` (app's own words before OS dialog); that sheet writes the same record, and for an account with no record writes `doneAt` so the journey never opens. Decline = `push:'later'`, no re-ask for 30 days; OS-denied = skip forever; no in-app "denied" state is stored.
- **SMS Android:** `useSmsTracking.toggle(true)` -> `requestSmsPermission` (RECEIVE_SMS via `smsTracker.ts:168`); denial leaves the switch off and sets `t.permissionDenied` (`useSmsTracking.ts:207-220`). `allowSms` in the step logs granted = resulting `smsTrackingEnabled`.
- **SMS iOS:** no OS permission; Shortcuts automation guide (`SmsSetupGuide`, variant by `useIosMajor`, "SMS setup v2"), `completeIosSetup` claims the ingest token; `armed` without verified SMS shows "Not confirmed yet".
- **Biometrics:** not requested during onboarding at all; only in Settings/security (`registerBiometric` after password or fresh sign-in). Plugin `@aparajita/capacitor-biometric-auth`.

## 4. Pro trial / entitlements

**A real trial exists and is already live.** Server-granted, no payment, not a store intro offer.
- `POST /api/entitlements/trial` -> RPC `trial_claim` (latest `0336_trial_claim_once_per_account.sql`): creates `user_entitlements` plan `plus_trial`, status `trialing`, `trial_ends_at = now() + plans.trial_days (30, live)` (+7 days if the account redeemed an invite). Source `default`, note "S6: 30-day trial".
- **Eligibility:** verified, non-anonymous email (Google/Apple count); billing enabled; no existing entitlement; one claim per account and per normalised mailbox; daily cap (default 200, `0333`).
- **Trigger is silent and automatic:** `BillingHost.tsx:40` -> `startBillingSession` (`billingSession.ts:9-18`) calls `claimTrial()` once per user per session on first launch whenever billing is on. Live: `billing.enabled=true`, 2,712 claims, 23 rows currently `plus_trial`, 0 `plus`. So every verified new account already has 30 days of Pro from its first sign-in, before onboarding starts. A manual button also exists (`PlansView.startTrial`, `trialCta`).
- **Store side:** RevenueCat SDK `@revenuecat/purchases-capacitor` 14.1.0, keys `NEXT_PUBLIC_REVENUECAT_{IOS,ANDROID}_KEY`; `purchasesAvailable()` false on web or without a key. Webhook `/api/billing/revenuecat` -> `billing_apply`. `PRO_REWARDS_BUILD_PLAN.md:158` notes store intro offers cannot be targeted, and the spec lists store offer codes as out of scope. No card is collected for the trial.
- **Screens:** the store shots come from `e2e/ui/store-shots.mjs:161` (route `/settings/pro`, state per seeded plan): components `ProStateView`/`PlansView` (billing), `WelcomeToPro` (shown after a store purchase via `useUsageStore.welcome`, not after the trial), `ProMemberCard`, `MembershipHero`.
- **Rewards:** invite = friend 37 days total, inviter banked weeks; Free-with-founder defaults; Sparks and points shop; tiers (spec section 0-3).

**An honest welcome reward** needs: show the real end date from `trialEndsAt` (via `/api/entitlements/me`, `useBillingStore`), say "30 days of Pro, no card, ends <date>" (not "free trial then charged"), handle `unverified`/`already_claimed`/`already_entitled`/`daily_cap`/`billing_off` (and the claim being silent, so the onboarding screen should read state, not re-claim), refresh with `refresh({force:true})`, and not promise a reward for invite codes it cannot validate.

## 5. Analytics

Events (`lib/onboarding/events.ts`): `onboarding_started`, `_step_view {step}`, `_step_complete {step}`, `_step_skip {step}` (defined, never emitted), `onboarding_completed {budget:boolean}`, `onboarding_skipped {step:number}`, `onboarding_permission {kind:'sms'|'push', granted:boolean}`. `trackOnboarding` (`track.ts`) POSTs `/api/analytics/onboarding` (auth required, outdated-client gate, whitelist + `sanitizeMeta`, 400-char cap, 120/hour rate limit) and inserts into `app_analytics_events(user_id, event_type, metadata)` with the service role. No PII in payloads (step keys, booleans, ints only), but rows are keyed by `user_id`. Read by `/api/admin/analytics/onboarding` -> `AnalyticsView`. New event names or fields need `events.ts` changes or the server returns 400.

## Reuse / Change / Retire

| Component | Verdict | Reason |
|---|---|---|
| `StepAbout` | Change | Matches "make it yours" but lacks theme, secondary currency, notifications; reuse chips/SegmentedControl |
| `useOnboarding`, record in `financialProfile.onboarding` | Reuse, extend | Synced, resumable; add `phase`/tour step fields, bump `v` |
| `eligibility.ts`, `held.ts`, `useOnboardingState` | Reuse | Server-hydration guard and new-accounts-only logic are correct and tested |
| `OnboardingGate`, `OnboardingRoute`, `/start` | Reuse | Entry plumbing stays |
| `OnboardingJourney`, `JourneyFrame`, `chrome.ts` | Change | Fixed 6-step linear shell; preferences step fits, tour needs real screens, not a frame |
| `StepGoals` | Reuse (A or tour intro) | Goals seed budget priorities |
| `StepAccounts`, `StepIncome`, `RevealScreen` | Retire as screens, keep logic | Tour replaces them with the real Accounts/Paydays screens; `AddAccountSheet`, `payday.ts` stay |
| `StepAutomate` | Change | Move permissions into the tour at moment of value; keep SMS/push helpers |
| `StepBudget` | Retire | Replaced by tour end into `/budget-setup` |
| `FlowSetupState`, `SetupChecklist`, `useSetupProgress` | Reuse | Data-derived progress; natural resume surface |
| `PushPrePromptSheet`, `pushPolicy` | Reuse | Already handles both entry points and decline cooldown |
| `BuddgyHead` | Reuse | Mood-face primitive |
| `onboarding/sms/*` guides | Reuse | Android intro + iOS guide, version-aware |
| Trial claim / `/settings/pro` screens | Reuse | Read-only reward display; no new grant code needed |
| `events.ts`, `track.ts` | Reuse, extend whitelist | Funnel and admin view already wired |

## Risks and gotchas

- **Silent trial before onboarding:** trial starts at first launch, not at completion; a "you earned 30 days" moment must read the existing entitlement.
- **Returning user treated as new:** guarded only by account age (>= 2026-11-29), data held, and server sync. An old account on a new device that never finished (no record, zero data) is hidden; a new-account user reinstalling before data exists sees `resume`/`new` again. The record sits in the profile, so a profile push failure loses progress.
- **Hydration race:** `ready` waits for `serverSyncedFor`; `NativeBootstrap` calls `onboardingState` with `profileLoaded:true` hard-coded (`:70`) and `createdAtRef`, so the push-defer decision can differ from the Gate's.
- **Flag failure = off:** offline first launch skips onboarding (flag `{}`).
- `offered` Set is per session: kill-and-reopen mid-journey resumes; `leave()` suppresses permanently until the Flow card.
- **Two writers of `onboarding`:** `PushPrePromptSheet` can mark `doneAt` for accounts without a record, and `writeOnboardingRecord` spreads over `prev` with `v:1` hard-coded: a version bump needs a migration path.
- `StepIncome` re-reads store after `patch` because both write the same profile object (race noted in code `:56`).
- Language and currency are applied instantly at step 1 (including AR font swap); base currency guard sheet is bypassed.
- Web journey skips automate; native resumed on web jumps to next visible step.

## Doc vs code discrepancies

- Memory/instructions mention an `onboardingComplete` local marker: not in code.
- `ONBOARDING_PLAN.md` says 10% rollout; live is 100%.
- `trialClaim.ts:4` and `trial/route.ts:11` comments say "14-day"; the plan row (`trial_days=30`), SQL note and spec say 30 days.
- Spec lists theme dark|light|system; store type and merge allow only dark|light.
- `onboarding_step_skip` is allowed by the server but never sent by the client.
- Spec: "All existing users become founders / no trial side effects"; code grants trials to every verified account on first billing session.
