# B4: design-system static audit (dev @ 9cea5d63)

Read-only scan of `src/app/**` and `src/components/**` (`*.test.*`, `__tests__` and stories excluded). Nothing was run. Every finding below was checked by reading the line.

What the existing guards already cover, and so is not re-reported here:
- `noHardcodedHex.test.ts` covers hex literals in `.ts`/`.tsx` under `src/components` and `src/app/(app)`, minus its 8 allowlisted owners. A grep of that scope minus the allowlist returns 0 hits, so the guard is green.
- `noStyledRawButtons.test.ts` covers raw `<button>` elements whose className **literals** carry fill, border, radius, size or shadow classes. It exempts `ui/` and `features/admin/`, plus 90 elements marked with `data-raw-button-ok`.

Gaps in those guards that produced the findings below:
- Hex guard:
  - It checks hex only. It does not catch `rgb()`/`rgba()`/`hsl()` or Tailwind palette names (`green-400`, `white/5`).
  - It does not scan `.css` files, `src/lib/**`, or `src/app/*` outside `(app)`.
- Raw-button guard:
  - It reads only literal strings inside `className`. A class held in a variable or returned by a function (`className={base}`, `className={pillClass(x)}`) passes unseen.
  - It checks only `<button>`, not `<a>`/`<Link>`, `<label>` or `<input type=checkbox>`.
  - Elements carrying the `data-raw-button-ok` marker are never checked for size.

## Summary

| Severity | Colour (C) | Input height (I) | Touch target (T) | Hand-rolled primitive (H) | Total |
|---|---|---|---|---|---|
| P1 | 0 | 0 | 0 | 0 | **0** |
| P2 | 2 | 4 | 2 | 1 | **9** |
| P3 | 6 | 2 | 3 | 4 | **15** |
| Marketing (separate) | 1 | 0 | 0 | 0 | **1** |
| **Total** | 9 | 6 | 5 | 5 | **25** |

The design system (`docs/DESIGN_SYSTEM.md`) sets these standards:
- Inputs, selects and trigger buttons are `h-12` (48px).
- Touch targets are at least 44×44, or an `IconButton`/`HIT_AREA` hit-box extension.
- Colours come from `var(--color-brand-*)`; shadows come from `--shadow-sm|md|lg`.

## P2

**P2-1 [C] Auth screens hard-code the dark brand teal and the glass whites as rgba.** The hex guard does not scan `rgba`.
- `src/components/auth/LandingGate.tsx:66` `radial-gradient(… rgba(31,195,178,.26) …)`; `:69` `.lg-ticker p { color: rgba(255,255,255,.75); }`; `:92` `rgba(31,195,178,.28)`; `:115-116` `background: 'rgba(255,255,255,0.045)'`, `borderColor: 'rgba(255,255,255,0.09)'`
- `src/components/auth/LockScreen.tsx:77` (same aurora gradient)
- `src/components/auth/SecondFactorGate.tsx:114` (aurora); `:126` (glass fill and border)
- `src/components/auth/WelcomeScreen.tsx:25` `color: 'rgba(255,255,255,.78)'`; `:76` (aurora); `:94` (glow); `:125` `color: 'rgba(255,255,255,.60)'`
- `src/components/features/admin/auth/AuthFrame.tsx:9-11` `const FLOOR/GLOW/GLASS` (a copy of the same values)

