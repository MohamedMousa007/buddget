# Onboarding v2: skeptic review (2026-12-02)

Reviewer: independent skeptic (Opus). I had no part in the design. Sources read: `README.md`, `SCREENS_SPEC.md`, `council/round1-verdict.md`, `audit/D-qa-reconcile.md`, `audit/C-data-ai.md`, `BUILDER_GUIDE.md`, every `screens/*.html` (copy and notes), and the source files cited below. I ran no builds, tests or servers. Line numbers refer to the branch at f7b70a68.

**Verdict:** the shape is right: three real wins, a self-paced map, completion taken from saved data, no tour library, Insights deferred, and permissions asked only after a tap. Do not approve the mockups as they stand. Six of the promises they show the owner are false in today's code, two flows would quietly corrupt balances, and the phase plan leaves out native work and backend work that the copy depends on.

---

## Critical (fix before approval)

### C1. "Leave it empty and I'll learn it from your bank messages" is false, and an empty balance saves 0
- Evidence: in `acc-sheet` the helper reads "Optional. Leave it empty and I'll learn it from your bank messages." Yet `AddAccountSheet.tsx:60-64` has `typedOpeningBalance('')` return `0`, so the account is tracked at 0. The screen's own note says so ("An empty balance saves 0 here"), and that contradicts README §7 line 102 ("without it the account is untracked").
- SMS never sets a balance. `sms/balanceReport.ts` writes `account_balance_reports`, and those rows feed only gap detection (`accounts/gap.ts`), which needs a ledger that already has an opening balance. iOS users have no SMS at this step (the Shortcut lives in the map), web users have none at all, and Android users have not turned SMS on yet at step 1.
- Result: a user who skips the field gets "You can spend 0 EGP", and every expense drives CIB negative. The `acc-spot` copy and today's empty state (`accountsLtCopy.ts:365`, "buddget keeps it up to date from your bank messages") repeat the same over-claim.
- Fix:
  - On the tour path, treat an empty balance as **unset**, as the card-account step already does (`AddAccountSheet.tsx:157-161`), so the row shows "Set balance".
  - Make `isSetUpAccount` the completion signal only once a balance exists. Otherwise the guide asks once: "Add today's balance so I can show what you can spend."
  - Replace the helper with: "Optional. Without it this account stays out of your totals until you add it."
  - Show "kept up to date from bank messages" only while SMS is armed on this device.

### C2. Two notification promises have no sender behind them
- Evidence: `inc-spot` says "flag it if it's late". `inc-saved` asks "Want a nudge that morning, and a heads-up if it's late?" with the button "Turn on payday nudges".
- The only server alerts are in the `cron/notifications/route.ts` header (lines 7-8): recurring debt due or tomorrow, pay-back-by dates, month-end, plus subscription and goal alerts. `src/lib/notifications/*` has no payday or late-salary type. Local notifications cover only the Insights reminder (`native/insightsReminder.ts`).
- So the permission is requested for a feature that does not exist. That is a trust breach, and on iOS the system dialog is one-shot.
- A second promise is also wrong. `map-subs-done` says "I'll nudge you the day before each one", but `evaluateSubscriptionAlerts.ts:14` has `REMIND_DAYS = [3, 0]` (3 days before and on the day). That reminder is also gated by `dueReminders` and needs push permission, which the user may have declined at step 2.
- Fix, choosing either way:
  - (a) Add a `payday_today` / `payday_late` alert type to the notifications cron before v2 ships. This is a deep change: dedupe keys, a time-zone window, and mandatory tests.
  - (b) Rewrite the ask around senders that exist ("Reminders before bills and debt payments") and move it to the first moment one exists: the first subscription or debt with a due date in the map.
  - Either way, change the subscription line to "3 days before and on the day", and show it only if push is granted.

