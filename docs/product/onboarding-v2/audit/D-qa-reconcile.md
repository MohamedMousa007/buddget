# D: QA reconcile for the onboarding redesign (status from code, 2026-12-02)

Basis: code at origin/dev = origin/main (f7b70a68). `git log --since=2026-11-29` over `src/components/features/onboarding`, `src/lib/onboarding`, `src/app/(app)/start`, `accounts`, `setup`, `lib/native` shows only the campaign test commit `73b6b329`: the onboarding journey code was NOT changed by any fix. Fixes that landed (PRs #99-#101, #103-#106, merged to main `bb4ceb5f` on 2026-12-01) touch the budget engine, the Studio flow and shared inputs. Native builds (iOS 160/161, Android vc14/15) predate or only partly carry them.

Status key: Fixed (code merged; browser-confirmed where noted), Partly fixed, Open, Cannot verify from code.

| id | issue | status | evidence | design implication |
|---|---|---|---|---|
| ENG-21 (P0) | No-income user could not complete the Budget Builder; Studio income card needed >=1, spend-basis plan with income 0 could not be activated | Fixed (browser-confirmed on dev, G3 H6, G2 E1) | #103 `e6304751`, `329298a0`, `17624fe2`, `eecc0372`, `531d28e7`; `StepIncome.tsx:63` sets `noIncomeDeclared`; `StudioPage.tsx:80` passes it into the flow | "No regular income" is a first-class path end to end. Keep `noIncomeDeclared` handoff; never ask for a token income. Known gap: ENG-25/ENG-06 (card reads "Income 18,392" = spend basis; no savings-runway warning) |
| IOS-01 | iOS custom NumberPad covered Continue and had no Done key | Fixed by removal: pad is behind `custom_numpad` flag, default off, phone keyboard on iOS/Android (#104). Real-device check never done | `components/ui/useCustomNumpad.ts`, `numpadFlag.render.test.ts` | Design for the system keyboard, not a custom pad. Account-balance editor still uses the pad (owner list). Do not enable the flag without a Done/lift-CTA design |
| IOS-02 | Prefilled amount could not be cleared (snapped back; pad appended: income saved as 80,006,500) | Partly fixed: web layer fixed and browser-confirmed (`8a333d52`, cleared amount stays empty); pad "replace on first key" moot while flag off | G2 I-N1..3, I-P1/2 | Prefill must be replace-on-focus or clearly editable; blank must stay blank until blur/validation |
| IOS-05 | LineSheet Save hidden while pad is up | Open on pad path (dormant while flag off) | `globals.css:745`, `ModalShell.tsx:274-280` | Sheet actions must stay visible with keyboard up |
| UI-16 | No keyboard plugin on iOS: Continue sits below the phone keyboard until it closes or scrolls; steps are not forms (Enter does not advance) | Open (device check pending) | `StepAbout.tsx:62`, `JourneyFrame.tsx:50` | Sticky CTA must ride above the keyboard (visualViewport/keyboard resize), Enter = Continue, make each step a `<form>` |
| ONB-06 | Double tap on sheet "Add account" taps through to "I'll add balances later"; reveal skipped | Open | `StepAccounts.tsx:73,108` (footer "later" button directly under a sheet that unmounts on save), `AddAccountSheet.tsx:270` | Account sheet must not unmount into a layout where a second tap lands on a skip action; put destructive/skip actions away from the sheet's Save position, add a short input guard |
| ONB-07 | SMS setup shows Done and flips the native gate although the ingest token was not stored | Open | `smsTracker.ts:287-288` `issueIngestToken` returns `true` after `saveSmsToken`, which returns `void` and silently `return`s on a rejected token or URL (`:312-318`) | Success state must derive from a verified stored token (read-back), not from a fired call. Failure state needs retry |
| ONB-08 / PERF-D5 | `/start` renders blank until flag + first sync resolve, no timeout, no fallback | Open | `OnboardingRoute.tsx:11-20` returns `null` while `!ready`; `ready` has no timeout | Journey needs a skeleton or first-step shell immediately and a bounded wait with a safe fallback |
| PERF-D2 | `useFeatureFlag` caches a failed load for the session; a new account silently skips onboarding | Open (code-only) | `useFeatureFlag.ts:9-17`, `eligibility.ts:34` | Eligibility must not depend on a cached-failure flag; fail toward showing onboarding to a new account |
| PERF-05 | `GET /api/flags` 6-30 s under load keeps `/budget-setup` on skeleton | Open (new, dev load) | G-runs, MORNING-SUMMARY | Same: no blocking on flags |
| ONB-01 | Onboarding goals (save, debt) ignored: Studio always starts "mixed" | Open | `StudioPage.tsx:80` uses `intent ?? 'mixed'`; goals stored by `useOnboarding.ts:34` are not mapped | Goals picked in onboarding must pick or pre-weight the budget intent and priorities, or the step must not be asked |
| ONB-02 | Country vs currency: "Other" never sets or clears `profile.country` (stale country kept, or null -> generic ratios) | Open | `StepAbout.tsx:38-41` spreads `country` only when not OTHER | Single source: country and currency chosen together, country explicitly cleared/set on Other; benchmarks must follow stored country |
| ONB-03 / UI-07 | Custom payday: 32 saves 31 while showing 32; clearing field keeps old day invisibly | Open | `StepIncome.tsx:139-140` (`clampDay`, `Number(digits)>0` guard) | Validate on input, show the clamped value, make clearing reset visibly |
| (payday freq) | Payday quick chips, calendar math, DST | Fixed/verified | R6 exhaustive calendar oracle 100%; R2b I3 | Preserve payday engine (`nextPayday`, month-end clamping) |
| ONB-04 / UI-15 | SMS "Not now" leaves Automate without answering push card; 30-day suppression not stored | Open (simulated native only) | `StepAutomate.tsx:60,101` | Permission/consent answers must be recorded from the actual choice, not step exit |
| (permission states) | Permission states recorded incorrectly | Partly: ONB-04, ONB-05 only (see ONB-05); push-policy logic itself (granted silent, denied skip, `later` 30 d) passed 12/12 in simulation | `LO/pushPolicy.ts`, `events.ts` | One record per permission: asked / granted / denied / deferred, written at the decision |
| ONB-05 | `onboarding_step_skip` never emitted; skips report `step_complete` | Open | `events.ts:6,24`; `OnboardingJourney.tsx:45-47` | Emit skip distinct from complete (analytics for the new funnel) |
| ONB-09 | iOS SMS "Not confirmed yet" offers no way to reopen the setup guide | Open | Automate step, not traced | Every unfinished or unverified setup state needs a Retry / Reopen guide action; also reachable later from Settings |
| ONB-10 | Onboarding ignores stored language and `bdg-lang` cookie; Step 1 toggle stays English | Open | `StepAbout.tsx:86-90` binds to `settings.language`, no cookie read before onboarding | Initialise language from stored/cookie/device before first paint; language selection should be first and persist |
| UI-19 | Android hardware back on a reveal goes to previous step; on-screen Back only closes reveal | Open (code-only) | `OnboardingJourney.tsx:53-61` back guard ignores the reveal state | One back stack: hardware, on-screen and browser back must behave identically |
| UI-05 | Browser back from review/studio leaves `/budget-setup` for `/flow`; review marks lost | Open | `PlanFlow.tsx:64-65`, `useBudgetTakeover.ts:58-70` | Steps should be history entries or back must confirm; preserve progress |
| STU-11 | Leaving mid-build by back/full navigation wrote a "New budget" draft | Fixed (browser-confirmed G5, 12/12 exits: 0 plans at start/hang point) | `2db72471`, `efc5268f`, `d2d0b20a`; `StudioPage.tsx:46,213-214` (pagehide + 1 s grace) | Preserve: no plan written on leave |
| STU-09 | Back after reopen silently undoes the edit; no Back/Build now after resume | Open | `StudioPage.tsx:84,187,272,448` | Resume must restore a back path |
| R5-F2, F5, F6, F10, F11 | 320 px: opener chip 363 px wide scrolls horizontally; "BANK ACCO..." clipped on accounts reveal; flagged bar covers last rows; intent chooser card under tab bar | Open (F5/F6/F11 low confidence: smooth-scroll artefact suspected) | `OptionChip.tsx:9`, `OpenerStep.tsx:99-104`, reveal cells, `PlanFlow.tsx:249` | Design at 320x568: chips wrap, eyebrows truncate-safe, CTA never overlaps content, reserve bottom space (`AppShell.tsx:348` 9rem) |
| IOS-04 | `/start` applies top safe-area inset twice; footer below fold on notched iPhones | Open (native, unverified) | `JourneyFrame.tsx:28`, `AppShell.tsx:348` | One owner of safe-area insets for the journey frame |
| ENG-01/02/03/09/11/23, F-R6-1/2, STU-01/02/03/07/08/13/16 | Budget engine and Studio flow correctness | Fixed (unit-verified; ENG-01/02/03, STU-02/03/07/08/16 browser-confirmed) | #99, #100, #105 commits above | Preserve; pins must not be loosened |
| ENG-24 | Essentials floor only when fixed costs reach income; just below, everyday lines collapse | Open (new) | engine.ts floor (`ae8f1d0e` covers >= income only) | Review must show everyday-lines warning |
| STU-OPENER, STU-10, STU-05/06, ENG-04/05/06/07 | Opener mandatory (12+ chars + AI call); retirement never asked; declined bills/debts persist; etc. | Open, owner/product decisions | REPORT.md register | Decide before design: is the opener skippable |
| ONB-09 (perf) | Profile writes sometimes not on server within 30 s | Open, unconfirmed | G3 | Onboarding writes need an explicit saved/ retry state |

## Still-open items the redesign must solve
1. Goals -> budget intent/priorities (ONB-01) or drop the goals step.
2. Country and currency as one coherent choice, Other handled (ONB-02); language read from storage first (ONB-10).
3. Payday input validation: clamp, show, clear (ONB-03/UI-07).
4. Blank `/start` and flag/sync blocking: skeleton, bounded wait, fail-open for new accounts (ONB-08, PERF-D2/D5, PERF-05).
5. SMS: token stored before "Done" (ONB-07); recorded permission and Not-now states (ONB-04); reopen guide (ONB-09); skip analytics (ONB-05).
6. Account sheet double-tap tap-through (ONB-06).
7. Keyboard and CTA: system keyboard visibility on iOS, Enter to advance, sheet Save while keyboard up, balance editor pad (UI-16, IOS-05).
8. Navigation: unified hardware/browser/on-screen back, reveal back (UI-19, UI-05, STU-09).
9. 320 px layout and safe-area single owner (R5-F2/F10 etc., IOS-04); hit areas under 44 px (R5-F8).
10. Owner decisions still open: opener skippable (STU-OPENER), retirement (STU-10), no-income plan built line by line.
11. No-income plan labeling (ENG-25, ENG-06).

## Fixed items whose fix must be preserved (do not regress)
- No-income path: `noIncomeDeclared`, income 0 accepted, spend-basis plan activatable, no fake income record (ENG-21).
- Phone keyboard with `inputMode` decimal on money fields; custom pad off by default; cleared prefilled amount stays empty (IOS-01/02).
- No plan written on leaving mid-build; pagehide-only cancel with 1 s grace (STU-11).
- Studio: income and rent always asked, follow-ups not cut or dropped, car overlap asked once, remembered answers pruned, partner-share asked (STU-01/02/03/07/08/16).
- Engine: tax reserve never trimmed, family support/health/utilities counted once, stated obligations not moved by AI, zero-balance debt keeps its payment, essentials floor at fixed >= income (ENG-01/02/03/09/11/23, F-R6-1/2).
- Payday calendar math and DST handling; push-policy (journey open never prompts, 30-day later suppression).
- Back guard registry (`registerBackGuard`) and the Flow-card reopen of an unfinished journey.
- Server gate `min_app_version` for the forced update (see MORNING-SUMMARY).

Caveats: IOS-01/02 and keyboard items still need a real-phone check; native builds iOS 160 and Android vc14 embed the pre-fix budget code (161/vc15 built after, not verified here); R5 320 px metrics partly low-confidence.
