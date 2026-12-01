# v2: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Income 1 "irregular, average of the last 6 months": cadence `irregular` with value 2,100. Stability set to `variable` as the closest engine counterpart of "no fixed days" (the taps do not say "variable"). With no low month the engine plans it at a share of 2,100.
- Income 2 "day 1 (arrives 10th to 20th)": the engine has one day per monthly income. Recorded as day 1. The late-arrival window is lost.
- Income 3 "about day 25": recorded as day 25, the "about" is lost.
- Labels chosen: "Irregular income", "Ex-husband support", "Brother".
- Cash at home: type `cash`; Mobile wallet: type `wallet`; both `spending`.
- "Cards: none": `cards: []`.
