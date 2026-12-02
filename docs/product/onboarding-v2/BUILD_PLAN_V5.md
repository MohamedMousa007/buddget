# Onboarding v5: build plan (components, data, phases)

**Status (2026-12-03):** design v5 is final pending owner approval.
- Rules: `V4_RULES.md` and `V5_RULES.md`, including the review decisions.
- Prototype: `docs/mockups/onboarding-journey-v5/`.
- The budget builder is built on top of this onboarding by the Buddget financial planning architecture session; see "Hand-over to the budget builder" below.

Principle: reuse first, then an additive variant (default unchanged), and a new component only when nothing fits. Every "new" item below was checked by grep for a near-duplicate.

## 1. Components

| Piece | Decision | Where |
|---|---|---|
| Spotlight: uniform dim, ring 6 px out (12 px on +), slow pulse, off with reduced motion | **NEW** `TourSpotlight` | `src/components/features/tour/`. Targets are marked with `data-tour-target="<id>"` on real elements (BottomNav tabs and FAB, header buttons, empty-state actions, ProfileDropdown rows). |
| Buddgy speaker bubble: avatar beside a content-width bubble, auto-placed beside its target or above an open sheet, one primary + one ghost | **NEW** `TourBubble` | Reuses `components/ai/BuddgyIcon.tsx` (all moods exist) and `ui/button`. `AIChatBubble` (orb tip) and `BuddgyHead` (tile) are different things and stay. |
| Tour bar: teal strip with the status bar, stop n/9, progress, Skip, ✕ | **NEW** `TourBar` | Reuses `ui/progress.tsx`. Tokens only (`--color-brand-primary` / `--color-brand-on-primary`). |
| Example-data badge | **REUSE** | `ui/badge.tsx` with an existing tone. Example rows are the real list components with fake props. |
| "Back to the guide" pill + nav lock | **REUSE** + **VARIANT** | `ui/PillButton.tsx`. `BottomNav.tsx` gets an additive `lockedExcept?: href`, default unlocked. Android back goes through `lib/navigation/backGuard.ts`. |
| Branded centred pop-up (bank messages) and compact pop-up (notifications) | **NEW** `BrandedPopup` with `size="compact"` | No centred hero pop-up exists (`DialogProvider` is title + body only; `ModalShell` is a bottom sheet on mobile). The notification logic is extracted from `notifications/PushPrePromptSheet.tsx` and shared, not forked. |
| Tour state | **NEW** store `lib/onboarding/tour.ts` + **extend** `OnboardingRecord` (`lib/store/types.ts`) with `tour: { stop, paused, status: Record<stop, 'done' \| 'none' \| 'skipped'> }` | Rides the existing synced `financialProfile.onboarding`. Real data is checked on resume (for example, an account exists, so Accounts is done). **No new table**, so no migration. If a column is ever needed, it follows the migration-first rule. |
| Setup progress over the 9 stops | **VARIANT** (needs owner OK): a second pure function `computeTourStops()` beside `computeSetupSteps` in `hooks/useSetupProgress.ts` | Behaviour of the existing 5-step checklist stays until switched. On web the SMS stop is dropped (8 stops). |
| Flow setup card + "Resume the tour" | **VARIANT** `features/onboarding/FlowSetupState.tsx` (this is the Flow card, not `SetupChecklist`) | Adds rows from the 9 stops and a Resume action when paused. |
| Profile menu "Finish setup" row ("n of 9 done", bar) + opens by itself, animated | **VARIANT** `layout/ProfileDropdown.tsx` (row exists; only its source changes) + additive `openAnimated` | `ProfileDropdown.test.tsx` gets a case. |
| `SetupChecklist` / `SetupChecklistSheet` | **VARIANT** | Rows from the 9 stops, "Later" state, Resume CTA. |
| Start screens: welcome, preferences, vision | **NEW screens, REUSE parts** `features/tour/start/*` | `BuddgyHead`, `CountrySelect`, `CurrencyField`, `SegmentedControl`; logic from `onboarding/StepAbout.tsx`. |
| Goal question: type chips + "tell Buddgy" box, opens the real add-goal flow | **VARIANT** `goals/GoalsEmpty.tsx` (`embedded` + `onSkip`) | Opens `goals/new/NewGoalFlow`. |
| Debt question: four visual cards | **NEW** `DebtTypeCards` (illustrations) + **REUSE** `SelectableCard` and `debts/redesign/AddDebtOptionSheet.addDebtTarget()` | "Lent" has no `AddDebtKind`; map it to the existing personal/lend form or add the kind (owner OK). |
| Account, card, bank picker | **REUSE** untouched | `accounts/AddAccountSheet`, `payments/PaymentMethodSetupSheet`, `payments/ProviderPickerSheet`. |
| Income source | **REUSE** `modals/AddIncomeSheet`, `income/IncomeSourceTypePicker` | The "What's your income like?" (irregular) sheet is **NEW**: check `PayCycleSheet` first. |
| Subscriptions catalog + sheet | **REUSE** `subscriptions/AddSubscriptionSheet` (catalog, configure), `SubscriptionsEmpty` | **NEW flag** `SUBS_SMS_SCAN` (off): hides "Scan my messages" and adjusts the empty state. |
| Savings: types empty state, chooser, pocket | **REUSE** `savings-v3/AddHoldingSheet`, `PocketFormSheet` | Empty state: Goal tile replaced by a savings type (**edit to an existing screen: owner OK**). Live prices: gold, stocks, crypto (`runPriceRefresh`). |
| Quick add menu | **REUSE** `modals/QuickAddFAB` | Only the target attribute is added. Hold-to-talk is `hooks/useVoiceHoldGesture` (600 ms). |
| Voice practice: record | **VARIANT** `voice/VoiceRecordOverlay` + `hooks/useVoiceExpense` with `practice` mode | Never writes an expense, transcript or audio. **Deep technical: tests mandatory.** |
| Voice practice: result (quote chip, `TransactionRow`, pill actions) | **NEW** `voice/VoicePracticeResult` = `ModalShell` + `V3SheetHeader` + `transactions/TransactionRow` | Keeps `VoiceRecapEditor` unreshaped. Restyling the live recap the same way is a separate, owner-approved variant. |
| Pro card at the finish | **REUSE** `membership/ProMemberCard`, `FlipCardRig` | The pause variant may need an additive `size` prop. |
| Budget hand-over | **REUSE** `budget/builder/CreateChooser` | The intent cards open the deterministic builder (other session). |
| Motion (arrive, data-appears pop, menu open) | **REUSE** `app/buddgy-motion.css` + a tour-scoped CSS file for the new keyframes | Reduced motion means no animation at all. |
| Rewards renamed Tiers | **Copy change** `lib/i18n/rewardsCopy.ts` (`title`, `hubRow`) + `membershipCopy.ts` ring aria, EN/AR (المستويات) | UI-only; v5 is its mockup. |

