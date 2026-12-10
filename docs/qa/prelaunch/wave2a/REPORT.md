# [QA report] Wave 2A: visuals, components and copy on dev 9cea5d63

- **Build:** https://dev.buddget.app serves deployment `dpl_6ZdkDCRUFV3BWyQuq2sZYTGbVtyz`. GitHub's deployment for SHA `9cea5d63f835e27e57118d3361f5c4d0777be438` (`origin/dev` HEAD) serves the same `data-dpl-id`. The app bundle points at Supabase `tzioppxwsljhlglyducm` (Frankfurt).
- **Run:** 2026-12-10, from a cloud session. Playwright, one browser, `Africa/Cairo`, `deviceScaleFactor` 1. Sign-in went through the auth API with `@supabase/ssr` cookies; no password was typed into the page.
- **Users:** one `qa-e2e-w2a-full-*` user with the WS3 "full" seed: 7 accounts, a provisional CIB ••5521, a held top-up, 3 debts, a goal, 2 pockets, 2 plans and 6 expenses. At most 1 user was alive at a time. It was deleted at the end. Checks after cleanup: `cleanup.ts --check-mine` reported "still on the server 0", and a count of `qa-e2e-w2a-*` users on the auth admin list returned 0.
- **Guard:** each sign-in stopped before any capture unless the seeded merchant "Carrefour" was visible on Flow. All 6 sign-ins passed.
- **No app code was changed.** Tooling changes:
  - `e2e/ui/ws3/lib.mjs` takes `QA_PREFIX`, so the seed can make `qa-e2e-w2a-*` users.
  - `e2e/ui/prelaunch/sweep.mjs` and `summ.mjs` were brought over from wave 1C (PR 185).
  - `e2e/ui/prelaunch/text.mjs` is new: it saves the rendered text of every route.

Severity: P1 = forbidden copy or broken text on a main screen; P2 = a visible defect or design-system break on a user-facing screen; P3 = minor.

## Summary

| Area | P1 | P2 | P3 | Detail |
|---|---|---|---|---|
| B3 visual sweep (this file) | 0 | 9 | 9 | below |
| B4 component audit (static) | 0 | 9 | 15 (+1 site) | [B4-components.md](B4-components.md) |
| C3 copy (static review + rendered text) | 2 | 17 | 14 | below and [C3-copy-static.md](C3-copy-static.md) |

The headlines:
- **"loan" in copy users see:**
  - the Add debt sheet ("From a person or a bank loan" / "قرض بنكي");
  - the marketing site ("Installments, loans and cards").
- **Arabic mixed text still reads in the wrong order** on the Debts and Budget heroes and the debt rows. The Savings hero is still wrong in the code. Of the wave 1 items, only the Goals hero and the merge question are fixed.
- **Wave 1 visual defects still present on 9cea5d63:**
  - the Buddgy orb covers row content;
  - the Zakat prompt covers the header and hero;
  - the "Installments" tab is truncated at 360 px;
  - the legal pages' body links are still told apart by colour only. The fix underlined only the intro link.

Clean across the whole sweep (528 screenshots: 44 routes × en/ar × light/dark × 360/393/430):
- 0 console errors, 0 page errors and 0 HTTP responses ≥ 400;
- 0 horizontal overflow and 0 controls off-screen;
- every page in the right theme and language;
- axe (WCAG 2.1 AA at 393): the only failure left is `link-in-text-block` on the four legal routes. The Goals "New goal" contrast failure from wave 1 is gone.

## Wave 1C items marked "cannot tell" in the triage, settled by this run

