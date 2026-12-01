# W4 UI + accessibility (static) discovery

Read-only static pass, HEAD `7e3fb65b`. Nothing was run. "needs browser" = must be confirmed on dev.buddget.app; "native" = needs a device or Capacitor build. Digits policy checked: Arabic UI renders Latin digits on purpose (`intlTag` = `ar-EG-u-nu-latn`), so Latin figures in `ar` are not a finding.

## 1. Screen / state inventory

Onboarding (`/start`, `OnboardingRoute` -> `OnboardingJourney`, all in `JourneyFrame`; no tab bar; `OnboardingGate` redirects once per session; finished account -> `null` then `/flow`)

| Screen | File | States |
|---|---|---|
| Step 1 About | `onboarding/StepAbout.tsx` | name empty (Continue disabled), country chips, OTHER -> currency chips, language segmented (switches locale live), long name |
| Step 2 Goals | `StepGoals.tsx` | 0 / 1 / 2 selected (max 2 via `toggleGoal`), selected check badge, 5th card full width |
| Step 3 Accounts | `StepAccounts.tsx` | empty (Continue disabled, hint), list of accounts, AddAccountSheet open (cash / bank / wallet), **Reveal** (`RevealScreen`, band + 3 cells), "later" skip |
| Step 4 Income | `StepIncome.tsx` | empty (disabled), quick days 1/15/25/28, custom day, steady/varies, resumed from `record.incomeSourceId`, **Reveal** (per-day, "payday today" variant), "no income" skip |
| Step 5 Automate (native only) | `StepAutomate.tsx` | SMS: idle / loading / done / iOS "not confirmed"; push: idle / busy / allowed; Android intro sheet; iOS setup guide (needs `iosMajor`) |
| Step 6 Budget | `StepBudget.tsx` | chips for income / accounts / goals (any can be absent), sample bar, build vs later |
| Flow card for unfinished setup | `FlowSetupState.tsx` | "ready" (per-day number + finish list collapsed/expanded), "resume" (next step + rest rows), no `next` (all done) |

Budget builder (`/budget-setup`, `BudgetPlanPage`; every screen below is client state, **URL never changes**)

| Screen | File | States |
|---|---|---|
| Page skeleton | `BudgetPlanPage.tsx:102` | `!ready` SkeletonList(4) |
| Chooser | `builder/CreateChooser.tsx` | intents, drafts to continue, copy mode, plan-limit |
| Studio opener | `studio/OpenerStep.tsx` | empty, <12 chars (disabled), examples, busy (20s timeout), problem failed / quota / empty, over-count hint; **hidden when offline** (`isOnline()` at render, `StudioPage.tsx:332`) |
| Conflict | `ConflictStep.tsx` | 1..n conflicts, picked (220ms settle), with Back |
| Understood | `UnderstoodStep.tsx` + `CommitmentSheet.tsx` | rows, notes, edit extra (commitment / holding / utilities) |
| Question cards | `ScreenStep.tsx` + `QuestionControl.tsx` | chips (grid or flow), multi (max), toggle, stepper, amount, slider, "found" confirm cards, reopen (from Known sheet), skippable "estimate", saved tick |
| Known sheet | `KnownSheet.tsx` | empty, rows |
| Building | `StudioPage.tsx:466` `BuildingScreen` | thinking steps (2.2s tick), error + retry/close (30s timeout) |
| Review / Build | `PlanFlow.tsx` | `!view` -> `null` (blank), build start ("Use my data" / blank, needIncome alert), overview (headline check/ready/over, fact, SplitBar, LedgerList, sticky CTA: check flagged / activate / disabled), segment page (`SegmentPage` + `SegmentRail`), LineSheet, AddLineSheet, AdjustSheet (idle / loading / error / preview) |
| Add account | `accounts/AddAccountSheet.tsx` | cash / bank / wallet, ProviderPicker, step account -> card -> done, forCard variant |

Not present anywhere in scope: an offline banner or disabled state on opener/refine/Adjust/Automate (offline only silently skips the opener); a not-found state for `PlanFlow`.

## 2. Findings

Severity P2 = functional / a11y / navigation, P3 = polish. Conf = confidence the defect is real as written.

