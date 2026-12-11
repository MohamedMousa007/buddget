# CLAUDE_CONTEXT.md — buddget System Snapshot
> Updated: 2026-11-20 (S9 reconcile: native builds, palette, Capacitor config, versions; other sections may lag). Re-generate after major architecture changes.

---

## Architecture

| Layer | Stack |
|---|---|
| Framework | Next.js 16.4.5 (React 19.2, TypeScript, Webpack) |
| Styling | Tailwind CSS v4 + CSS custom properties |
| State | Zustand v5 (`src/lib/store/types.ts`) |
| Backend | Supabase (PostgreSQL + RLS + Auth) |
| AI | Gemini via `/api/buddgy/turn` gateway (chat) and `/api/ai` proxy (legacy surfaces); Groq whisper (voice) |
| Web deploy | Vercel (SSR + API routes) |
| Native | Capacitor 8 — iOS + Android shells |
| Native web layer | Static export (`out/`) served inside WebView |
| Native API calls | All `/api/*` → `https://buddget.app` via `NEXT_PUBLIC_API_BASE_URL` |
| Push (web) | Web Push / VAPID → `push_subscriptions` table |
| Push (native) | Firebase Cloud Messaging → `push_tokens` table, fan-out via `firebase-admin` |
| PWA | `next-pwa` + service worker + Web App Manifest |

**Dual-mode rule:** the app runs as both a full Next.js SSR web app (Vercel) and a Capacitor static-export native app. Code that depends on `window` / browser APIs must guard with `isNative()` (`src/lib/native/isNative.ts`) or `typeof window !== 'undefined'`.

---

## Database — Migration Log (latest repo file 0333, 2026-11-20; later detail below stops at 0155; 0150-0155 = Accounts refactor: payment_methods parent_id/opening_balance/opening_at/closed_at/track_sms + guard trigger, ledger `occurred_at` + `to_payment_method_id` + pocket/SMS links, `account_balance_reports` (server-written) + `account_adjustments` (synced) + `latest_balance_reports()`, `user_settings.privacy`, atomic `adjust_pocket_balance`; was 0147; 0136 email templates, 0137 welcome flag, 0138 hygiene (no-op update suppression, HOT-friendly indexes, unlogged telemetry), 0139 analytics v2 (`analytics_touch`, `app_activity_days`, `admin_metrics_cache`, pg_cron), 0140 SMS v2 (stats outbox + drain, `sms_corpus`, retention), 0141 retention (`housekeeping`, tombstones 90d), 0142 `sync_pull` (delta sync), 0143 nudge channel policies, 0144 client gate (`app_client_gate` via `pgrst.db_pre_request`), 0145 admin grouped counts, 0146 atomic email publish, 0147 notification candidates; earlier: 0127 = admin portal: 0123 staff/roles/credentials/sessions/audit, 0124 support + plans/entitlements/loyalty/flags/settings, 0125 `admin_*` analytics functions, 0126 `admin_rate_hit` limiter, 0127 analytics perf (BRIN index, faster retention/directory); previous 0121 = Budget v2: plan status/intent/origin, line block/links/due_day/essential/locked, `budget_plan_activations`, `buddgy_memories`, `profiles.financial_profile`; previous 0119; goals v3 = 0116 funding + goal_allocation_runs, 0117 business category, 0118 plan_start, 0119 goal alert switches; subscriptions redesign = 0114 + 0115)

Live project: `tzioppxwsljhlglyducm` (eu-central-1, moved from Singapore `ydihurtbcnoflhormgzi` on 2026-11-16; Vercel `fra1`). Verified 2026-10-16: live tables/columns == `src/lib/supabase/database.types.ts` (41 tables). Latest applied: `income_sources_sort_order` (= repo 0109). Repo file numbers and applied migration names drift (e.g. repo 0108 = applied `0104_debt_payments_funded_from_savings`); compare schema, not names. Session-start check: `list_migrations`, then regenerate types and diff.

Native builds: **local, on the owner's Mac**, via `bash scripts/native-release.sh [label]` (cap:build, iOS archive -> TestFlight, Android APK -> Drive, version bumps committed and pushed to dev and main), only when the owner's message says "build and upload apps" (always both platforms). Prerequisites are in the script header. GitHub Actions is not used (`ios-release.yml` / `android-release.yml` and `ci.yml` stay in `.github/workflows/` but are never dispatched). Tests and `npm run verify` run on the cloud qa-runner, not on the Mac (`docs/QA_CLOUD.md`).