| 1C item | Status on 9cea5d63 | Evidence |
|---|---|---|
| P2-1 Goals `أنجزت 25%` | **Fixed** | Renders `أنجزت 25%` with isolates (`shots/ar-zoom-debts-budget-goals-merge.png`, bottom right) |
| P2-2 merge question order | **Fixed in the row**; the sheet title is not isolated (`topUpMergeCopy.ts:110`) | `shots/ar-light-360x800-accounts.png` |
| P2-3 Buddgy orb covers content | **Still present** | See V3 |
| P2-4 Zakat prompt covers the header | **Still present** | See V4 |
| P2-5 notification switches 44×24 | **Not a defect as measured.** The four 44×24 switches are disabled while the master switch is off (`NotificationsCard.tsx:99-101`, `disabled={!on}`). Enabled switches measure a 65×41 hit area: 3 px short of 44 | `data/sweep-summary.txt` /settings/notifications |
| P2-6 Goals "New goal" contrast | **Fixed** (axe clean, 4 combinations) | `data/sweep.json` |
| P2-7 legal links by colour only | **Still present** in the body | See V6 |
| P2-8 "Installments" truncated at 360 | **Still present** | See V5 |
| P2-9 Plan and billing / Tiers stuck on skeletons | **Not reproduced** in 12 loads (6 each: 4 sweep, 2 text); every load showed the card content | `data/sweep.json` |
| P3 blank `/start` | **Not reproduced**: `/start` went to `/flow` in all 4 combinations | `data/sweep.json` |

## B3: visual findings

### P2

**V1. Arabic: the Debts hero shows `%0 سُدد`.**
- The percent sign is on the wrong side, in every combination.
- Source: `src/lib/i18n/dictionaries/ar.ts:1391` `` `سُدد ${pct}%` `` with no isolate. Rendered in `DebtPortfolioHero.tsx:104`.
- `shots/ar-light-360x800-debts.png`, `shots/ar-zoom-debts-budget-goals-merge.png` (top left).

**V2. Arabic: debt rows and the Budget hero read in a scrambled order.**
- **Debt row:** shows `من 3,000 مدفوع 0 · بلا تاريخ استحقاق`. Read right to left, that is "0 paid 3,000 of".
  - Source: `src/lib/i18n/debtsV9Copy.ts:266` `` `${p} من ${t} مدفوع` ``.
- **Budget hero:** shows `2,760 EGP 6,500 من`. The `من 6,500` span renders right to left inside the left-to-right amount line, so a right-to-left reader gets "من 6,500 EGP 2,760".
  - Source: `src/lib/i18n/budgetLtCopy.ts:55` `` `من ${t}` ``.
- **Goals card:** `54,000 في NBE Payroll` has the same pattern: the Latin name ends up first when read right to left.
- Evidence: `shots/ar-zoom-debts-budget-goals-merge.png`, `shots/ar-light-360x800-budget.png`.
- The layout is left to right by design. The defect is the order of the text inside these strings. The static review counts about 100 Arabic `N%` strings and many name interpolations with no isolates ([C3-copy-static.md](C3-copy-static.md) P2-5 and P2-6).

**V3. The Buddgy orb covers content at rest (1C P2-3, still present).**
- The orb sits at x 8–64 and y about 640–690 at 360×800. What it covers:
  - **Flow (dark):** the day heading "…day Dec 6", and it squeezes the Uber row's sub-line to "CIB •• 55…";
  - **Insights:** the accordion title "Your money, area by area" (`…r money, area by area`);
  - **Invite:** the start of the invite link (`…dget.app/i/MONA-H2P`);
  - **Accounts:** the Banque Misr logo.
- `shots/en-dark-360x800-flow.png`, `shots/en-dark-360x800-reports.png`, `shots/en-light-360x800-settings_invite.png`, `shots/mockup-v7-vs-dev-flow-en-light.png`.

**V4. The Zakat prompt still covers the app header and hero on Savings (1C P2-4).**
- "Zakat on silver or gold?" sits over the header (Budget and Profile buttons) and the hero, in every combination.
- In Arabic it runs to 6 lines.
- Because it covers the hero, the Savings hero's `%10 الجيوب` bidi defect (`SavingsHero.tsx:98,109`, still not isolated) cannot be seen in any screenshot.
- `shots/en-light-393x852-wealth.png`, `shots/ar-light-360x800-wealth.png`, `shots/mockup-v7-vs-dev-wealth-en-light.png`.

**V5. Debts: the "Installments" tab reads "Installme…" at 360 px (1C P2-8).**
- Not truncated at 393. The label is `debtsSubsLtCopy.ts:251`.
- `shots/en-light-360x800-debts.png` vs `shots/en-light-393x852-debts.png`.

