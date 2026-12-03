# Onboarding v2 prototype — builder guide

Read this whole file, then `screens/20-core-accounts.html` (the reference screens: copy their structure and polish level), then the spec for your screens in `docs/product/onboarding-v2/SCREENS_SPEC.md`.

## How the prototype works
- Each file in `screens/` holds one or more `<section class="scr">` screens. `build/build.mjs` bundles them into `index.html` (sorted by file name). **Do not run the build and do not edit any file except the one screens file you own.** The lead builds and checks screenshots, and will message you with fixes.
- Section attributes: `data-id` (unique, kebab-case, given in the spec), `data-group` (rail group, given), `data-title` (short, given), optional `data-before` (id of the matching "Before" screen).
- Navigation: any element with `data-go="<screen id>"` jumps there on click. Wire every primary action to the next screen id from the spec.
- Each section ends with `<template data-notes>…</template>`: 2–6 short bullets for the owner (behaviour, data written, completion signal, edge rules). Plain words. Use `<h4>`, `<ul><li>`, `<code>`.
- The phone is 393×852 (also checked at 360×780 and 320×568). Layout must be fluid: never fixed pixel widths for content; use flex/grid and `w-full`. Check that at 320 nothing important is hidden behind the guide (use `class="ob-shift" style="--s320:-120px"` on the main content wrapper to simulate the page scrolling the target into view; `ob-hide-320` hides a non-essential line on small screens).
- Light and dark come from the app's tokens automatically. **Never hardcode a colour**: use `var(--color-brand-…)` tokens via Tailwind arbitrary values, exactly like the reference file. Tailwind classes from the real app all work (the stylesheet is the app's compiled CSS plus any class you write).

## Language
- Every visible string is written twice: `<span class="t-en">…</span><span class="t-ar">…</span>`. Kit tags take `-en` / `-ar` attribute pairs (e.g. `title-en`, `title-ar`).
- Arabic: Modern Standard Arabic, short, warm, the app's tone (see existing Arabic in the components you copy). Western digits in amounts. Layout stays LTR in Arabic (the app's rule: `dir` stays ltr; only text changes). Brand stays "buddget" in Latin; Buddgy is "بادجي".
- Copy style: plain, short sentences, active voice, Buddgy speaks in first person, warm but not childish. No em-dash asides, no "not X but Y", no exclamation marks except one in a celebration at most. Never claim something the system has not confirmed.

## Kit tags (expanded by `src/partials.js`)
| Tag | Use | Key attributes |
|---|---|---|
| `<x-status>` | iOS status bar, first child of every phone screen | `tone="light"` on dark/teal backgrounds |
| `<x-header>` | The real mobile header (wordmark, section title, Budget button, avatar) | `title-en/ar`, `budget-dot`, `avatar-dot`, `spot="budget\|avatar"` |
| `<x-nav>` | The real bottom nav | `active="flow\|accounts\|wealth\|debts\|none"`, `spot="fab\|accounts\|wealth\|debts"`, `fab-go="id"` |
| `<x-orb>` | Buddgy's floating orb (56 px, bottom-left above the nav) | `mood`, `side="left\|right"`, `go` |
| `<x-buddgy>` | Buddgy icon anywhere | `mood`, `size`, `stroke`, `filled="0"`, `alive="0"`, `lx`/`ly` (eye look −1..1), `class` |
| `<x-icon>` | Lucide icon (same set as the app) | `n` (kebab name, see `src/kit-data.js` keys), `size`, `sw`, `class` |
| `<x-guide>` | **The new docked Buddgy guide card** | `eyebrow-en/ar`, `step`, `total` (0 hides segments), `mood`, `lx`/`ly`, `pos="dock\|top\|float"`, `close-go`, `no-close` |
| `<x-pill>` | Guide minimised next to the orb | `eyebrow-en/ar`, `label-en/ar`, `cta-en/ar`, `pct`, `go` |
| `<x-sheet>` | Real ModalShell bottom sheet + V3SheetHeader | `title-en/ar`, `sub-en/ar`, `back`, `dialog` (centred decision title, no close), `behind` (pushed back under a nested sheet), `full`, `light-scrim` |
| `<x-ios-alert>` / `<x-android-perm>` | OS permission dialogs | `title-en/ar`, `body-en/ar`, `allow-en/ar`, `deny-en/ar`, `go`, `deny-go`, `icon` |
| `<x-saved>` | Small dark "saved" pill under the header after a save | `text-en/ar` |
| `<x-wordmark>` | buddget wordmark | `h` |