| ID | Sev | Conf | Where | Finding | Verify |
|---|---|---|---|---|---|
| UI-01 | P2 | med-high | `ui/OptionChip.tsx:9` (`whitespace-nowrap shrink-0`, fixed `h-10`); users: `OpenerStep.tsx:99-104`, `AdjustSheet.tsx` examples, `QuestionControl.tsx:50` (roomy chips) | A chip never wraps. Opener example "Freelancer, income changes a lot, I live with family" (52 chars + sparkle icon) is wider than a 375 px screen, so it overflows or forces horizontal scroll; the Arabic ones are borderline at 320. Same for any long option label in the roomy chip layout. | needs browser (320/375, en+ar) |
| UI-02 | P2 | high | `QuestionControl.tsx:77` + `ui/SegmentedControl.tsx` (`tabIndex={selected ? 0 : -1}`) | Toggle questions start with `value=''` (unanswered; `isValid` requires a value). No radio has `tabIndex 0`, so keyboard / switch-control users cannot Tab into the yes/no group and the card cannot be completed without a pointer. (`ScreenStep.tsx:77` "found" cards always have a value, fine.) | needs browser (Tab walk) |
| UI-03 | P2 | high | `QuestionControl.tsx:85-98` | Stepper (dependents, goal months...) is two icon buttons plus a plain `<span>`; no `aria-live`, no `role=spinbutton`/`aria-valuenow`. Screen readers press +/- and hear nothing, and the value is not tied to the question. | needs browser + VoiceOver/TalkBack |
| UI-04 | P3 | high | `QuestionControl.tsx:107` | Range input has `aria-label` but no `aria-valuetext`; `partnerSharePct` shows "50%" visually only, `securityLean` low/high only as sibling text. | static |
| UI-05 | P2 | med | `StudioPage.tsx`, `PlanFlow.tsx`, `SegmentPage.tsx`, `BudgetPlanPage.tsx` (grep: no `registerBackGuard`) | Studio, review, segment and build screens are client state with no history entry and no back guard (onboarding and ModalShell do register one). Android hardware back / iOS swipe-back / browser back leaves `/budget-setup` instead of stepping back one card; in `PlanFlow` the `reviewed` / `skipped` marks (`useState`, :64-65) are lost. Studio answers survive via `budgetStudioDraft`. | needs browser (history.back) + native |
| UI-06 | P2 | med | `StepAutomate.tsx:49-58` (`allowPush`), `:42-47` (`allowSms`) | No try/catch/finally: if `getSession()` or `registerPushNotifications` rejects, `pushBusy` stays true (button spins forever, never re-enabled); `allowSms` closes the sheet before `await sms.toggle`. | native |
| UI-07 | P2 | med | `StepIncome.tsx:129-142` | Custom payday: typing "45" shows 45 but `setDay(clampDay)` stores 31; typing "0" or clearing leaves the previous `day` while the field is empty/0, and no chip shows selected, so what is saved is not what is shown. The Reveal then shows the clamped date. | needs browser |
| UI-08 | P3 | high | `PlanFlow.tsx:71` | `if (!view) return null`: a missing / just-deleted / not-yet-synced plan renders a blank page (no skeleton, no not-found, no way out). | needs browser (bad id) |
| UI-09 | P3 | med | `StudioPage.tsx:466-491` | Building screen has no close/back for up to 30 s (X only appears on error); user can only wait or use OS back (see UI-05, which cancels via effect cleanup). `aria-live` only wraps the changing line; no `role=status`. | needs browser |
| UI-10 | P3 | low | `PlanFlow.tsx:99-104` | `busy.current` is set on Activate and never reset; if `onActivate` does not unmount PlanFlow (error, navigation failure) the CTA is dead. | needs browser |
| UI-11 | P3 | high | `budget/LedgerRow.tsx:144`, `onboarding/FlowSetupState.tsx:116` | `ChevronRight` without `rtl:rotate-180` (LedgerRow); disclosure chevron closed state points right in RTL (FlowSetupState:116 only handles open `rotate-90`). Every other chevron in scope is flipped. | needs browser (ar) |
| UI-12 | P3 | med | `sheets/AdjustSheet.tsx` diff line (`${before} → ${after}`) | Arrow glued into one string; in an RTL paragraph the bidi algorithm puts "before" at the right with the arrow pointing at it (reads backwards). Needs `dir="ltr"`/`<bdi>` per side or a flipped glyph. | needs browser (ar) |
| UI-13 | P3 | med | `RevealScreen.tsx:37-40`, `FlowSetupState.tsx:100-103` | Number and unit sit in a flex row with no `dir="ltr"`: in `ar` the unit ("EGP / day") lands left of the big number. | needs browser (ar) |
| UI-14 | P3 | high | `sheets/AddLineSheet.tsx:152` | Icon chips use `aria-label={key}` = internal icon id (English slug), announced as-is in Arabic. | static |
| UI-15 | P3 | med | `StepAutomate.tsx:101` vs `:119` | SMS "Not now" calls `chrome.next` (leaves the step, push card never answered) while push "Not now" only patches the record; inconsistent, and declining SMS skips push. | static |
| UI-16 | P3 | med | `StepAbout.tsx:62`, `StepIncome.tsx:129`, all `Step*`; `JourneyFrame.tsx:50` | Steps are not forms: Enter does not advance, no `enterKeyHint`. Footer is in-flow (comment says "Fixed"): with the soft keyboard open at 320x568 Continue sits below the fold; no scroll-into-view of the focused field. | needs browser / native |
| UI-17 | P3 | med | `StepGoals.tsx:49`, `RevealScreen.tsx:52` | Titles embed the typed name (maxLength 40). `text-balance` only, no `break-words`, so a 40-char unbroken (or long Arabic) name can overflow at 320. | needs browser (320) |
| UI-18 | P3 | med | `StepAutomate.tsx:86,108` | `text-white` on `--color-cat-3/4` (non-token foreground); dark-theme contrast unchecked. Only non-token colour found in scope (no hex literal in any scoped file). | needs browser (dark) |
| UI-19 | P3 | low | `OnboardingJourney.tsx:53-61` vs local `reveal` in `StepAccounts`/`StepIncome` | System back runs `goBack()` (previous step) even while a Reveal screen shows; the Reveal's own on-screen Back only closes the reveal. Two Back behaviours on one screen. | native |
| UI-20 | P3 | low | `PlanFlow.tsx:249` | Sticky CTA uses `bottom-[calc(4.5rem+safe-area)]`, assuming the tab bar is shown. If the bar is hidden on this route the CTA floats 72 px above the edge; if taller than 4.5rem it covers the last ledger rows. | needs browser (390x844, 320x568) |