**Schema rules:**
- All tables use `uuid` PKs (`gen_random_uuid()`)
- All user-scoped tables have RLS enabled with `auth.uid() = user_id` policies
- Service-role-only inserts (e.g. `sms_parse_log`) have no INSERT policy — enforced at API layer

---

## Design Tokens

Source of truth: `src/app/globals.css` (and `docs/DESIGN_SYSTEM.md` for rules). The identity is **teal**. There are two real palettes: light (`:root`) and dark (`.dark`), both AA-checked (`src/app/globalsContrast.test.ts`). The app's default theme is `light` (`defaultFinanceData.theme`; the setting is `dark | light | system`); the marketing site opens dark unless the visitor chose light (`src/lib/site/theme.ts`). The welcome, lock and landing screens use one fixed dark floor (`--auth-floor`, `#0A100F`) with no light variant. Never hardcode hex in components: use the tokens (a guard test enforces it).

### Brand and semantic colours

| Token | Light | Dark |
|---|---|---|
| `--color-brand-primary` (fill: buttons, FAB, active nav) | `#0D8578` | `#1FC3B2` |
| `--color-brand-primary-ink` (teal text, links) | `#0B7568` | `#7FE6DA` |
| `--color-brand-primary-soft` | `#E3F6F3` | `#0F2723` |
| `--color-brand-on-primary` (label on the fill) | `#FFFFFF` | `#04201C` |
| `--color-brand-primary-bright` (chart marks, glyphs; never a text/fill pair on light) | `#12B0A0` | `#1FC3B2` |
| `--color-brand-red` (negative, destructive) | `#BE343A` | `#F2646A` |
| `--color-brand-green` (positive, income) | `#0F7635` | `#37C368` |
| `--color-brand-amber` (warning, due soon) | `#8C5E0A` | `#EDB24A` |
| `--color-brand-gold` (investment, Founder) | `#896617` | `#EDC463` |
| `--color-brand-bg` | `#F4F7F6` | `#0A100F` |
| `--color-brand-card` | `#FFFFFF` | `#111917` |
| `--color-brand-elevated` | `#ECF1F0` | `#18211F` |
| `--color-brand-sunken` | `#E2E9E8` | `#212C2A` |
| `--color-brand-border` / `-strong` | `#DDE6E4` / `#CBD6D3` | `#25302E` / `#33403D` |
| `--color-brand-text-primary` | `#0D1A18` | `#EAF2F0` |
| `--color-brand-text-secondary` | `#566B68` | `#9BABA8` |
| `--color-brand-text-muted` | `#5F6968` | `#879592` |

Fills (`red`, `green`, `amber`) take `--color-brand-on-*` labels (white on light, `#04201C` on dark). Shadcn aliases (`--background`, `--primary` = the teal fill, `--destructive`, `--border`, `--input`) point at the same values. Focus ring is `--color-brand-focus` (`#0B7568` on light); red is only for errors and destructive actions. Elevation is the 3-step `--shadow-sm/md/lg` scale; the older `.glass-card` class is legacy.

### Border Radius

Root `--radius` is 12px. Steps: sm 6, md 8, lg and xl 12 (buttons, inputs), 2xl 16 (cards), 3xl 24 (sheet tops), 4xl 28 (`globals.css`).

### Typography

| Role | CSS var | Tailwind class |
|---|---|---|
| Body / UI | `var(--font-sans)` | `font-sans` |
| Headings | `var(--font-heading)` | `font-heading` |
| Mono / numbers | `var(--font-mono)` | `font-mono` / `.font-mono-numbers` |

Fonts load through `next/font/google` in `src/app/(app)/layout.tsx`: DM Sans (`--font-sans`), JetBrains Mono (`--font-mono`), IBM Plex Sans Arabic (`--font-sans-ar`); the system stacks in `globals.css` are the fallback. `.font-mono-numbers` adds `font-variant-numeric: tabular-nums`.
Arabic locale: `html[data-locale='ar']` prepends `var(--font-sans-ar)` to sans + heading stacks.

### Tailwind aliases (use these in JSX)

