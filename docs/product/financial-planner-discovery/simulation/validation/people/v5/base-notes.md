# v5: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- Label "Pension" comes from the brackets of the account tap.
- Cash at home 25,000: type `cash`, role `spending` (so it counts as opening cash, not reserve).
- "Cards: none (post office passbook, no card)": `cards: []`.
