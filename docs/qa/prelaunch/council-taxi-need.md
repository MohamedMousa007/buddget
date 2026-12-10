# Council: is a taxi you get around by a need or lifestyle? (2026-12-10)

Source: Samsung device round 4, finding 10 (P2). With "How do you get around?" answered "Taxi 1,500", every P2 line differed from the oracle (needs 10,000, lifestyle 6,100, fuller 42, D48 950 / 13,900); with "Bus 1,500" every line matched. Cause: `engine/fields.ts` filed any row named taxi, uber, careem or ride as `transport.ride_hailing`, which the catalogue holds as a want, so it left the needs, the reserve base and the protected lines.

## Round 1 (three independent voices, Sonnet, plus the lead)

- **Lead:** need. The question asks how the person gets around; the answer is a commute whatever the vehicle.
- **Skeptic:** need. The category should follow the question, not the word; drop the keyword rule. A soft "cheaper alternative" tip at most, never a forced cut.
- **Pragmatist:** need, any mode. Keep ride-hailing as a want only in the lifestyle question. The bigger reserve is the safer error.
- **Critic:** need. Calling a safe commute a want and proposing it as the first cut is wrong. Risks: an inflated taxi figure becomes untouchable; double entry across the two questions.

Verdict, unanimous: every row answered in "How do you get around?" is a flexible transport need (funded in full, in the reserve base, never trimmed). Fuel stays the Fuel need. Ride-hailing named in the lifestyle question stays a want. Strongest dissent: a convenience taxi habit is protected and enlarges the reserve; mitigation later is an optional "a cheaper way could save about X" tip.

## Round 2 (validation council: one Opus agent voicing three roles, finance planner, commuter advocate, engine guard)

Joint verdict: **AMEND** (the decision stands, with guards):
1. Decide the bucket once, from the question the row came from, never re-derived from a "ride-hailing" category. Done: the row is filed `transport.public` (a flexible need) when it is written from that question. Stored answers keep the typed values and are re-read through the same rule, so older answers follow it too.
2. Where recorded spending goes when a commute taxi line and an "Uber for going out" line both exist. Checked in `src/lib/planner/ledgerMap.ts` only (not `toBudgetPlan`): both categories map to the app's one `Transport` category, so spending is not split between them there. Also: a lifestyle row named "Uber" is not filed as ride-hailing at all (the lifestyle keywords have no ride word); it lands in lifestyle by its question.
3. Fuel keeps priority. Done: a fuel or petrol row is still `transport.fuel`.
4. Keep the user's own word on the line. Done: the line label is the typed name ("Taxi").
5. Deferred (both rounds): the optional "cheaper way" tip. No cap, no forced cut.

## What changed

- `src/lib/planner/engine/fields.ts`: the transport question no longer maps taxi words to ride-hailing.
- Oracle: P2 answered "Taxi 1,500" now gives the P2 oracle figures (needs 11,500, lifestyle 4,600, fuller 229.17, free 26,670.83, D48 5,250 / 7,900), the same as "Bus 1,500" (`oracle.profiles.test.ts`, "Samsung round 4").
- Typed path only: the describe box (a model writing facts) can still file a commute taxi as `transport.ride_hailing`. Not changed: the scripted persona fixture `__fixtures__/personaData.ts` (tamer, `transport.any` written as ride-hailing facts) is compared against the frozen prototype's golden output; it is a model's scripted facts, not the form path, so it stays as recorded.