`bg-brand-bg|card|elevated|sunken`, `text-brand-primary-ink`, `bg-brand-primary`, `text-brand-red|green|gold|amber`, `text-[--color-brand-text-primary|secondary|muted]`, `border-[--color-brand-border]`. Full list: the `@theme` block at the top of `globals.css`.

---

## Component Patterns

### Button and Input (`src/components/ui/button.tsx`, `input.tsx`)
Built on `@base-ui/react` + CVA. Sizes, variants and the 44px touch-target rule live in `docs/DESIGN_SYSTEM.md`; read it before touching UI. Inputs: `size="brand"` is the app's real control (48px, rounded-xl, h-12); the default h-8 density is for compact and admin surfaces. Reuse `src/components/ui` and `src/components/features` before writing anything new.

### Sheet / Modal spacing
- Inner padding: `p-4` (mobile) / `p-6` (desktop)
- Always add `safe-area-bottom` on the scroll container for native

---

## Safe-Area Utilities

```
.safe-area-top     → padding-top: env(safe-area-inset-top)
.safe-area-bottom  → padding-bottom: env(safe-area-inset-bottom)
.safe-area-x       → padding-inline both axes
.native-scroll     → touch scrolling + overscroll-behavior-y: contain
.no-tap-highlight  → -webkit-tap-highlight-color: transparent
```

Native platform classes on `<body>`: `platform-native`, `platform-ios`, `platform-android`.

---

## Feature Inventory

| Domain | Routes | Key tables |
|---|---|---|
| Expenses | `/expenses` | `expenses` |
| Income | `/income` | `income_sources` |
| Budget | `/budget-setup`, `/budget-history` | `budget_plans`, `budget_categories`, `budget_subcategories`, `budget_plan_activations`, `budget_feedback`, `buddgy_memories` |
| Savings | `/savings` | savings tables |
| Debts | `/debts` | `debts`, `debt_payments` |
| Subscriptions | `/subscriptions` | `subscriptions` |
| Goals | `/goals` | `goals` |
| Reports | `/reports` | (aggregated queries) |
| SMS ingestion | `/api/sms/*` | `sms_events` (regex), `sms_parse_log` (AI) |
| Push notifications | `/api/push/*` | `push_subscriptions` (web), `push_tokens` (native) |
| Voice entry | `/api/voice/transcribe` | — |
| Receipt scan | `/api/receipt/scan` | — |
| AI budget planner | `/api/budget/regenerate` | `budget_feedback` |
| Onboarding | `/onboarding` | `profiles.onboarding_version`, `profiles.lite_mode` |
| Admin portal | `/admin` (one page, in-memory views), `/api/admin/*`, `/api/entitlements/me` | `admin_*`, `support_*`, `plans`, `user_entitlements`, `loyalty_*`, `feature_flags`, `platform_settings` — see `docs/ADMIN_PORTAL.md` |
| Auth | `/auth/callback`, `/reset-password/*` | Supabase Auth + `profiles` |

---

## Budget v2 (planning brain)

