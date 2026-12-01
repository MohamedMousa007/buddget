# v9: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Country SA, region `riyadh`, planning currency SAR. The run needs SAR in the snapshot (validation snapshot only; the package snapshot has no SAR and every SAR amount is dropped with a warning).
- Egypt account (flat fund), 180,000 EGP: role `savings` chosen (the taps give no role). It is in EGP while the planning currency is SAR, so it converts through the SAR rate.
- Riyadh current: `spending`.
- Two incomes on the same day into the same account: labels "Salary" and "Housing allowance". The taps do not say the housing allowance stops if she leaves the hospital; no field for it.
- No credit card, so `cards` holds the two debit cards only.
