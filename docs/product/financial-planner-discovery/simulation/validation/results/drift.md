## Extraction drift

Signature = domain + identifying field (spend/irregular: category; debts: creditor; incomes/goals: label; set: path) + every amount with currency + schedule fields + dates. Labels are free text, so an item whose label is worded differently counts as a different signature.

### v1 (runs: r1, x2, x3)

Candidates per run: r1=21, x2=21, x3=21

Distinct signatures: 28. In every run: 15. In some runs: 5. In one run only: 8. Agreement rate (every-run signatures / distinct signatures): 53.6%.

Identifying fields present in all runs: 16 of 27. Of those, amounts identical across runs: 16; whole signature identical: 15.

| identifying field | r1 | x2 | x3 |
|---|---|---|---|
| incomes:annual bonus | {"type":"annual","month":3} | absent | absent |
| irregular:transport.car_insurance | 9500 EGP ; due2027-01-01 ; 2027-01-01 | 9500 EGP ; due2027-01-01 ; 2027-01-01 | absent |
| spend:giving.zakat | present | absent | absent |
| accounts:gold/store/gold pounds | present | absent | present |
| accounts:bank/savings/umrah account | 60000 EGP | absent | absent |
| goals:house deposit | 12000 USD ; 2028-07-01 | 12000 USD ; 2028-07-01 | 12000 USD ; 2028-06-01 |
| incomes:bonus | absent | {"type":"annual","month":3} | {"type":"annual","month":3} |
| irregular:giving.zakat | absent | present | present |
| accounts:gold/store/5 gold pounds | absent | present | absent |
| accounts:savings/savings/umrah account | absent | 60000 EGP | absent |
| irregular:transport.car_service | absent | absent | 9500 EGP ; due2027-01-01 ; 2027-01-01 |
| accounts:bank/savings/umrah savings account | absent | absent | 60000 EGP |

### v2 (runs: r1, r2, r3, r4, r5)

Candidates per run: r1=10, r2=10, r3=10, r4=10, r5=10

Distinct signatures: 16. In every run: 7. In some runs: 3. In one run only: 6. Agreement rate (every-run signatures / distinct signatures): 43.8%.

Identifying fields present in all runs: 7 of 16. Of those, amounts identical across runs: 7; whole signature identical: 7.

| identifying field | r1 | r2 | r3 | r4 | r5 |
|---|---|---|---|---|---|
| incomes:day work (sewing and cleaning) | 1000 EGP, 3000 EGP ; {"type":"irregular"} | absent | absent | 1000 EGP, 3000 EGP ; {"type":"irregular"} | 1000 EGP, 3000 EGP ; {"type":"irregular"} |
| incomes:alimony from ex-husband | 1500 EGP ; {"type":"irregular"} | absent | absent | 1500 EGP ; {"type":"irregular"} | absent |
| gameya:gam'eya | 400 EGP ; {"type":"monthly"} | 400 EGP ; {"type":"monthly"} | absent | 400 EGP ; {"type":"monthly"} | 400 EGP ; {"type":"monthly"} |
| incomes:daily-wage work | absent | 1000 EGP | absent | absent | absent |
| incomes:child support from ex | absent | 1500 EGP | absent | absent | absent |
| incomes:daily work (sewing and cleaning) | absent | absent | 1000 EGP | absent | absent |
| incomes:child support from ex-husband | absent | absent | 1500 EGP | absent | absent |
| gameya:gameya | absent | absent | 400 EGP ; {"type":"monthly"} | absent | absent |
| incomes:ex-husband support | absent | absent | absent | absent | 1500 EGP |

### v3 (runs: r1, x2, x3)

Candidates per run: r1=7, x2=6, x3=5

Distinct signatures: 10. In every run: 3. In some runs: 2. In one run only: 5. Agreement rate (every-run signatures / distinct signatures): 30.0%.

Identifying fields present in all runs: 3 of 10. Of those, amounts identical across runs: 3; whole signature identical: 3.

| identifying field | r1 | x2 | x3 |
|---|---|---|---|
| incomes:salary | 1800 EGP | absent | 1800 EGP |
| set:housing | present | absent | absent |
| debts:instalment creditor | 2500 EGP | absent | absent |
| answered:savings.any | present | present | absent |
| incomes:pay | absent | 1800 EGP | absent |
| debts:instalment | absent | 2500 EGP | absent |
| debts:instalment plan | absent | absent | 2500 EGP |

