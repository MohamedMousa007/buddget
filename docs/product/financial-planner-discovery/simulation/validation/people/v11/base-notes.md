# v11: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Country DE, region `dortmund`, planning currency EUR. The package snapshot may hold no German prices; the profile does not need them.
- Girokonto balance is negative (-480 EUR). The overdraft limit (1,500 EUR) has no field on an account and is lost; the shape may also not accept a negative balance.
- Credit card: limit 3,000 EUR, balance 2,700 EUR, 17.9% a year have no field on a card. The label carries "in debt"; the debt is lost from the profile.
- "Weekly, Saturday": a weekly cadence needs an anchor date. Anchor 2026-12-05, the first Saturday after the run date (2026-12-01 is a Tuesday). The taps give no anchor.
- Label chosen: "Warehouse pay" and "Saturday cleaning". Cash in hand: type `cash`, `spending`.
- Money to Tunisia is in TND (three decimals); the taps hold no TND amount, so it is not in base.json.