### C3. The Debts stop will move CIB's balance for debts the user had before today
- Evidence: `useAddDebtSheet.ts:503-504` turns the principal leg on by default via `principalMovesByDefault`. In `debts/principalLeg.ts:26-27`, that returns true whenever `Date.now() > account.openingAt`, which is always true minutes after the account step.
- `principalLegAt` (`:93-96`) then pushes any earlier date to `openingAt + 1 ms`, so the money still moves.
- In the persona, "Lent Ahmed 2,000" (a personal debt, they owe you) would take 2,000 out of CIB, and a family loan would add its principal in.
- This contradicts README §7 line 108 ("principal leg only when the user says the money landed in a tracked account"). It also breaks every later figure (29,199, "about 1,200 a day").
- Fix:
  - Default `principalMoved = false` whenever the borrow date is on or before the account's `openingAt`, and in the tour context generally.
  - Ask in one line: "Did this money go in or out of CIB after the balance you entered?"
  - Change `principalMovesByDefault` to compare the borrow instant, not `Date.now()`.
  - Unit tests are mandatory (financial logic). Add this to Phase 3 or Phase 5.

### C4. "Tell Buddgy instead" on Savings double-counts
- Evidence: verdict decision 3 and README §6 line 94 offer chat on Savings. The `add_savings_account` tool cannot set `heldInPaymentMethodId`; only `buddgy/tools/exec/goals.ts:418,478` sets it.
- A chat-created "15,000 emergency pocket in CIB" is therefore standalone, so net worth counts 44,199 + 15,000 and free-to-spend is not reduced (`savings/netWorth.ts:64`). That is the exact double count the design warns about.
- Fix: remove the chat option from Savings until the tool takes a `held_in` account (with a proposal preview reading "inside CIB, counted once" and a test). Keep chat on Income, Debts and Goals.

### C5. Irregular income: the average is thrown away and income is forced to 0
- Evidence: `inc-none` collects "Rough monthly average (optional)", then saves only `incomeType` (in the onboarding record) plus `settings.noIncomeDeclared` (README §7 line 105). The record shape in README §10 has no field for the average.
- `noIncomeDeclared` forces projected income to 0 (`utils/monthlyStats.ts:140-145`, `budget/factsFromStore.ts:150`). Meanwhile the model already supports this case: `IncomeSource.irregular` with `amount` as the monthly estimate (`types.ts:122-126`). The real income sheet even offers "How often → Irregular", and `inc-sheet` draws it.
- The design ends up with two paths for one fact that produce different data. A freelancer who types 8,000 gets a spend-basis plan and "Income 0".
- `inc-none-done` also promises "I'll learn your rhythm". No such learner exists.
- Fix:
  - "It changes month to month" with an average: create `IncomeSource{ isRecurring: true, irregular: true, amount }` through the existing sheet logic. The builder then receives an estimate, labelled as one.
  - With "rather not say": no source, and `noIncomeDeclared` stays false.
  - "Not earning": `noIncomeDeclared = true`.
  - "Someone supports me": an irregular source of type `gift` if an amount is given; otherwise treat it as not earning.
  - Drop "learn your rhythm".

### C6. Buddgy's "aha" answer uses a formula the app does not compute, and the persona figures ignore the first expense
- Evidence for the formula: in `buddgy-answer`, Buddgy says "29,199 free to spend until payday… about 1,200 a day". The notes say "the number has to be one the person can verify… change it if the real answer formula differs."
  - The chat context's `safe/day` is `suggestedDaily`, which is (month budget − spent) ÷ days left in the budget month (`monthlyStats.ts:163-171,311`; `buddgy/client/context.ts:45,117`). It is month-based and budget-based, not balance until payday. With no plan on day 1 it derives from income categories.
  - No tool returns "balance − pockets − dues before next payday".
- Evidence for the figures:
  - The 65 EGP Fayrouz Café expense is paid with the CIB debit card, which draws on its parent (`accounts/kinds.ts:15`, `drawsOnParent`). It carries an `occurredAt` after `openingAt`, so it is subtracted (`accounts/balance.ts:88-96`).
  - From `flow-first` on, CIB is therefore **44,134** and free to spend after the pocket is **29,134**. `map-savings-done` ("29,199 (was 44,199)"), `buddgy-answer`, `budget-handoff` ("CIB 44,199") and `BUILDER_GUIDE.md:67` are all wrong.
  - The "Checked: Accounts · Bills" footer also omits Savings and Debts, which the answer uses.