### v4 (runs: r1, r2, r3, r4, r5)

Candidates per run: r1=8, r2=8, r3=8, r4=8, r5=8

Distinct signatures: 8. In every run: 8. In some runs: 0. In one run only: 0. Agreement rate (every-run signatures / distinct signatures): 100.0%.

Identifying fields present in all runs: 8 of 8. Of those, amounts identical across runs: 8; whole signature identical: 8.

### v5 (runs: r1, x2, x3)

Candidates per run: r1=7, x2=7, x3=7

Distinct signatures: 10. In every run: 4. In some runs: 3. In one run only: 3. Agreement rate (every-run signatures / distinct signatures): 40.0%.

Identifying fields present in all runs: 5 of 9. Of those, amounts identical across runs: 5; whole signature identical: 4.

| identifying field | r1 | x2 | x3 |
|---|---|---|---|
| spend:food.groceries | 4000 EGP ; {"type":"monthly"} | 4000 EGP | 4000 EGP ; {"type":"monthly"} |
| accounts:gold/store/gold from uncle gamal | present | present | absent |
| accounts:cash/spending/cash at home | 25000 EGP | absent | absent |
| accounts:cash/undefined/cash at home | absent | 25000 EGP | 25000 EGP |
| accounts:gold/store/gold | absent | absent | present |

### v6 (runs: r1, r2, r3, r4, r5)

Candidates per run: r1=12, r2=13, r3=12, r4=12, r5=12

Distinct signatures: 16. In every run: 9. In some runs: 5. In one run only: 2. Agreement rate (every-run signatures / distinct signatures): 56.3%.

Identifying fields present in all runs: 10 of 15. Of those, amounts identical across runs: 10; whole signature identical: 9.

| identifying field | r1 | r2 | r3 | r4 | r5 |
|---|---|---|---|---|---|
| set:household.adults | present | present | present | present | absent |
| spend:education.school | 45000 EGP | 45000 EGP | 45000 EGP | 45000 EGP ; {"type":"annual"} | 45000 EGP ; {"type":"annual"} |
| debts:phone instalment plan | 2000 EGP ; {"type":"monthly"} rem5 | absent | absent | 2000 EGP ; {"type":"monthly"} rem5 | 2000 EGP ; {"type":"monthly"} rem5 |
| set:housing | absent | present | absent | absent | present |
| debts:phone | absent | 2000 EGP ; {"type":"monthly"} rem5 | absent | absent | absent |
| debts:phone seller | absent | absent | 2000 EGP ; {"type":"monthly"} rem5 | absent | absent |

### v7 (runs: r1, x2, x3)

Candidates per run: r1=8, x2=8, x3=8

Distinct signatures: 11. In every run: 6. In some runs: 1. In one run only: 4. Agreement rate (every-run signatures / distinct signatures): 54.5%.

Identifying fields present in all runs: 5 of 9. Of those, amounts identical across runs: 5; whole signature identical: 5.

| identifying field | r1 | x2 | x3 |
|---|---|---|---|
| incomes:seasonal trading income | 150000 EGP ; {"type":"irregular"} | absent | absent |
| debts:wholesaler | 2027-03-20 | 2027-03-20 | absent |
| incomes:seasonal trade income | absent | 150000 EGP | 150000 EGP ; {"type":"irregular"} |
| debts:تاجر الجملة | absent | absent | 2027-03-20 |

## Flow drift

Open Qs end = questions still open in plan.json; asked = distinct question ids answered at least once in that run.

### v2

| run | proposed | accepted | rejected | left open | rounds | question answers | open Qs end |
|---|---|---|---|---|---|---|---|
| r1 | 10 | 5 | 5 | 0 | 2 | 17 | 0 |
| r2 | 10 | 5 | 5 | 0 | 2 | 19 | 0 |
| r3 | 10 | 5 | 5 | 0 | 2 | 20 | 0 |
| r4 | 10 | 5 | 5 | 0 | 1 | 16 | 0 |
| r5 | 10 | 5 | 5 | 0 | 2 | 16 | 0 |

