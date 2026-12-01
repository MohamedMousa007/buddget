# v10: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Country EG, region `cairo`, planning currency USD (not the country's own currency). Needs USD in the snapshot; Cairo current is in EGP and converts through the USD rate.
- Credit card: limit 3,000 USD and balance 760 USD (the laptop instalment plan) have no field on a card. The label carries "laptop instalment plan"; the limit and the balance are lost, so the 760 USD owed does not appear in the profile.
- USD savings: `savings`. USD current and Cairo current: `spending`.
- Label chosen: "Salary".