- Fix, choosing one:
  - (a) Build a read tool / derived figure "free until next payday" = tracked balances − held − card holds − dues before the next payday, with tests (financial), and make the answer cite it.
  - (b) Redraw the answer to what the app actually says today.
  - In both cases: correct the persona to 44,134 / 29,134, recompute per day ((29,134 − 1,615) ÷ days left ≈ 1,196, "about 1,200"), and list every source checked.

### C7. "Connected and checked" on Android needs native work the plan does not include
- Evidence: in `flow-sms-wait`, success shows only after "a check call to the server succeeds". `/api/sms/health` is called only from `ios/App/App/SmsCapacitorPlugin.swift`. The Android plugin (`SmsCapacitorPlugin.kt`) has no health method that uses the stored token.
- `saveSmsToken` returns `void` and silently returns early on a bad token (`native/smsTracker.ts:312-318`): that is ONB-07 itself.
- A web-layer call proves only the session, not what the native worker will send.
- Phase 0 lists "SMS token" for two Sonnet sessions with no Kotlin change and no native build.
- Fix: in Phase 0, add a Kotlin `checkHealth()` that calls `/api/sms/health` with the stored token and URL, as `SmsForwardWorker` does. Make `saveSmsToken` return a read-back boolean. Plan the native build and device verification (owner-triggered, both platforms). Until that build is installed, show "Bank messages are on" without "checked".

---

## Should fix

### S1. ONB-06 tap-through comes back, now landing on a permission prompt
- The guide docks just above the nav (`kit.css:57`), exactly where the sheet footers' Save buttons sit. When a sheet closes and the card appears with its primary button under the same finger, a double tap lands on it:
  - "Add account" → "Add my CIB card"
  - "Save expense" → "Continue" (skips the SMS offer)
  - "Add income source" → "Turn on payday nudges", which fires the **OS push dialog**. That OS prompt cannot be undone.
- Fix: give the card an input guard of about 400 ms after any ModalShell closes (reuse the ModalShell grace from the FAB ghost-click fix). Never make a permission-triggering action the primary button of a card that appears on sheet close. Add the double-tap case to the Phase 3 Playwright journey.

### S2. "You can spend 44,199" and day-1 net worth teach the wrong idea
- `acc-saved` reads "CIB is in. You can spend 44,199 EGP." On day 1 that is the whole balance, including rent and the WE bill due tomorrow. The Arabic says the same.
- The hero shows "Net worth 44,199" before debts are asked, so it falls later when valU (−12,000) is added. Users read that as losing money.
- Fix:
  - Title: "CIB is in: 44,199 EGP."
  - Introduce "free to spend" only at the pocket step, where it means something.
  - Label net worth "accounts only so far", or hide it, until the Debts stop is done or answered "none".

### S3. The credit-card path skips the owed amount, then the Debts stop counts the card as done
- `acc-card` draws a Debit | Credit | Prepaid toggle with network and last 4 only. A credit card's auto-created debt row starts at `startingBalance 0` (audit C §1, store `:742-760`), and the design says the Debts stop "never re-asks" card balances.
- Because `addPaymentMethod` creates a debt row, `debts.length > 0` also auto-completes the Debts stop.
- The real `PaymentMethodSetupSheet` already has owed-now and limit fields (`:139-140`).
- Fix:
  - Credit must show owed now, limit and due day (the real fields).
  - The Debts stop's completion should exclude auto-created card rows.
  - When a card row has 0 owed, the guide asks "Nothing owed on your CIB card right now?"

### S4. The SMS trust lines over-claim
- `flow-sms` says "Bank and wallet senders only" and "Personal messages never leave your phone".
- `android/.../SmsGate.kt` gates on **content** (an amount next to a currency, money verbs, OTP and marketing rejects), not on a sender allowlist. A friend's "sent you 500 EGP on InstaPay" passes.
- Fix: "Only messages that look like a bank or wallet transaction leave your phone. Codes and other texts stay here." Check that the Play Data safety form says the same.