Question ids asked in every run: 13. Asked in some runs only: 13.
- debt.expectation:debts.debts.any.1: asked in r1, r2, r3, r5; not in r4
- debt.standing:debts.debts.any.0: asked in r3; not in r1, r2, r4, r5
- fix:incomes.c1:invalid: asked in r2; not in r1, r3, r4, r5
- fix:incomes.c2:invalid: asked in r2; not in r1, r3, r4, r5
- fix:incomes.c3:invalid: asked in r3; not in r1, r2, r4, r5
- fix:incomes.c4:invalid: asked in r3; not in r1, r2, r4, r5
- income.low:inc.support: asked in r5; not in r1, r2, r3, r4
- income.low:incomes.c2: asked in r2; not in r1, r3, r4, r5
- income.low:incomes.c4: asked in r1, r3, r4; not in r2, r5
- income.net:incomes.c1: asked in r2, r5; not in r1, r3, r4
- income.net:incomes.c2: asked in r2; not in r1, r3, r4, r5
- income.net:incomes.c4: asked in r1, r3, r4; not in r2, r5
- income.net:incomes.c5: asked in r1, r3, r4; not in r2, r5

### v4

| run | proposed | accepted | rejected | left open | rounds | question answers | open Qs end |
|---|---|---|---|---|---|---|---|
| r1 | 8 | 8 | 0 | 0 | 2 | 13 | 1 |
| r2 | 8 | 8 | 0 | 0 | 2 | 13 | 1 |
| r3 | 8 | 8 | 0 | 0 | 2 | 13 | 1 |
| r4 | 8 | 8 | 0 | 0 | 2 | 13 | 1 |
| r5 | 8 | 8 | 0 | 0 | 2 | 13 | 1 |

Question ids asked in every run: 13. Asked in some runs only: 0.

### v6

| run | proposed | accepted | rejected | left open | rounds | question answers | open Qs end |
|---|---|---|---|---|---|---|---|
| r1 | 12 | 12 | 0 | 0 | 2 | 14 | 1 |
| r2 | 13 | 13 | 0 | 0 | 1 | 13 | 1 |
| r3 | 12 | 12 | 0 | 0 | 3 | 15 | 1 |
| r4 | 12 | 12 | 0 | 0 | 2 | 15 | 0 |
| r5 | 12 | 12 | 0 | 0 | 1 | 13 | 1 |

Question ids asked in every run: 10. Asked in some runs only: 11.
- debt.standing:debts.c10: asked in r1, r3, r5; not in r2, r4
- debt.standing:debts.c11: asked in r2; not in r1, r3, r4, r5
- debt.standing:debts.c9: asked in r4; not in r1, r2, r3, r5
- due:debts.c10: asked in r1, r3, r5; not in r2, r4
- due:debts.c11: asked in r2; not in r1, r3, r4, r5
- due:debts.c9: asked in r4; not in r1, r2, r3, r5
- fix:spend.c5:invalid: asked in r5; not in r1, r2, r3, r4
- fix:spend.c7:invalid: asked in r4; not in r1, r2, r3, r5
- household.partner: asked in r1, r2, r3, r4; not in r5
- housing.paid: asked in r3; not in r1, r2, r4, r5
- housing.status: asked in r1, r3, r4; not in r2, r5

## Plan drift (full-flow runs)

Money in the planning currency, major units. Share of income = difference divided by the largest income basis among the runs.

### v2 (EGP)

Identical across all 5 runs (21 items): status, level, free, warnings, open questions; plus 10 step totals and 6 funded lines.

| item that differs | min / max | each run |
|---|---|---|
| income basis | min 4000, max 5500 | r1: 5500; r2: 5500; r3: 5500; r4: 5500; r5: 4000 |
| shortfall | min 1100, max 3000 | r1: 1650; r2: 1100; r3: 1100; r4: 1500; r5: 3000 |
| first missed |  | r1: School fees (due 2027-01-25); r2: School fees (due 2027-01-25); r3: School fees term 2 (due 2027-01-25); r4: School fees term 2 (due 2027-01-25); r5: Private tutoring |
| step needs asked | min 3950, max 4500 | r1: 4500; r2: 3950; r3: 3950; r4: 4350; r5: 4350 |
| step needs funded | min 3950, max 4500 | r1: 4500; r2: 3950; r3: 3950; r4: 4350; r5: 4000 |
| step priority funded | min 0, max 450 | r1: 450; r2: 450; r3: 450; r4: 450; r5: 0 |
| step known funded | min 0, max 1100 | r1: 550; r2: 1100; r3: 1100; r4: 700; r5: 0 |
| step starter asked | min 553.85, max 617.31 | r1: 617.31; r2: 553.85; r3: 553.85; r4: 600; r5: 600 |
| step reserve asked | min 1061.54, max 1183.18 | r1: 1183.18; r2: 1061.54; r3: 1061.54; r4: 1150; r5: 1150 |
| line known|School fees (due 2027-01-25) |  | r1: 550; r2: 1100; r3: absent; r4: absent; r5: 0 |
| line known|School fees term 2 (due 2027-01-25) |  | r1: absent; r2: absent; r3: 1100; r4: 700; r5: absent |
| line needs|Childcare |  | r1: absent; r2: 450; r3: absent; r4: absent; r5: absent |
| line needs|Children's pharmacy |  | r1: 150; r2: absent; r3: absent; r4: absent; r5: absent |
| line needs|Nursery |  | r1: 450; r2: absent; r3: 450; r4: 450; r5: absent |
| line needs|Private tutoring | min 150, max 500 | r1: 500; r2: 500; r3: 500; r4: 500; r5: 150 |
| line needs|Salma's nursery |  | r1: absent; r2: absent; r3: absent; r4: absent; r5: 450 |
| line needs|Tuk-tuk to school |  | r1: 400; r2: absent; r3: absent; r4: 400; r5: 400 |
| line priority|Washing machine payment | min 0, max 450 | r1: 450; r2: 450; r3: 450; r4: 450; r5: 0 |

