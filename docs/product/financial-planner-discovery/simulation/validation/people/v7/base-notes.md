# v7: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Seasonal income has no cadence. Twelve `annual` incomes, one per month (month only, no day, so the engine places each on the 1st), each with stability `variable`. This keeps the dated lumps in the cash-flow ledger, but the monthly waterfall sees the yearly total averaged (about 14,000 a month, then reduced by the variable-income share), where real months are 2,000. One `irregular` income would lose the dates entirely. The taps do not say which day money arrives and say "variable" nowhere ("seasonal" was mapped to `variable`).
- The December 2,000 falls on 2026-12-01, the run date itself.
- Labels chosen: "Shop income Jan" ... "Shop income Dec".
- Income "lands in Cash": the account is "Cash in the shop till".
