# [QA report] Wave 2B: performance, database and store compliance on dev 9cea5d6

- **Target:** https://dev.buddget.app, `dev` HEAD `9cea5d63f835e27e57118d3361f5c4d0777be438`. The served page carries `data-dpl-id="dpl_6ZdkDCRUFV3BWyQuq2sZYTGbVtyz"`, the same id as the Vercel deployment for that SHA (deployment 8432949330). The app bundle points at Supabase `tzioppxwsljhlglyducm`.
- **Date:** 2026-12-10, one cloud runner (4 vCPU). Lighthouse `benchmarkIndex` was 2,324–2,729 across the runs.
- **Plan items:** `docs/qa/prelaunch/PLAN.md` section 2: D2, D3, G2.
- **Users:** 3 synthetic users, never more than 3 at once:
  - `qa-e2e-w2b-lh-*`: the WS3 full seed, used for Lighthouse and the in-app store checks;
  - `qa-e2e-w2b-pfs-*`: 25 expenses;
  - `qa-e2e-w2b-pfl-*`: 3,000 expenses over 12 months.
  All three were deleted at the end. See [Cleanup](#cleanup).
- **Sign-in:** through the auth API only (session cookies written by `@supabase/ssr`). No password was typed into a page. Each run waited until seeded data was on screen before it measured anything (`Carrefour`, or the `QA perf N` rows).
- **Live DB:** `get_advisors`, `EXPLAIN` without `ANALYZE` (one at a time), and catalog queries. They returned counts, ids and plans only, no personal data.
- **Baseline:** wave 1C, draft PR [MohamedMousa007/buddget#185](https://github.com/MohamedMousa007/buddget/pull/185), on dev `64a383d`. Between `64a383d` and `9cea5d6` dev has 127 commits and none of them targets performance (see `cloud-wave1-triage.md` P1-1 / P2-10).

## Summary

| Prio | # | Items |
|---|---|---|
| P1 | 1 | **P1-1 is still open.** On a cold cache the main routes show LCP 12.1–13.4 s and score 37–46. TBT improved (about 1.5–2.1 s, down from 2.6–3.0 s), but LCP did not move and the page now transfers about 10% more. Every route loads about 1.6 MB (brotli) of JavaScript from 68–72 script tags before the first render. |
| P2 | 4 | **P2-10 is still open but better.** With the 3,000-expense user, Flow takes 2.0 s and saving takes 2.6 s. Scrolling the ledger drops frames (p95 33 ms, worst 133–150 ms). A new **layout shift of 0.200 on /settings**. A **full sync pull of 3.3 MB of JSON** for the heavy user. The **trial "Keep Pro" purchase** has no Terms, Privacy or Restore links. |
| P3 | 5 | Store privacy doc out of step with the code (purchase history, Sign in with Apple, country and city). Paywall prices fall back to hard-coded amounts before the store answers. The daily tombstone purge reads all of `expenses`. Leaked-password protection is off. Security definer functions are open to `authenticated`/`anon` for review. |

Labels used below: **Automated verification** means measured or checked by a script in this run. **Manual verification required**, **Native verification required** and **Blocked** mean what they say.

## D2. Lighthouse (mobile, signed in, cold cache, median of 3)

The tool is `e2e/perf/lighthouse-app.mjs` from #185 (Lighthouse 12.8.2, mobile, simulated throttling). Before every run it clears the HTTP cache, the service worker and Cache Storage, and keeps cookies and localStorage. It ran 7 routes × 3 runs, 21 runs in all. Every number, with each run, is in `data/lighthouse-main-routes.json`.

| Route (final URL) | Perf (runs) | A11y | BP | FCP s | LCP s | TBT ms | CLS | SI s | TTI s | Transfer KB | Req | Script transfer KB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` (→ `/`, Flow shell) | 42 (44/37/42) | 100 | 100 | 1.1 | 12.4 | 1946 | 0.064 | 5.1 | 13.2 | 2032 | 117 | 1899 |
| `/flow` | 44 (44/45/44) | 100 | 100 | 1.1 | 12.3 | 1604 | 0.064 | 4.8 | 12.9 | 2032 | 117 | 1899 |
| `/budget` (→ `/budget-setup`) | 43 (43/42/45) | 100 | 100 | 1.1 | 13.4 | 1676 | 0.000 | 5.7 | 13.5 | 2057 | 121 | 1927 |
| `/goals` | 46 (48/45/46) | 100 | 100 | 1.1 | 12.4 | 1565 | 0.000 | 4.4 | 12.8 | 2039 | 114 | 1911 |
| `/insights` | 46 (46/48/46) | 100 | 100 | 1.1 | 12.3 | 1665 | 0.000 | 4.0 | 13.1 | 2008 | 108 | 1882 |
| `/settings` | 37 (37/37/34) | 100 | 100 | 1.1 | 12.1 | 1501 | **0.200** | 4.5 | 12.8 | 2038 | 118 | 1910 |
| `/budget-setup` | 43 (43/43/42) | 100 | 100 | 1.1 | 12.6 | 2122 | 0.000 | 5.5 | 13.0 | 2058 | 114 | 1931 |

**INP was not measured.** A Lighthouse navigation run does not report INP: the field came back empty in all 21 runs. The tap-to-settled times from the perf journeys below are the nearest measure of response to input. They are not INP.

### First-load JS per route
I fetched each route's HTML (`curl`, no cookie) and downloaded every `/_next/static/chunks/*.js` its script tags name, with brotli. That is the JavaScript the browser must load before the app boots:

| Route | Script tags | JS (brotli) |
|---|---|---|
| `/` | 71 | 1,625 KiB |
| `/flow` | 71 | 1,625 KiB |
| `/budget` | 68 | 1,609 KiB |
| `/goals` | 72 | 1,638 KiB |
| `/insights` | 68 | 1,609 KiB |
| `/settings` | 72 | 1,636 KiB |
| `/budget-setup` | 72 | 1,657 KiB |

The routes differ by at most 48 KiB, so nearly all of it is shared code under the `(app)` layout. Lighthouse counted 87–88 scripts on `/flow` and `/settings`: 1,898–1,910 KiB transferred, 5.8 MB uncompressed. The extra scripts are chunks loaded after boot. The largest are `2327-*` (143 KiB), `app/(app)/layout-*` (141 KiB), `7812-*` (122 KiB) and `6523.*` (91 KiB).

### Comparison with wave 1C (#185, dev 64a383d)
Only `/flow` and `/budget` were measured in both waves. Wave 1C also covered `/accounts`, `/wealth` and `/debts`. This wave covered `/`, `/goals`, `/insights`, `/settings` and `/budget-setup` as the plan asks.

| Metric | /flow 1C → 2B | /budget 1C → 2B | Verdict |
|---|---|---|---|
| Perf score | 40 → 44 | 41 → 43 | slightly better |
| LCP | 11.8 → 12.3 s | 13.2 → 13.4 s | **same or slightly worse** |
| TBT | 2718 → 1604 ms | 2752 → 1676 ms | **better (−40%)** |
| CLS | 0.064 → 0.064 | 0 → 0 | same |
| Transfer | 1853 → 2032 KB | 1889 → 2057 KB | **worse (+9–10%)** |
| Requests | 115 → 117 | 117 → 121 | same |

Lighthouse's simulated TBT depends on the CPU of the machine running it. This runner and the 1C runner may differ, so read the TBT gain as "not worse", not as a proven fix. The transfer size and the LCP render delay do not depend on the runner.

### P1-1 (still open) Main routes: LCP 12.1–13.4 s on a cold cache
- **Evidence:** in `lh-app/lighthouse-app-flow.json` and `-settings.json` (kept on the runner, git-ignored), the LCP breakdown is TTFB 623 ms (5%), load delay 0, load time 0, and **render delay 11.5–11.7 s (95%)**.
  - The LCP element is text: the hero figure on Flow (`div.px-[18px] > div.mt-1.5 > p.flex > span…`), on Budget and Goals, the Insights intro (`main#main-content … p.mt-1`), and on Settings the profile name (`span.truncate`). It only paints once the client bundle has booted and the store has hydrated.
  - Main-thread work is 6.3 s on `/flow` and 4.6 s on `/settings`, in 9 long tasks.
  - Boot-up: `3794-*.js` (React and the Next runtime) takes 1.07–1.36 s of scripting and `app/(app)/layout-*.js` takes 0.50 s.
  - Unused JavaScript: 736 KiB (`/flow`) and 771 KiB (`/settings`). The largest are `app/(app)/layout` 103 KiB, `2327-*` 87 KiB, `6523.*` 69 KiB, `4715-*` 58 KiB and `7654.*` 56 KiB. Legacy JavaScript adds 34 KiB.
- **Expected:** LCP ≤ 2.5 s. First-load JS well under 1.6 MB a route.
- **Wave 2B vs 1C:** LCP the same; transfer worse by about 180 KB.
- **Native verification required:** Capacitor serves the bundle from the device, so the network part shrinks. The render delay is CPU work (boot and hydrate), and that part stays.

## D2. The ledger with 3,000 expenses

The test runs the `e2e/perf` journeys from #185 on dev at 390×844, with CPU 4× slower and Fast 4G, 3 runs per user. I added one step: the scroll check on Flow (`specs/10-journeys.spec.ts`, "5b"). It counts the `QA perf N` rows in the DOM, then scrolls 20 mouse-wheel steps of 400 px, 100 ms apart. It records every animation frame and the long tasks in that window.

Result: `6 passed (5.8m)`. The raw runs are in `data/journey-*.json`. All times are in ms; "1C" is the median from #185.

| Metric | Small (25) runs | Small med | 1C small | Large (3,000) runs | Large med | 1C large | Large vs 1C |
|---|---|---|---|---|---|---|---|
| signin_to_shell | 4094 / 3710 / 4007 | 4007 | 5382 | 8219 / 8808 / 7563 | **8219** | 10667 | better |
| signin_to_synced | 4227 / 3837 / 4202 | 4202 | 5628 | 8776 / 9266 / 7959 | 8776 | 10753 | better |
| signin_longtask | 1061 / 945 / 1208 | 1061 | 2354 | 4609 / 4330 / 3569 | 4330 | 6242 | better |
| reload_to_shell | 2748 / 2563 / 2821 | 2748 | 3391 | 5356 / 5137 / 4814 | **5137** | 8149 | better |
| reload_lcp | 2648 / 2396 / 2736 | 2648 | 3240 | 4548 / 4212 / 4108 | 4212 | 6704 | better |
| tab_flow (render the ledger) | 310 / 299 / 334 | 310 | 756 | 2049 / 1897 / 1990 | **1990** | 3124 | better, still slow |
| tab_flow_longtask | 0 / 0 / 0 | 0 | 0 | 209 / 188 / 233 | 209 | 335 | better |
| back_to_flow | 295 / 312 / 317 | 312 | 526 | 1904 / 2184 / 2081 | **2081** | 3211 | better, still slow |
| open_add_sheet | 1080 / 1001 / 909 | 1001 | 1411 | 1697 / 1408 / 1479 | 1479 | 2140 | better |
| save_expense_sheet_closed | 543 / 592 / 589 | 589 | 632 | 2582 / 2573 / 1866 | **2573** | 2745 | about the same |
| save_expense_row_visible_after | 19 / 14 / 20 | 19 | 29 | 62 / 111 / 73 | 73 | 141 | better |
| tab_accounts / savings / debts | 315 / 274 / 142 | – | 413 / 347 / 241 | 461 / 265 / 168 | – | 648 / 433 / 306 | better |
| reports | 2965 / 2928 / 2939 | 2939 | 3521 | 3057 / 3139 / 3368 | 3139 | 3729 | better |
| flow_dom_rows (before / after scroll) | 25 / 25 | 25 | – | 329 / 329 | 329 | – | new |
| flow_scroll_px | 2520–2651 (end of list) | 2586 | – | 8000 / 8000 / 8000 | 8000 | – | new |
| flow_scroll_frames | 175 / 172 / 171 | 172 | – | 149 / 147 / 150 | 149 | – | new |
| flow_scroll_p95_frame | 17 / 17 / 17 | 17 | – | 33 / 33 / 33 | **33** | – | new |
| flow_scroll_max_frame | 33 / 33 / 83 | 33 | – | 150 / 150 / 133 | **150** | – | new |
| flow_scroll_janky_frames (>50 ms) | 0 / 0 / 1 | 0 | – | 2 / 3 / 1 | 2 | – | new |
| flow_scroll_longtask | 0 / 0 / 0 | 0 | – | 119 / 181 / 123 | 123 | – | new |

**Caution on the comparison:** steps whose code path is the same for both users also got faster for the small user: `cold_signedout_fcp` 4040 → 3656 and `tab_debts` 241 → 142. Part of every gain is runner speed. The ratio of large to small did not improve on Flow: `tab_flow` was 4.1× (3124/756) and is now 6.4× (1990/310).

### P2-10 (still open, better) With 3,000 expenses, Flow, save and sign-in are slow, and the ledger scroll drops frames
- **Render:** switching to Flow takes 2.0 s, versus 0.31 s for the small user. Coming back to Flow takes 2.1 s, versus 0.31 s.
- **Save:** from the Save tap to the sheet closing takes 2.6 s, versus 0.59 s.
- **Sign-in and reload:** the shell appears after 8.2 s on sign-in, versus 4.0 s, and after 5.1 s on reload, versus 2.7 s.
- **Scroll:** Flow keeps 329 ledger rows in the DOM, the same number before and after scrolling 8,000 px. So the list renders a fixed window of 329 rows (not all 3,000) and is not virtualised. While scrolling:
  - the p95 frame is 33 ms for the large user and 17 ms for the small one;
  - the worst frame is 133–150 ms;
  - 1–3 frames take more than 50 ms;
  - long tasks add up to 119–181 ms per 20 wheel steps.
- **Expected:** Flow and save under 1 s for a heavy user; a steady 16 ms frame while scrolling.
- **Data requests:** as in 1C, nothing grows with the ledger except the pull (see D3). The cost is client-side work.
- **Native verification required:** the scroll feel on a real mid-range Android.

### P2-A (new) /settings shifts by 0.200 on load
- **Evidence:** CLS is 0.200 in all 3 runs (`data/lighthouse-main-routes.json`, `settings.runs[*].cls`). Lighthouse's `layout-shifts` audit names a single shift, on `main#main-content > div > div.mx-auto > section`. Wave 1C did not measure `/settings`.
- **Expected:** CLS ≤ 0.1. 0.2 is the top of "needs improvement" and costs the score its 37.
- **Likely cause (not confirmed):** a section that appears or grows after data loads, pushing the sections below it. The membership card and the "Give 37 days" invite card are both on that screen. **Manual verification required** to find which one.

## D3. Database

### Live schema
All of migrations 0380–0385 are live:
- `card_credit_rules` exists with `card_credit_rules_card_idx`;
- the 8 debt columns from 0383 exist;
- `budget_plans.planner` exists;
- `planner_answers` exists with `planner_answers_user_live` and `planner_answers_user_updated`;
- the functions `private.tombstone_purge_guard`, `private.reject_stale_write` and `private.card_credit_unpair` exist;
- `sync_pull_v2`, `sync_table_delta` and `sync_changed_since` exist, and the probe lists `planner_answers`.

### get_advisors (2026-12-10 06:34 UTC)
**Security**
| Level | Lint | Count | Note |
|---|---|---|---|
| WARN | `auth_leaked_password_protection` | 1 | Off. It is on the DB plan's P0 list (`DB_SCALING_PLAN.md` §7) and still open. **P3-D** |
| WARN | `anon_security_definer_function_executable` | 1 | `public.referral_inviter_first_name(p_code)`: anyone can call it and get an inviter's first name from a code. That looks deliberate for the invite landing; confirm. **P3-E** |
| WARN | `authenticated_security_definer_function_executable` | 25 | The money RPCs (`deposit_to_savings*`, `withdraw_from_savings*`, `correct_savings_balance*`, `add_*_with_*`, `cancel/reactivate_subscription`, `update_subscription_and_re`), `loyalty_*` (6), `referral_my_summary`, `second_factor_status`, `analytics_touch`, `balance_view`, `coming_soon_notify` and `sms_run_my_pending_discards`. These are app RPCs and are expected to be callable. The `e2e/security` suite owns the check that each one scopes to `auth.uid()`; it was not re-run here. **P3-E** |
| WARN | `extension_in_public` (`pg_net`) | 1 | Accepted (QA-101, CLAUDE.md). |
| INFO | `rls_enabled_no_policy` | 62 | Service-role-only tables (admin, AI accounting, billing, email, SMS internals). Deny-all for clients; expected. |

**Performance:** only `unused_index` (INFO, 32). There is no unindexed foreign key, no `auth_rls_initplan` and no multiple-permissive-policy finding. Several of the "unused" indexes are new or serve rare paths: the `*_updated_brin` indexes, `idx_receipts_user_updated`, the 0368 waitlist indexes and `support_tickets_*`. Usage statistics are young since the Frankfurt move, so none should be dropped on this evidence.

### EXPLAIN (no ANALYZE) on the hot queries
The sync hot path is documented in `DB_SCALING_PLAN.md` F1 and §6.1 and is now `sync_changed_since` → `sync_pull_v2` / `sync_table_delta`. The queries added since 0380 are the `planner_answers` probe and pull, the `card_credit_unpair` trigger and the tombstone guards in `housekeeping()`. I ran each with the heavy user's id where it matters.

| Query | Plan | OK? |
|---|---|---|
| Probe `exists(expenses where user_id=$heavy and updated_at > now()-1 min)` | Index Only Scan `idx_expenses_user_updated`, both conditions in the index | yes |
| The same probe for the 6-row user | Index Scan `idx_expenses_user_date` plus a filter on `updated_at` (the planner prefers it for tiny users) | yes, bounded per user |
| Full pull `jsonb_agg(to_jsonb(t)) from expenses where user_id=$heavy and deleted_at is null` | Index Scan `idx_expenses_live_user_id` | yes |
| `planner_answers` probe / live pull | Leading `user_id` indexes `planner_answers_user_updated` / `planner_answers_user_live` exist (0385) | yes |
| `card_credit_unpair`: `update expenses … where user_id and linked_debt_payment_id = $id and deleted_at is null` | Leading index `idx_expenses_linked_debt_payment` (partial) | yes |
| `reject_stale_write` (0381/0382) | Row-local trigger, no query | yes |
| `housekeeping()` tombstone purge of `savings_transactions` with the 0381 guard | **Seq Scan on `expenses`** (Hash Right Anti Join on `funded_from_savings_tx_id`) and a Seq Scan on `debt_payments` | **P3-C** |

At the time `pg_stat_user_tables` showed `expenses` with 4,122 live rows, 3,025 of them from this run's users. Plans at this size do not predict plans at 10K users, but in every row above except the last the right index exists.

### Sync pull size and time for the heavy user
`e2e/perf/w2b/sync-pull.mjs` signs in through the auth API and calls the same RPCs as the app (`src/lib/supabase/remote/delta.ts:107,116`) 3 times each, with curl. The raw output is in `data/sync-pull.json`.

| User | Call | Wire (gzip) | Raw JSON | Total ms (3 runs) |
|---|---|---|---|---|
| small (25 exp.) | `sync_pull_v2 {}` (full) | 3.3 KB | 35 KB | 803 / 450 / 208 |
| small | `sync_pull_v2 {p_since: now-60 s}` (delta) | 0.3 KB | 0.7 KB | 397 / 246 / 363 |
| small | `sync_changed_since` | 5 B (`false`) | – | 306 / 190 / 568 |
| **large (3,000 exp.)** | `sync_pull_v2 {}` (full) | **146 KB** | **3.31 MB** | **1728 / 1478 / 1300** |
| large | delta | 0.8 KB | 3.0 KB | 223 / 202 / 1040 |
| large | `sync_changed_since` | 4 B (`true`) | – | 176 / 383 / 417 |

### P2-B Full sync pull is 3.3 MB of JSON for a 3,000-expense user
- **What:** `sync_pull_v2` returns whole rows (`to_jsonb(t)`). That is about 1.1 KB per expense row, including columns the client does not need. On the wire gzip shrinks it to 146 KB, but the client must parse 3.3 MB and keep it in the persisted store.
- **When it runs:** the full pull runs on first sign-in and whenever the cursor is older than 60 days (`sync_changed_since` returns true when `p_since < now() - 60 days`).
- **Link to P2-10:** sign-in for the heavy user has 4.3 s of long tasks versus 1.1 s for the small user, on the same 21 data requests.
- **Server time:** 1.3–1.7 s.
- **Expected:** the column list the mappers read, or paging, so that a heavy user's first pull is not a single 3 MB parse on the main thread.
- **Delta pulls are small** (0.8 KB) and the probe is fast. The incremental path is fine.

### P3-C The daily tombstone purge reads the whole `expenses` table
- **Where:** `public.housekeeping()` runs `DELETE … WHERE id IN (SELECT id … WHERE deleted_at < now()-90 days <guard> LIMIT 2000)` per table. The guard from `private.tombstone_purge_guard` (0381) adds `NOT EXISTS (… expenses x WHERE x.funded_from_savings_tx_id = …)`, `… debt_payments x WHERE x.funded_from_savings_tx_id = …` and `… subscriptions x WHERE x.linked_recurring_expense_id = …`.
- **Evidence:** none of those three columns leads an index (catalog check, `leading_index = false`). The EXPLAIN of the `savings_transactions` purge shows `Seq Scan on expenses x … Filter: (deleted_at IS NULL)`.
- **Impact:** one full scan of `expenses` per purge batch, up to 20 batches a run. Cheap now; it grows with every user's lifetime rows. That breaks the CLAUDE.md "no sequential scan on a table that grows" rule.
- **Expected:** partial indexes `… (funded_from_savings_tx_id) WHERE funded_from_savings_tx_id IS NOT NULL` on `expenses` and `debt_payments`, and the same on `subscriptions.linked_recurring_expense_id`.

## G2. Store compliance (code at 9cea5d6, checked in the app on dev)

### What the code collects compared with what is declared
The declarations are in `docs/STORE_PRIVACY.md` (table, 2026-11-02) and `ios/App/App/PrivacyInfo.xcprivacy` (14 data types, all linked, none tracking). I compared them with the code:

| Source in code | Data | Declared? |
|---|---|---|
| `@sentry/react`, `@sentry/capacitor`. `src/lib/crash/init.ts:44-53,79` sets `sendDefaultPii: false` and `tracesSampleRate: 0`, scrubs events, `setUser({id})`, and tags a hashed `device_id` | Crash data, User ID, Device ID | yes (manifest and doc). Performance data is declared, but traces are off (`tracesSampleRate: 0`); harmless over-declaration |
| `AnalyticsHeartbeat.tsx`, `analytics_touch(seconds, sessions, paths)`, `/api/analytics/onboarding` | Product interaction | yes |
| `RECEIVE_SMS` (Android), iOS Shortcut forwarding | Messages | yes (manifest `EmailsOrTextMessages`) |
| Camera, photos, `RECORD_AUDIO` / microphone (Groq Whisper) | Photos, Audio | yes |
| `@revenuecat/purchases-capacitor`, `com.android.vending.BILLING` | **Purchase history** | **manifest yes, `STORE_PRIVACY.md` table no** (P3-A) |
| Profile edit, `src/components/features/settings/ProfileBody.tsx:69-74`: **country** (`CountrySelect`) and **city** (free text), plus phone | **Country and city** (user entered) | **not declared in either** (P3-A) |
| Gender, in `ProfilePersonalDetailsSection.tsx:28-31` | Gender | Not collected: the component is only referenced by a test (`a11yP3.test.tsx:49`) |
| Location APIs (`navigator.geolocation`, `x-vercel-ip-country`, `request.geo`) | – | none in `src/`. `clientIp()` is only used for rate-limit buckets |
| Contacts | – | no plugin, no permission |
| Advertising ID | – | `AD_ID` removed (`AndroidManifest.xml:84`, `tools:node="remove"`), no ATT |

The Android `uses-permission` list (`AndroidManifest.xml:82-93`): INTERNET, BILLING, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, FOREGROUND_SERVICE, RECEIVE_SMS, CAMERA, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, USE_BIOMETRIC, USE_FINGERPRINT. `BROADCAST_SMS` appears only as the `android:permission` guarding the SMS receiver (line 43), which is correct. There is no READ_SMS and no location permission. The `RECEIVE_SMS` Play declaration is still the open blocker named in `STORE_PRIVACY.md` §1. It is not checkable from here: **Blocked**.

### In-app checks on dev (`e2e/perf/w2b/store-check.mjs`, seeded user, 390×844): Automated verification
| Requirement | Result |
|---|---|
| Account deletion reachable in the app | **Yes.** Settings → "Sign-in & security" (`/settings/security`) shows "Delete account" (count 1). The dialog opens; I did not confirm it. The route is `src/app/api/account/delete/route.ts`; the hook is `useProfilePage.ts:103-110`. Two taps from Settings. |
| Terms and Privacy linked in the app | **Yes.** Settings → "About, privacy, terms" (`/settings/about`) shows Terms (2) and Privacy policy (1). The sign-in screen also links them (`LandingGate.tsx:124,128`). `/legal/privacy` and `/legal/terms` answer 200 with the h1 "Privacy Policy" / "Terms of Service". `/privacy` and `/terms` redirect to them (`src/app/(app)/terms/page.tsx`). |
| Web link for account deletion (Play Data safety) | The privacy policy says how: "use Delete Account in Profile/Settings or contact support@buddget.app" (`PrivacyRightsSections.tsx:53`). There is no dedicated page: on dev `/delete-account` answers 200 with the generic site title. On buddget.app it 308s to `my.buddget.app/delete-account`, which serves the app shell, not a deletion page. Give Play the `/legal/privacy` URL, or add a page. |
| No external payment links or prices outside StoreKit/Play | **No payment provider in the code.** A grep for stripe, paymob, paypal, fawry checkout, paddle and lemonsqueezy matched only category names (Instapay, Fawry as SMS rails). The Plan and billing screen has no external links (`main a[href^=http]` = 0). Prices: see P3-B. |

### P2-C The trial "Keep Pro" purchase has no Terms, Privacy or Restore and no renewal terms
- **Where:** `/settings/pro` for a user in the trial, the panel "Keep Pro after <date>" (`src/components/features/billing/ProStateView.tsx:221-229`). It renders `plansChoice` (`:171-176`): the plan cards, the **Keep Pro** button, which calls `purchase()` → `purchaseChosen()` directly (`:116-118`), and `BuyLine`.
- **What is missing:** `StoreLinks` (Restore, Terms, Privacy) and the store fine print (`p.storeFine.ios/android`). They only render inside the plans sheet (`:265-267`), which the trial panel never opens.
- **Evidence:** `shots/pro.png`, a screenshot of the built page on dev (trial user, 390 px): Yearly 499.99 EGP and Monthly 69.99 EGP, "Keep Pro", then the invite link. Text check on that page: `hasRestore: false, hasTerms: false, hasPrivacy: false`.
- **Why it matters:** App Store Review Guideline 3.1.2 requires a subscription purchase screen to show the length, the price and links to the terms of use (EULA) and privacy policy. Play's subscription policy also requires the renewal terms at the point of purchase. The Free-user screen (`PlansView.tsx:131`) has them; only the trial screen does not.
- **Every new account is on a 30-day trial** (`docs/launch/S6-store-listing.md:33`). This is the purchase screen most users see first, and probably the one review sees.
- **Native verification required:** the same screen on iOS and Android.

### P3-A `docs/STORE_PRIVACY.md` is out of step with the code
1. **Purchase history** is declared in `PrivacyInfo.xcprivacy` (`NSPrivacyCollectedDataTypePurchaseHistory`) but is missing from the doc's table. If the Play Data safety form is filled from the doc, "Financial info → Purchase history" will be missed. RevenueCat receives purchase records (privacy policy `PrivacyDataSections.tsx:98-102,254-255`).
2. **Sign in with Apple:** the doc says "the app uses email sign-in, so not required today" (§4). The code offers Google and Apple on native (`src/lib/native/socialSignIn.ts:182-199`, `AuthOAuthButtons.tsx:72`). Apple sign-in is offered, so the 4.8 requirement is met, but the doc is wrong. Apple sign-in also brings Apple's relay email and name: same data types, already declared.
3. **Country and city** typed into the profile are in neither the doc nor the manifest. The privacy policy does mention them (`PrivacyDataSections.tsx:23`). Owner decision: either declare them (App Store: Location → Coarse Location, or Contact Info → Physical Address; Play: Personal info → Address, or Location → Approximate), or record why not. **Manual verification required** (owner).

### P3-B Paywall prices fall back to hard-coded amounts until the store answers
- **Where:**
  - `src/components/features/billing/planBilling.ts:9-15` (`PRO_ANCHORS`) and `:41` "With store packages the store's own prices are shown; without them, the owner's prices for the region";
  - `src/components/features/usage/packList.ts:6-13` (`SPARK_ANCHORS`).
- **How the region is chosen:** from the **profile country**, then the base currency (`priceRegion`, `planBilling.ts:19-23`). It is not the store's storefront.
- **What happens:** when offerings have not loaded (slow network, a RevenueCat error, first open), a person whose profile country differs from their store's storefront sees a price in another currency or a different amount from what the store will charge.
- **On dev web** (no store), the page shows exactly these amounts: 499.99 EGP, 69.99 EGP, 41.67 EGP a month, struck 839.88 EGP. The web build sells nothing (buttons say buying needs the store), so the web is fine.
- **Native verification required:** on a device with offerings blocked, check what the paywall shows and whether the buy button stays disabled until the store answers.

### P3-D Leaked-password protection is off
Supabase Auth's HaveIBeenPwned check is disabled (security advisor). The app takes passwords, so turn it on in Auth settings.

### P3-E Security definer functions callable by `authenticated` (25) and `anon` (1)
These are listed above. They are expected for an RPC-based app, but each needs to scope to `(select auth.uid())`. Re-run the `e2e/security` suite (plan item F1) to confirm. `referral_inviter_first_name` is reachable without signing in: confirm that exposing a first name for a valid code is intended, and that the call is rate-limited.

## Not covered / blocked
- **INP:** not measurable with Lighthouse navigation runs. Needs field data or a timespan run.
- **Lighthouse with the 3,000-expense user:** not run (the Lighthouse tool signs in with the WS3 seed's password). The journeys' `reload_lcp` (4.2 s large vs 2.6 s small, CPU 4×) covers the ledger's effect on first paint.
- **`/accounts`, `/wealth`, `/debts`:** measured in 1C, not in this wave's route list.
- **Play `RECEIVE_SMS` declaration, App Store Connect labels as entered:** **Blocked**; no console access from here.
- **`e2e/security` and the 25 definer functions:** not re-run (plan item F1).

## Cleanup
- Synthetic users made in this run: 3 (`qa-e2e-w2b-lh-*`, `qa-e2e-w2b-pfs-*`, `qa-e2e-w2b-pfl-*`, all `@buddget-qa.test`). Never more than 3 at once.
- Deleted by `99-teardown` (the 2 perf users) and `deleteUser` (the WS3 seed).
- `npx tsx e2e/journeys/lib/cleanup.ts --check-mine` → `ledger 3, still on the server 0`.
- Live DB check: `count(*) from auth.users where email like 'qa-e2e-w2b-%'` = **0**; the expense rows of the 3 ids = **0**.

## Tooling changes in this branch (test-only)
- `e2e/perf/lib.ts`, `playwright.config.ts`, `lighthouse-app.mjs` and `specs/10-journeys.spec.ts`, taken from #185 (its hosted sign-in and `QA_BASE` support).
- `lighthouse-app.mjs`: `GUARD`, `USER_FILE` and `OUTNAME` variables; the root route; script bytes, INP field and LCP element per run.
- `specs/10-journeys.spec.ts`: the Flow scroll-jank step.
- `specs/00-seed.spec.ts` and `e2e/ui/ws3/lib.mjs`: `QA_PREFIX` names the synthetic users.
- New: `e2e/perf/w2b/sync-pull.mjs` and `e2e/perf/w2b/store-check.mjs`. Listed in `e2e/README.md`.
