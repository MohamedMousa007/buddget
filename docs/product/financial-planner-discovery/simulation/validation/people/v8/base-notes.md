# v8: mismatches between the taps and the profile shape

Applies to every person: the taps never say housing, car, household adults, answered "none"s, or stability for fixed pay, so none of those are in base.json. Labels are not in the taps unless a bracket names them; the label chosen is listed below, because the typed path matches records by label. Region is not used by the engine. Ids are `inc.*`, `acc.*`, `card.*`.

- "Income: none right now": `incomes: []`.
- Certificate matures 2027-02-10: no field. Role `savings`.
- "Current account 38,400 (includes severance of 36,000 received 2026-11-30)": the severance split and date have no field; only the balance is recorded.
- Credit card (limit 45,000, balance 31,000, not tied to an account, paid by transfer): a card has no balance or limit field, so the 31,000 owed is NOT in the profile and the engine does not know about the debt until it is extracted from the message or asked. The card has `accountId: null`.
- Cash: `cash`, `spending`.
