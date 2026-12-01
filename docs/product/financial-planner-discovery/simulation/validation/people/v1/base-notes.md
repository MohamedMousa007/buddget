# v1: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Certificate maturity (2028-03-10): no field on an account. Dropped from the profile.
- Account `role` is not in the taps. Salary account, Cash wallet: `spending`. Umrah savings account, Bank certificate: `savings` (a certificate is illiquid, but no store/earmark is given).
- Labels chosen: "Salary" (income 1), "Bonus", "Certificate interest" (the last two from the brackets).
- Income 2 "yearly, 15 March" is `annual` month 3 day 15: fits.
- "No credit card": nothing to record.
