# Your first buddget journey — onboarding v2 design package

Status: **design for approval** (2026-12-02). No production UI has been changed. Prototype: `docs/mockups/onboarding-v2/index.html` (open in a browser; toggles for light/dark, EN/AR, 393/360/320, before/after and board views).

| File | What |
|---|---|
| `README.md` (this) | Recommendation, journey, architecture, data, permissions, trial, analytics, risks, plan |
| `SCREENS_SPEC.md` | Every screen in order, its copy and where each action goes |
| `council/round1-*.md` | The council brief, four positions and the verdict that shaped the journey |
| `audit/A–E` | Repo audits: onboarding core + settings + trial (A), screens + Buddgy assets (B), data + AI + budget inputs (C), QA reconcile (D), UX research (E) |
| `docs/mockups/onboarding-v2/` | Clickable prototype, kit, builder guide |

---

## 1. Executive recommendation

Replace the six-screen `/start` wizard with **one short preferences screen, then Buddgy walking the user through the real app**: three guided core steps that each save a real record (an account, an income, a first entry), then a **money map** the user completes in any order (bills and subscriptions, debts, savings and wealth, goals, meeting Buddgy, a budget plan). Buddgy is the guide: its orb moves into a docked card, points at the real control with a single focus ring, gets out of the way while the real sheet is open, and reacts to what was actually saved.

Why this shape (council, all three outside voices agreed): eight forced stops lose people between stops 3 and 6; three real wins plus a self-paced map keeps the full scope without forcing it. Every destination the owner listed is designed; only the forcing changed. Insights is left out of first run because it says nothing true on two days of data.

Build it by **evolving the existing onboarding** (record, eligibility, Buddgy assets, setup progress, push policy, SMS guides), not as a parallel system. No database tables are needed for v1; one small migration extends the analytics step list.

## 2. Problems with today's journey (verified in code, `audit/A`, `audit/D`)

- It teaches by questionnaire in a separate frame, then drops the user into an app they have not seen. Accounts and income are entered in mini-forms that differ from the real sheets.
- Open bugs on exactly this path: goals ignored by the budget (ONB-01), country/currency mismatch (ONB-02), payday validation (ONB-03), SMS "Not now" and skip analytics (ONB-04/05), double tap through the account sheet (ONB-06), SMS shows Done without a stored token (ONB-07), blank `/start` while the flag and sync load (ONB-08), iOS guide cannot be reopened (ONB-09), stored language ignored (ONB-10), hardware/browser back (UI-19, UI-05), 320 px clipping and keyboard over CTAs.
- Push and SMS are asked together on one "Automate" screen, before the user has seen any value; push is also asked at boot by a second path.
- The Pro trial already runs from first launch (30 days, no card) and nobody is told.
- The Budget Builder re-asks income type, pay frequency and payday even when an income source exists, and its entity creation is all-or-nothing per kind.

## 3. The concept

**Using buddget is how you learn it.** Each step happens on the real screen, with the real sheet, and ends in a real record. Buddgy explains in one or two sentences why the thing matters, then notices what you saved ("CIB is in. You can spend 44,199 EGP.").

- **Stage A, Make it yours** (≈40 s): Welcome, then one screen of smart defaults: name from sign-in, country → currency (with a mismatch check), extra currencies, language (read from storage first), look System/Light/Dark with live preview. Nothing waits for the network.
- **Core, three guided steps**: Where your money lives (account + linked card) → How money comes in (salary + payday, or "no regular income") → How money moves (first expense; Android can switch on bank messages).
- **Money map**: Bills & subscriptions → Debts → Savings & wealth → Goals → Meet Buddgy → Your budget plan (recommended order, any order allowed). On iOS it also offers the bank-message Shortcut.
- **Settings discovery**: one closing pointer at the avatar ("Everything you set today lives here") and a "Take the tour again" row.
- **Later**: Insights is introduced by Buddgy's existing tip bubble after about 7 days and 10 entries.

## 4. Journey map