Seven blocks (bills, subscriptions, debts, everyday, safety, goals, grow) in three chapters (must pay, live, secure). One plan is active and applies to every month; `budget_plan_activations` logs which plan governed which cycle and `planForMonth` resolves it (past months keep their plan). Plans are created only by the user (draft, ready, archived).
- **Domain** (`src/lib/budget/`, pure and tested): `engine.buildPlan` (deterministic waterfall), `validate.repairDraft`, `ops.applyOps` (set/add/remove/move/rename/lock on known line ids), `infoGaps` (studio question graph), `templates`, `budgetAi` (prompts, schemas, parsers), `planView.buildPlanView` (read model), `comparePlans`, `activations`.
- **UI** (`src/components/features/budget/`): `BudgetPlanPage` (Plan / This month), `PlanDeck`, `builder/` (`CreateChooser`, `ManualBuilder`), `studio/` (`StudioPage` card by card, `ReviewPage`), `sheets/` (Line, AddLine, Activate, Compare, PastPlan, Adjust). Copy lives in `src/lib/i18n/budgetPage/*` (en/ar, not in the typed dictionary).
- **AI**: `POST /api/budget/ai` ops `build` (refines the engine draft: rationale, amounts within 25%) and `adjust` (text to ops). The model never writes: the client previews, applies via the store and logs `budget_feedback`. Per-user daily cap is in-memory per instance. Every AI failure falls back to the engine draft or manual editing.
- **Memory**: `buddgy_memories` synced through `buddgyMemories` in the finance store (cap 40, dedupe); chat auto-learns unless `buddgyLearning` is off; budget proposals need an explicit toggle. Manager in `/settings/ai`.
- **Month close**: `monthClose.buildClose` + `useMonthClose` turn the finished cycle (if the active plan governed it, spend existed, first 15 days of the new cycle) into a summary and up to 4 raise/lower proposals; `MonthCloseCard`/`MonthCloseSheet` on the Plan tab; done cycles in `budgetClosedCycles` (settings store, device-local).
- **Desktop**: at `lg` the Plan page is a two-column grid; `FlowStrip`, `InsightsChip` and `PlanRail` (all budgets, set active/continue, compare, new, history) sit in a sticky 22rem right rail; below `lg` the same elements stack as before.
- **Stress test**: `stressTest.stressPlan` (income down, bills up, everyday up; trims growth, then wants, then essentials to a floor; never locked/linked) shown read-only in `StressTestSheet` from the plan menu.
- **Studio resume**: an unfinished run is kept in the settings store (`budgetStudioDraft`, device-local, 7 days) and picked up when the same starting point reopens.
- **Typed amounts**: builder and Studio amount boxes keep the text being typed (`reconcileTyped`) while each keystroke also lands in the plan.
- **AI limit**: `/api/budget/ai` is capped at 15 calls per user per hour through the shared `api_rate_hit` RPC (all instances).
- **Not built yet**: per-line rollover, Studio "What I know" drawer.

## Pocket exits and held accounts (S-2)

A pocket held in a tracked account (`heldInPaymentMethodId`) is an earmark inside that account. `computeBalances` (`src/lib/accounts/balance.ts`) moves the holder exactly when money crosses its boundary, first matching rule wins: explicit `paymentMethodId` (old transfer legs); standalone pocket none; pocket-to-pocket move (`transferGroupId`) only across different holders; `isCashFlow:false` none; `source:'carry'` none; deposit none; withdrawal with a paired income event and no account none (released inside the holder); any other withdrawal (spend, debt, invest, income sent to another account) is holder minus amount. Read-side only: no migration, no purpose column, every writer (sheet, Buddgy, AI) is covered and delete/undo reverse the leg. Withdrawals and moves carry `occurredAt`. Invariant: a pocket's holder is set at creation and never changed (a past leg is derived from the current holder); a future "change holder" feature must freeze balances first. Deleting a held pocket writes one `manual_update` account adjustment per changed account (`pocketCloseAdjustments`), removed again by Undo. The withdraw sheet defaults "Back to income" for a held pocket to staying in the holder (`incomeDestination`). Plan: `docs/plans/S2_POCKET_NETWORTH_PLAN.md`.

A debt can carry a principal leg (`debts.principal_payment_method_id/amount/currency/at`, migration 0348): lending (`they_owe`) takes the amount out of that account at `principal_at`, borrowing (`i_owe`) puts it in; it is never spending or income. It is set only on create, when the user answers yes for a tracked account of their own (`src/lib/debts/principalLeg.ts`, asked in `AddBorrowForm`); NULL (all older debts, Buddgy and voice creates) moves nothing. Kept apart from the debt total, so editing the amount never rewrites a balance; deleting the debt removes it. A bank transfer or deposit that already booked the money is linked instead (expense: `linkedDebtId` + `spendExclusion: 'manual'`; income event: `linkedDebtId` + `sourceType: 'debt'`), never a second leg.

## Buddgy AI (gateway + tools)