Checked and OK (no finding): touch targets (IconButton / OptionChip / SegmentedControl carry a 44 px `HIT_AREA`; `size-11` icon chips; Switch `size="touch"`); accessible names on every `IconButton` in scope; amounts use `AmountField`/`AmountTextInput` with `inputMode=decimal`, `toLatin()` normalises Arabic-Indic digits, `٫` and `،`; payday custom input `inputMode=numeric` + integer sanitiser; ModalShell traps Tab (`useDialogFocus`), inert background, ref-counted `useScrollLock` released on unmount, Escape/Android back LIFO, exit-inert panel blocks double-tap Save, keyboard avoidance via `visualViewport`; back chevrons all `rtl:rotate-180` except UI-11; Button `loading` disables + `aria-busy` (Opener, SMS). Double submit: Studio build guarded by the `building` ref; Studio/Add-account Save protected by `ExitInertPanel`. `StepIncome.save` (`:45`) and `AddAccountSheet` Save (`:270`) have no own pending guard (low risk; verify with a fast double tap).

## 3. Sweep spec for the runner

Target `https://dev.buddget.app` only. Sign in with the API cookie path, never a typed password: reuse `signInWithCookie` (`e2e/journeys/lib/fixtures.ts:48`, used when `QA_BASE` is non-localhost) or `sessionCookies()` in `e2e/ui/store-shots.mjs:363` (`@supabase/ssr` writes the cookies). CLAUDE.md guardrails apply: deployed SHA == `dev` HEAD, seeded data visible before any capture (store-shots waits for a known merchant; for onboarding wait for the "What should I call you" heading), `qa-e2e-*` users only, deleted in `finally`, `--mine` cleanup then `--check-mine` = 0.

**What the existing scripts already do**
- `sweep.mjs`: routes x `VPS` (mobile 375, tablet 768, desktop 1440) x `THEMES` x `LOCS`; sets theme/language via `buddget-storage` + `bdg-lang` cookie; screenshot, `html lang/dir`, horizontal overflow, controls <44 px with hit-box expansion, clipped text, naive bidi lines, axe violations. Env: `ROUTES VPS THEMES LOCS U OUT`.
- `tap.mjs`: real `elementFromPoint` 44 px hit test per control per route. `sheets.mjs`: FAB sheets only (size, overflow, axe, name). `focus.mjs`: Tab trap, Escape, focus return for FAB sheets.
- `lib.mjs`: `BASE` hardcoded `http://localhost:3100`; `open()` needs a local `.st<N>.json` storage state; `login()` types a password (do not use); `VP` only 375/768/1024/1440.

