# Your first buddget journey — onboarding v2 design package

Status: **design for approval** (2026-12-02). No production UI has been changed. Prototype: `docs/mockups/onboarding-v2/index.html` (open in a browser; toggles for light/dark, EN/AR, 393/360/320, before/after and board views).

| File | What |
|---|---|
| `README.md` (this) | Recommendation, journey, architecture, data, permissions, trial, analytics, risks, plan |
| `SCREENS_SPEC.md` | Every screen in order, its copy and where each action goes |
| `council/round1-*.md` | The council brief, four positions and the verdict that shaped the journey |
| `review/opus-skeptic.md` | Independent critical review; resolutions in §17 |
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
              │ Paydays: ring → real income sheet → saved → payday expected│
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
| No regular income | Choose varies / not earning / supported; optional rough average or "rather not say" | A rough average becomes an irregular income source (`IncomeSource.irregular`, amount = monthly estimate); otherwise `answers.income` and no source. The builder gets `none`, never unknown |
| Declines reminders | Offered after bills are added (the existing reminder sender: 3 days before and on the day); one calm line, Settings path, never re-asked in flow | existing push policy (`push`, `pushLaterAt`) |
| Declines SMS (Android) | Manual entry and Buddgy remain | existing SMS intent (wired / intent / armed) |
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

**Rules:** a 400 ms input guard after any ModalShell closes (the FAB ghost-click fix), and a permission request is never the primary button of a card that appears when a sheet closes (ONB-06); the card collapses to the pill while the keyboard is open (`visualViewport`) and is capped at 40% of the viewport with internal scroll for large text; no focus trap; the app stays usable; the card hides while any sheet is open and returns when a record is saved; Back collapses the card to the pill before it navigates; one card at a time; never covers its own target (placement flips to top when the target is low, e.g. the + button); 44 px targets; `role="dialog"` with a live region announcing each step; Arabic copy with the app's LTR layout rule.

**Completion** comes only from saved records (`paymentMethods.some(isSetUpAccount)`, `incomeSources.some(isRecurring)`, `expenses + incomeEvents > 0`, `subscriptions`, `debts` (card path counts), non-vault `savingsAccounts` or `investmentHoldings`, `goals`, a Buddgy question asked, a live budget plan), never from a sheet closing.

**Conversation as an input:** on income, debts and goals (not savings: chat cannot create an earmark, so a pocket would double-count), "Tell Buddgy instead" opens the chat seeded with the question; the existing proposal card creates the record after approval. Accounts and opening balances stay on the form (chat cannot create them today).

## 7. Financial data capture → canonical entities (`audit/C`)

