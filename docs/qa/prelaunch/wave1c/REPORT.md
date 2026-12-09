# [QA report] Wave 1C: UI, accessibility and performance on dev 64a383d

- **Build:** https://dev.buddget.app. The Vercel deployment's SHA is `64a383d895d0306f2d4ea948b73706110a80cad0`, which equals `origin/dev` HEAD (checked through `gh api .../deployments?sha=`). The app bundle points at Supabase `tzioppxwsljhlglyducm` (Frankfurt).
- **Run:** 2026-12-09 from a cloud runner, Playwright workers 1, `Africa/Cairo`. Sign-in through the auth API with `@supabase/ssr` cookies; no password was typed into the hosted page.
- **Users:** one seeded `qa-e2e-ws3-w1c-*` user (the WS3 full seed: 7 accounts, a provisional CIB ••5521, a held top-up, 3 debts, a goal, 2 pockets, 2 budget plans, 6 expenses). One short-lived `qa-e2e-ws3-cta-*` user. The sheet-cta fixture's own users and the perf suite's 2 users. At most 3 were alive at once. Every one was deleted at the end; see [Cleanup](#cleanup).
- **Guard:** each sign-in stopped before any capture unless the seeded merchant "Carrefour" was visible on Flow. It did stop the first attempt, because the check matched a hidden copy; that was fixed and the run restarted.
- **No app code was changed.** Test tooling was added or changed; see [What ran](#what-ran).

## Summary

| Severity | Count | Headline |
|---|---|---|
| P1 | 1 | Main tabs score 39–42 on Lighthouse mobile performance, with LCP 11.5–13.2 s and TBT 2.6–3.0 s on a cold, signed-in load |
| P2 | 10 | Arabic mixed text in the wrong order (`25أنجزت%`, `%10`, the "Is CIB ••5521 your CIB Current?" question); the floating Buddgy button covers row content at 360–430 px; the Zakat prompt covers the header on Savings; switches 24 px tall with no larger hit area on Notification settings; a contrast failure on Goals "New goal"; links on the legal pages only told apart by colour; Debts tab label truncated at 360 px; Plan and billing and Tiers still showing skeletons after load; with 3,000 expenses, going back to Flow takes 3.1 s and closing the sheet after Save takes 2.7 s |
| P3 | 11 | Arabic dates in English order ("ديسمبر 7"), mixed `%`/`٪`, Egyptian and formal Arabic mixed on Reports, LTR layout with left-pointing chevrons in Arabic, a blank `/start` once, 36 px header icons, small links and inputs, the sheet-cta spec's own harness defect, and others below |

- **Axe (WCAG 2.1 A/AA at 393×852, 4 language/theme combinations, 44 routes = 176 scans):** only 2 rule failures found, `color-contrast` (Goals) and `link-in-text-block` (legal pages).
- **Lighthouse accessibility and best practices:** 100 on every main tab.
- **Console:** 0 console errors, 0 page errors and 0 HTTP ≥ 400 across the 176 route loads of the full sweep. One `500 POST /rest/v1/rpc/sync_pull_v2` was seen on `/settings` (ar-dark) during the 2-route trial run before the sweep; it did not happen again.

## What ran

| Suite | Result |
|---|---|
| `e2e/ui/prelaunch/sweep.mjs` (new) | Every route under `src/app/(app)` (44 paths, including 404, `/i/<code>`, `/admin`, `/start`, `/offline`) × en/ar × light/dark (set through `user_settings`). Each was screenshotted at 360×800, 393×852 and 430×932 (528 shots), with layout checks and console capture on every load and axe at 393. Wall time about 60 min. |
| `e2e/perf/lighthouse-app.mjs` (new) | Lighthouse 12.8 mobile, simulated throttling. The signed-in main tabs ran 3 times each, with HTTP cache, service worker and Cache Storage cleared before each run (cookies and localStorage kept). Medians are below. |
| `e2e/perf` journeys (`00-seed`, `10-journeys`, `99-teardown`) | Made to work on a hosted build: `QA_BASE` sets the base URL and sign-in uses a cookie. See [Perf journeys](#perf-journeys). `20-commits` was not run because it types a password. |
| `e2e/ui/sheet-cta.spec.ts` | **2 failed** (iphone-393, android-360). This was the spec's first run (commit a41fcd6 says "written, not run"). The cause is the test harness, not the app; see P3-9. |
| Other `e2e/ui/*.mjs` (sweep, sheets, focus, misc, tap…) | Not run. They target `localhost:3100` and type a password. The new prelaunch sweep covers what `sweep.mjs` did, on dev. |

Layout checks per viewport:
- horizontal overflow;
- controls outside the viewport and not inside a horizontal scroller;
- controls overlapping in the same layer (fixed or sticky bars are excluded);
- leaf text cut off with an ellipsis or clipping;
- buttons whose content overflows them;
- touch targets under 44 px, after counting padding that still hits the element (1 px tolerance);
- Arabic strings that mix in digits.

The overlaps flagged on Reports were all inside collapsed accordions. A keyboard check (40 Tab presses on Reports and Savings) found no focus landing on hidden content, so those are not reported.

## Lighthouse (mobile, signed in, cold cache, median of 3)

| Tab | Perf (runs) | A11y | BP | FCP s | LCP s | TBT ms | CLS | SI s | TTI s | Transfer KB | Requests |
|---|---|---|---|---|---|---|---|---|---|---|---|
| /flow | 40 (41/40/40) | 100 | 100 | 1.1 | 11.8 | 2718 | 0.064 | 5.4 | 12.8 | 1853 | 115 |
| /accounts | 39 (39/33/39) | 100 | 100 | 2.2 | 12.9 | 2964 | 0.000 | 5.6 | 13.2 | 1948 | 118 |
| /wealth (Savings) | 41 (40/41/42) | 100 | 100 | 1.1 | 11.9 | 3047 | 0.000 | 5.9 | 12.8 | 1852 | 116 |
| /debts | 42 (33/42/42) | 100 | 100 | 2.1 | 11.5 | 2640 | 0.000 | 4.5 | 12.4 | 1866 | 110 |
| /budget → /budget-setup | 41 (42/40/41) | 100 | 100 | 1.1 | 13.2 | 2752 | 0.000 | 5.9 | 13.2 | 1889 | 117 |

Full reports: `data/lighthouse-app.json` (medians and every run). One full Lighthouse JSON per tab is kept on the runner at `e2e/perf/out/lh-app/` (git-ignored).

## P1

### P1-1 Main tabs load slowly on a mid-range phone: LCP 11.5–13.2 s, TBT 2.6–3.0 s, score 39–42
- **Where:** /flow, /accounts, /wealth, /debts, /budget (table above). The server is fast: the root document takes 40 ms and FCP is 1.1–2.2 s.
- **What:** the LCP element is the hero figure, which only renders after the client bundle has booted and the store has hydrated:
  - on Flow, `span.font-mono-numbers…` (the Spent amount);
  - on Accounts, the `Free to spend, 50,654.89 EGP` button.
- **Main-thread work** is 7.6 s (Flow) and 9.2 s (Accounts), in 13–17 long tasks.
- **Boot-up time** is 4.7–5.5 s. Most of it is in the framework chunk `3794-*.js` (React DOM and the Next runtime, about 3.0–3.3 s of script evaluation). The rest is `app/(app)/layout-*.js` (0.6–0.9 s) and the page chunk.
- **Unused JavaScript** is about 640 KiB. The largest are `app/(app)/layout` (107 KiB unused), `4341.*` (69 KiB), `7654.*` (57 KiB) and `2764-*` (48 KiB). Legacy JavaScript adds 34 KiB.
- **Total transfer** is about 1.85–1.95 MB.
- **Expected:** LCP ≤ 2.5 s, TBT ≤ 200 ms. Returning users get a service-worker cache, which hides this on a warm start: an earlier probe with the service worker left in place transferred 18 KB. A first open after install, an update or a cleared cache is what these numbers show.
- **Native verification required:** Capacitor loads the bundle locally, so the network part is smaller there. The CPU part (TBT, boot-up) is not.

## P2

### P2-1 Arabic: percent and number order breaks in an LTR line
- **Goals hero:** `أنجزت 25%` renders as **`25أنجزت%`**. The number and the percent sign are split around the word. All combinations, every width. `shots/ar-light-360x800-goals.png`
- **Savings hero bar legend:** `%10 الجيوب`, `%90 الأهداف`, with the percent sign before the number. `shots/ar-light-360x800-wealth.png`
- **Debts hero:** `سُدد 0%` with the same split. `shots/ar-light-360x800-debts.png`
- **Cause (likely):** an Arabic string holding `N%` sits in an LTR block with no `<bdi>` or `dir="auto"` isolation around the number. Arabic stays LTR by owner decision, so the fix is isolation, not RTL.

### P2-2 Arabic: "Is CIB ••5521 your CIB Current?" comes out in scrambled order
- **Where:** Accounts, the merge question card, ar at every width.
- **What:** shows as `هل CIB ••5521 هو CIB Current؟` laid out left to right. The Arabic words and the two Latin names interleave, so it reads as "CIB ••5521 is? … CIB Current". `shots/ar-light-360x800-accounts.png`
- **Expected:** the Latin names isolated (`<bdi>`), so the question reads in order.

### P2-3 The floating Buddgy button covers row content
- **Where:** every tab at 360, 393 and 430, at about x 8–64, y 620–676 (393×852).
- **What it covers:**
  - Flow: the left of the day headings ("…day Dec 5") and the row icon;
  - Settings: the "Privacy & lock" icon;
  - Invite: the start of the invite link (`…dget.app/i/MONA-M7F`);
  - Savings: the "Savings goals only…" note.
- **Screenshots:** `shots/en-light-360x800-flow.png`, `shots/ar-dark-360x800-settings_invite.png`, `shots/en-light-360x800-wealth.png`.
- **In ar-light** its tip bubble also lies over the Uber row on Flow: `shots/ar-light-360x800-flow.png`.
- **Expected:** list content is not hidden under the button at rest, for example bottom padding or an inset for the button's column.

### P2-4 Savings: the Zakat prompt covers the app header and hero, and comes last in tab order
- **Where:** /wealth. Seen in en-light, en-dark and ar-dark.
- **What:**
  - "Zakat on silver or gold?" is drawn over the top of the page and covers the app header (Budget and Profile buttons) and the hero. `shots/en-light-360x800-wealth.png`, `shots/ar-dark-360x800-wealth.png`
  - Its **Snooze** button is 32×32 px.
  - It is reached by Tab only after all the page content, although it sits on top of the page.
  - In Arabic the body runs to 6 lines and pushes the Silver/Gold buttons down over the hero.
- **Expected:** a 44×44 dismiss target. A prompt that sits on top of the page should take focus first, or live in the page flow.

### P2-5 Switches 24 px tall with no larger hit area (Notification settings)
- **Where:** /settings/notifications. Subscription reminders, Price-rise alerts, Goal milestones, Behind-plan alerts (en and ar).
- **What:** each switch is 44×24 and the hit area is also 44×24 px.
- **Other screens:** the other switches (SMS tracking, Buddgy tips, Learn from chats, Gold price strip, Hide amounts, Two-factor, the master Notifications switch) are also 24 px tall, but their row extends the hit area to about 65×41. That is still under 44 px tall. `shots/en-light-360x800-settings_notifications.png`
- **Expected:** a 44×44 touch target (design system).

### P2-6 Contrast: Goals "New goal" link-button 4.19:1
- **Where:** /goals, light theme (en and ar). Axe `color-contrast`, serious.
- **What:** #0D8578 on #F4F7F6 at 15 px regular. `shots/en-light-360x800-goals.png`
- **Cause:** `src/app/(app)/goals/page.tsx:169`, `<Button variant="link">`, uses `--color-brand-primary`. That token is the fill colour, per the comment in `globals.css:133`. Text should use `--color-brand-primary-ink`, as the "Add account" and "Add pocket" links do: they pass.

### P2-7 Legal pages: inline links told apart only by colour
- **Where:** /legal/privacy (11 links in en, 14 in ar), /legal/terms (4), all combinations. Axe `link-in-text-block`, serious.
- **What:**
  - Light: link #0B7568 against body text #566B68, contrast between them 1.01:1.
  - Dark: #7FE6DA against #9BABA8, 1.62:1.
  - Underline only on hover.
- **Screenshot:** `shots/en-light-360x800-legal_privacy.png`
- **Expected:** links underlined at rest, or 3:1 against the surrounding text.

### P2-8 Debts: the "Installments" segment label is truncated at 360 px
- **Where:** /debts, en at 360×800. "Installme…". `shots/en-light-360x800-debts.png`
- **Other widths and languages:** fine at 393 and up, and fine in Arabic (shorter word).

### P2-9 Plan and billing and Tiers still show skeletons after load
- **Where:** /settings/pro and /settings/rewards.
- **What:**
  - /settings/pro (en-light 360, ar-dark 360): three grey skeletons and no plan card, after DOM ready + network idle (up to 6 s) + 1.2 s. `shots/en-light-360x800-settings_pro.png`
  - /settings/rewards (Tiers, ar-light 360): skeletons only. `shots/ar-light-360x800-settings_rewards.png`
- **Other loads:** the same routes loaded fully. Intermittent; check whether the entitlement or tiers fetch is slow or retries.

### P2-10 With 3,000 expenses, Flow and saving an expense are slow
- **Measured with:** `e2e/perf` journeys, 390 px, CPU 4× slower, Fast 4G, median of 3, small user (25 expenses) vs large user (3,000 expenses over 12 months).
- **With the large user:**
  - Switching to Flow takes 3.1 s (0.76 s for the small user).
  - Returning to Flow from Savings takes 3.2 s (0.53 s).
  - From the Save tap until the Add expense sheet closes takes 2.7 s (0.63 s).
  - Opening the add sheet takes 2.1 s (1.4 s).
  - A warm reload to the shell takes 8.1 s (3.4 s), and sign-in to synced takes 10.8 s (5.6 s).
- **The other tabs** (Accounts, Savings, Debts) switch in 0.3–0.65 s for both users. The cost scales with the size of the ledger on Flow and on save.
- **Reports** takes about 3.5 s to settle for both users, with about 0.8 s of long tasks.
- Details: [Perf journeys](#perf-journeys).

## P3

1. **Arabic dates in English order.**
   - Day headings read `الاثنين  ديسمبر 7` and the hero reads `حتى ديسمبر 31`. Arabic order is `7 ديسمبر` and `حتى 31 ديسمبر`. Flow, Budget, Goals ("أقرب إنجاز ديسمبر 2027" is fine). `shots/ar-light-360x800-flow.png`
   - The setup progress `3 من 4` sits beside `أكمل الإعداد ·` and reads as `من 4 · 3`. `shots/ar-light-360x800-settings.png`
2. **Mixed percent glyphs in Arabic:** `عند 25 و50 و75 و100٪` next to `وفّر 40%` and `زاد 18%`.
3. **Mixed register in Arabic:** Reports uses Egyptian dialect ("اللي هوريهولك", "هتكفي", "زي") while the rest of the app is formal Arabic ("أنجزت", "متبقي"). `shots/ar-light-360x800-reports.png`
4. **Arabic chevrons point left in an LTR layout.** Settings rows and the profile card show `‹` at the right edge, which reads as "back". `shots/ar-light-360x800-settings.png`
5. **Header icon buttons (Budget, Profile menu) are 36×36**, with a measured hit area of about 43×43 on most tabs and 36×36 on /wealth and /investment, where the Zakat prompt sits over them.
6. **Small links and inputs:**
   - Legal footer links "Terms" and "Privacy" are 35–52×16 px.
   - "See Pro" on /settings/pro/usage is 47×19 px.
   - The `/reset-password/confirm` inputs are 40 px tall.
7. **Truncation at 360 px:**
   - the Budget hero eyebrow "LEFT TO SPEND · DECE…": `shots/en-light-360x800-budget_setup.png`;
   - row subtitles "Food · NBE Payroll •• 77…" on Flow, Expenses and Income;
   - the account email in the Settings profile card (expected).
8. **Membership section appears late or not at all.**
   - The same user's /settings showed Membership (Pro trial, Tiers, the Invite card) and a PRO badge in the en-dark session. It showed none in the en-light and ar sessions. `shots/en-dark-430x932-settings.png` vs `shots/en-light-430x932-settings.png`
   - Likely the trial or entitlement state arriving late. Seen together with P2-9.
9. **`e2e/ui/sheet-cta.spec.ts` fails on its own harness (test defect, not app).**
   - `makeLong` inserts the 1400 px filler into the footer's parent. For Add expense (a `scrollChild` form) that parent is the outer, non-scrolling column, so the footer is pushed off-screen: Save at y 1742 on an 800 px screen. `shots/sheet-cta-android-360-failed.png`
   - Without the filler, Save is on screen at rest (`shots/cta-rest-360.png`) and with a 300 px shrunk window (`shots/cta-kb-360.png`).
   - The filler belongs inside the sheet's scroller (`.min-h-0.flex-1.overflow-y-auto`). The Payment methods half was not reached.
   - The fix is in the spec. **Native verification required** for the keyboard cases on a real phone.
10. **`/start` was blank once.** For a signed-in user it redirects to /flow. In ar-light it stayed on `/start` with an empty main (only the Buddgy button) for the whole capture. `shots/ar-light-360x800-start.png`
11. **"3.2 of 3 months covered"** on the Savings Emergency fund row: over 100% shown as more months than the target. Check that this is the intended wording.

## Per route (all 44 paths, 4 combinations × 3 widths)

| Route | Findings |
|---|---|
| /flow | P2-3, P3-1, P3-7 |
| /accounts | P2-2 |
| /wealth (Savings), /savings | P2-1, P2-3, P2-4, P3-5, P3-11 |
| /debts | P2-1, P2-8 |
| /goals | P2-1, P2-6 |
| /budget (→ /budget-setup), /budget-setup | P3-1, P3-7 |
| /budget-history, /paydays, /subscriptions, /notifications, /investment, /expenses, /income | No finding beyond P2-3 and P3-7 (Expenses, Income) |
| /reports | P3-3 (overlaps were collapsed-accordion false positives) |
| /settings, /profile (→ /settings), /settings/sms (→ /settings) | P2-3, P3-1, P3-4, P3-8 |
| /settings/founders | Redirects to /settings in 3 of 4 sessions (probably correct for a non-founder) |
| /settings/notifications | P2-5 |
| /settings/ai, /settings/memory, /settings/privacy, /settings/security | Switches 24 px tall, hit area about 65×41 (P2-5, second part) |
| /settings/pro | P2-9 |
| /settings/pro/usage | P3-6 |
| /settings/rewards | P2-9 |
| /settings/invite | P2-3 |
| /settings/about, /data, /help, /profile | No finding |
| /legal/privacy, /legal/terms, /privacy, /terms | P2-7, P3-6 |
| /start | P3-10 |
| /offline, /admin, /admin/accept, /reset-password/confirm, /i/QATEST1 (→ / → Flow when signed in), /qa-no-such-page (404 "Page not found") | No finding beyond P3-6 (reset inputs) |

Every flagged item lists its screenshot. All screenshots are in `shots/` at 1× and were taken from the sweep, except the sheet-cta pair. Per-route raw findings, for every combination and width, are in `data/sweep-summary.txt` and `data/sweep-summary.json`.

## Perf journeys

`QA_BASE=https://dev.buddget.app npx playwright test -c e2e/perf/playwright.config.ts 00-seed 10-journeys 99-teardown --trace off`: **8 passed (7.2 min)**. Every metric is in ms, on dev, with CPU 4× slower and Fast 4G at 390×844. On a hosted build, sign-in is a cookie written through the auth API followed by a navigation to /flow, so `signin_*` counts from that navigation and not from a button tap. The raw runs are in `data/journey-*.json`.

| metric | small runs | small median | large runs | large median |
|---|---|---|---|---|
| cold_signedout_form_ready_ms | 4329 / 4157 / 5314 | **4329** | 4598 / 5009 / 4471 | **4598** |
| cold_signedout_fcp_ms | 4040 / 3836 / 4928 | **4040** | 4256 / 4540 / 4128 | **4256** |
| cold_signedout_lcp_ms | 4040 / 3836 / 4928 | **4040** | 4256 / 4540 / 4128 | **4256** |
| signin_to_shell_ms | 5218 / 5382 / 6411 | **5382** | 13249 / 10667 / 10092 | **10667** |
| signin_to_synced_ms | 5475 / 5628 / 6645 | **5628** | 14018 / 10748 / 10753 | **10753** |
| signin_to_settled_ms | 6759 / 6999 / 7329 | **6999** | 15106 / 10814 / 11792 | **11792** |
| signin_longtask_ms | 2354 / 2426 / 2108 | **2354** | 6320 / 1395 / 6242 | **6242** |
| reload_to_shell_ms | 3391 / 3302 / 4847 | **3391** | 8206 / 8149 / 6346 | **8149** |
| reload_fcp_ms | 3240 / 3120 / 4596 | **3240** | 6704 / 6844 / 5504 | **6704** |
| reload_lcp_ms | 3240 / 3120 / 4596 | **3240** | 6704 / 6844 / 5504 | **6704** |
| tab_accounts_ms | 368 / 467 / 413 | **413** | 877 / 490 / 648 | **648** |
| tab_accounts_longtask_ms | 0 / 0 / 0 | **0** | 0 / 0 / 0 | **0** |
| tab_savings_ms | 300 / 351 / 347 | **347** | 1182 / 370 / 433 | **433** |
| tab_savings_longtask_ms | 0 / 0 / 0 | **0** | 82 / 0 / 0 | **0** |
| tab_debts_ms | 241 / 157 / 276 | **241** | 399 / 303 / 306 | **306** |
| tab_debts_longtask_ms | 0 / 0 / 0 | **0** | 0 / 0 / 0 | **0** |
| tab_flow_ms | 756 / 815 / 571 | **756** | 3124 / 3033 / 3601 | **3124** |
| tab_flow_longtask_ms | 0 / 0 / 0 | **0** | 335 / 350 / 213 | **335** |
| reports_ms | 3521 / 3601 / 3287 | **3521** | 3729 / 3545 / 3811 | **3729** |
| reports_longtask_ms | 784 / 884 / 796 | **796** | 821 / 620 / 911 | **821** |
| wealth_ms | 427 / 360 / 306 | **360** | 642 / 385 / 299 | **385** |
| wealth_longtask_ms | 0 / 0 / 0 | **0** | 0 / 0 / 0 | **0** |
| back_to_flow_ms | 526 / 809 / 501 | **526** | 3211 / 3270 / 2464 | **3211** |
| back_to_flow_longtask_ms | 0 / 119 / 0 | **0** | 302 / 303 / 234 | **302** |
| open_add_sheet_ms | 1411 / 646 / 1411 | **1411** | 2126 / 2140 / 2794 | **2140** |
| open_add_sheet_longtask_ms | 0 / 0 / 0 | **0** | 0 / 0 / 0 | **0** |
| save_expense_sheet_closed_ms | 609 / 649 / 632 | **632** | 2745 / 2275 / 3321 | **2745** |
| save_expense_longtask_ms | 236 / 0 / 269 | **236** | 0 / 52 / 2712 | **52** |
| save_expense_row_visible_after_ms | 29 / 52 / 25 | **29** | 211 / 141 / 106 | **141** |

Data requests per step were the same for both users: sign-in 21 (1 duplicate), reload 13, tab switches 2–7, save 1. Nothing grows with the ledger, so the large user's extra time is spent on the client (rendering and computing over 3,000 rows), not on the network.

## Cleanup
- Synthetic users made by this runner: 6, all `qa-e2e-*@buddget-qa.test`:
  - the WS3 seed user (w1c);
  - the Add expense probe user (cta);
  - 2 from the sheet-cta fixture;
  - the 2 perf users.
- Each was deleted by its own fixture, teardown or script.
- `npx tsx e2e/journeys/lib/cleanup.ts --check-mine` → `ledger 6, still on the server 0`.
- The DB was only touched through the service role on those users' own rows. No query returned personal data.
