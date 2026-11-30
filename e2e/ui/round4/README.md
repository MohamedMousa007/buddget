# Round 4 UI sweep (onboarding + budget builder)

Script: `flows.mjs`. Spec: `docs/qa/campaign-2026-11-30-onboarding-budget/discovery/ui.md` (states S01-S18, UI-01..UI-20). Runs only against dev.buddget.app, never written to by hand.

## Run

```
QA_BASE=https://dev.buddget.app node e2e/ui/round4/flows.mjs
```

Needs `.env.local` (or env): `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `node_modules` (axe-core, @playwright/test, @supabase/ssr). Before a run: confirm the deployed SHA equals `dev` HEAD (the script cannot check it). Optional filters: `VPS=375,1440 THEMES=light LOCS=en STATES=S01,S02` (comma lists).

Output: `e2e/ui/round4/out/flows.json` (one record per state x variant: `violations`, `axe`, `flagged`, `shot`, or `markerMissing` / `reachFailed`) and screenshots of flagged records only in `docs/qa/campaign-2026-11-30-onboarding-budget/runs/ui-evidence/`. Exit code: 0 clean run, 2 an email-capable auth endpoint was hit, 3 a synthetic user was left behind.

## Safety

- Refuses unless `QA_BASE` starts with `https://dev.buddget.app`.
- Sign-in only by API cookie (`@supabase/ssr` writes the cookies, as `store-shots.mjs`); no password is ever typed.
- One synthetic `qa-e2e-ui-*@buddget-qa.test` user per variant (admin API, `email_confirm: true`, no email), at most one alive, written to `e2e/.qa-users.local.txt` so `cleanup.ts --mine` finds it, deleted in `finally`; the run ends by counting what is left (must be 0).
- Aborts `/auth/v1/{otp,recover,signup,resend,magiclink}` and fails the run if any is hit.
- `/api/budget/ai`: `situation` returns `{data:{income:9000,incomeType:'salary',hasDebts:false}}`, every other op 503 (engine fallback). S09 temporarily switches `situation` to 500, 429 and empty.
- `/api/flags` is rewritten with `onboarding_v1: true` (same as `apiShim.forceFlags`).

## Matrix

Variants: 320, 375, 390, 430, 1440 wide x light/dark x en/ar (20), one browser context at a time. States marked F in ui.md (S01-S04, S08, S09, S12, S15) run in all 20; the rest only in 375 en light, 375 ar dark, 1440 en light.

## Checks (record `violations[].check`)

| Check | Meaning | Verifies |
|---|---|---|
| `chipOverflow` | option chip wider than viewport or its container (long opener examples, roomy chips) | UI-01 |
| `radiogroupNoTabStop` | a visible `role=radiogroup` where no radio has `tabindex=0` (unanswered toggle cannot be reached by Tab) | UI-02 |
| `slugAriaLabel` | visible `aria-label` that is a lowercase English slug (icon chips in AddLineSheet; any pure-ascii label in `ar`) | UI-14 |
| `stickyCtaOverlap` | fixed/sticky bottom bar overlaps text content when scrolled to the end | UI-20 |
| `scrollLockLeak` | body/html still `overflow:hidden` (or fixed) after a sheet closed | scroll-lock regression (ModalShell) |
| `historyBackLeavesFlow` | `history.back()` from review / studio opener leaves `/budget-setup` instead of stepping back | UI-05 |
| `rtlChevron` | `chevron-right` in `ar` with no flip (`rtl:rotate-180`) | UI-11 |
| `numberDir` | `ar`: unit rendered left of its number in a flex row | UI-13 |
| `hOverflow` | horizontal page overflow (also catches long unbroken names at 320) | UI-17 |
| `textClipped` | leaf text with `overflow:hidden` and `scrollWidth > clientWidth` | UI-17 |
| `hitTarget44` | button/link/radio/input under 44x44 after hit-box expansion (same method as `sweep.mjs`) | design system rule |
| `axe` | axe-core violations; a record is flagged on serious/critical | a11y |

## Known limits

- Selectors are English labels from discovery section 7; in `ar` the script falls back to structure (lowest wide button = primary CTA, first content button = first chip). A wrong guess shows as `reachFailed` or `markerMissing`, never as a pass.
- Not covered: S05 (native only), S16 (needs an account with no income), S18 (needs the `__finance` hook), S06 without income, `Reveal` for an unfinished plan-limit chooser, UI-03/04/06..10/12/15/16/18/19 (need VoiceOver, native, or manual steps; UI-12 AdjustSheet arrow only if the sheet opens).
- The question-card walk (S10-S12) is generic: first chip / first radio / amount 100 until a sticky bar appears. It records the first card of each control type; S10 conflict and S11 understood appear only if the canned answer triggers them.
- The script was written without being run; expect the first run to need selector tuning.
