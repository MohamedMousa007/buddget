# Council: what to do with the findings while the owner sleeps (2026-11-30)

The owner's last message before sleeping asked to follow every session "until no bugs left", check with the council, then report "what was found and the fix applied", and plan how to push to main, go live and build apps "after the approval". The campaign brief had said testing only. The four-voice council decided how to reconcile the two.

| Voice | Position |
|---|---|
| Architect (lead) | Fix confirmed P0/P1 logic bugs on PR branches with tests, verify on dev through an integration branch. **Changed by the council:** no dev push (see Critic) |
| Skeptic | Narrow B. Re-confirm each bug on the real write path, fix only bugs with exactly one correct answer, test fails before the fix, nothing to dev until the owner wakes |
| Pragmatist | B with a narrow C: integration branch to dev only if clean. Report "N found, N fixed, M open", never "no bugs left" |
| Critic | B plus an integration-branch unit run, **no dev push**: dev.buddget.app writes to the same live Supabase project the testers use, so staging is effectively production data |

## Verdict
- **Consensus:** option B. Fixes go on separate, unmerged PR branches, each with a test that fails before and passes after. An integration branch combines them for one cloud unit-test run. Nothing goes to `dev` or `main`, and no native build.
- **Strongest dissent:** the Pragmatist wanted the integration branch on dev. Rejected for tonight because of the shared live database.
- **Premise check:** "until no bugs left" is not a reachable state. The report says found / fixed / deferred / rejected as separate numbers.

## Safe to fix tonight (exactly one right answer; at least 2 of 3 outside voices agreed)
| Id | Bug |
|---|---|
| ENG-02 | The repair step trims the tax reserve |
| ENG-03 | Family support is counted twice |
| STU-08 | The car loan is counted twice (life before debts) |
| STU-07 | A stale partner share survives a household change |
| STU-03 | Mortgage, children and debt kinds are not asked after a changed parent answer |
| STU-02 | An opener answer skips earlier unasked core questions; the build runs without income or housing |
| STU-01 | The stake floor cuts follow-ups despite "never cut" |
| F-R6-1 | A debt answered with balance 0 and a payment above 0 is dropped (found by R6 fuzz) |
| F-R6-2 | A worst-month answer under 0.5 rounds the income basis to 0 and switches to spend basis (R6 fuzz) |
| STU-11 | Leaving mid-build (browser back or navigation) still writes the abandoned draft plan |
| IOS-02 | A cleared prefilled Studio amount snaps back to the old value (behaviour fix only; device check still needed) |

## Needs the owner (proposal only, no code tonight)
- **ENG-21 / no-income journey (P0):** what a no-income budget should be (allow 0 income, or a spend-based plan, or a guided block).
- **ENG-01:** how far AI refinement may move fixed obligations (lock them, or a smaller band).
- **IOS-01:** the NumberPad covering Continue (UI change: mockup first).
- **STU-10 (retirement), ENG-23 (food lines vanish in deficit), benchmarks per country:** product decisions.
- All P2/P3 UI items: mockup-first per the project rules.

## Release ordering to plan (Pragmatist and Skeptic)
Web and native share one bundle, but native builds embed it. The iOS build in App Store review and the Android closed test still contain the P0 and IOS-01 whatever happens tonight. Any fix merged to main changes the web at once; old native clients keep the old engine. Check fixes for stored-shape and sync compatibility before merging.