| Collected | Saved by | Entity | Notes |
|---|---|---|---|
| Name | `updateProfile` | `profiles` | prefilled from sign-in |
| Country, main currency, extra currencies, language, theme | `updateSettings` / `updateProfile` | `profiles`, `user_settings` | theme `system` needs the settings type and merge to accept it |
| Account + balance today | `addPaymentMethod` (existing sheet) | `payment_methods` (`openingBalance` + `openingAt`) | today an empty balance saves 0; Phase 3 makes empty mean untracked. The copy never promises bank messages will fill it |
| Card | same sheet, card step, `parentId` | `payment_methods` | a credit card shows the real Owed now, Limit and Due day fields and auto-creates its debt row; the Debts stop reads it, asks "nothing owed?" when owed is 0, and its completion ignores auto-created card rows |
| Salary + payday | `addIncomeSource` (existing sheet) | `income_sources` | currency of the income is the income's; receiving account is a separate field |
| No regular income | onboarding record answer + `settings.noIncomeDeclared` | — | no fake source |
| First expense | `addExpense` | `expenses` | |
| Subscriptions / bills | `addSubscription` (creates its recurring expense) | `subscriptions`, `recurring_expenses` | |
| Debts | `addDebt` / option sheet | `debts` | debts that existed before today never move an account: the principal-leg question defaults to "No, before I started tracking" (today's default would take a 2,000 loan to Ahmed out of CIB). Interest rate never required |
| Pocket inside an account | `addSavingsAccount` with `heldInPaymentMethodId` | `savings_accounts` | an earmark, counted once inside the account |
| Gold / investments | `addInvestmentHolding` | `savings_holdings` | |
| Goal | goal flow / chat | `goals` | no allocation implied until funding is set |
| Explicit "none" answers, position, deferrals | onboarding record | `profiles.financial_profile.onboarding` | |

Buddgy memory stays for preferences and rules the user asks it to remember; amounts and records never go there (cap 40 × 280 chars).

**Budget handoff:** reads the records above and shows each fact with its source ("You added", or "You approved" for a Buddgy suggestion such as a goal target), derives the intent (debts → get out of debt, a goal → plan a big goal, else mixed), then asks "a few questions" (the Studio opener and per-plan questions still apply; Phase 5 prunes what records already answer). Required builder changes: derive `incomeType`, `payFrequency`, `payday` in `knownFromStore` from income sources; take `none` from the record; match `studioEntities` per record instead of "only if none of that kind exists"; let a declared no-income user build without the housing gate. A full provenance registry (`profile_facts`, from the paused planner package) is **not** needed for v1: facts are user-entered records, plus one proposal-source field on goals for "You approved".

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
- **One progress source**: `useJourneyProgress` drives every counter (core 3, map 9 incl. the core 3). `SetupChecklist` / `FlowSetupState` are hidden while v2 is active and retired after; "Later" and "explore" use one card design.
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
  tourOffered?: boolean,                               // existing users
  startedAt: string, doneAt?: string, skippedAt?: string,
}
```
- Status of each stop is derived: done (record exists or `answers` set), deferred (`later`), not started; "needs attention" for a failed SMS link.
- v1 → v2 migration in the reader: `step` maps to the nearest `at`; `doneAt` stays done.
- Push state stays in the existing push policy and SMS state in the existing SMS intent (one source of truth each). The budget intent is derived from records, so v1's `goals` field is dropped (ONB-01 fixed by derivation).
- **Phase 1 (mandatory):** an `onboarding_patch(jsonb)` RPC that `jsonb_set`s only `financial_profile.onboarding` (grant `authenticated`, `(select auth.uid())`), because the profile is replaced whole and merge prefers the server copy, so a sync mid-tour or a second device would revert the position. The v1 reader treats `v >= 2` as done; `writeOnboardingRecord` stops hard-coding `v:1`.
- **Rollout:** `onboarding_v2` flag (percentage, new accounts only) with rollback SQL; bump `min_app_version` at release so v1 native bundles never meet v2 records; fail toward showing onboarding for accounts younger than 24 h (a test).
- The boot-time push ask is suppressed while `phase !== 'done'` and for accounts younger than 7 days, and the push path never writes `doneAt` (today `PushPrePromptSheet` does).

## 11. Permissions and trial

- Push: offered after bills are added, because the reminder sender already exists (3 days before and on the day); there is no payday notification today, so none is promised. OS dialog only after our button; reuses `pushPolicy` (30-day "later").
- SMS: Android only, inside core step 3. Success is shown only after the ingest token is saved (fixes ONB-07); the first real message is the confirmation ("Waiting for your first bank message"); no device health check is claimed. Trust copy matches the content-based filter: "Only messages that look like a bank or wallet transaction leave your phone." iOS: Shortcut as a money-map item with a reopenable guide (fixes ONB-09). Web: not offered.
- Biometrics: offered on the second app open, never in the journey.
- Trial: shown once on the first saved record of any kind, only when the entitlement status is trialing (other claim results show nothing): the existing server grant (30 days, no card, back to Free) is disclosed: "Pro is on, on us. No card, nothing to cancel. Ends on {trialEndsAt}." Days left come from the entitlement. Never "earned", "unlocked", "reward" or "free trial"; nothing starts a store purchase. Repeated as one line in the finale and in Settings › Plan.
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
| `financial_profile` whole-object writes | `onboarding_patch` RPC in Phase 1 (mandatory) |
| Users with nothing to enter | "none" answers count as complete and reach the builder |
| Store review (trial wording) | no store offer involved; still check Apple 3.1.2 wording before release |

**Owner decisions needed:** (1) approve the mockups; (2) trial grant timing (first launch today, or first saved record); (3) proposed "Someone owes me" row in the debt type sheet; (4) whether the tour card is offered to existing users; (5) the Studio opener on the tour path (STU-OPENER).

## 14. Work breakdown (after approval)

Most items are deep changes under the repo's risk rules (tests mandatory). Sessions run in parallel only where files do not overlap; one Opus lead integrates and reviews; every browser run targets dev.buddget.app; PRs to main for the owner.

| Phase | Work | Owner (model) | Tests |
|---|---|---|---|
| 0 | QA prerequisites, split by files: blank `/start` skeleton + bounded wait, language read (ONB-10), country/currency incl. unsupported currencies (ONB-02), payday validation (ONB-03), double tap (ONB-06), keyboard/CTA (UI-16, IOS-05), back (UI-19, UI-05), 320 px, SMS token saved before success (ONB-07), iOS guide reopen (ONB-09) | 3 Sonnet sessions | targeted test per bug |
| 1 | Record v2 + reader migration (v1 treats v≥2 as done), `onboarding_patch` RPC migration, steps registry, `useJourneyProgress` (hides `SetupChecklist`), analytics keys + migration 0161 list, `onboarding_v2` flag + rollback SQL, boot-push suppression and no `doneAt` from the push path | Opus lead | unit + RPC tests, eligibility unchanged |
| 1 | `TourHost`, `BuddgyGuide`, `FocusRing`, `GuidePill`, input guard, keyboard collapse, back guard, prompt priority | Opus lead | Playwright: ring position, back, sheet coexistence, double tap |
| 2 | `PrefsScreen` (Stage A), theme `system` in settings type and merge | Sonnet | unit: settings merge |
| 3 | Anchors + open intents on Accounts, Paydays, Flow; empty balance = untracked; credit-card owed fields in the card step; trial disclosure (trialing only); principal-leg default for pre-existing debts; irregular income source from the rough average | Sonnet + Opus review | unit (money logic) + Playwright core journey |
| 4 | Money map sheet and stops, reminders offer after bills, Meet Buddgy intro, Settings replay row, second-open biometric offer (new flow), day-7 Insights tip rule | Sonnet | targeted |
| 5 | Budget handoff: derive `incomeType`/`payFrequency`/`payday` in `knownFromStore`, `none` signal, intent from records, per-record `studioEntities`, prune carried questions, opener decision, "You approved" source on goals, housing gate for no-income | Opus | unit (mandatory: financial logic) |
| 6 | Polish, a11y (screen reader, large text), Arabic MSA pass and `dir="auto"` paragraphs, docs | Sonnet + Opus review | — |
| 7 | Owner-triggered native build (both platforms) and device checks: keyboard, back, SMS, permissions | owner + lead | Native verification required |

## 15. Documentation that disagrees with the code (found during the audit)

| Doc | Says | Code / live |
|---|---|---|
| `CLAUDE_CONTEXT.md` (Typography) | DM Sans is the body font | Geist everywhere since Light touch (`globals.css`, `docs/DESIGN_SYSTEM.md`) |
| Owner brief | `dev` is 85 commits ahead of `main` | True by count, but all 85 are merge commits and QA evidence files; no source differs |
| `ONBOARDING_PLAN.md` | `onboarding_v1` at 10% | 100% live |
| `trialClaim.ts:4`, `trial/route.ts:11` comments | 14-day trial | `plans.trial_days = 30` (live), spec says 30 |
| Pro rewards spec | Theme `dark | light | system`; existing users get no trial side effects | Settings type allows only `dark | light`; every verified account gets a trial on its first billing session |
| Session memory note | an `onboardingComplete` local marker gates onboarding | Not in code; completion is `onboarding.doneAt` |
| Server event whitelist | `onboarding_step_skip` exists | Allowed but never sent by the client |

## 16. How to review the prototype

Open `docs/mockups/onboarding-v2/index.html` in a browser (it is self-contained). Left rail = every screen in journey order; right panel = notes for the owner (behaviour, data written, completion rule). Top controls: **Journey** (tap inside the phone to move), **Before / after** (today's matching screen beside the new one), **Board** (a whole group at once); Light / Dark / Both; EN / AR; 393 / 360 / 320 widths. Arrow keys step through screens. To rebuild after edits: `node docs/mockups/onboarding-v2/build/build.mjs`.

## 17. Critical review and what changed

An independent Opus review (`review/opus-skeptic.md`) checked the design against the code before approval. All 7 critical items were real and are resolved in this version:

| # | Finding | Resolution |
|---|---|---|
| C1 | "Leave the balance empty, I'll learn it from bank messages" is false (empty saves 0) | Copy asks for today's balance; Phase 3 makes empty mean untracked |
| C2 | No sender exists for a payday nudge; bill reminders go 3 days before and on the day | Payday push removed; reminders offered after bills, with the real timing |
| C3 | A pre-existing debt would move CIB's balance by default | Principal-leg question defaults to "before I started tracking" |
| C4 | Chat on Savings cannot create an earmark (double count) | "Tell Buddgy instead" removed from Savings |
| C5 | The irregular-income average was thrown away | Saved as an irregular income source |
| C6 | Buddgy's per-day figure isn't computed by the app; figures ignored the first expense | Answer uses real figures (29,134 free to spend, 615 in bills before payday); per-day only with a budget |
| C7 | "Connected and checked" needs native health checks | Success = token saved; the first real message is the confirmation |

Should-fix items S1–S17 are folded into sections 5–14 above (input guard, "Accounts so far" instead of net worth on day 1, credit-card owed fields, SMS trust wording, one record schema, mandatory RPC, rollout flag, boot-push suppression, trial states, honest "a few questions", source chips, one progress source, unsupported currencies, 44 px hit areas, Arabic direction, keyboard collapse, cash-only copy, fuller phase plan).

---

# Design v2 (owner round 2, 2026-12-02)

v1 stays as it was (`docs/mockups/onboarding-v2/`, artifact v1). v2 is a duplicate with the owner's changes: prototype `docs/mockups/onboarding-journey-v2/index.html`, spec `SCREENS_SPEC_V2.md`, council `council/round2-*.md`, extra audit `audit/F-pro-sms-loyalty-notify.md`.

| # | Owner feedback | v2 answer |
|---|---|---|
| 1 | Language asked twice; no "system" theme; "Also use" | Language only on Welcome; Look = Light / Dark; label "Secondary currency" |
| 2 | Welcome: add the logo, no circle, Buddgy alive | Wordmark top-start (council), language top-end; Buddgy free-floating on a ground shadow; arrives happy → wink → awake, eyes follow the finger, hops on taps |
| 3 | No navigation shown | Every stop starts with **Go**: Buddgy hops next to the real entry (nav tab, avatar menu tile, + button), an arrow draws itself to it, the entry wears a ring |
| 4 | First look is a dimmed highlight | No dim anywhere; **Arrive** shows the whole page first, then **Do** rings the control |
| 5 | Buddgy not alive; ring around its face; should move | No ring; Buddgy hops between fixed zones with a landing squash; mood changes per beat; eyes follow taps/pointer; reacts to taps |
| 6 | Adding a card never explained | Coach line in the add-account sheet's Cards section; card-type coach; **See** callout on the Accounts card slot "Add another card here anytime" |
| 7 | No guidance inside sheets | `x-coach` lines (max 2 per sheet) on the confusing fields |
| 8 | Money map compacts valuable parts | Money map removed; 4 chapters with every part as a real step: Your money (accounts, bank messages, income, first expense) · What's committed (subscriptions & bills, debts) · Your future (savings, goals) · Your app (menu & rewards, Buddgy, budget, notifications). A "What's part of your money?" chip screen skips what the user doesn't have (goals always in) |
| 9 | Pro after accounts is wrong; use the flip card | One Pro moment at exit (pause or finish): the real premium Pro card (flip to benefits) with "You have Pro until 1 Jan 2027" and the honest details below |
| 10 | SMS permission hidden; make it a branded step; iPhone guide | Its own step (Ch.1 step 2, right after the first account: council moved it from "first" because Android's permission is close to one-shot); the real branded setup; iPhone Shortcut guide |
| 10b | Ask for notifications at the end | Last step of Ch.4 with a why-screen; only real reminder topics promised |
| 11 | Loyalty not explained | Ch.4 "Menu & rewards": levels, points, weekly streak and invites explained on the real menu and Rewards page |
| 12 | More modern, minimal | Speech bubble with soft glass, pill buttons, larger type, no dim, no docked card, airy layouts |

---

# Design v3 (owner round 3, 2026-12-02)

v1 and v2 stay as they were. v3: prototype `docs/mockups/onboarding-journey-v3/index.html`, spec `SCREENS_SPEC_V3.md`, council `council/round3-*.md`.

| Owner feedback | v3 answer |
|---|---|
| Remove the numbers and their meanings | Gone (no markers, no legend) |
| Remove arrows; highlight with a light dim, but show the full page first | Staged highlight: full page ~1 s, then a light dim (≈30% light / ≈52% dark) and a soft ring on the target, then Buddgy's bubble; reduced motion shows it at once |
| "Loans" → "Debts", ask clearly with examples; replace the chip screen | Chip screen removed. New start: **Before we start** (vision: reach your goals, stay steady, grow) → **Your goal** (trip, car, home, wedding…; tell Buddgy or add it yourself, same as the real goal flow) → **Your debts** (installments, credit cards, borrowed or lent money; aim: debt-free) — each with "Not right now / No debts" |
| Guide order | Flow (home + ways to log via +) → Accounts & card → Bank messages → **Add the rest** → Income → Subscriptions & bills (council: right after income) → Savings → Debts (already filled from the start) → Profile menu: Goals & rewards → Meet Buddgy → Budget bridge → Notifications → Done → Pro card |
| No "SMS on" card on Accounts | Removed; Buddgy says it lives in Settings |
| No forced first expense | Flow explains the + and its options instead |
| Free space to add more accounts/cards | "Add the rest?" after bank messages (council), with found/suggested accounts; primary "That's all for now"; a Flow card catches the rest |
| Smooth, branded budget bridge | Two calm screens: personal ("Your Dahab trip needs about 2,143 EGP a month…"), one gentle diet line, then equal "Build now / Later" |
| Buddgy and bubble placement | 3 templates (bubble low / high / hero), Buddgy perched on the bubble edge facing the target, bubble never covers the target, ≤ 40% height, 44 pt Buddgy (36 on small screens) |

---

# Design v4 (owner round 4)
Rules distilled from the feedback: `V4_RULES.md`; spec `SCREENS_SPEC_V4.md`; council `council/round4-*.md`; prototype `docs/mockups/onboarding-journey-v4/index.html` (viewer has a "Bar on / Bar off" toggle to compare the tour-bar variation). v1–v3 unchanged.

## Design v5 (owner round 5, 2026-12-03)
- **Prototype:** `docs/mockups/onboarding-journey-v5/` (80 screens; v1 to v4 kept).
- **Rules:** `V5_RULES.md` (16 rules, plus the decisions from the critical review).
- **Build plan:** `BUILD_PLAN_V5.md`. It lists every component as reuse, variant or new; only 7 pieces are new. It also covers duplications to settle, approvals needed, six phases, and the hand-over to the budget builder.
- **What changed:**
  - Kit:
    - Bubbles fit their text and sit beside their target, or on a sheet's top edge.
    - The ring sits a little larger than its target and pulses.
    - The tour bar is teal and merges with the status bar.
  - Steps are labelled by the 9 stops.
  - Voice:
    - Voice practice starts with the ring on +.
    - The voice result uses the current sheet design.
  - The + menu names receipt scan, card and voice.
  - Removed filler: show-around, open-the-menu steps, budget pop-up, Nothing-here screens, Rewards in the guide.
  - Subscriptions has no scan option (flag `SUBS_SMS_SCAN`).
  - Savings opens on its types, explained, and goes straight into the real chooser.
  - Debts gets "No debts".
  - Compact reminders card with the app's real timings.
  - Pausing is Finish setup, shown as the Flow card and a menu row with "n of 9 done".
  - The finish lands on Flow.
