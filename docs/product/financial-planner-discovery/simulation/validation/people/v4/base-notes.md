# v4: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Country AE, region `dubai`, planning currency AED. The run needs AED in the snapshot (validation snapshot only; the package snapshot has no AED and every AED amount is dropped with a warning).
- Credit card: limit 10,000 AED, paid in full, balance 0 have no field on a card. The label carries "paid in full" (as the package's Nour persona does); the limit is lost.
- Egypt account (wedding fund), 52,000 EGP: role `savings` chosen (the taps give no role). It is in EGP while the planning currency is AED, so it converts through the AED rate.
- Dubai savings: `savings`. Dubai current and Cash: `spending`.
- Label chosen: "Salary".