**V6. Legal pages: body links are told apart by colour only (1C P2-7, partly fixed).**
- Commit c1907163 underlined only the intro link in `PrivacyDocument.tsx` and `TermsDocument.tsx`.
- Axe still fails `link-in-text-block` (serious) on /privacy, /legal/privacy (10 nodes in en, 13 in ar), /terms and /legal/terms (3), in all four combinations.
- The links that still use `hover:underline` only:
  - `src/app/(app)/legal/privacy/sections/PrivacyDataSections.tsx:12,156`
  - `PrivacyLegalSections.tsx:42,50`
  - `PrivacyRightsSections.tsx`
  - `terms/sections/TermsIntroSections.tsx:12,65`
  - `terms/sections/ar/TermsIntroSections.tsx:13`
  - `TermsLegalSections.tsx:39,68,76`
  - `src/components/legal/LegalInline.tsx`
- `shots/en-light-360x800-legal_privacy.png`.

**V7. Arabic Plan and billing card shows English.**
- The card reads `PRO TRIAL`, `10 DEC 2026` and `9 JAN 2027`.
- Sources: `src/lib/i18n/rewardsCopy.ts:681` (`markTrial`) and `src/components/features/rewards/pageParts.tsx:46` (`toLocaleDateString('en-GB').toUpperCase()`).
- `shots/ar-light-360x800-settings_pro.png`.

**V8. Password inputs are 40 px tall on mobile** (the design system says 48).
- /reset-password/confirm, "New password" and "Confirm new password", 286–356 × 40 at every width.
- Source: `src/components/features/auth-modal/authModalTokens.ts:18` `h-10 sm:h-11`. The same token drives the sign-in inputs ([B4-components.md](B4-components.md)).
- `shots/en-light-360x800-reset_password_confirm.png`.

**V9. Debts hero against mockup v7.** The mockup has a line under the bar: "Next 3,250 on Nov 5 · 2 of 3 paid this month". On dev the hero's bottom third is empty with the seeded debts. `shots/mockup-v7-vs-dev-debts-en-light.png`.
- **Not certain:** the seed has no due payment this month. It is P2 if the line should show the next installment (the Car loan has `payment_due_day` 5), and P3 if empty is intended.

### P3

- **P3-V1:** Usage reads "Refills at — · 50 credits every 5 hours" when the 5-hour window is unused.
  - Source: `src/app/(app)/settings/pro/usage/page.tsx:114` falls back to `'—'`.
  - `shots/en-dark-360x800-settings_pro_usage.png`.
- **P3-V2:** In the merge question, "CIB Current" wraps across two lines at 360 px (`…حسابك CIB` / `Current؟`). `shots/ar-light-360x800-accounts.png`.
- **P3-V3:** Arabic short dates are still month-first ("ديسمبر 8", "حتى ديسمبر 31") on Flow, Budget and Paydays.
  - Source: `src/lib/utils/shortDate.ts:6`.
  - `shots/ar-light-360x800-budget.png`.
- **P3-V4:** In Arabic, the Insights chart legend icons are named in English for screen readers ("طعام legend icon"). This is the chart library's default `aria-label` on /reports.
- **P3-V5:** The invite milestone reads "تشطيب البطاقة Connector" in Arabic (`src/lib/i18n/rewardsCopy.ts:940`).
- **P3-V6:** The Buddgy orb shows on the standalone pages /reset-password/confirm and /offline, which have no app shell. `shots/en-light-360x800-reset_password_confirm.png`.
- **P3-V7:** Enabled setting switches have a 65×41 hit area, 3 px under 44 tall. Affected: SMS tracking, Buddgy tips, Learn from chats, Gold price strip, Hide amounts, Two-factor and the master Notifications switch. The `touch` size gives the switch itself 44 (`switch.tsx`, `after:-inset-y-2.5`), but the row clips it.
- **P3-V8:** Small hit areas:
  - "See Pro" on /settings/pro/usage, 47×19;
  - the legal footer links "Terms" and "Privacy", 35–52 × 16;
  - the Insights report chips are 83–132 × 40.
  - Source: `data/sweep-summary.txt`.
- **P3-V9:** Truncations seen only at 360, all by design (`truncate`): the Flow row sub-line "Food · NBE Payroll •• 7713…" and the e-mail on Settings.