```
Sign up ─► Welcome ─► Make it yours ─► Flow (home, Buddgy arrives)
                                          │
              ┌───────────── Core (guided, 1 of 3 … 3 of 3) ─────────────┐
              │ Accounts: focus ring → real AddAccountSheet → saved → card │
              │   └─ first save ─► Pro disclosure (once)                   │
              │ Paydays: ring → real income sheet → saved → push offer     │
              │   └─ "No regular income" → irregular / none / supported    │
              │ Flow: ring on + → Quick add → expense → first entry        │
              │   └─ Android: bank messages offer → permission → verified  │
              └────────────────────────────┬──────────────────────────────┘
                                           ▼
                     Money map (any order; each stop = same guide pattern)
         Bills & subs · Debts · Savings & wealth · Goals · Meet Buddgy · Budget plan
                                           ▼
                     Settings pointer ─► app as usual (orb, tips, pill if paused)
```

Exits at every point: ✕ on the card asks "Pause setup?" once; "Later" collapses the card to a pill beside the orb; the next launch resumes from the record plus real data.

## 5. Conditional paths and skips

| Situation | What happens | Stored |
|---|---|---|
| Cash only, no bank | "Cash only" tracks the System Cash account; no fake bank | `answers.accounts = 'cashOnly'` |
| No card | "No card" moves on | nothing |
| No regular income | Choose varies / not earning / supported; optional rough average or "rather not say" | `answers.income`; builder gets `none`, never unknown |
| Declines push | One calm line, Settings path, never re-asked in flow | `push: 'denied'` (existing push policy) |
| Declines SMS (Android) | Manual entry and Buddgy remain | `sms: 'denied'` |
| iOS bank messages | Never inside the core; a money-map item for the Shortcut | — |
| No subscriptions / debts / savings | "I don't have any" counts as complete, positive mood | `answers.<stop> = 'none'` |
| Skips the budget | Tracking works fully; Budget button keeps its dot; map item stays | `later: ['budget']` |
| Explore on my own | No guide; a slim "Set up buddget · 0 of 3" card and the orb tip | `phase: 'map'`, `skippedAt` |
| Leaves midway | Pill beside the orb; next launch: "Picking up where we stopped" | `paused`, `at` |
| Second device | Same record (synced) + real data decide the position | — |
| Existing user | Never auto-started; dismissible "New: a guided tour" card and Settings row | `tourOffered` |

## 6. Buddgy guide specification

**Pieces (proposed components, built from existing parts):**
- `BuddgyGuide` card: `bg-card`, border, radius 22, the tip-bubble shadow; the orb's face (BuddgyIcon 34 in a 46 px ring per the existing OrbRings spec) sits on the card corner, so the orb visibly moves into the card. Eyebrow + three progress segments + pause ✕; title (17/650), one or two lines of text, a primary action, one ghost action, an optional links row ("Tell Buddgy instead", "Account or card?").
- `FocusRing`: one measured rect around a real `[data-tour]` element: 2 px teal ring with a 3 px gap, a light dim over everything else, two soft pulses then still. Pointer events pass through; any tap clears it. Skipped when the target is missing, the keyboard is open or reduced motion is on. The page scrolls the target above the card first.
- `GuidePill`: the existing orb tip bubble shape with a progress ring, label and "Resume".
- `x-saved` line: a short dark pill under the header after a save.

