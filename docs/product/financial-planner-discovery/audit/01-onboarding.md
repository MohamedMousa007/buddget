# Audit 01: first-run journey, as the code works today

Read-only audit, 2026-12-01. Paths are relative to `src/` unless they start with `docs/` or `supabase/`. Labels: **code** = read in source, **qa** = recorded in the other session's `REPORT.md` and not re-verified, **inferred** = reasoned from code, not run. Nothing was executed.

Note on inputs: `audit/00-findings-from-brief.md` appeared during the session (B01-B30); the owner's own testing report is still missing (DECISIONS O1). The journey stops at the hand-off into the Budget Builder; builder internals belong to audit 02.

## 1. Structural summary (read this first)

1. **The journey writes almost nothing to the domain model that the builder or Buddgy can reason over.** It creates real records for accounts (payment_methods) and one monthly salary (income_sources). Everything else (name, country, language, goals, steady/varies, push choice, no-income) lands in `profiles` columns, `profiles.financial_profile` jsonb, or `user_settings`, none of it with provenance, `confirmedAt`, or a unit beyond currency.
2. **Income step is a single monthly salary in base currency.** No frequency, no receiving account, no currency choice, no net/gross field, no second source. All of that exists in the full Add Income sheet (`components/modals/IncomeSheetForm.tsx`, `components/features/income/PaydayFormBody.tsx`) but the journey does not use it.
3. **Goals answers are mostly discarded.** Five goals are offered; only `runout`, `save`, `debt` map to builder priorities, `see` and `budget` map to `[]` (`lib/onboarding/steps.ts:22-28`). Buddgy chat never reads them. The builder asks "What matters most right now?" again (`lib/budget/flow/nodes.ts:134`, `lib/budget/flow/known.ts:6`).
4. **Navigation and consent are loose.** Header "Skip" abandons the whole journey, not a step (`OnboardingJourney.tsx:64`). Leave copy exists but is never shown (`lib/i18n/onboardingCopy.ts` `leaveTitle`, no consumer). On the automation step, SMS "Not now" and the footer "Continue" both call `chrome.next` (`StepAutomate.tsx:66,101-102`).
5. **Base-currency choice bypasses the app's own currency-switch logic**, so system Cash keeps EGP for non-Egypt users (`StepAbout.tsx:38-42` vs `hooks/useBaseCurrencySwitch.ts`). Money typed as Cash is stored in the wrong currency (qa P1 #2).

Surprises: the plan says name is prefilled from the sign-in provider; I found no code that copies provider name into `profile.name` (only `StepAbout.tsx:31` reads `profile.name`). A failed feature-flag load silently disables onboarding (`lib/flags/useFeatureFlag.ts:13-14`). The Studio's "Tell me about yourself" is mandatory in practice (`components/features/budget/studio/OpenerStep.tsx:106-115`).

## 2. First launch to first screen, eligibility

| Item | Behaviour | Ref |
|---|---|---|
| New user row | `handle_new_user` inserts `profiles`, `user_settings`, `member_numbers`, `loyalty_accounts` with defaults (name empty) | `supabase/migrations/0332_s8g_rewards_billing_fixes.sql:353-361` |
| Splash | 1.5 s minimum welcome screen per user, one-shot latch `splashDoneFor`, seeded from localStorage so returning users skip | `components/auth/AuthProvider.tsx:198,635-647` |
| Offer | `OnboardingGate` (mounted in `AppShell`, `components/layout/AppShell.tsx:368`) navigates once per user per app session to `/start` (`replace`) | `components/features/onboarding/OnboardingGate.tsx:10-23` |
| State | `hidden` / `new` / `resume` | `lib/onboarding/eligibility.ts:30-37` |
| Hidden if | record has `doneAt` or `skippedAt`; flag not exactly `true`; profile not loaded from server | `eligibility.ts:31-32` |
| Resume if | any record exists (and not done/skipped) | `eligibility.ts:33` |
| New if | account `created_at` >= 2026-11-29 and holds nothing | `eligibility.ts:23,34-36` |
| "Holds nothing" | set-up accounts (untracked system Cash excluded), income sources, events, expenses, plans, debts+goals+subs+savings+recurring+holdings | `lib/onboarding/held.ts:12-20`, `lib/accounts/kinds.ts:48` |
| Loaded gate | `serverSyncedFor === user.id && dataReady && profile.id === user.id` | `components/features/onboarding/useOnboardingState.ts:18-22` |
| Flag | `onboarding_v1` through `/api/flags`; a failed load is cached as `{}` so reads as off | `useOnboardingState.ts:11,16`, `lib/flags/useFeatureFlag.ts:10-16,30` |
| Route | `/start` renders the journey if state != hidden or a started, unfinished record; else redirects to `/flow` | `components/features/onboarding/OnboardingRoute.tsx:14-20` |
| Web | 5 steps (no `automate`) | `lib/onboarding/steps.ts:8` |