**Not visual; passed on for the money-math owner.** On Goals, the Wedding card reads "30,510 saved" with "54,000 in NBE Payroll" under it, and Accounts shows NBE "Short 23,490". The seed puts a 54,000 pocket in an account holding 30,510, so this may come from the seed. The Debts hero sums the original amounts (138,420); the seeded `remaining_amount` of the Car loan (86,400) is not used, and no payment rows were seeded. Neither is counted above.

### Against the approved mockup (light touch v7, `docs/mockups/light-touch/screens/page-*.png`, 390 px; dev at 393, en light)

| Page | Matches | Differs |
|---|---|---|
| Flow | Hero (Spent, /day, scale, in/out), All/In/Out with filters, prompt card, day groups | The orb covers a day heading (V3) |
| Accounts | Hero bar with shares, prompt card, bank rows with logos | Hero label "Free to spend" (mockup "Available now"); "Add card" beside "Add account" (later WS3 work) |
| Savings (mockup "Wealth") | Tab and hero structure follow the later Savings v9 design: Monthly saving, Pockets, Goals, Investments | Holdings and Activity from v7 are not there. v7 looks superseded by `docs/mockups/final-ui` v9; **owner to confirm** which is approved. The hero was covered by the Zakat prompt (V4) |
| Debts | Hero, three tabs, add row | Tab "Borrow" (mockup "Borrowed"), truncated "Installme…" at 360 (V5), empty hero bottom (V9) |
| Goals | Hero, All/Active/Paused with trophy, goal card with milestones | — |
| Budget | Month/Plan switch, hero, category rows | Plans strip added (WS3, later) |
| Subscriptions, Paydays, Insights | Structure matches | Insights shows its "learning" state for this seed |

Composites: `shots/mockup-v7-vs-dev-{flow,wealth,debts}-en-light.png`. The other six are not committed because they show nothing flagged.

## C3: copy

### Rendered text (every route, en and ar, `e2e/ui/prelaunch/text.mjs`, 78 page loads, 0 errors)
- **"loan":** no route shows "loan" or "قرض" in its text or aria-labels at rest. Both P1s below sit in a sheet and on the marketing site, which this pass does not open.
- **سلف:** the Debts tab (`سلف`) is the only rendered hit. See C-P3 below.
- **English left in Arabic:**
  - "PRO TRIAL" and the dates (V7);
  - "legend icon" (P3-V4);
  - "Connector" (P3-V5);
  - "exchangerate-api.com" in the Settings footer (a source credit, fine).
  - Merchant, bank and seeded names are user data.
  - "undefined", "NaN", "{placeholder}" and "get_insights": none rendered at rest.

### P1
- **C-P1-1. Add debt sheet: "From a person or a bank loan" / "من شخص أو قرض بنكي".**
  - `src/lib/i18n/debtsSubsLtCopy.ts:256` (EN) and `:500` (AR), rendered at `AddDebtOptionSheet.tsx:45`.
  - Checked by reading the lines.
- **C-P1-2. Marketing site: "Installments, loans and cards" / "الأقساط والقروض والبطاقات".**
  - `src/lib/site/content/en.ts:96` and `src/lib/site/content/ar.ts:100`.

### P2 (main items; full list with file:line in [C3-copy-static.md](C3-copy-static.md))
- **C-P2-0. The earlier budget builder ("studio" and flow) says "loan" and saves debts named "Loan", "Student loan" and "Car loan"** (القرض، قرض السيارة).
  - Sources: `budgetPage/studioCopy.ts:141,184,256,299`, `budgetPage/flowCopy.ts:38,76,93,110,117`, `src/lib/budget/flow/nodes.ts:39,60,79,86`.
  - This screen is shown only when the planner v3 flag is off (`BudgetPlanPage.tsx:140-163`). It is P1 if that path can reach users.
  - The existing "never says loans" tests cover only the planner copy.
- **Arabic bidi:**
  - V1 and V2 above;
  - about 100 `N%` strings with no isolate;
  - names inside the Add borrowed money prompts (`ar.ts:1537-1547`);
  - the merge sheet title (`topUpMergeCopy.ts:110`).