Moods: `awake` (default, blinks), `talking`, `wink` (greeting), `happy` (hop, gold), `done` (green check draws), `curious` (tilt), `thinking` (dots), `listening`, `worried` (amber), `alert`, `sleepy`, `idle`.
Mood rules for the guide: arrival = `talking`; greeting = `wink`; after a save = `done` (first frame) or `happy`; when the user says "I don't have this" = `happy` (never worried); waiting for something = `thinking`.

## Guide card content classes
Inside `<x-guide>`: `<p class="ob-g-title">` (one line question/statement), `<p class="ob-g-text">` (1–2 sentences, `<b>` for one key fact), `<div class="ob-g-actions">` (primary `.btn.btn-primary` + one ghost `.btn.btn-ghost`), optional `<div class="ob-g-links">` (small teal links with an icon), optional `<div class="ob-g-chips">` with `.ob-chip` / `.ob-chip.sel`.
Keep the card short: title + max 2 lines of text + actions + at most one links row. When the guide is on screen, do not render `<x-orb>` (the orb is inside the card).

## Other helper classes (`src/kit.css`)
- Layout: `.ob-main` (content area between header and nav; add `.full` for screens with no header, `.nonav` with no nav), `.ob-fade-bottom`.
- Buttons (copies of the app's `buttonVariants` brand sizes): `.btn` + `.btn-primary | .btn-outline | .btn-ghost | .btn-success | .btn-soft | .btn-link`, `.btn-touch` (44 px), `.btn-block`.
- Focus ring: add `ob-spot` to the real target element (it needs a border radius; the ring follows it). `ob-spot soft` = ring without dim.
- Fields: `.ob-field` (+ `.ob-field-l` label, `.ob-field-v` value, `.ob-field-v.ph` placeholder), `.ob-group` (stacked fields), `.ob-caret` (blinking caret in a focused field), `.ob-label` (small caps label).
- Motion: `.ob-count` (number settles in), `.ob-new` (a row that was just added pops once).
- Numbers: wrap amounts in `<span class="num">` (tabular figures).

## Real app markup to copy
Open the real component and copy its class strings (as the reference file does). The audit with exact classes, copy and file paths is `docs/product/onboarding-v2/audit/B-screens-buddgy.md` (Part 2 per destination). Other sources:
- Cards/rows: `src/components/ui/PendingRow.tsx`, `SelectableCard.tsx`, `EmptyState.tsx`, `Card`.
- Accounts: `src/app/(app)/accounts/page.tsx`, `src/components/features/accounts/*` (AccountRow, BrandMark, CardFaceChip, CardStrip, AddAccountSheet), store shots `docs/launch/store-shots/iphone-6.9/08-accounts.png` (populated look).
- Hero band: `src/components/features/hero/HeroBand.tsx` (gradient `linear-gradient(120deg,var(--flow-band-a) 0%,var(--flow-band-b) 100%)`, text `var(--flow-band-fg)` / `-fg-2`).
- Sheets: `src/components/modals/*Sheet*.tsx`, `IncomeSheetForm.tsx`, `features/income/PaydayFormBody.tsx`, `features/expenses/ExpenseSheetForm.tsx`, `features/debts/redesign/*`, `features/goals/*`, `features/subscriptions/*`, `features/savings-v3/*`, `features/budget/builder/CreateChooser.tsx`, `features/ai-chat/*`.
- Today's onboarding (for "Before" screens): `src/components/features/onboarding/*` + copy in `src/lib/i18n/onboardingCopy.ts` / `useOnboardingCopy.ts`.

## Shared persona (keep every number consistent)
- Mohamed, Egypt, main currency EGP, second currency USD. Today: Wed 2 Dec 2026. Signed up today.
- Pro is on (server-granted at first launch, no card): ends **1 Jan 2027**, 30 days left.
- Account: **CIB**, current, EGP, balance today **44,199**; name "CIB Current", last 4 **7302**. Card: CIB Visa **debit** ••7302 (linked to CIB). Later (map): Vodafone Cash wallet 1,695.
- Income: **Salary 32,000 EGP, monthly, on the 25th**, received in CIB. Next payday Thu 24 Dec (the 25th is a Friday).
- First expense: **Fayrouz Café, 65 EGP, Food**, paid with CIB ••7302, today.
- Bills & subscriptions (map): **Netflix 165 EGP/month** (on the 9th, CIB ••7302), **WE Home Internet 450 EGP/month** (on the 3rd).
- Debts (map): **valU installment plan** (phone), 12,000 left, 1,000/month, due on the 5th; **lent Ahmed 2,000** (he owes you). No credit card (so the debts stop does not double-count).
- Savings (map): **Emergency pocket inside CIB, 15,000** (an earmark: still inside the 44,199, shown as "set aside"); **Gold 20 g** (investment).
- Goal (map): **Dahab trip, 15,000 EGP by Jul 2027**.
- Free to spend after the pocket: 44,199 − 15,000 = **29,199**.

---

# v2 additions (owner round 2) — READ THIS, it overrides the v1 guide where they differ

Decisions: `docs/product/onboarding-v2/council/round2-verdict.md`. Screens: `docs/product/onboarding-v2/SCREENS_SPEC_V2.md`. Reference screens: `screens/10-welcome.html` and `screens/20-accounts.html` (copy their structure exactly).

## What changed in the visual language
- **No dim anywhere.** `ob-spot` is now a soft ring only. Never darken the page.
- **No `<x-guide>` docked card and no `<x-orb>` in tour screens.** Buddgy is a free character (`<x-companion>`) that speaks through a modern speech bubble (`<x-bubble>`). The orb returns only on screens outside the tour.
- **Every stop uses the beats Go → Arrive → Do → (sheet coaching) → See**, each as its own screen:
  - **Go**: the user is on the previous page; Buddgy hops near the real entry point; `<x-arrow>` draws toward it; the entry gets `ob-spot` (nav: `<x-nav spot="accounts">`; header: `<x-header spot="avatar">`). Bubble says where to tap.
  - **Arrive**: the whole destination page, nothing ringed; Buddgy hops into its dock; one or two sentences about what the page is for.
  - **Do**: `ob-spot` on the add control; short bubble.
  - **Sheet**: the real sheet; `<x-coach>` lines only on the confusing fields (max 2 per sheet). No bubble or companion over sheets.
  - **See**: after saving, the page with the user's real data and 1–3 `<x-callout>` labels naming the parts; bubble reacts (`done` then `happy`).
- Buttons in bubbles are pills (handled by CSS). Primary = the action; ghost = "Skip" (or "I don't have this").

## New tags
| Tag | Attributes |
|---|---|
| `<x-companion>` | `x` (e.g. `14%` or `120`), `y` (from top) or `b` (from bottom, e.g. `calc(var(--sb) + 104px)`), `fx`/`fy`/`fb` = where it hops FROM (omit for an arrival pop), `size` (48 in tour, 128 on welcome), `moods="talking,happy"` (plays once in order), `lx`/`ly` eye look −1..1 |
| `<x-bubble>` | `chapter-en/ar`, `step`, `total` (dots), `x` (tail position, match the companion x), `y` or `b` (the bubble edge nearest Buddgy), `side="top"` (bubble above the point) or `bottom`, `close-go`, `no-close`; content = `ob-g-title`, `ob-g-text`, `ob-g-actions` |
| `<x-arrow>` | `x`, `y` or `b` = arrow TIP; `rot` degrees (0 = pointing down-right), `flip` mirrors |
| `<x-callout>` | `x`, `y` or `b` = the dot on the part; `n` (1,2,3), `label-en/ar`, `side="right|left"`, `delay` ms |
| `<x-coach>` | inner = one sentence (use `<b>` once); `mood`; `class="inline"` for a compact one under a field |

## Geometry (393 wide; use % and var() so 360/320 still work)
- Nav tab centres: Flow `10%`, Accounts `30%`, + `50%`, Savings `70%`, Debts `90%`. Nav top edge: `b="calc(var(--sb) + 64px)"`. Arrow tip onto a tab: `b="calc(var(--sb) + 66px)"`.
- Avatar centre: `x="calc(100% - 42px)"`, `y="calc(var(--st) + 28px)"`. Budget button: `x="calc(100% - 92px)"`.
- Buddgy zones: dock `x="14%" b="calc(var(--sb) + 64px + 40px)"`; above a nav tab `b="calc(var(--sb) + 64px + 46px)"`; under the header (pointing at the avatar) `x="calc(100% - 70px)" y="calc(var(--st) + 120px)"`; pages without nav: `b="calc(var(--sb) + 40px)"`.
- Bubble above the dock: `b="calc(var(--sb) + 64px + 104px)" side="top"`; under the header: `y="calc(var(--st) + 150px)" side="bottom"`.
- Chapters (dots = steps inside the chapter): **Your money** (4: accounts, bank messages, income, first expense) · **What's committed** (2: subscriptions & bills, debts) · **Your future** (2: savings, goals) · **Your app** (4: menu & rewards, Buddgy, budget, notifications).

## Reuse
- Copy page/sheet markup from the v1 screens in `docs/mockups/onboarding-v2/screens/*.html` (they are faithful to the app), then apply the v2 beats on top.
- Pro card, rewards, SMS setup and notifications markup: `docs/product/onboarding-v2/audit/F-pro-sms-loyalty-notify.md` (verbatim classes and copy).
- The avatar menu: `src/components/layout/ProfileDropdown.tsx` (w-[19rem] rounded-2xl panel under the avatar; member head with tier + week ring; Pro row; 3-column tiles Goals / Income / Subscriptions / Insights / Settings).

## Persona deltas (v2)
- Pro trial ends 1 Jan 2027 (30 days). Payday Thu 24 Dec (the 25th is a Friday). After the first expense: CIB 44,134; after the 15,000 pocket: free to spend 29,134.
- Notifications that exist today: bill reminders (3 days before and on the day) and the other topics in audit F. Never promise a payday notification.

---

# v3 additions (owner round 3) — these OVERRIDE v1 and v2 rules where they differ

Decisions: `docs/product/onboarding-v2/council/round3-verdict.md`. Screens: `docs/product/onboarding-v2/SCREENS_SPEC_V3.md`. Copy page/sheet markup from the v2 screens in `docs/mockups/onboarding-journey-v2/screens/*.html` (and v1 where noted), then apply these rules.

- **No arrows, no numbered callouts, no legends** (`x-arrow`, `x-callout` are disabled). Do not use `x-bubble` or `x-companion` in tour screens any more.
- **One speech bubble per screen: `<x-say>`** — Buddgy is built in, perched on the bubble edge that faces the target. Attributes: `pos` = `low` (bubble above the nav; use when the target is in the upper/middle part of the screen), `high` (bubble under the header; use when the target is low: the + button, a nav tab), `base` (no nav: bubble at the bottom), `mid` (centred); `moods="talking,awake"`; `lx`/`ly` eye direction toward the target (−1..1; default looks up for low, down for high); `perch-end` puts Buddgy on the end corner (use when the target is on the end side); `chapter-en/ar`, `step`, `total` (dots); `close-go`; `instant` (no staged delay: use on screens with no highlight). Content: `ob-g-title`, `ob-g-text`, `ob-g-actions` (primary + one ghost), optional `ob-g-links`.
- **Staged highlight**: add `ob-spot` to the real target (it needs a border radius). The page shows fully first, then after ~1.1 s the rest of the screen dims lightly and the target gets a soft ring, then the bubble rises. This is automatic. Highlight at most one target per screen. Screens that only introduce a page (Arrive) have **no** `ob-spot` and use `<x-say instant>`.
- Nav targets: `<x-nav spot="accounts|wealth|debts|fab">`; header targets: `<x-header spot="avatar|budget">`.
- **Hero template** (Welcome, the start questions, big moments): large free Buddgy `<x-companion size="112">` centred above a big title, no nav. It's the only place `x-companion` is used.
- **Never cover the target**: choose `pos` so the bubble is in the other half. Keep bubbles short: title + max 2 lines of text + actions.
- Sheets: `x-coach` lines inside (max 2), never a bubble.
- Persona: same as before; the goal (Dahab trip 15,000 by Jul 2027, 2,143/month) and debts (valU installment 12,000 left, 1,000/month; lent Ahmed 2,000) are added **at the start** now, so later pages already show them.

---

# v4 additions — OVERRIDE everything above where different
Rules: `docs/product/onboarding-v2/V4_RULES.md`. Screens: `docs/product/onboarding-v2/SCREENS_SPEC_V4.md`.
- `x-say` now renders Buddgy (40) as an avatar beside a message bubble. Same attributes as v3. New `pos="sheet"`: a one-line bubble above an open sheet (title only, no text, no actions). Keep bubbles short; actions: one primary + optional secondary, never "Skip".
- Highlight = add `ob-spot` to the one real target. The kit draws a uniform dim over the whole device and a crisp ring (no glow). Never on options inside pickers/sheets.
- Example data on Arrive screens: add `<span class="ob-example">Example</span>` (t-en/t-ar) near the page title or hero.
- See screens: add `ob-new` to each newly saved row/card.
- Branded pop-up: `<div class="ob-brand-scrim"></div><div class="ob-brand-pop">` with a hero slot at top (animated content), Buddgy (`x-buddgy` 56) centred at the top of the body, title, why text, then `<div class="ob-brand-actions">` primary + outline pill. No ✕.
- Practice mode: add class `ob-navlock` to the section and `ob-keep` to the active nav cell is not possible via x-nav; instead just render x-nav and add `<div class="ob-backpill">` with a back icon + "Back to the guide"; note the lock in notes.
- No coach boxes inside sheets (`x-coach` is banned in v4).