`rgba(31,195,178)` is the dark `--color-brand-primary` (#1FC3B2), copied in 5 files. It looks correct today because auth sits on `--auth-floor`, but it will not follow a token change.
Fix: add `--auth-glow` and `--auth-glass*` tokens next to `--auth-floor` in `globals.css` (line 112).

**P2-2 [C/H] The Reports "More" panels use the `.glass-card` utility instead of `Card`. That utility has hard-coded, off-palette rgba.**
- `src/app/globals.css:515-523`: `.glass-card { background: rgba(255,255,255,0.7); border: 1px solid rgba(0,0,0,0.06) }` and `.dark .glass-card { background: rgba(26,26,36,0.8); … }`. `rgb(26,26,36)` is a blue-violet dark, not the brand card colour (#121C1A family).
- Users (all rendered in `src/app/(app)/reports/page.tsx:157-206`):
  - `src/components/features/reports/ReportsSummaryPanel.tsx:40`
  - `src/components/features/reports/ReportsPaymentMethodPanel.tsx:25`
  - `src/components/reports/SpendingPacePanel.tsx:65`
  - `src/components/reports/ReportsSavingsPanel.tsx:48`
  - `src/components/reports/MonthlyChart.tsx:37`
  - `src/components/reports/CategoryPieChart.tsx:42`

Fix: `<Card>` (default variant), then delete `.glass-card`.

**P2-3 [I] Auth modal inputs are 40px on mobile.**
- `src/components/features/auth-modal/authModalTokens.ts:17-18`: `inputClass = 'w-full h-10 sm:h-11 px-3 rounded-md …'`
- Used by:
  - `AuthEmailField.tsx:78`
  - `AuthPasswordField.tsx:80`
  - `AuthForgotStep.tsx:50`
  - `AuthResetPasswordStep.tsx:87` and `:111` (all in `src/components/features/auth-modal/`)
- They are raw `<input>` elements, not `Input`, and `rounded-md` is off the control radius (`rounded-xl`).

Fix: `h-12 rounded-xl` (that is, `Input size="brand"` geometry).

**P2-4 [T] The Google and Apple sign-in buttons are 40px tall on mobile.** They are raw buttons styled through a variable, so the raw-button guard misses them.
- `src/components/features/auth-modal/AuthOAuthButtons.tsx:82-85`: `const base = … 'w-full h-10 sm:h-11 rounded-xl …'`
- Applied at `:88`: `className={`${base} …`}`

Fix: `Button size="cta-block" variant="outline"` plus the logo, or at least `h-12`.

**P2-5 [T] The "Remember me" checkbox on sign-in is a 16px target.**
- `src/components/features/auth-modal/AuthSignInUpStep.tsx:253-257`: `<input type="checkbox" … className="w-4 h-4 rounded …">`
- Its wrapping `<label className="flex items-center gap-2 text-xs …">` (line 252) has no `min-h`, so the whole tappable row is about 16-18px tall.

Fix: `min-h-11` on the label, or use `Switch size="touch"` or a `SelectableCard` checkbox.

**P2-6 [I] The voice-entry recap fields are about 38px tall and hand-styled.**
- `src/components/voice/VoiceRecapEditor.tsx:59-60`: `FIELD_CLS = 'w-full rounded-lg border … px-2.5 py-2 text-sm …'`
- Used at:
  - `:68` (AmountField)
  - `:146` (raw `<input>`)
  - `:169` (`CurrencyField className={`${FIELD_CLS} h-auto`}`)
  - `:194` (raw `<select>`; `SelectField` exists and is already used at `:177`)
- These render in `VoiceRecordSheet` and `VoiceRecordOverlay`.

Fix: `Input size="brand"`, `SelectField`, and the default `CurrencyField` height.

**P2-7 [I] Profile edit inputs are about 38px, as raw `<input>`.**
- `src/hooks/useProfilePage.ts:16-17`: `INPUT_CLASS = '… rounded-xl px-3 py-2 … text-sm w-full …'` (no height)
- Used at `src/components/features/settings/ProfileBody.tsx:51`, `:57`, `:66`, `:74`, rendered by `src/app/(app)/settings/profile/page.tsx`.

Fix: `<Input size="brand">`.

**P2-8 [I] Budget planner text inputs use `Input` at its default 32px (`h-8`).**
- `src/components/features/budget/planner/PlanQuestionField.tsx:66`: `<Input dir="auto" value={…} … />` (no `size`)
- `src/components/features/budget/planner/BlankBuilder.tsx:243`: `<Input value={name} maxLength={NAME_MAX} … />`
- Both are reached through `PlannerPage`, which `BudgetPlanPage` renders.

Fix: `size="brand"`.

**P2-9 [H/T] The savings product-type picker hand-rolls a chip at about 40px with no selected state for assistive tech.** The raw-button guard misses it because the class comes from a function.
- `src/components/modals/SavingsProductTypePicker.tsx:8-14`: `pillClass = (selected) => cn('flex min-w-32 … rounded-md border px-4 py-2.5 … text-sm', …)`
- Applied at `:33`: `<button … className={pillClass(value === st)}>`
- No `aria-pressed` or `aria-checked`.
- Used by `EditSavingsAccountSheet`.

Fix: `OptionChip` (`selected` provides `aria-pressed`) or `SelectableCard as="radio"`.

## P3

**P3-1 [T] Income carousel dots have a 24px hit area.** The `data-raw-button-ok` marker itself says so.
- `src/components/features/income/RecurringIncomeCarousel.tsx:112`: `data-raw-button-ok="a carousel position dot, 8px visible with a 24px hit area"`
- `:116`: `after:-inset-2`

Swiping also works. Fix: `HIT_AREA`, or `after:-inset-[18px]` with a `gap-0` row.

**P3-2 [T] Desktop sidebar nav items are about 32px tall.**
- `src/components/layout/Sidebar.tsx:62-68`: `<Link … className={cn('flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-sm …'` with a `w-5 h-5` icon. It is `lg:` only (`:84 hidden lg:flex`).

Fix: `min-h-11`.

**P3-3 [T] Inline text buttons inside the auth error alert carry no hit extension.**
- `src/components/features/auth-modal/AuthFormErrorAlert.tsx:34` and `:42`: `<button type="button" className="underline font-medium" …>`

These are inside a sentence, so the WCAG inline exception applies. They are noted only because they are the recovery action ("Sign in instead" / "Send new code"). Fix: `Button variant="link"` (which has `HIT_AREA`).

**P3-4 [I] `Input size="brand"` is overridden off 48px.**
- `h-11`:
  - `src/components/features/goals/GoalsEmpty.tsx:153`
  - `src/components/features/goals/new/NewGoalFlow.tsx:280`
  - `src/components/features/goals/new/GoalChat.tsx:145`
- `h-14`: `src/components/features/settings/hub/SettingsSearch.tsx:150`

All are still at least 44px. Fix: drop the override, or document a `size="chat"`.

**P3-5 [H] Form controls that are 48px tall but bypass the `Input`/`SelectField` primitives.**
- `src/components/receipt/ReceiptScanSheet.tsx:518`: raw `<input className="h-12 w-full rounded-xl border …">`; `:527` raw `<select className="h-12 …">`
- `src/components/features/income/IncomeTemplatePicker.tsx:38`: raw `<select … className="mt-1.5 w-full h-12 rounded-xl …">`
- `src/components/modals/EditSavingsAccountSheet.tsx:157`: `<Input className={cn('mt-1 h-12', inputClass)}>`, where `inputClass` (`:96-97`) copies the brand size; and `:190` a raw `<textarea>` with the same copied classes
- `src/components/modals/IncomeSheetForm.tsx:342`: `<Input className={`mt-1.5 ${MODAL_CONTROL_CLASS}`}>`, where `src/lib/modals/modalFormClasses.ts:17-18` copies the brand size

Fix: `Input size="brand"` / `SelectField`.

**P3-6 [C] Shadows hard-coded with rgba instead of `--shadow-*` tokens** (tokens at `globals.css:181-185` and `:372-375`).
- `src/components/ai/AIChatBubble.tsx:234` `shadow-[0_12…rgba…]`
- `src/components/features/ai-chat/AIChat.tsx:129` `shadow-[0_24p…]`
- `src/components/layout/ProfileDropdown.tsx:131`
- `src/components/profile/PhotoCropper.tsx:102` `shadow-[0_0_0_999px_rgb(0_0_0/0.55)]` (a crop mask, acceptable)
- `src/components/features/payments/CardFace.tsx:115`
- `src/components/ui/UnifiedDatePicker.tsx:208` `boxShadow: '0 26px 64px -14px rgba(0,0,0,.4)'`
- `src/components/features/expenses/UnsavedChangesDialog.tsx:46` `boxShadow: '0 24px 60px -12px rgba(0,0,0,.4)'`

Fix: `shadow-[var(--shadow-lg)]`.

**P3-7 [C] Other UI rgba literals.**
- `src/components/receipt/ReceiptScanSheet.tsx:680`: scan beam `rgba(18,176,160,.28)` / `.55`
- `src/components/ui/ColorSwatchRow.tsx:45`: unselected ring `'0 0 0 1px rgba(255,255,255,.12)'`. This is invisible on the light theme; the swatch outline exists only in dark.

Fix: `color-mix(in oklab, var(--color-brand-…) x%, transparent)`.

**P3-8 [C] Legal page dividers use `border-white/5`, which is invisible on the light theme.** `LegalFrame` paints `bg-[var(--color-brand-bg)]`, which is light in light mode.
- `src/components/legal/LegalFrame.tsx:24` `border-b border-white/5`; `:46` `border-t border-white/5`
- `src/app/(app)/legal/terms/TermsDocument.tsx:21` and `:48`
- `src/app/(app)/legal/privacy/PrivacyDocument.tsx:19` and `:45`

Fix: `border-[var(--color-brand-border)]`.

**P3-9 [C] Admin template-health chips use Tailwind palette colours.**
- `src/components/features/admin/templateHealthDisplay.ts:27` `'border-green-500/30 bg-green-500/10 text-green-400'`; `:32` (amber-400); `:37` (red-500); 14 palette classes in all

`text-green-400` and `text-amber-400` are low-contrast on the light admin theme. Fix: `--color-brand-green/amber/red` tokens.

**P3-10 [C] Hex palettes that live in `src/lib`, outside the hex guard's scope, and render in app UI.**
- `src/lib/constants/categoryGrid.ts:55` onward: `{ id: 'Rent', icon: Home, accent: '#FF6B6B' }`, 31 hex accents. These feed `AccentTile` through `CategoryPickerSheet`, `IncomeTypeIcon` and `IncomeSourceTypePicker`. They are one set for both themes, separate from `--color-cat-1..6`.
- `src/lib/savings/pocketIdentity.ts:7-12`: commented "Colour token per pocket type" but `bank: '#7EAEF9'` etc.
- `src/lib/savings/pocketKinds.ts:19-24`: `color: '#7EAEF9'` etc. These are defaults that get stored on the pocket, so arguably user data.

Category: per-item palette, borderline. Fix: route through `--color-cat-*`, or add these files to the guard's scan with an explicit allow reason.

**P3-11 [H] The `Card` surface is re-declared inline instead of using `<Card>`** (`rounded-2xl border-[var(--color-brand-border)] bg-[var(--color-brand-card)]` on a div, section, label, details or p; 24 sites):
- `src/components/modals/ResolveSheet.tsx:148`
- `src/components/modals/AddIncomeForm.tsx:196`
- `src/components/modals/EditIncomeEventSheet.tsx:351`
- `src/components/features/flow/FlowSkeleton.tsx:22`
- `src/components/features/goals/detail/CoachCard.tsx:49`
- `src/components/features/goals/new/GoalDraftCard.tsx:38`
- `src/components/features/goals/GoalPriceNote.tsx:32`
- `src/components/features/goals/IconPickerSheet.tsx:23`
- `src/components/features/goals/GoalCard.tsx:139`
- `src/components/features/savings-v3/MoneySheetParts.tsx:283`
- `src/components/features/savings-v3/GoldPriceStrip.tsx:65`
- `src/components/features/rewards/RewardsView.tsx:138`
- `src/components/features/settings/hub/SettingsSearch.tsx:177`
- `src/components/features/settings/hub/support/SupportCsat.tsx:39`
- `src/components/features/income/PaydayActionsCard.tsx:100`
- `src/components/features/onboarding/StepIncome.tsx:87`
- `src/components/features/onboarding/StepAutomate.tsx:81`
- `src/components/features/accounts/AccountDetailSheet.tsx:303`
- `src/components/features/insights/InsightsFold.tsx:9`
- `src/components/features/ai-chat/plan/PlanReadyCard.tsx:32`
- `src/components/features/ai-chat/cards/AfterState.tsx:38`
- `src/components/onboarding/SmsTrackingGuide.tsx:53`, `:61`, `:235`

There is no visual drift today. Fix: `<Card render={<section/>}>` etc.

**P3-12 [H] `div` backdrops instead of `Scrim`, so they are not keyboard-reachable.** Escape and back still work through `useDismissable`.
- `src/components/features/ai-chat/AIChat.tsx:104-111`: `<motion.div … onClick={close} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" aria-hidden />`
- `src/components/expenses/ExpenseFilters.tsx:61-68`: `<motion.div … onClick={onClose} className="fixed inset-0 z-[60] bg-black/60" aria-hidden />` (Flow page)

Fix: `<Scrim label=… onClick=… blur>` inside a `motion` wrapper.

**P3-13 [H] The slim note row is hand-built three times, although `NoteRow` exists** (`src/components/features/savings-v3/MoneySheetParts.tsx:280-290`):
- `src/components/modals/AddIncomeForm.tsx:196-198`
- `src/components/modals/EditIncomeEventSheet.tsx:351-353`
- `src/components/features/expenses/ExpenseSheetForm.tsx:496-498`

They share the same `label … min-h-12 … <StickyNote/> <textarea className="block min-h-6 …">`. Height is fine. Fix: use or promote `NoteRow`.

**P3-14 [C] Hex and rgba in membership CSS modules.** The hex guard does not scan `.css`. This matches the TS allowlist's "membership card artwork" reason, so it is noted only:
- `src/components/features/membership/cards.module.css:49`, `:70-77` (`#0d1a18`, `#1b2725`, …)
- `membership.module.css:23`, `:32-35`, `:87`, `:143` (`color: #fff`, gold `#edc463`)
- `ProMark.module.css:8-17`

Also `src/app/(app)/settings/pro/usage/page.tsx:113` uses `bg-black/40` on the Pro hero rather than a `--member-*` token.

**P3-15 [I] Dead component with default-height inputs.**
- `src/components/features/profile/ProfilePersonalDetailsSection.tsx:44`, `:54`, `:65`, `:83`: `<Input id="profile-1" …>` with no `size`, so 32px. Also `:37` `glass-card`.
- Nothing imports it except `src/components/ui/a11yP3.test.tsx:49`.

Fix: delete it.

## Marketing site (lower priority)

**M-1 [C/P3] Mock app cards inline hex that duplicates `home.css` variables.**
- `src/components/site/home/AppCards.tsx:97-228`: 21 lines such as `color: '#E5684D'`, `background: '#12B0A0'`, `color: '#566B68'`
- `home.css:7-32` already defines `--coral`, `--deep`, `--muted` etc.
- `src/components/site/` is allowlisted ("own palette"), so this is hygiene only. Fix: `var(--coral)` etc.

Clean on the site:
- Touch targets are set in CSS: `.tab`, `.burger`, `.lang`, `.chip`, `.reset` and `.theme-btn` all have `min-height:44px` (`home.css:141`, `:154`, `:173`, `:212`, `:220`, `:431`).
- `WaitlistForm` fields are `h-12` (`WaitlistForm.tsx:16`).
- `themeColor: '#12B0A0'` in `(site-en|site-ar)/layout.tsx:21` is metadata, which is fine.

## Checked and clean

- **Hex in the guard's scope** (`src/components`, `src/app/(app)`, minus its 8 allowlisted owners): 0 hits. The allowlisted entries were spot-checked and their reasons hold:
  - membership `tiers.ts`, `TierBadge.tsx` and `HotStreakCard.tsx` are artwork gradients
  - `brand/` is the logo
  - `AuthOAuthButtons` uses Google's colours
- `src/app/global-error.tsx:36` `bg-[var(--color-brand-bg,#fff)]`: a token with a fallback for the error boundary, which is fine.
- `src/app/(app)/loading.tsx:22-28` rgba boot canvas: allowlisted, since it paints before the CSS loads.
- `src/app/api/**`: no UI colours.
- `src/components/features/tour/tour.css:2-3` `--tour-dim` is defined as a variable: fine.
- `CardFace.tsx` and `CardFaceChip.tsx` rgba: card-face artwork drawn from the user's card colour, so data-driven. Fine.
- `BrandMark.tsx:34` and `ProviderBadge.tsx:46` `bg-white`: a white plate behind third-party logos, intended.
- `StepAutomate.tsx:82` and `:104` `text-white` on `--color-cat-3/4` tiles: an icon on a tinted tile, at least 3:1.
- **Primitives keep 44px:**
  - `Button` `xs|sm|default|lg|icon*` all carry `HIT_AREA` (`buttonVariants.ts`).
  - `IconButton` (every size), `OptionChip sm|md`, `PillButton` and `SegmentedControl` use `HIT_AREA`.
  - `Switch size="touch"` uses `after:-inset`.
  - `PickerRow` is `min-h-[52px]`; `FieldButton` is `h-12` or `h-[52px]`.
- No `<Button size="touch|cta|cta-block|icon-touch">` has a className that shrinks it below 44px (0 hits).
- No raw `<button>` sized only through inline `style`, outside marked elements (0 hits).
- The 90 `data-raw-button-ok` elements were reviewed for size:
  - all are 44px or larger, whole rows or tiles, or marked as having a 44px tap box (`FlowSummaryBand:63`, `InsightsHero:78`, `NoteOverflow:74`, `InviteBlocks:111`, `PaymentMethodSetupSheet:576` `size-11`, `IncomePaydayGrid` `h-11` cells, `IconPickerSheet` `h-14`)
  - except `RecurringIncomeCarousel:112` (P3-1)
- Range inputs are `h-11`: `PhotoCropper.tsx:111`, `FundItSheet.tsx:115`, `QuestionControl.tsx:107`, `WhatIfCard.tsx:35`. `ExpenseFilters.tsx:269-270` (`rng2`) are custom sliders.
- `EmergencyFundSheet.tsx:145` months field is `h-11` inside a stepper.
- The full-cover transparent inputs in `AuthOtpRow.tsx:68` and `accountFormParts.tsx:51` are fine.
- `<Link>`/`<a>` styled as controls: the only app hit outside admin besides Sidebar (P3-2) is `GoalLensList.tsx:13` (`min-h-11`), which is OK. Other links found carry `min-h-11`, `min-h-14` or `min-h-[52px]`, or are a `Button` rendered as a link.
- No `<div|span onClick>` controls, except `WealthList.tsx:160` and `:177`. Those wrap a `TransactionRow` button that bubbles the click, so they are keyboard-reachable.
- Custom dialogs with a stated reason all use `Scrim` and `useDismissable`: `AuthModal`, `DeleteAccountDialog`, `UnsavedChangesDialog`. The exceptions are the two in P3-12.
- No Tailwind palette colours (`red-500` etc.) in app UI outside admin (P3-9). No `bg-[#…]` or `text-[#…]` arbitrary hex classes anywhere in scope.

## Method

Static greps and small Python AST-free scanners, run over `/tmp/claude-0/s/657062393614/scratchpad/devsrc` (dev @ 9cea5d63). Test files, `__tests__` and stories were excluded throughout.

- **Hex (the guard's regex):** `#[0-9a-fA-F]{3}([0-9a-fA-F]{3}([0-9a-fA-F]{2})?)?\b` over `src/app` and `src/components`, `*.ts|*.tsx|*.css`, then the guard's allowlist was subtracted. The same regex was also run over `src/lib` and `src/hooks` to find palettes outside its scope.
- **rgb/hsl:** `\b(rgba?|hsla?)\(\s*[0-9]` plus the arbitrary-value forms `_(rgba?|hsla?)\(|\[(rgba?|hsla?)\(|(black|white)_[0-9]+%`. `globals.css` was checked for rgba outside `--token:` lines.
- **Tailwind palette:** `\b(bg|text|border|ring|fill|stroke|from|to|via|…)-(red|green|…|stone)-[0-9]{2,3}\b`, and `-(white|black)(/[0-9]+)?\b`.
- **Raw form controls:** `<(input|select|textarea)\b` outside `src/components/ui/`.
- **`Input` heights:** a scanner parsed each `<Input …>` opening tag (brace-depth aware) and flagged tags with no `size="brand"`, or with a brand size whose `h-*` override is not `h-12`.
- **Raw buttons the guard misses:** a scanner parsed each unmarked `<button>` outside `ui/` and admin, reapplied the guard's `VISUAL` regex to its literals, and listed the ones whose className comes from an identifier or call (`base`, `pillClass(...)`, `baseClass`, `s.moreBtn`). Each was then resolved by reading its definition.
- **`data-raw-button-ok`:** every one of the 90 marked elements was listed with its reason, and the size of the suspicious ones was read.
- **Shrunk `Button`s:** `<Button|IconButton|OptionChip|PillButton>` tags were scanned for `h-[1-9]|h-10|size-[1-9]|h-[<44px]|min-h-0|after:hidden` combined with a brand size.
- **Non-button controls:** `role="(button|switch|checkbox|tab|radio|option|menuitem)"`, `<(div|span|li|label…)[^>]*onClick=`, `<summary`, `type="checkbox|radio"`.
- **Links styled as controls:** a scanner over `<Link|a|AppLink>` for `rounded-(full|xl|lg)` plus `bg-[`, and a grep for small sizes.
- **Card re-declaration:** `rounded-2xl` + `border-[var(--color-brand-border)]` + `bg-[var(--color-brand-card)]` in one className literal, filtered to non-button elements.
- **Backdrops:** files containing `fixed inset-0`, checked for `Scrim`, `ModalShell` and `useDismissable`.