**Add (smallest set)**
1. `lib.mjs`: `BASE = process.env.BASE ?? ...`; add `VP` entries `s320 {320x568}`, `m390 {390x844}`, `m430 {430x932}`; add `openHosted(b, vp, {email, locale, theme})` that builds the context from `sessionCookies` (cookie jar written by `@supabase/ssr`), sets `bdg-lang` + `colorScheme`, and shims `/api/flags` with `forceFlags(ctx, {onboarding_v1: true})` for onboarding runs (`false` for budget runs, as `seed.ts` does).
2. New `e2e/ui/flows.mjs`: same loop and in-page metrics block as `sweep.mjs` (copy verbatim), but each state has a `reach(page)` step instead of a route. After `reach`: assert the expected marker is visible, then screenshot + overflow + small targets + axe + bidi.
3. New checks not in `sweep.mjs`: chip overflow (`[data-slot=option-chip]` with `scrollWidth` > container `clientWidth`, UI-01); `[role=radiogroup]` with no `tabindex=0` child (UI-02); dialog `[aria-label]` matching `/^[a-z-]+$/` (UI-14); sticky CTA vs last list row overlap (UI-20); `document.body.style.overflow` after each sheet closes (scroll-lock leak); Tab walk inside each studio sheet (adapt `focus.mjs`); `history.back()` from studio / segment / review and assert the URL and screen (UI-05); computed transform on `svg.lucide-chevron-right` in `ar` (UI-11).

**Matrix**: viewports 320x568, 375x812, 390x844, 430x932, 1440x900; themes light, dark; locales en, ar. Run the full 20 combos only for states marked **F**; run the rest at 320, 390, 1440 in light/en, light/ar, dark/en. One browser context at a time (laptop-load rule; runner is the cloud `qa-runner`).

**States and how to reach them** (user A = fresh empty `qa-e2e-ui-*` account with `onboarding_v1:true`; user B = seeded account via `e2e/ui/seed.ts` or the store-shots `seed()` service-role path, flag false)

| State | Reach |
|---|---|
| S01 **F** Step 1: empty, filled, OTHER currency, 40-char name | A: `/flow` redirects to `/start` |
| S02 **F** Step 2: 0 and 2 goals selected | A: continue from S01 |
| S03 **F** Step 3: empty, AddAccountSheet (cash, bank, wallet, provider picker), list, Reveal | A: Cash chip -> amount -> save -> Continue |
| S04 **F** Step 4: empty, custom day `45` / `0`, steady/varies, Reveal normal and "payday today" (day = today) | A: continue from S03 |
| S05 Step 5 Automate | native only (`isNative`); list under Native verification required |
| S06 Step 6 handoff with and without income/goal chips | A: after S04, and a run that skipped income |
| S07 FlowSetupState: resume, ready, expanded list | A: Skip out of the journey, open `/flow` |
| S08 **F** `/budget-setup` chooser, plan-limit | B |
| S09 **F** Opener: empty, 12+ chars, each long example, busy, failed / quota / empty (route-mock `/api/budget/ai`: 500, 429, empty), offline (`ctx.setOffline(true)` before load) | B: pick an intent |
| S10 Conflict step | B (income 12000): opener text "I earn 20000" |
| S11 Understood list + CommitmentSheet (edit, remove) | B: text with a rent, a bill, utilities |
| S12 **F** One card per control: chips grid, chips roomy (>6 opts), multi at max, toggle (unanswered + Tab walk), stepper, amount, slider, found-confirm, skippable estimate, reopen from Known sheet | B: walk the graph with the answer loop in `a-onboarding.spec.ts:100-130`; capture at each `control` type |
| S13 Known sheet empty / populated | B: ListChecks button |
| S14 Building and build error (route-mock `refine` timeout / 500) | B: last question or "build now" |
| S15 **F** PlanFlow review: check-flagged, ready, over-income alert, disabled activate; sticky CTA vs last row | B: after S14 |
| S16 PlanFlow build mode: start screen, needIncome alert (account with no income), blank start, segment empty / skipped | user with no income: chooser blank / template |
| S17 LineSheet, AddLineSheet (bills: due-day sheet; icon chips), AdjustSheet idle / loading / error / preview (RTL arrow, UI-12) | from S15 |
| S18 PlanFlow with a missing plan (UI-08) | delete the plan through the `__finance` QA hook while PlanFlow is open |

Per capture record: screenshot path, overflow flag, small targets, axe, chip overflow, bidi lines, focus/Tab result; tag the report line with the matching UI-NN ids. Stop before any capture if the expected heading or seeded marker is absent.
