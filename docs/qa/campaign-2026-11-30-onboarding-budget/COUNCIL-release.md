# Council: release path with native builds already in review (2026-12-01)

Question: how to ship the 7 fix PRs while iOS 160 (App Store review) and the Android closed test are in progress and no new native build can be submitted now.

| Voice | Position |
|---|---|
| Architect (lead) | Merge all 7 to main now (web), hold native; iOS manual release; submit a fixed build right after 160 is approved. |
| Skeptic | Merge now. The real rule: build 160 is never released outside testers. Check whether the "no new build" limit covers Android too. Data already written by the buggy builds is not repaired by the fixes. |
| Pragmatist | Merge now; let 160's review finish (first approval clears IAP and metadata review); release the fixed build, not 160; soft update prompt, not forced. |
| Critic | Merge now; keep the Android tester clock running; old native code and new web code share one database, so check the round trip; forced update only if 160 has a minimum-version check. |

**Verdict (unanimous):** merge #99 → #100 → #101 → #105 → #103 → #104 → #106 to main now; no native build; iOS 160 on manual release and never released to the public; Android stays in the closed test (the 14-day clock runs on testers, not builds); the fixed build goes in as soon as you say so, after 160 is approved.

**Strongest dissent:** the Skeptic asks whether Android needs to wait at all; a replacement AAB on the same closed track should not reset the 14-day clock (to confirm in Play Console). Left to the owner.

**Checks the council asked for, done before merging**
- Round trip with old native code: the fixes write no new column. A no-income plan stores `incomeOverride` (an existing field) plus an optional `rationale.basis`. Build 160 reads it as a normal override, so on 160 such a plan keeps its sized income instead of switching to real income later. No crash, testers only, and new builds fix it.
- Damage already written: live has 0 income sources, income events or plan overrides above 5,000,000 (out of 38 / 276 / 55 rows). There was nothing to repair. AI-moved rent in older plans cannot be told apart from a user's edit, so it is left as is.
- The NumberPad flag (`custom_numpad`) does not exist in build 160, so it cannot change 160's behaviour; 160 always shows the old pad.
- Review demo account: it must have income set up, or Apple's reviewer can hit the no-income dead end (ENG-21) in 160 (guideline 2.1). Owner check in App Store Connect.