### S5. The onboarding record schema differs between the README and the screen notes
- README §10 defines `phase: prefs|tour|map|done`, `paused`, `answers.<stop>`, `later[]`, `push`, `sms`, `tourOffered`.
- The notes use other names:
  - `phase: "stage-a"` (a-welcome)
  - `phase: "explore", done: []` (skip-explore)
  - `pausedAt` (leave-confirm)
  - `map.bills: "none"` / `map.debts` (none-*)
  - `budget.plan: "skipped"` (skip-budget)
  - `tourOffer: shown|dismissed|taken` (existing-user)
  - `notifications.permission: "denied"` (declined-push)
  - `sms.intent: "off"` (declined-sms)
- Today's push policy also stores `later` for 30 days and no "denied" state (audit A §3). The SMS on/off state already has a 3-fact model (wired, intent, armed; migration 0093).
- Fix: keep one canonical type in README §10 and correct the notes to match. Do **not** add `push` or `sms` keys to the record. Reuse the existing push-policy fields and the SMS intent so there is one source of truth.

### S6. `financial_profile` whole-object writes must be fixed in Phase 1, not left as an owner option
- v1 wrote the record about six times. v2 writes it at every step, pause, answer and "later", and in the same session as the Studio's `saveToProfile` and `learnHooks`.
- Merge prefers the server copy (`supabase/remote/merge.ts:51-59`), so a sync pull mid-tour can revert the local position, and two devices drop each other's keys.
- Fix: one migration with an `onboarding_patch(jsonb)` RPC that `jsonb_set`s only `financial_profile.onboarding` (grant `authenticated`, use `(select auth.uid())`), as a Phase 1 deliverable with tests.

### S7. No rollout plan; old native builds and v1 code will meet v2 records
- iOS 160/161 and Android vc14/15 embed the v1 web bundle. `writeOnboardingRecord` hard-codes `v:1` and spreads over the record. An old build on a second device can overwrite a v2 record, or open the v1 `/start` for a v2 user.
- The README has no `onboarding_v2` flag, kill switch or rollback SQL (v1 has them; see the onboarding-rollout memo). PERF-D2 (a cached failed flag load) means a flag can silently skip onboarding.
- Fix:
  - Add an `onboarding_v2` flag with a percentage rollout and rollback SQL.
  - Make the v1 reader treat `v >= 2` as done.
  - Bump `min_app_version` at release.
  - Fail toward showing onboarding for accounts younger than 24 h (README §13 already says this; make it a test).

### S8. The boot-time push prompt can kill the tour and ask before income
- `PushPrePromptSheet.tsx:33-36` writes `doneAt` for an account with no record ("keeps the journey from opening"). `NativeBootstrap.tsx:77` asks whenever `journeyOpen` is false.
- With the tour hosted in AppShell (not on `/start`), "explore on my own" users, or anyone whose v2 record is not written yet (slow flags, ONB-08), get the boot ask on first launch. Their answer writes `doneAt` and removes the pill and the map for good.
- Fix: suppress the boot ask while `phase !== 'done'` and for accounts younger than 7 days. Never write `doneAt` from the push path. Add a unit test in `pushPolicy`.

### S9. Trial disclosure: missing states, and cash-only users skip it
- `trial` assumes every user has Pro. `trial_claim` can return `unverified`, `already_claimed`, `daily_cap` or `billing_off` (`entitlements/trial.ts`). Invite redemption adds 7 days (audit A §4). The claim is silent and may land in a later session.
- `cash-only` goes straight to `inc-spot`, so the sheet never shows on that path.
- Fix:
  - Trigger it on the first saved record of any kind (account, cash amount, income, expense).
  - Render it only when `entitlement.status === 'trialing'`. Take days and date from `trialEndsAt` and read state; never re-claim.
  - Take the benefits line from plan rows. "The budget planner" exists on Free (limits are per plan, `entitlements/limits.ts:16-20`), so write "more budget-planner runs".
  - Consider showing it at `core-done` instead of as a no-close modal between steps 1 and 2: it breaks momentum, and "See what's in Pro" pulls users out of the core.

