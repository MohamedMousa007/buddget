# v3: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- "Weekly, Thursday": a weekly cadence needs an anchor date. Anchor 2026-12-03, the first Thursday after the run date (2026-12-01 is a Tuesday). The taps give no anchor.
- Label chosen: "Weekly pay". Cash in hand: type `cash`, `spending`.
- "No bank accounts, no cards": `cards: []`, one account only.
