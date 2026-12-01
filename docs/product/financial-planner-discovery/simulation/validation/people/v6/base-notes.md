# v6: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- "Twice monthly, days 15 and 30 (28 in February)": `semimonthly` days [15, 30]. The engine clamps day 30 to the last day of a short month (checked in schedule.js), so the February 28 case is expressible without a special rule. 13,000 is read as the amount per payment (the message says 13,000 on each date).
- Prepaid virtual card: no `prepaid` type is documented. Card type `prepaid` used, linked to Main account because the taps say it is topped up from it. Balance 0 has no field.
- "No cash": no cash account.
- Label chosen: "Salary".
