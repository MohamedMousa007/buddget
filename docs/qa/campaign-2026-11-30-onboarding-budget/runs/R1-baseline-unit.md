# R1 — Baseline: pure unit suites

- Date: 2026-11-30
- Runner: cloud `qa-runner`
- Commit under test: `f80bdad` (`claude/buddgy-qa-campaign-plan-833337` HEAD)
- Toolchain: Node v22.23.5, Vitest 5.1.1; `node_modules` already present (no `npm ci` needed)
- Scope: no browser, no dev server, no build, no network, no DB, no synthetic users. No file other than this report was changed.

## Command

```bash
TZ=<zone> npx vitest run src/lib/budget src/lib/onboarding src/components/features/onboarding src/components/features/budget src/lib/buddgy/plan --reporter=dot
```

## Results

| TZ | Test files | Passed | Failed | Skipped | Vitest duration | Wall clock | Exit |
|---|---|---|---|---|---|---|---|
| Africa/Cairo | 66 | 573 | 0 | 0 | 18.63 s | 19 s | 0 |
| America/New_York | 66 | 573 | 0 | 0 | 18.48 s | 19 s | 0 |

## Failing tests

None in either time zone.

## Notes

- Vite prints a config-loader warning (`vitest.config.ts` uses ESM syntax in a file loaded as CommonJS). It is noise only; it did not affect the run.
- This is the baseline for later runners: 66 files / 573 tests green in both zones at `f80bdad`.