Consequences: (a) offline or failed flag load at first launch means no journey and no retry that session (inferred from cached `{}`); (b) leaving sets `skippedAt`, which hides the automatic offer for good; the only way back is `FlowSetupState`, shown only while the Flow ledger is entirely empty (`lib/flow/emptyState.ts:26`, `app/(app)/flow/page.tsx:296`); after the first expense it disappears.

## 3. Step-by-step flow tables

Common to all steps: progress record `profiles.financial_profile.onboarding` (`OnboardingRecord`, `lib/store/types.ts:526-540`) is rewritten on every step move (`useOnboarding.ts:14-20,33`), so the step index survives restart and syncs to other devices. Individual answers are written when Continue is pressed (not on each keystroke), except language which is written the moment a language chip is tapped (`StepAbout.tsx:90`).

### 3.1 About you (`StepAbout.tsx`)

| Aspect | Detail |
|---|---|
| Sees | Name field, country chips (Egypt, UAE, Saudi Arabia, Other), language segmented control (ar/en), read-only line "Currency EGP · Egyptian pound" |
| Collects | name (required, <=40 chars), country, language, currency |
| Countries | EG, AE, SA only, plus Other (`lib/onboarding/steps.ts:10-15`) |
| Currencies | Fixed by country; for Other a chip row of USD, EUR, GBP, EGP, AED, SAR (`steps.ts:17`, `StepAbout.tsx:74-82`). `Currency` type has 18 codes incl. KWD, QAR, BHD, OMR, MAD, TND, JOD (`store/types.ts:1-20`), none offered here |
| Currency editable? | Only indirectly: no control on EG/AE/SA; user must pick Other then a chip. Caption is static text (`StepAbout.tsx:95-97`). Confirms B03 (prefilled currency not clearly editable) |
| Stored | `profile.name` -> `profiles.name`; `profile.country` -> `profiles.country` (only for EG/AE/SA; Other leaves it unset, `StepAbout.tsx:39`); `settings.baseCurrency` -> `profiles.base_currency`; `settings.language` -> `user_settings.language` (`lib/supabase/remote/mappers/profileMapper.ts:39-44`, `settingsMapper.ts:9`) |
| Lost / ignored | no city, no home country vs residence distinction; Other users get no `country`, so builder `facts.country` is null (`lib/budget/factsFromStore.ts:175`) |
| Assumptions | country implies currency; name prefill only from existing `profile.name` (default names `user`, `local` blanked, `StepAbout.tsx:18,31`) |
| Calculation | none |
| Reaches budget | `baseCurrency`, `country` via `buildFactsFromStore` |
| Buddgy can read | first name, language, base currency (`lib/buddgy/client/context.ts:129-132`); country via `get_profile` (`lib/buddgy/tools/specs/profile.ts`) |
| Bug | Writes `baseCurrency` directly, skipping `planBaseCurrencySwitch`/`cashThatFollowsBase` (`hooks/useBaseCurrencySwitch.ts:44-60`). System Cash is created at first pull with base at that time (`lib/accounts/actions.ts:34-43`, `hooks/useEnsureSystemCash.ts`), so it stays EGP for USD/AED users (qa P1 #2) |
| Skip/back/retry | no skip of the step itself; Continue disabled until a name; going back to it re-reads store values |

### 3.2 Goals (`StepGoals.tsx`)

| Aspect | Detail |
|---|---|
| Sees | five cards: see where money goes, stop running out before payday, save for something, get out of debt, build a budget that fits; pick up to two, third replaces oldest (`steps.ts:34-38`) |
| Stored | `financial_profile.onboarding.goals` (OnboardingGoal ids) and `financial_profile.priorities = prioritiesFor(goals)` (`StepGoals.tsx:32-37`) |
| Mapping | see: [], runout: ['safety'], save: ['goals'], debt: ['debt'], budget: [] (`steps.ts:22-28`) |
| Who reads | `StepBudget` chips (`StepBudget.tsx:53`); `buildFactsFromStore` -> `facts.priorities` (`factsFromStore.ts:214`) used by engine (`lib/budget/engine.ts:392,419,430`); `budgetMemoryLines` prints "Budget priorities" (`lib/budget/memoryLines.ts:38`), used only by the legacy voice/AI command path (`lib/ai/buddgyMemory.ts:30`, `lib/ai/runAiCommand.ts:175`), not by the gateway chat context (`lib/buddgy/client/context.ts:95-130` has no profile facts besides name/currency) |
| Lost | `see` and `budget` have no effect; goals never become Goal records (qa question 2); the Studio asks priorities again, because `priorities` is in the not-carried set (`lib/budget/flow/known.ts:6`) |
| Skip | Continue works with zero goals (priorities set to []) |

### 3.3 Accounts (`StepAccounts.tsx`)

| Aspect | Detail |
|---|---|
| Sees | three chips (Cash, Bank account, Wallet), a list of added accounts, "I'll add balances later", Continue disabled until at least one row (`StepAccounts.tsx:70-76,83-87`) |
| Mechanism | opens the shared `AddAccountSheet` (`components/features/accounts/AddAccountSheet.tsx`) with `initialKind`; sheet closes after each save (`:` footer `if (save()) onClose()`) so the user taps a chip again to add another |
| Several accounts? | Yes, but there is no "Add another" label or count until the reveal ("Across N accounts", `StepAccounts.tsx:48`). Confirms B04 as a discoverability gap, not a capability gap |
| Cards? | Not in the journey: the sheet's card section needs `onAddCard` or `pushCardStep`, neither is passed (`AddAccountSheet.tsx` `canCard`), so no "Add a card". Confirms B05; cards are modelled as `PaymentMethod` with `parentId` under bank/wallet (`lib/accounts/kinds.ts:10`, `store/types.ts:60`) |
| Types in journey | cash, bank_account, wallet. Store supports cash, bank_account, debit_card, credit_card, prepaid_card, wallet, bnpl, other (`store/types.ts:49-57`) |
| Balance + currency | `AmountHero` with currency picker for bank/wallet; default from provider country else base; cash uses Cash's own currency (`AddAccountSheet.tsx` `cashCur`). Opening balance via `setOpeningBalance` (`lib/accounts/actions.ts:18-20`); empty field becomes 0 (`typedOpeningBalance`) |
| Cash | `ensureCashAccount()` returns the user's system Cash (fixed id from `systemCashId`, `lib/accounts/systemCash.ts`), created untracked until a balance is set (`actions.ts:34-43`) |
| Stored | `payment_methods` rows (`openingBalance`, `openingAt`, `last4`, `label`, `parentId`) via `emitList` (`lib/supabase/remote/sync.ts:414`) |
| Reveal | total in base using `tryConvertCurrency` with fallback to raw balance when no rate (`StepAccounts.tsx:42`: unconverted amount weighed as base) |
| Reaches budget | `tracksAccounts` flag in the Studio known set (`known.ts:33-37`); balances are not budget inputs; savings-on-hand is asked again |
| Buddgy | `counts.paymentMethods`; account tools via store |
| Skip/back | "I'll add balances later" advances; Back from reveal returns to list |
| Later repeated | Flow card "Continue setup" if no account (qa question 1) |

### 3.4 Income and payday (`StepIncome.tsx`, `lib/onboarding/payday.ts`)

| Aspect | Detail |
|---|---|
| Sees | amount field labelled "Take-home pay each month" (so net by wording, not stored), day chips 1/15/25/28 plus "Other" number input, Steady/It varies segmented control, "I don't have regular income" ghost button |
| Frequency | None: always `recurringFrequency: 'monthly'`, `dayOfMonth`, `paydayDays: [day]`, `sourceType: 'salary'` (`StepIncome.tsx:47-50`). No weekly, biweekly or irregular. The store supports all three plus `irregular` (`store/types.ts:102,115-164`) |
| Pickers per frequency (outside onboarding) | monthly: `DayOfMonthSheet`; biweekly and weekly: `IncomePaydayGrid`, a 1-31 day-of-month grid where biweekly means 2 days of month (semi-monthly, 5th+20th) and weekly means 4 days of month (`components/features/income/PaydayFormBody.tsx:151-162`, `IncomePaydayGrid.tsx`, `lib/utils/paydaySchedule.ts:30-50,57-70`); irregular: none. Confirms B02: a weekly user is asked for days of the month, not a weekday, and "every 14 days" does not exist |
| Currency | Always base; `AmountField currency={base}` has no picker (`StepIncome.tsx:118`). Full sheet has a currency picker and "Received in" account row (`PaydayFormBody.tsx:104,154`). Onboarding never sets `paymentMethodId`, so the receiving account is unknown. Confirms B03 for income vs account vs planning currency |
| Net/gross | not asked or stored anywhere (label only) |
| Several sources | one only: `record.incomeSourceId` edits the same source on return (`StepIncome.tsx:35,51-54`) |
| "Varies" | stored as `financial_profile.incomeStability = 'variable'` (`:58`); not a field on the source. The Studio later overwrites it (qa P1 #5, `lib/budget/flow/toFacts.ts:49`, code check: stability defaults to `'fixed'` for Salary unless the answers hold it) |
| "No regular income" | `settings.noIncomeDeclared = true` -> `user_settings.no_income_declared`; does not remove a salary saved moments earlier (qa P2, `StepIncome.tsx:62`); adding any source clears the flag (`lib/store/useFinanceStore.ts:490+`); `useSetupProgress.hasPayday` needs a recurring source, so such a user is never "done" (`hooks/useSetupProgress.ts:53`) |
| Calculation | `dailyAllowance(balance, today, day)` = floor(total balance in base / days to next payday); deterministic, no AI, no weekend rule, no bills, no goals (`lib/onboarding/payday.ts:15-28`); the Paydays page applies a weekend shift, so figures disagree (qa P2). Shown on reveal and Flow first card (`FlowSetupState.tsx:78-80`) |
| Parsing | `parseFloat(amount)` (`StepIncome.tsx:42`); qa reports a thousands comma turns 5,000 into 5 |
| Stored | `income_sources` row; profile jsonb for stability; settings flag |
| Reaches budget | `projectedIncomeForMonth` -> `facts.monthlyIncome` (`factsFromStore.ts:162-164`); Studio shows `confirmIncome` instead of asking (`known.ts:17`, `nodes.ts:21`) |
| Buddgy | paydays line only in legacy memory block (`lib/ai/buddgyMemory.ts:55-57`); chat context gets computed income totals |
| Back | Back from reveal returns to the form; Back to earlier steps keeps the record |

### 3.5 Automation: SMS and notifications (`StepAutomate.tsx`, apps only)

Buttons on screen (native only; the step does not exist on web, `steps.ts:8`):

| Card | Button | Action |
|---|---|---|
| Bank text capture | "Turn on" | `askSms`: opens a sheet; Android = `SmsBrandIntro` (CTA "Turn on SMS tracking", link "Set up later", caption "Asks for SMS permission"), iOS = `SmsSetupGuide` (Shortcut walkthrough) (`StepAutomate.tsx:40,124-140`) |
| Bank text capture | "Not now" | `chrome.next` = leaves the **whole step**, so the reminders card is skipped too (`:101-102`) |
| Reminders | "Allow reminders" | `registerPushNotifications` which calls the OS dialog (`lib/native/pushNotifications.ts:71`); stores `push: 'allowed'` or `push: 'later'` + `pushLaterAt` (`:49-58`) |
| Reminders | "Not now" | `patch({push:'later', pushLaterAt})`, stays on the step (`:60`) |
| Footer | "Continue" | `chrome.next` (`:66`) |

Platform behaviour:

| Platform | Flow | On deny |
|---|---|---|
| Android SMS | Turn on -> intro sheet -> "Turn on SMS tracking" -> `sms.toggle(true)`: `checkSmsPermission` / `requestSmsPermission` (READ/RECEIVE SMS), `ensureIngestToken`, `setSmsEnabled`, `updateSettings({smsTrackingEnabled})`, `setDeviceCollectsSms` (`hooks/useSmsTracking.ts:207-244`) | `setError(permissionDenied)` but the onboarding passes `error` only to the iOS guide (`StepAutomate.tsx:140`), so Android shows nothing; the sheet already closed (`:43`). After permanent deny the button does nothing visible (qa P2) |
| iOS SMS | Turn on -> guide (intro, 5 Shortcut steps, Finish) -> `completeIosSetup` fetches token, `saveSmsToken`, `setIosSetupCompleted`, `setSmsEnabled` (`useSmsTracking.ts:79-91,284-298`). Shown as done only when verified by a received SMS (`StepAutomate.tsx:33`, "Not confirmed yet" otherwise). If `iosMajor` is undefined the sheet renders nothing (`:138`) | closing the guide leaves it off |
| Web | not offered; SMS setting only persists intent (`useSmsTracking.ts:~268`) | n/a |
| Push, all native | step button or app-start pre-prompt (`lib/native/NativeBootstrap.tsx:77`, `components/features/notifications/PushPrePromptSheet.tsx`); journey open defers the boot prompt (`lib/onboarding/pushPolicy.ts:9-13`) | "later" stored; re-asked after 30 days (`pushPolicy.ts:3,11`) |

Consent: SMS is never assumed enabled; both SMS and push require an explicit tap and an OS dialog. B06 findings from code: the step is one screen with two cards plus a footer Continue, so it is easy to scroll past; "Not now" on SMS and "Continue" do the same thing; there is no explicit per-feature "Later" for SMS besides "Not now"; denial feedback absent on Android. Android notification-listener capture does not exist (`docs/NOTIFICATION_LISTENER.md` says NOT IMPLEMENTED). Notification choices offered: one switch ("Payday and bill reminders", one OS permission). No separation of payday reminders, bill reminders, budget alerts, subscription alerts; those exist as settings flags (`store/types.ts` `subDueReminders`, `subPriceAlerts`, `goalProgressAlerts`, `goalAlerts`) but are not shown in onboarding. Confirms B07.

Funnel events: `onboarding_permission {kind, granted}` (`lib/onboarding/events.ts`); `onboarding_step_skip` is defined but never emitted.

### 3.6 Budget hand-off (`StepBudget.tsx`, `RevealScreen.tsx`)

| Aspect | Detail |
|---|---|
| Sees | "Want me to build your budget now?", chips (income amount, N accounts, chosen goals), a static sample bar (`SAMPLE`, fake shares, `StepBudget.tsx:15-20`), "Build my budget" / "Maybe later" |
| Action | `finish(true)`: sets `doneAt`, clears `skippedAt`, `settings.requestBudgetStudio()` with no handover, navigates to `/budget-setup`; `finish(false)` goes to `/flow` (`useOnboarding.ts:50-55`) |
| What is passed | nothing as a payload. The Studio rebuilds its state from stores: `createFlow('mixed', knownFromStore(facts, financialProfile, anyTrackedAccount, noIncomeDeclared))` (`components/features/budget/studio/StudioPage.tsx:80`, `useBudgetTakeover.ts:34-40`). Used: income (`known.ts:17`), incomeStability if set (`:19`), country/currency in facts, accounts exist flag, `noIncomeDeclared`. Not used: goals/priorities (not carried), payday day, receiving account, balances |
| Copy vs behaviour | `budget.lead` says "I'll only ask a few things" (`onboardingCopy.ts`), but the Studio always starts with the free-text opener (`StudioPage.tsx:353`) |
| Leaving Studio | returning shows the generic chooser, not the hand-off (qa Q7) |

## 4. Navigation and persistence behaviour

| Event | Behaviour | Ref |
|---|---|---|
| On-screen Back | goes to previous visible step (`goTo`) | `OnboardingJourney.tsx:51`, `JourneyFrame.tsx:29-32` |
| Header Skip | `leave()`: writes `skippedAt`, event `onboarding_skipped`, navigates `/flow`. Skips everything, not one step; no confirmation | `useOnboarding.ts:38-42`, `JourneyFrame.tsx:44` |
| Device back / iOS swipe | one back guard: step>0 -> previous step, step 0 -> `leave()` silently (`OnboardingJourney.tsx:53-61`). Sheets inside steps (`ModalShell` registers its own guard) normally take it first; qa reports back skipping an open sheet or reveal (P2) |
| Reveal sub-screens | not registered as steps: back from a reveal goes to the previous step instead of the form (qa P2, `OnboardingJourney.tsx:53`) |
| Leave dialog | copy exists (`leaveTitle`, `leaveBody`, `leaveStay`, `leaveGo`) but no component uses it |
| Double tap Continue | `next()` is not idempotent: `goTo(index+1)` computed from render-time `index` (`OnboardingJourney.tsx:45-49`); qa plausible P2 |
| Resume | record.step reopened on next launch via gate (`resume` state); `Continue setup` on Flow clears `skippedAt` (`useOnboarding.ts:45-48`). Step index is in synced profile, so a second device resumes too; the form state (typed text) is not |
| Retry | going back to Income edits the same source; Accounts edits are real rows, nothing duplicated |
| Reinstall / second device | profile, income, accounts, settings come back from server; SMS bridge token and permission are per device; push `later` stored in profile |

Persistence map:

| Answer | Store path | DB column |
|---|---|---|
| name | `profile.name` | `profiles.name` |
| country | `profile.country` | `profiles.country` |
| base currency | `settings.baseCurrency` | `profiles.base_currency` |
| language | `settings.language` | `user_settings.language` |
| goals, step, push, ids, times | `profile.financialProfile.onboarding` | `profiles.financial_profile` (whole jsonb replaced on each profile upsert, `profileMapper.ts:65`, diff-driven in `sync.ts:398-401`) |
| priorities, incomeStability | `profile.financialProfile.*` | same jsonb |
| accounts | `paymentMethods[]` | `payment_methods` |
| salary | `incomeSources[]` | `income_sources` |
| no income | `settings.noIncomeDeclared` | `user_settings.no_income_declared` |
| SMS intent | `settings.smsTrackingEnabled` | `user_settings.sms_tracking_enabled` |

Writes are store-first and synced by debounced diff, not per step transaction; on first sign-in the server profile wins over local (`lib/supabase/remote/merge.ts:57-60`). A failed first pull stops uploads (qa P1 #3). Because `financial_profile` is one jsonb replaced as a whole, a stale device editing any key can overwrite keys written elsewhere (inferred, not tested).

## 5. Domain type shapes the redesign builds on (`lib/store/types.ts`)

Abbreviated; `?` optional. "Unit" = non-currency units; "Prov" = provenance/source field; "conf" = a confirmed-at style field.

| Record | Key fields | Currency | Other unit | Prov | confirmedAt / updatedAt |
|---|---|---|---|---|---|
| IncomeSource (115) | id, name, amount, currency, isRecurring, recurringFrequency? ('monthly'\|'biweekly'\|'weekly'), irregular?, dayOfMonth?, paydayDays?[], paydayDriftDays?, effectiveStart, effectiveEnd?, sourceType? (salary, bonus, side_hustle, rental, investment, savings, debt, gift, refund, other), paymentMethodId?, linkedSavingsAccountId?, linkedDebtId?, sortOrder?, sharedPlanId? | yes | no (Currency union includes XAU/BTC but UI clamps) | none (sourceType is the kind, not provenance) | no confirmedAt; createdAt, updatedAt required |
| IncomeEvent (172) | id, templateId?, name, amount, currency, receivedDate, occurrenceDate?, status ('confirmed','projected','late','missed','partial'), paymentMethodId?, accountAmount?, exclusion? ('pass_through','own_transfer'), occurredAt? | yes | no | smsLogId?, smsFlags? | createdAt, updatedAt required |
| PaymentMethod (59) | id, name, type (cash, bank_account, debit_card, credit_card, prepaid_card, wallet, bnpl, other), currency, parentId?, paysFromPaymentMethodId?, openingBalance?, openingAt?, closedAt?, last4?, last4Aliases?, label?, trackSms?, excluded?, provisional?, isSavings? | yes (per account) | no | `provisional` = created from a bank text, unconfirmed | updatedAt?, createdAt? |
| Debt (857) | id, name, person, startingBalance, currency (DebtCurrency = 'EGP'\|'XAU'\|Currency), isGold, goldKarat?, receivedVia?, direction? ('i_owe'\|'they_owe'), debtType? (personal, installment, general, credit_card), relationship?, installmentCount/Frequency/Amount?, creditLimit?, paymentDueDay?, principal* leg fields, status? | yes | **gold: XAU with karat** (grams implied) | none | createdAt; updatedAt?, clearedAt? |
| DebtPayment (924) | id, debtId, date, amountPaid, paymentMethodId?, paymentCurrency?, originalAmount?, amountInPrimary?, rateAtEntry?, fundedFromSavings?, occurredAt? | via paymentCurrency | no | none | createdAt, updatedAt? |
| Subscription (342) | id, name, brandKey, planName, planId, catalogRegion, amount, currency, billingCycle, billingDay, startDate, nextBillingDate, paymentMethodId, status, tracking?, trialEnd?, sharedWith?, myShare?, priceHistory? | yes | no | brandKey/catalogRegion (catalog origin only) | createdAt; updatedAt? |
| RecurringExpense (315) | id, description, category, subcategory?, amount, currency, paymentMethodId, dayOfMonth, isActive | yes | no | none | createdAt?, updatedAt? |
| Goal (1130) | id, name, category (17 values), targetAmount\|null, currency, manualCurrentAmount, targetDate\|null, linkedSavingsAccountIds, linkedDebtIds, monthlyContribution, fundingMode ('share','fixed','manual'), sharePct, priority, status, frequency, planStart, achievedAt | yes | no | none | createdAt; updatedAt? |
| SavingsAccount / pocket (685) | id, name, category, type (bank, cash, gold, stablecoin, crypto, stocks, real_estate, other, vault), currency, currentBalance, goalId?, heldInPaymentMethodId?, karat?, isEmergencyCover?, yearlyReturn?, maturityDate? | yes | **gold as XAU grams + karat**; crypto currencies | none | createdAt; updatedAt? |
| InvestmentHolding (637) | assetType (gold, crypto, stock, property), quantity (grams/coins/shares/m2), currency, karat?, goldUnit? ('grams','pounds','ounces'), unitCost?, symbol? | yes | **yes, quantity with unit** | none | createdAt; updatedAt? |
| FinancialProfile (544) | housing?, dependents?, supportsOthers?, incomeStability?, hasCar?, priorities?[], securityLean?, investInterest?, cashHeavy?, closeMemory?, closedCycles?[], onboarding?, budgetProfile? (Record<string, string\|number\|boolean\|string[]>), learned? | none | none | none per key | none |
| BuddgyMemory (494) | id, text, kind ('fact','preference','constraint'), source ('budget','chat','settings'), status ('proposed','active'), planId? | no | no | `source` and `status` | createdAt, updatedAt required |

Gaps relevant to S1/S7/S8: no `confirmedAt` or per-record provenance on any financial record (only SMS-derived `smsLogId`, `provisional`, `categorySource` on expenses); no record for household, housing cost, or lifestyle beyond `UserProfile` columns (`household`, `lifestyleTier`, `monthlyRent`, `store/types.ts:982-1020`) and the untyped `budgetProfile` bag; gold exists as XAU currency on debts and savings and as quantity+unit on holdings, but nothing carries an original-amount-plus-converted-value pair (only `accountAmount`/`originalAmount` on events and payments). `UserProfile` also holds `emergencyFundConfig`, `zakatConfig`, `savingsSplit`, `defaultCarryPocketId`.

## 6. Findings B01-B08, B19, B20 mapped to code

| Id | Verdict | Root cause and refs | Affected |
|---|---|---|---|
| B01 salary asked twice | **Partially confirmed.** The amount is not re-asked: Studio shows `confirmIncome` "Your income is about X" (`lib/budget/flow/nodes.ts:21`, `known.ts:17`). But `incomeType` ("How do you earn it?", core tier), `payFrequency` and `payday` ("Which day of the month?") are asked because onboarding sets none of them as known (`nodes.ts:22-30`, `known.ts` has no payday/frequency), and the stability the user gave is overwritten (qa #5, `toFacts.ts:49`). Corrections made in the Studio are not stored when a source exists (`lib/budget/studioEntities.ts:81`, qa #7) | income source, financial_profile.incomeStability, Studio facts |
| B02 weekly/biweekly gets a monthly day picker | **Confirmed**, but not in onboarding (which is monthly only). In Add Income and Studio, weekly/biweekly use a 1-31 day-of-month grid (`PaydayFormBody.tsx:157-162`, `IncomePaydayGrid.tsx`, `paydaySchedule.ts:57-70`); biweekly = semi-monthly. Custom grid, not the app's date-picker pattern | IncomeSource.paydayDays, nextPaydays |
| B03 currencies not kept apart | **Confirmed.** Income fixed to base in onboarding (`StepIncome.tsx:48,118`); receiving account never asked; base currency only changeable through Other chips (`StepAbout.tsx:74-82`); Cash currency not following base (qa #2). Accounts sheet does keep per-account currency | settings.baseCurrency, Cash, IncomeSource.currency/paymentMethodId |
| B04 several accounts not obvious | **Confirmed as UX, capability exists** (`StepAccounts.tsx:83-100`; sheet closes after each save) | StepAccounts |
| B05 no cards, relationship unclear | **Confirmed.** Card section hidden because `onAddCard`/`pushCardStep` are not passed (`StepAccounts.tsx:108`, `AddAccountSheet.tsx` `canCard`). Model supports cards under accounts (`kinds.ts:10`); credit cards are also Debt rows (`debtType 'credit_card'`) | PaymentMethod.parentId |
| B06 SMS step overlooked, duplicate CTAs, consent assumed | **Partially.** Duplicate CTAs confirmed (`StepAutomate.tsx:66,101-102`). Consent is not assumed: OS prompts and explicit taps exist. "No explicit Later": SMS has "Not now" (which skips the step); Android sheet has "Set up later". Denial feedback missing on Android (`:140`) | StepAutomate, useSmsTracking |
| B07 reminders not separate | **Confirmed.** One generic "Payday and bill reminders" card with a single OS permission; granular flags exist only in Settings | user_settings alerts |
| B08 "Tell Buddgy about yourself" mandatory | **Confirmed (builder side).** The opener is "always asked" (`OpenerStep.tsx:31`), Continue needs a minimum text length, and "Continue without it" appears only after a failure or empty read (`:106-115`); `showOpener` (`StudioPage.tsx:353`) | Studio |
| B19 cannot go back / return to free text | **Partially.** On-screen Back steps through an in-memory `trail` (`StudioPage.tsx:86,293`). The trail is lost on resume, the opener cannot be reopened once `state.opener` is done (`:353`), and described facts are kept only as flow answers | Studio state (device-local 7-day draft) |
| B20 device back abandons silently | **Partially.** Onboarding: back steps back, and at step 0 leaves silently with `skippedAt` but progress is saved and resumable via Flow while the ledger is empty (`OnboardingJourney.tsx:53-61`). Studio: `useBudgetTakeover.ts:58-70` makes device back close the Studio to the chooser instead of stepping a question; the draft is kept 7 days locally (`budgetStudioDraft`) | both |

Other rows in scope: B09/B10/B11/B27 live in the builder and AI (audit 02). B16 subscriptions: not in the journey (confirmed, no step); B17 goal records: onboarding goals never become Goal rows (confirmed, qa Q2); B15/B13/B12/B14: not asked in onboarding at all (`FinancialProfile` has `housing`, `dependents`, `supportsOthers`, `hasCar` but onboarding writes none of them). B27: Buddgy chat context omits onboarding goals and `financialProfile` (`lib/buddgy/client/context.ts:95-130`; `get_profile` returns name, country, city, household, lifestyle, rent only).

## 7. Questions repeated, assumptions, what reaches the budget

| Information | Asked in onboarding | Asked again |
|---|---|---|
| Salary amount | yes | confirmed in Studio (not retyped) |
| Income type, frequency, payday day | day only | Studio asks type, frequency, day |
| Steady/varies | yes | Studio asks "Does your pay change" if not known; overwritten (qa #5) |
| Goals | yes (5 options) | Studio priorities (6 options), Goals page empty |
| Account balances | yes | Studio "how much do you have saved" always asked when accounts tracked (`known.ts:31-37`) |
| Country/currency | yes | none |
| Cash currency | no | wrong (EGP) for non-Egypt |

Assumptions made in code: monthly pay; net by label; balance spread evenly to payday ignoring bills (labelled "first estimate" only in a comment, `payday.ts:23`; user copy says "gets sharper once I know your bills", `onboardingCopy.ts` reveal.lead); unconverted balances counted at face value when no rate (`StepAccounts.tsx:42`).

## 8. Onboarding findings already in the other session's report (not re-verified)

From `../qa-test-suite-45min-2cd48d/docs/qa/campaign-2026-12-01-45min/REPORT.md` (that report uses row numbers and source tags, no ids of its own):

| Ref | Finding | Source tag |
|---|---|---|
| section 2, #2 | System Cash keeps EGP when onboarding sets another currency (`StepAbout.tsx:40`) | L1-4, A, C |
| #5 | "It varies" dropped once Salary picked in Studio (`toFacts.ts:49`) | C |
| #6 | New user gets "Salary is N days late" (`incomeOccurrences.ts:170`) | C |
| #7 | Income corrected in Studio never stored (`studioEntities.ts:81`) | C |
| section 3 | Flow setup card and Paydays disagree on next payday (`payday.ts`) | L1-1 |
| section 3 | "No regular income" after saving a salary keeps the salary (`StepIncome.tsx:62`) | A, C |
| section 3 | No-income user can never finish setup (`useSetupProgress.ts:53`) | L1-3, C |
| section 3 | Thousands comma turns "5,000" into 5.00 (`StepIncome.tsx:118`) | A |
| section 3 | Android back / iOS swipe skips past open sheet or reveal (`OnboardingJourney.tsx:53`) | A |
| section 3 | Double tap on Continue can skip a step or end onboarding (`JourneyFrame.tsx:50`, plausible) | A |
| section 3 | Android SMS denial gives no feedback (`StepAutomate.tsx:42`) | A |
| section 3 | Flow first card ignores weekly/biweekly/irregular (`FlowSetupState.tsx:35`) | A |
| section 3 | Focus drops to body after Continue | A |
| section 3 | Subscription catalogue ignores onboarding country | C |
| section 4 | Arabic wording items; "0 days to payday" on payday; Buddgy orb covers content at 390 px; emoji-only name blank | unverified |
| section 6 | Owner questions Q1 (Continue setup after "add later"), Q2 (goals only priorities), Q3, Q4, Q6, Q8, Q9 (`pm_default_cash` row) concern onboarding | owner questions |
| onb suite | `onb-3` C9b = known ONB-06 unchanged; `onb-5` H2 onward and `onb-8-native-sim` not run | S1 |

Lines in the report's section 2 and 3 were taken at their stated file:line; my own code reading agrees with #2, #5 (default 'fixed' branch), the no-income and SMS-feedback rows, and the double-tap and back-guard rows by structure only.

## 9. Not done

- No runtime execution (per rules); every verdict is code-reading.
- Android native code (`SmsReceiver`, manifest permissions) and the iOS intent were not read; behaviour described is from the TypeScript bridge and docs.
- Studio internals beyond the hand-off (engine, AI opener) left to audit 02.
- Server routes (`/api/analytics/onboarding`, `/api/flags`) not read.