- **Register:** colloquial Egyptian on screens that are otherwise Modern Standard Arabic (Debts, the payment-method sheet, cash on Accounts, Buddgy chat). The rule is `docs/COPY_GLOSSARY.md:3`.
- **The internal tool name `get_insights`** is in the chat seed text placed in the user's input box (`insightsLtCopy.ts:192,326`, `en.ts:1759`, `ar.ts:1772`).
- **English-only AI errors and raw server errors reach Arabic users:**
  - `generateWithFallback.ts:27,99,110`;
  - `formatAiProxyError.ts:25-28`;
  - `ReceiptScanSheet.tsx:149`, `useProfilePage.ts:136`, `transcribeAudio.ts:83`.
- **The Budget line sheet shows the engine's English rationale** (`src/lib/budget/engine.ts:286-288` and others, rendered at `LineSheet.tsx:176`).
- **Money in two orders:** "EGP 500" at five sites against the rule "500 EGP" (`formatters.ts:96-101`).
- **Arabic-Indic digits** where the rule is Latin digits: `quotaDeniedCopy.ts:32,36`, `DatePick.tsx:28`.

### P3
- **C-P3. Debts tab `سلف` and labels `سلفة`** (`debtsSubsLtCopy.ts:495,531-532,574,624`; `debtsV9Copy.ts:284,289`).
  - The brief counts سلف as "loan". It is everyday Egyptian for borrowed money, and the Add sheet already uses `مال مستلف`. **Owner decision**, so it is not counted as P1.
- The rest is in [C3-copy-static.md](C3-copy-static.md) P3-1 to P3-12:
  - dead keys that still say loan;
  - the glossary says محفظة for "pocket" but the app uses جيب;
  - `%` and `٪` mixed;
  - formatting that bypasses the formatters;
  - truncation-risk strings;
  - the brand spelled several ways;
  - Arabic plural slips;
  - whitespace.

## B4: components (static)
See [B4-components.md](B4-components.md): 0 P1, 9 P2 and 15 P3, each with file:line. I re-read these lines to check them: `authModalTokens.ts:17-18`, `AuthSignInUpStep.tsx:253-257`, `PlanQuestionField.tsx:66` (`Input` at its default `h-8`), `SavingsProductTypePicker.tsx:8-14`.

The P2s:
- **Auth screens:** glow colours hard-coded as `rgba` in 5 files.
- **Reports:** `.glass-card` has a blue-violet dark fill (`globals.css:515-523`) instead of `Card`.
- **Sign-in:**
  - inputs and OAuth buttons are 40 px on mobile;
  - the "Remember me" checkbox is a 16 px target.
- **Inputs under 48 px:**
  - voice recap fields and profile fields, about 38 px;
  - builder text inputs on `Input`'s 32 px default.
- **Savings type picker:** a hand-rolled chip instead of `OptionChip`.

Why the guard tests miss these:
- `noHardcodedHex.test.ts` checks hex only: not `rgba`/`hsl`, not `.css` files, not `src/lib`.
- `noStyledRawButtons.test.ts` reads only literal class strings and never checks the size of the 90 elements it allows.

## What ran

| Tool | Result |
|---|---|
| `e2e/ui/ws3/seed.mjs` (`QA_PREFIX=w2a`) | One full-seed user |
| `e2e/ui/prelaunch/sweep.mjs` | 176 route loads, 528 screenshots, layout probes, axe at 393, console/HTTP capture. About 90 min. Data: `data/sweep.json`, `data/sweep-summary.txt` |
| `e2e/ui/prelaunch/text.mjs` (new) | 78 loads (39 routes × en/ar), visible text and aria-labels |
| Mockup composites | light-touch v7 `screens/page-*.png` vs dev 393 shots (9 pages × 3 combinations) |
| Static audits | B4 and C3 over a checkout of `origin/dev` at 9cea5d63. Read-only; findings were spot-checked by re-reading lines |
| `cleanup.ts --mine`, then `--check-mine` and an admin count | 1 deleted, 0 left |

Not covered:
- **Sheets and dialogs:** the sweep loads routes at rest, so sheets and dialogs were not opened for screenshots. Their copy was covered only by the static review.
- **Sign-in and sign-up:** not screenshotted signed out. Their sizes come from the static audit and /reset-password/confirm.
- **The 1C items marked "Native verification required":** these stay with the device rounds.

Only flagged screenshots are committed (`shots/`, 19 files).
