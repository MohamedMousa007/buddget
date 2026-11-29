# QA report, round 3: WS3 journeys on dev 258dfff

- **Build:** `https://dev.buddget.app`. `/api/health` reports commit `258dfff`, which is `integration/ws3-open-prs` @ `258dfff1`.
- **Data:** Supabase `tzioppxwsljhlglyducm`.
- **Method:**
  - Playwright, mobile project (390×844, Africa/Cairo).
  - Workers 1, groups of about 6 specs, no retries.
  - Sign-in through API session cookies written by `@supabase/ssr`.
  - Fresh synthetic `qa-e2e-*` users.
- **Changes:** no product code changed. Spec updates and new checks only. No screenshots committed.

## Summary

| Scope | Result |
|---|---|
| WS3 set (h2-add-card-account, round3/t-topup-merge, u-ws3-ui), 11 tests | **11/11 pass** |
| Council fixes, new `v-ws3-council.spec.ts` (V1-V4) | **4/4 pass**: all four fixes verified |
| Onboarding, quick add, navigation (a, q, n) | All pass. A1 skipped on the hosted build |
| Money and accounts (b, c, d-pockets, f-goal, h-cards-link, k-accounts-flow, s-system-cash, round3 j / l / w-money) | All pass, except D3 (`fixme`, owner question unchanged); W4 needs one clean rerun (see the note below) |
| Savings, debts, subscriptions, budget (d-pockets, c-debt, e-subscription, round3/p-planner-conflicts, A4) | All pass |
| r1-core (round 2), 20 tests | 20/20 |

No product bug was found.

**W4:** it passed in group s4, but I can't confirm that run used the final spec, because I switched it to "You owe" while the groups were running. Its two reruns after that both failed on Supabase timeouts: first a seeded debt took more than 15 s to reach the store, then sign-in returned "Gateway Timeout". C1 and C2 read the same "You owe" figure and pass, so W4 needs one clean rerun to confirm.

## Council-fix checks (`e2e/journeys/specs/v-ws3-council.spec.ts`)

| Check | Fix | How it is checked | Result |
|---|---|---|---|
| **V1 (a)** Budget opens on its plans | `5870745` | A user with 2 plans; 5 runs, each in a fresh browser context: cookie sign-in, then **clear the local store** (a cold start), then open `/budget`. A MutationObserver watches every frame for the "Build your budget" chooser. Each run must land on the Budget page with "QA V1 Plan A" in the strip and the chooser never shown | pass, 5/5 |
| **V2 (b)** late pending rows don't move the bank list | `e6040c7` | CIB with a held top-up on its prepaid card, plus a provisional CIB ••5521 (merge question). Cold load of Accounts; the y position of the "Banks" heading is sampled every 0.5 s for 8 s while the pending rows arrive. Pending rows now sit below the lists | pass, y constant (249) |
| **V3 (c)** top-up "My account" default | `d5036ba` | Accounts: CIB EGP 18,100 (oldest), NBE EGP 31,400, CIB USD 1,250, and HSBC Egypt EGP with no balance (newest). "My account" is checked and its source reads "From NBE 31,400 EGP free", not HSBC | pass |
| **V4 (d)** Debts hero | `c2796b7` | One debt I owe: the hero reads "You owe" | pass |

**Note on (a):** `/budget` always redirects to `/budget-setup`; that is by design (`src/app/(app)/budget/page.tsx`: "The Budget page lives at /budget-setup"). The race that `5870745` fixes is the create-a-budget chooser appearing before the plans are known, so V1 checks for the chooser, not for the URL.

## Spec fixes (tests that still expected older UI)

| Spec | Change in the app | Fix |
|---|---|---|
| `c-debt` C1, C2; `round3/w-money` W4 | The Debts hero label is "You owe" (was "Still owed"), from `c2796b7` | Read the "You owe" figure |
| `lib/ui.ts` `trackCash`, `s-system-cash` S1, `round3/w-money` W7 | The untracked Cash row's button is "Track" (was "Start tracking") | Match both names |

## Timing and the live database

Several checks that wait for a client write to reach the server, or for a seeded row to reach the store, timed out once and passed on a rerun:

- D, R03, J12, L1 (step 5b), W1 and C1/C2 (the C1/C2 rerun also had the "You owe" fix).

Late in the run the live Supabase project was clearly degraded:

- `auth/v1/health` took 5-25 s and a simple REST read 30-38 s.
- A user delete returned `504 upstream request timeout`, and a cookie sign-in returned "Gateway Timeout".

I stopped running suites at that point, as CLAUDE.md asks for the live database. The timeouts across rounds 1-3 line up with these slow spells. Earlier, a probe measured app writes reaching the server in 4.5-7.6 s, with no failed requests.

**Suggestion:** check the project's load and advisors before the next large run, and consider a larger poll budget in `serverRows`.

## Synthetic users

All synthetic users were deleted in the end, after retries through the 504s: `cleanup.ts --check-mine` reports **0 left**.

## Verification labels
- **Automated verification:**
  - the WS3 set (11/11);
  - council fixes V1-V4;
  - the onboarding, quick add, navigation, money, accounts, savings, debts, subscriptions and budget suites, plus r1-core 20/20.
- **Blocked:**
  - D3, pending the owner's answer on spending from a pocket held in an account;
  - A1 (preview rule 3: no password typed into a hosted page);
  - W4, which needs a clean rerun once Supabase responds normally.
- **Native verification required:** the iOS edge swipe between the two add-card sheets.