Largest numeric difference (excluding income basis and counts): 1900 EGP on "shortfall" = 34.5% of the largest income basis (5500). Income basis itself ranges 4000 to 5500.

### v4 (AED)

Identical across all 5 runs (24 items): status, level, income basis, shortfall, free, first missed, warnings, open questions; plus 12 step totals and 4 funded lines.

| item that differs | min / max | each run |
|---|---|---|
| step living asked | min 1020, max 1220 | r1: 1020; r2: 1220; r3: 1020; r4: 1020; r5: 1220 |
| step living funded | min 1020, max 1220 | r1: 1020; r2: 1220; r3: 1020; r4: 1020; r5: 1220 |
| step goals asked | min 4106.71, max 4331.71 | r1: 4106.71; r2: 4106.71; r3: 4331.71; r4: 4106.71; r5: 4106.71 |
| step goals funded | min 3188.3, max 3388.3 | r1: 3388.3; r2: 3188.3; r3: 3388.3; r4: 3388.3; r5: 3188.3 |
| line goals|August flight home (due 2027-08-15) |  | r1: 0; r2: absent; r3: absent; r4: absent; r5: 0 |
| line goals|Eid flight home (due 2027-04-10) |  | r1: 0; r2: 0; r3: absent; r4: absent; r5: 0 |
| line goals|Flight home Eid (due 2027-04-10) |  | r1: absent; r2: absent; r3: absent; r4: 0; r5: absent |
| line goals|Flight home wedding trip (due 2027-08-15) |  | r1: absent; r2: absent; r3: absent; r4: 0; r5: absent |
| line goals|Flights home (due 2027-04-10) |  | r1: absent; r2: absent; r3: 0; r4: absent; r5: absent |
| line goals|Wedding | min 3188.3, max 3388.3 | r1: 3388.3; r2: 3188.3; r3: 3388.3; r4: 3388.3; r5: 3188.3 |
| line goals|Wedding trip flight (due 2027-08-15) |  | r1: absent; r2: 0; r3: absent; r4: absent; r5: absent |
| line living|Eating out |  | r1: absent; r2: absent; r3: 900; r4: absent; r5: absent |
| line living|Entertainment |  | r1: 900; r2: 900; r3: absent; r4: 900; r5: 900 |
| line living|Gym |  | r1: absent; r2: 200; r3: absent; r4: absent; r5: 200 |
| line social|Money to family in Tanta |  | r1: 1500; r2: 1500; r3: absent; r4: 1500; r5: absent |
| line social|Support for family in Tanta |  | r1: absent; r2: absent; r3: 1500; r4: absent; r5: 1500 |
| line standard|Debt to Wael payment |  | r1: absent; r2: absent; r3: absent; r4: absent; r5: 500 |
| line standard|Egyptian bank loan payment |  | r1: absent; r2: absent; r3: absent; r4: 291.7; r5: 291.7 |
| line standard|Loan at Egyptian bank payment |  | r1: absent; r2: absent; r3: 291.7; r4: absent; r5: absent |
| line standard|Loan from Egyptian bank payment |  | r1: 291.7; r2: 291.7; r3: absent; r4: absent; r5: absent |
| line standard|Loan from Wael payment |  | r1: absent; r2: absent; r3: 500; r4: 500; r5: absent |
| line standard|Money owed to Wael payment |  | r1: 500; r2: absent; r3: absent; r4: absent; r5: absent |
| line standard|Owed to Wael payment |  | r1: absent; r2: 500; r3: absent; r4: absent; r5: absent |

