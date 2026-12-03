# Council: how to run the 45-minute sweep

Asked at 03:15 UTC, before anything was launched. Three independent voices (no access to the lead's conversation) plus the lead as Architect. No board skill is installed, so the council stands alone.

**Architect (lead):** eight cloud browser runners (three on a new landing persona matrix, five on existing suites), about 18 code auditors with a verifier per finding, unit tests on the Mac, find and report only.
Why: the Mac holds one browser, the cloud holds many, and quota is not the constraint.

**Skeptic:** not as written. It is sized to the expiring quota, not to what binds: wall-clock, the email quota and the time to read eight reports. The top priority gets the least proven instrument.
Why: cold runners that write new specs cannot be seen or corrected until the end.

**Pragmatist:** run it, with three changes: more runners on end-to-end personas, every runner reporting from boot, absolute timestamps in every brief.
Why: "pages show what was onboarded" is one user's chain and cannot be split by stage.

**Critic:** right shape, wrong risk placement. The likely failure is a false green on the owner's top priority.
Why: a new matrix written blind proves pages render, not that each shows the exact values onboarded.

## Verdict
- **Consensus:** find, verify and report only. Nothing is pushed to `dev` or `main` in the window, because a push redeploys the build under every running suite, and no fix can ship natively today (iOS 160 is in review).
- **Consensus:** the lead, not the runners, owns the final synthetic-user count and the email proof. Users are pre-confirmed through the admin API on a reserved domain, so no path can send mail.
- **Changed the plan (two voices against the Architect):** the landing lane moves to the Mac (L1, one Playwright worker, live feedback). Cloud runners mostly execute proven suites. The two cloud persona lanes first run their existing spec file to bank a result.
- **Changed the plan:** six browser lanes instead of eight, at most seven users alive, stop on the first HTTP 429. Build 160's App Store reviewer may sign in against this same backend, so load is sized for that.
- **Changed the plan:** one audit group traces a single onboarded value from its step to every page (income, accounts, goals, profile, plan).
- **Changed the report:** every lane and surface is marked ran or not run; a finding confirmed by a second reader is "code-traced", not "reproduced".
- **Strongest dissent (Skeptic), partly rejected:** verify only P0 and P1, top three per auditor. Rejected because quota is use-it-or-lose-it; accepted in spirit by ranking the report so the owner reads P0 and P1 first.
- **Premise check:** the Skeptic challenged sizing the run to the quota. Accepted for anything that touches the live database or the Mac's memory; not for read-only auditors, which cost neither.
- **Recommendation:** as launched: L1 local, five cloud lanes, five audit workflows, static gates after L1.