### S10. The budget handoff over-promises; Phase 5 is under-scoped
- `budget-studio` says "1 of 2" and "only the two missing questions". Today's builder also has:
  - the mandatory opener (`StudioPage.tsx:353-360`; STU-OPENER is an open owner decision)
  - per-plan questions it never carries over: priorities, saveTarget, cutFirst, debtStrategy, securityLean (`known.ts:7`)
  - up to `STD_BUDGET = 4` standard questions (`flow.ts:22`)
  - `savingsOnHand` when no pocket exists (`known.ts:33-37`)
  - debt APR (nowhere to store it)
- `budget-handoff` "replaces the intent chooser", but nothing supplies an intent, so it falls back to `'mixed'` (`StudioPage.tsx:80`).
- README §10 says `goals` is "kept from v1 for the budget intent (fixes ONB-01)", but no v2 screen writes `goals`. The fix is empty.
- Fix:
  - Derive the intent from map data: debts → `debt`, a goal → `goal`, otherwise `mixed`. Or show one intent chip row on the handoff.
  - Decide the opener for the tour path explicitly.
  - Change the copy to "a few questions" unless Phase 5 also skips the NOT_CARRIED questions.
  - Delete the `goals` field or write it.

### S11. The "You added" source chip is not always true
- The Dahab goal's 15,000 target and 2,143 a month were proposed by Buddgy and confirmed by the user (`map-goals` note). README §7 says "'You added' is true by construction".
- Fix: two chips, "You added" and "You approved Buddgy's suggestion". This costs one field on the goal (proposal source), or derive it from the proposal log.

### S12. Four progress counters disagree
- On-screen counters: the existing `SetupChecklist` / `FlowSetupState` (`useSetupProgress.ts:35-45`: accounts, sms (native), payday, budget, expense = 4-5 steps); `skip-explore` "0 of 3"; the pill "1 of 3 · 10%"; and the map "3 of 9".
- `core-done` "Later" leaves a "Set up buddget" card, while `skip-explore` gives a different card for the same idea. The map has no state for "0 of 3" (core not done).
- Fix: one `useJourneyProgress` behind every counter. Hide `SetupChecklist` on Flow while v2 is active and retire it after. Use one card design for "later" and "explore". Draw the map with core rows still open.

### S13. Countries whose currency the app does not support
- `a-country` lists all countries (Afghanistan, Albania, Algeria…). `Currency` has 13 fiat codes (`types.ts:1-20`). The mismatch dialog would offer "Switch to AFN".
- Fix: when the country's currency is unsupported, store the country anyway (ONB-02) and ask for the main currency from the supported list (default USD), with one line explaining why.

### S14. Touch targets below 44 px
- Guide links have `min-height: 28px` (`kit.css:82`: "Account or card?", "Tell Buddgy instead", "Add another account"). Chips are `height: 36px` (`kit.css:84`).
- Fix: 44 px hit areas through padding or `::before`, as `.ob-guide-x` already does (`kit.css:71`).

### S15. Arabic direction and register
- With the app's LTR rule, an Arabic sentence that starts with Latin renders in the wrong reading order: `acc-saved` "CIB صار عندي. يمكنك إنفاق 44,199 جنيهًا." puts "CIB" at the far left, so it is read last, and the period lands on the wrong side.
- "صار عندي" is colloquial, which breaks the BUILDER_GUIDE rule of Modern Standard Arabic.
- Fix: set `dir="auto"` (or `rtl` in Arabic) on text paragraphs only; layout stays LTR. Wrap names and amounts in `<bdi>`. Do one MSA pass over the guide copy.

### S16. Keyboard and large text with the card up
- `map-goals` keeps the card at the top while the text field is focused. At 320×568 with a 260 px keyboard there is no room for the field.
- The ring is skipped when the keyboard is open, but the card is not.
- Large Dynamic Type makes the card taller than the space above the nav.
- Fix: collapse the card to the pill while `visualViewport` shrinks. Cap the card height (for example 40% of the viewport) with internal scroll. Test at 320 with the largest text size.