Largest numeric difference (excluding income basis and counts): 225 AED on "step goals asked" = 2.0% of the largest income basis (11000). Income basis itself ranges 11000 to 11000.

### v6 (EGP)

Identical across all 5 runs (18 items): status, income basis, free, warnings; plus 9 step totals and 5 funded lines.

| item that differs | min / max | each run |
|---|---|---|
| level |  | r1: indicative; r2: indicative; r3: indicative; r4: usable; r5: usable |
| shortfall | min 25450.01, max 65116.67 | r1: 65116.67; r2: 65116.67; r3: 65116.67; r4: 25450.01; r5: 25450.01 |
| first missed |  | r1: Nanny; r2: School fees; r3: School fees; r4: School second term (due 2027-01-15); r5: School second term (due 2027-01-15) |
| open questions | min 0, max 1 | r1: 1; r2: 1; r3: 1; r4: 0; r5: 1 |
| step needs asked | min 15550, max 60550 | r1: 60550; r2: 60550; r3: 60550; r4: 15550; r5: 15550 |
| step needs funded | min 15550, max 26000 | r1: 26000; r2: 26000; r3: 26000; r4: 15550; r5: 15550 |
| step priority funded | min 0, max 2000 | r1: 0; r2: 0; r3: 0; r4: 2000; r5: 2000 |
| step known asked | min 28566.67, max 33900.01 | r1: 28566.67; r2: 28566.67; r3: 28566.67; r4: 33900.01; r5: 33900.01 |
| step known funded | min 0, max 8450 | r1: 0; r2: 0; r3: 0; r4: 8450; r5: 8450 |
| step starter asked | min 2025, max 7217.31 | r1: 7217.31; r2: 7217.31; r3: 7217.31; r4: 2025; r5: 2025 |
| step reserve asked | min 2418.75, max 8620.68 | r1: 8620.68; r2: 8620.68; r3: 8620.68; r4: 2418.75; r5: 2418.75 |
| line known|Car insurance (due 2027-02-20) |  | r1: absent; r2: absent; r3: 0; r4: 0; r5: absent |
| line known|Car licence (due 2027-02-20) |  | r1: absent; r2: absent; r3: absent; r4: absent; r5: 0 |
| line known|Car licence and insurance (due 2027-02-20) |  | r1: absent; r2: 0; r3: absent; r4: absent; r5: absent |
| line known|Licence and insurance (due 2027-02-20) |  | r1: 0; r2: absent; r3: absent; r4: absent; r5: absent |
| line known|School fees (due 2027-09-01) |  | r1: absent; r2: absent; r3: absent; r4: 0; r5: 0 |
| line known|School second term (due 2027-01-15) | min 0, max 8450 | r1: 0; r2: 0; r3: 0; r4: 8450; r5: 8450 |
| line needs|Electricity |  | r1: absent; r2: absent; r3: absent; r4: 1500; r5: 1500 |
| line needs|Fuel | min 0, max 2200 | r1: 0; r2: 0; r3: 0; r4: 2200; r5: 2200 |
| line needs|Mobile | min 0, max 350 | r1: 0; r2: 0; r3: 0; r4: 350; r5: 350 |
| line needs|My share of home utilities and internet |  | r1: 1500; r2: absent; r3: absent; r4: absent; r5: absent |
| line needs|My share of utilities |  | r1: absent; r2: absent; r3: 1500; r4: absent; r5: absent |
| line needs|My share of utilities and internet |  | r1: absent; r2: 1500; r3: absent; r4: absent; r5: absent |
| line needs|Nanny | min 1800, max 5000 | r1: 1800; r2: 1800; r3: 1800; r4: 5000; r5: 5000 |
| line needs|School fees |  | r1: 16200; r2: 16200; r3: 16200; r4: absent; r5: absent |
| line priority|Phone instalments payment | min 0, max 2000 | r1: 0; r2: 0; r3: 0; r4: 2000; r5: 2000 |

Largest numeric difference (excluding income basis and counts): 45000 EGP on "step needs asked" = 173.1% of the largest income basis (26000). Income basis itself ranges 26000 to 26000.