**Motion** (reuses `buddgy-motion.css` and the orb's springs): card rises from the orb spot (spring 520 ms), lines fade up 70 ms apart, face pops with `bg-face-in`. Moods: arrival `talking`, greeting `wink`, after a save `done` then `happy`, "I don't have this" `happy` (never worried), waiting `thinking`. Eyes look toward the target (`look`), the same mechanism the orb uses for taps. Reduced motion: crossfades only.

**Rules:** no focus trap; the app stays usable; the card hides while any sheet is open and returns when a record is saved; Back collapses the card to the pill before it navigates; one card at a time; never covers its own target (placement flips to top when the target is low, e.g. the + button); 44 px targets; `role="dialog"` with a live region announcing each step; Arabic copy with the app's LTR layout rule.

**Completion** comes only from saved records (`paymentMethods.some(isSetUpAccount)`, `incomeSources.some(isRecurring)`, `expenses + incomeEvents > 0`, `subscriptions`, `debts` (card path counts), non-vault `savingsAccounts` or `investmentHoldings`, `goals`, a Buddgy question asked, a live budget plan), never from a sheet closing.

**Conversation as an input:** on income, debts, goals and savings, "Tell Buddgy instead" opens the chat seeded with the question; the existing proposal card creates the record after approval. Accounts and opening balances stay on the form (chat cannot create them today).

## 7. Financial data capture → canonical entities (`audit/C`)

| Collected | Saved by | Entity | Notes |
|---|---|---|---|
| Name | `updateProfile` | `profiles` | prefilled from sign-in |
| Country, main currency, extra currencies, language, theme | `updateSettings` / `updateProfile` | `profiles`, `user_settings` | theme `system` needs the settings type and merge to accept it |
| Account + balance today | `addPaymentMethod` (existing sheet) | `payment_methods` (`openingBalance` + `openingAt`) | balance optional; without it the account is untracked, so the copy says "I'll learn it from bank messages" |
| Card | same sheet, card step, `parentId` | `payment_methods` | a credit card auto-creates its debt row: the Debts stop reads it and never re-asks |
| Salary + payday | `addIncomeSource` (existing sheet) | `income_sources` | currency of the income is the income's; receiving account is a separate field |
| No regular income | onboarding record answer + `settings.noIncomeDeclared` | — | no fake source |
| First expense | `addExpense` | `expenses` | |
| Subscriptions / bills | `addSubscription` (creates its recurring expense) | `subscriptions`, `recurring_expenses` | |
| Debts | `addDebt` / option sheet | `debts` (+ principal leg only when the user says the money landed in a tracked account) | interest rate never required |
| Pocket inside an account | `addSavingsAccount` with `heldInPaymentMethodId` | `savings_accounts` | an earmark, counted once inside the account |
| Gold / investments | `addInvestmentHolding` | `savings_holdings` | |
| Goal | goal flow / chat | `goals` | no allocation implied until funding is set |
| Explicit "none" answers, position, deferrals | onboarding record | `profiles.financial_profile.onboarding` | |

Buddgy memory stays for preferences and rules the user asks it to remember; amounts and records never go there (cap 40 × 280 chars).

**Budget handoff:** reads the records above and shows each fact with its source ("You added"), then asks only what is missing (housing, household). Required builder changes: derive `incomeType`, `payFrequency`, `payday` in `knownFromStore` from income sources; take `none` from the record; match `studioEntities` per record instead of "only if none of that kind exists"; let a declared no-income user build without the housing gate. A full provenance registry (`profile_facts`, from the paused planner package) is **not** needed for v1: today every fact onboarding collects is a user-entered record, so "You added" is true by construction.

## 8. Reuse map

| Need | Reused | New (additive) |
|---|---|---|
| Entry, eligibility, server-hydration guard | `OnboardingGate`, `OnboardingRoute`, `eligibility.ts`, `held.ts`, `useOnboardingState` | v2 record fields |
| Preferences | `StepAbout` controls, `CountrySelect`, `SegmentedControl`, `SelectableCard`, `OptionChip` | `PrefsScreen` replaces the six-step frame |
| Guide | `BuddgyIcon` moods, `buddgy-motion.css`, orb springs and tip bubble, `useBuddgyMood*` | `BuddgyGuide`, `FocusRing`, `GuidePill`, `TourHost` |
| Real add flows | `AddAccountSheet`, `ProviderPickerSheet`, card step, `IncomeSheetForm`, Quick add, `ExpenseSheetForm`, `AddSubscriptionSheet`, `AddDebtOptionSheet`, `AddHoldingSheet`, goal flow | `data-tour` attributes; an "open intent" so the guide can open page-local sheets |
| Progress | `useSetupProgress`, `SetupChecklist`, `FlowSetupState` | `useJourneyProgress` (adds map stops), `MoneyMapSheet` |
| Permissions | `PushPrePromptSheet` + `pushPolicy`, `onboarding/sms/*` | token verification before success |
| Chat | `openAiChatWithSeed`, `ProposalCard` | intro thread for "Meet Buddgy" |
| Trial | entitlement `trialEndsAt` | disclosure sheet |
| Analytics | `events.ts`, `track.ts` | new step keys |
| Retired | `JourneyFrame` six-step shell, `StepAccounts`, `StepIncome`, `StepAutomate` screen, `StepBudget`, `RevealScreen` (logic kept where useful, e.g. `payday.ts`) | |

## 9. Architecture

- **Steps registry** `src/lib/onboarding/tour/steps.ts`: one object per step: `id`, `route`, `anchor` (`data-tour` key), copy keys, mood, `primary` (an open-intent id), `done(store)`, `next`. Pure and unit-tested.
- **TourHost** (mounted once in `AppShell` beside the orb): reads the record and route; renders `BuddgyGuide` / `FocusRing` / `GuidePill`; navigates with the existing `navigate()`; registers a back guard while the card is open; hides while `activeModal` or any ModalShell layer is open; subscribes to the finance store and runs `done()` to celebrate and advance. Drives the orb mood through `useBuddgyMood*`.
- **Anchors**: about 14 additive `data-tour="…"` attributes on existing controls (no component reshapes).
- **Open intents**: a tiny store slice `tourIntent` that pages consume on mount to open their own sheet (Accounts add, Goals new flow); Subscriptions already has `subscriptionAddOpen`.
- **Prompt stack**: register a `tour` source with the highest `PROMPT_PRIORITY` so other prompts never stack on the guide; Buddgy nudges stay suppressed while the tour is active.
- **No external tour library**: the needs are one ring, one card and store subscriptions; a library would fight ModalShell, the in-memory router and RTL text.

## 10. Onboarding state changes

```ts
financialProfile.onboarding = {
  v: 2,
  phase: 'prefs' | 'tour' | 'map' | 'done',
  at?: 'accounts' | 'income' | 'firstEntry',          // core position
  answers?: Partial<Record<StopId, 'none' | 'cashOnly' | 'irregular' | 'supported'>>,
  later?: StopId[],
  paused?: boolean,
  trialSeenAt?: string,
  push?: 'granted' | 'denied' | 'later', pushLaterAt?: string,
  sms?: 'on' | 'denied' | 'later',
  goals?: OnboardingGoal[],                             // kept from v1 for the budget intent (fixes ONB-01)
  startedAt: string, doneAt?: string, skippedAt?: string,
}
```
- Status of each stop is derived: done (record exists or `answers` set), deferred (`later`), not started; "needs attention" for a failed SMS link.
- v1 → v2 migration in the reader: `step` maps to the nearest `at`; `doneAt` stays done.
- Writes go through one `writeOnboardingRecord` that spreads over the previous record (it hard-codes `v:1` today: fix). Risk: `financial_profile` is replaced whole, so two devices can drop each other's keys. Mitigation for v1: write only the `onboarding` key through a small `jsonb_set` RPC (one migration), or accept and document; **owner decision** (see risks).

## 11. Permissions and trial

- Push: offered after an income with a payday is saved ("Want a nudge that morning?"), OS dialog only after our button; reuses `pushPolicy` (30-day "later"); the boot-time ask stays suppressed while the tour is active.
- SMS: Android only, inside core step 3, success only after the ingest token is stored and verified (fixes ONB-07), then "Waiting for your first bank message". iOS: Shortcut as a money-map item with a reopenable guide (fixes ONB-09). Web: not offered.
- Biometrics: offered on the second app open, never in the journey.
- Trial: the existing server grant (30 days, no card, back to Free) is disclosed once after the first saved record: "Pro is on, on us. No card, nothing to cancel. Ends on {trialEndsAt}." Days left come from the entitlement. Never "earned", "unlocked", "reward" or "free trial"; nothing starts a store purchase. Repeated as one line in the finale and in Settings › Plan.
- **Owner decision:** keep the grant at first launch, or start it at the first saved record (fallback after 24 h) so drifting users don't burn it. Server change; not assumed.

## 12. Analytics

Extend the whitelisted events (step keys and booleans only; no amounts, no message text):
`onb_prefs_done {changed_currency, changed_language, theme}` · `onb_step_view {step}` · `onb_step_done {step, via: form|chat|none}` · `onb_step_later {step}` · `onb_paused {step}` · `onb_resumed {step, device_changed}` · `onb_trial_seen` · `onb_perm {kind: push|sms, outcome: granted|denied|later}` · `onb_map_open` · `onb_budget {action: started|built|deferred}` · `onb_buddgy_question`. The migration 0161 step list and `STEP_KEYS` are extended; `onboarding_step_skip` (allowed, never sent) is finally sent.

**Activation** (not "finished the tour"): within 7 days, at least one account or cash-only, an income or a "none" answer, and 3+ entries on 2+ different days. Budget built is tracked separately.

**Dashboard** (admin portal, from `app_activity_days` + onboarding events): funnel by step with median time per step; where people pause and whether they resume; "none" vs added per map stop; entities added per user; D1/D7/D30 retention for activated vs not; retention for budget built vs deferred; permission opt-in by platform.

## 13. Risks and open decisions

| Risk | Mitigation |
|---|---|
| Guide overlays on real screens multiply layout bugs (320 px, keyboard, nested sheets) | Phase 0 fixes the open QA items first; ring is optional, card is the guide; Playwright journeys on dev at 320/393 |
| Returning user treated as new before data loads | keep `eligibility.ts` server-hydration guard; new accounts only; fail open only for accounts < 24 h old |
| Double counting (card debt, held pockets) | Debts stop reads cards first; pockets only as earmarks; copy says "counted once" |
| Trial copy misleads | dates from the entitlement; wording rules above |
| `financial_profile` whole-object writes | owner decision: small RPC vs accept |
| Users with nothing to enter | "none" answers count as complete and reach the builder |
| Store review (trial wording) | no store offer involved; still check Apple 3.1.2 wording before release |

**Owner decisions needed:** (1) approve the mockups; (2) trial grant timing; (3) `financial_profile` write RPC now or later; (4) proposed "Someone owes me" row in the debt type sheet; (5) whether the tour card is offered to existing users at all.

## 14. Work breakdown (after approval)

| Phase | Work | Owner (model) | Files | Tests (repo risk rules) |
|---|---|---|---|---|
| 0 | QA prerequisites: blank `/start` skeleton + bounded wait, language read, country/currency, payday validation, double tap, keyboard/CTA, back, 320 px, SMS token | 2 Sonnet sessions split by files | onboarding/*, accounts sheet, sms/* | targeted tests per bug (deep items mandatory) |
| 1 | Record v2 + migration, steps registry, `useJourneyProgress`, analytics keys + migration | Opus lead | `src/lib/onboarding/**` | unit: migration, derivation, eligibility unchanged |
| 1 | `TourHost`, `BuddgyGuide`, `FocusRing`, `GuidePill`, back guard, prompt priority | Opus lead | `src/components/features/onboarding/tour/*`, AppShell mount | Playwright: ring position, back, sheet coexistence |
| 2 | `PrefsScreen` (Stage A), theme `system` | Sonnet | onboarding, settings store | unit: settings merge |
| 3 | Anchors + open intents on Accounts, Paydays, Flow; trial disclosure; push/SMS moments | Sonnet | pages + store slice | Playwright core journey on dev |
| 4 | Money map sheet, map stops, Meet Buddgy intro, Settings replay | Sonnet | onboarding/map, ai-chat intro | targeted |
| 5 | Budget handoff: `knownFromStore` derivation, `none` signal, per-record `studioEntities`, housing gate | Opus | `src/lib/budget/**` | unit (mandatory: financial logic) |
| 6 | Polish, a11y, Arabic, native checks, docs | Sonnet + Opus review | — | native verification on devices |

Parallel sessions only where files do not overlap (0a/0b, then 2/3/4 after 1 lands). One lead integrates and reviews; dev.buddget.app for every browser run; PRs to main for the owner to merge.