Brain on the server, hands on the device. Full guide: `docs/buddgy/INTERNAL_GUIDE.md`.
- **Gateway**: `POST /api/buddgy/turn` (SSE). Server owns prompt, tool schema, model tier (`INTENT_CONFIG`), quota and usage logging (`src/lib/server/ai/**`). Tool declarations are narrowed per request by `select.ts`. Key goes in a header, never the URL.
- **Tools**: `src/lib/buddgy/tools/specs/*` (what the model sees) + `exec/*` (run on the device against the live store). Reads return compact JSON; writes are PROPOSALS (`propose`), applied only after the user approves a card (`apply`, re-validated, returns `undo`). Entities are referenced by 6-char refs (`refs.ts`), never fuzzy-matched.
- **Client**: `useBuddgyChat` + `src/lib/buddgy/client/*` (context slice, rule-based history compression, tool loop, local fast path `src/lib/buddgy/local/*` for quick-add and common questions at zero tokens). Chat UI in `components/features/ai-chat/*`.
- **Quota "wheel"** (hidden, server-enforced): tables `ai_chats`, `ai_usage_events`, `ai_reservations`; RPCs `ai_quota_reserve/settle/release`, `ai_effective_limits`. Limits are flat keys in `plans.limits` with per-user `user_entitlements.limit_overrides` (same resolution as the entitlement layer: override, plan, default; `null` = unlimited); SQL defaults are the generous launch values (`ai_default_limits()`). Keys: `ai_chat_units_soft/hard`, `ai_chat_turns`, `ai_chats_per_hour/day`, `ai_units_5h/24h/7d`, `ai_req_per_min`, `ai_idle_minutes`, plus the catalog keys `ai_chat_per_day`, `receipt_scans_per_month`, `voice_entries_per_day`. Surfaces are switched off per user with `feature_overrides` false (`ai_assistant`, `receipt_scanning`, `sms_tracking`, `ai_voice`, `ai_budget`, `ai_tool_<domain>`).
- Every AI route (`/api/ai`, budget, receipt, voice, sms main parse) reserves and settles through `src/lib/server/ai/quota.ts`.
- Sync: re-adding a deleted id now clears the tombstone (`emitList` inserts send `deleted_at: null`), which is what makes undo of deletes real.

## Capacitor Native Config (`capacitor.config.ts`)

- App ID: `app.buddget` (iOS bundle and Android package) · Web dir: `out/` · schemes `https`
- Allowed navigation: `buddget.app`, `*.buddget.app`
- Splash bg and status bar: `#0A100F` (status bar style `DARK`)
- iOS: `contentInset: 'never'` (CSS `env(safe-area-inset-*)` owns every inset) · Android: no `captureInput` (it forces a text keyboard on every field), `minWebViewVersion: 111`, WebView debugging off unless `CAP_WEBVIEW_DEBUG=1`
- Social login: Facebook off, so no advertising-ID permissions are merged; `AD_ID` is also removed explicitly in `AndroidManifest.xml`
- Privacy declarations for the stores: `docs/launch/PRIVACY_DECLARATIONS.md`

---

## Key File Map

| Purpose | Path |
|---|---|
| Global CSS + tokens | `src/app/globals.css` |
| Tailwind config | `tailwind.config.mts` |
| Store types | `src/lib/store/types.ts` |
| Supabase DB types | `src/lib/supabase/database.types.ts` |
| Supabase client | `src/lib/supabase/client.ts` |
| Native detection | `src/lib/native/isNative.ts` |
| API base URL | `src/lib/apiBase.ts` |
| Route proxy (middleware) | `src/proxy.ts` |
| Capacitor config | `capacitor.config.ts` |
| Migrations | `supabase/migrations/` |


## Scaling architecture (2026-10-20; full plan in docs/DB_SCALING_PLAN.md)
- **Sync:** one `sync_pull(since)` RPC returns what changed (tombstones included); cursor per account + store version in localStorage (`src/lib/supabase/remote/{delta,cursor}.ts`); the old 22-query `pullAll` is only the fallback. Per-page hydrate hooks are gone.
- **Instant SMS:** the server nudges the private Broadcast channel `user:<id>` after saving (`src/lib/server/realtime/nudge.ts`); the app answers with one delta pull (`SmsNudgeSync`). Postgres Changes is retired client-side; drop `sms_parse_log` from the `supabase_realtime` publication once old releases are cut off.
- **Per-SMS statistics** go to the UNLOGGED `sms_stats_outbox` (one insert), drained every 5 min by pg_cron; the redacted corpus (`sms_corpus`) keeps the knowledge, raw text is removed after 30 days once harvested.
- **Analytics:** one upsert per user per day (`analytics_touch`, buffered client-side); admin reads `app_activity_days` and the 15-minute `admin_metrics_cache`.
- **Retention** runs in `housekeeping()` (pg_cron 01:30 UTC). **Force update:** admin Platform > Minimum app version, enforced in PostgREST (`app_client_gate`) and our API (`clientGate.ts`); the app shows `UpdateGate`.
- **Auth:** JWTs are verified locally (`getClaims`); admin reads are cached 20 s, admin writes always ask the Auth server.