**New components (final, 7):** `TourSpotlight`, `TourBubble`, `TourBar`, `BrandedPopup`, `DebtTypeCards`, `VoicePracticeResult`, and the tour store. Nothing else is new.

## 2. Duplications to settle (not to grow)
- `FlowSetupState` and `SetupChecklist` each keep their own copy/icon maps for the same steps. Both read `computeTourStops()` and one shared copy map.
- `components/features/onboarding/` holds the old 6-step journey (`OnboardingJourney`, `Step*`). The new tour replaces it behind `onboarding_v2`, and the old one is removed after rollout. **Owner decides.**
- Push permission is asked from `PushPrePromptSheet` and `StepAutomate`. Extract one helper before `BrandedPopup` uses it.
- Three add-card entry points (`AddPaymentMethodSheet`, `AddCreditCardSheet`, `PaymentMethodSetupSheet`): the tour uses the account sheet's card step only, and adds no fourth.

## 3. Needs owner approval before build
1. `computeTourStops()` (9 stops) replacing the 5-step checklist.
2. Savings empty state without the Goal tile.
3. "Lent" in the debt cards (new kind or mapping).
4. ProfileDropdown opening by itself during the tour.
5. Retiring the old onboarding journey after rollout.
6. Rename Rewards to Tiers (copy only).

## 4. Phases (each one PR, tested per the repo's risk rules)
1. **Tour core:** store + record field, `computeTourStops()`, `TourSpotlight`, `TourBubble`, `TourBar`, `data-tour-target` marks.
   - Tests: unit tests for status/resume logic; a Playwright journey for pause, resume and back.
2. **Start + Flow + voice practice:** start screens, goal/debt questions, + menu stop, `practice` mode, `VoicePracticeResult`.
   - Tests: voice practice writes nothing (integration).
3. **Accounts + bank messages:** example then empty, add-more with nav lock, `BrandedPopup`.
   - Native check: SMS permission on device.
4. **Income + subscriptions:** menu opens animated, `SUBS_SMS_SCAN` flag, irregular-income sheet.
5. **Savings + debts + goals:** types empty state, chooser, "No debts", Tiers rename.
6. **Finish:** compact reminders pop-up (shared push helper), Pro card, home landing, Finish setup everywhere.
   - Then hand over to the budget builder.

Gate per repo rules: no tests or dev servers until the owner says; then `npm run verify` and dev.buddget.app runs.

## 5. Hand-over to the budget builder
The builder starts from the Budget empty state's intent cards (`CreateChooser`). By then the tour has written:
- Profile: country, currency, secondary currency.
- Goal(s): Dahab 15,000 by Jul 2027.
- Debts and lent money: valU, Ahmed.
- Account(s) and balance: CIB 44,199.
- SMS state.
- Income source: salary 32,000 on the 25th, payday snapped to Thu 24 Dec.
- Subscriptions: Netflix 165.
- Savings: an Emergency pocket of 15,000 inside CIB.

The builder must ask only what is still missing. Budget counts as done in Finish setup only when a plan is approved.