### S17. Cash-only contradicts itself
- The copy says "skip and I'll start from zero". The note says "never a made-up 0".
- Skip leaves Cash untracked, so `isSetUpAccount` stays false (`kinds.ts:48`) and completion must come from `answers.accounts`.
- Expenses with no payment method then count against an untracked Cash, so they reduce no balance.
- Fix copy: "Add the cash you have now. Without it I'll track what you spend, but not what's left."

### S18. The phase plan leaves out work the design depends on
Not in §14:
- the payday alert (C2)
- Android `checkHealth` and the native build (C7)
- the principal-leg default (C3)
- chat savings (C4)
- the irregular income mapping (C5)
- the free-until-payday figure (C6)
- the `onboarding_patch` RPC (S6)
- the v2 flag, rollback SQL and `min_app_version` (S7)
- the boot-push suppression (S8)
- retiring `SetupChecklist` (S12)
- the second-open biometric offer (no offer flow exists today; only `api/biometric/*`)
- the day-7 Insights tip

Owner-triggered native builds and device verification of keyboard, back and SMS are also missing. Many of these are deep changes (tests mandatory under the repo rules), so the two Sonnet sessions in Phase 0 are under-sized.

---

## Nice to have

- **N1. Remove the "Pause setup?" dialog** (`leave-confirm`). Pausing deletes nothing, so a confirm is pure friction. Make ✕ collapse to the pill with a one-time hint. The design also has six different exit verbs (Later, Not now, I'm good for now, Pause, ✕, Done); use two.
- **N2. Shorten Stage A.** Drop theme (default System, in Settings) and "Also use USD" from first run. The language toggle appears on both Welcome and Prefs. Prefs could be a one-line confirm, "Egypt · EGP · English · Edit", which also cuts the network writes the screen must survive.
- **N3. Fix the time claims.** "About 3 minutes" (`a-welcome`) covers only the core, so say "about 3 minutes for the basics". "About a minute each" is optimistic for Goals, which needs an AI round trip.
- **N4. Stop counting "Meet Buddgy" as a step.** A task to "ask one question" inflates completion and uses quota. Keep it as an uncounted chip.
- **N5. Tighten the memory card.** "Things you ask me to remember" is not quite true: the budget Adjust sheet also writes notes (`AdjustSheet.tsx:81`, audit C §5). Write "Notes you approve".
- **N6. Celebrate only on the current step.** Records that arrive by sync or SMS while the user is on another step should mark that step done silently. Celebrating something the user did not just do is confusing.
- **N7. Fix the prompt priority wording.** `usePromptStore.ts:18` sorts lower numbers first, but README §9 says "highest". Make sure the tour never hides the `update` prompt or the forced-update gate.
- **N8. Fix the Insights tip note.** "once a day, at most 3 a day" contradicts itself (`insights-later`).
- **N9. Fix spec and screen drift.** SCREENS_SPEC #21 "next Dec 25" vs the screen's "Dec 24" (the screen is right); #43 "about 1,170" vs "about 1,200"; #45's question text; a-welcome `phase: "stage-a"`.
- **N10. Drop "(Android)" from the `flow-first` link.** The link shows only on Android, so the label is noise.
- **N11. Specify web behaviour.** The spec never says what web shows at the push moment (`inc-saved`). Hide the offer on web.
- **N12. `subscriptionAddOpen` is a boolean** (`useSettingsStore.ts:85`). Opening "on step 2 with Netflix prefilled" needs a payload; fold it into `tourIntent`.
- **N13. Decide whether language and theme sync.** `a-prefs` notes send them to "device settings", while README §7 sends them to `user_settings` (synced).

## Unverified (not asserted above)
- Whether `IncomeSheetForm` labels a monthly salary "About 32,000" (drawn in `inc-sheet`). If it does, it reads as an estimate for a fixed salary.
- Whether "Scan my SMS" on the Subscriptions empty state works on iOS and web.
- Whether the Play SMS permission declaration and Data safety entries match RECEIVE_SMS and the content gate.
- Whether the forced update goes through the prompt store or a separate gate (relevant to N7).
