"""Independent recalculation of month-one plan quantities, written from 08-planning-engine.md, policy.js and catalog.js
only (no engine source read). Exact arithmetic with Fraction; every money figure is rounded to integer minor units
(half away from zero) once per line, then summed. Usage: python3 independent.py [snapshot=validation|package]
[scenario=recommended]. Writes analysis/independent-out/<id>.json. Assumptions are numbered A1.. and listed in ASSUMPTIONS.
"""
import json, sys, os
from fractions import Fraction as F
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
RUNS = os.path.join(HERE, '..', 'runs')
OUT = os.path.join(HERE, 'independent-out')

AS_OF = date(2026, 12, 1)
SNAP = {
    'validation': {'fx': {'USD': F('54.41'), 'SAR': F('14.23'), 'AED': F('14.57'), 'EGP': F(1)}, 'gold24': F(6365)},
    'package': {'fx': {'USD': F('54.41'), 'EGP': F(1)}, 'gold24': F(6365)},
}
SAVING_RATE = F('18.75')  # liquidRate null -> term rate (spec section 10)

# policy.js values
WANT_KEEP = F(1, 2); VAR_BASIS = F(4, 5); STARTER_W = 3; STARTER_W_COSTLY = 1; STARTER_M = 6
RESERVE_H = 24; COSTLY_M = 24; INFORMAL_H = 12
SURVIVAL = {'housing.rent': 1, 'housing.mortgage': 1, 'utilities.electricity': 2, 'utilities.water': 2, 'utilities.gas': 2,
            'food.groceries': 2, 'family.allowance': 2, 'health.medication': 2, 'housing.maintenance': 3,
            'housing.property_fees': 3, 'family.childcare': 3, 'health.medical': 3, 'education.school': 3,
            'food.work_meals': 4, 'transport.fuel': 4, 'transport.public': 4, 'family.children': 4,
            'household.supplies': 4, 'utilities.internet': 5, 'utilities.mobile': 5, 'health.insurance': 5,
            'education.tutoring': 5, 'transport.parking_tolls': 6, 'transport.car_service': 6,
            'transport.car_insurance': 6, 'transport.car_licence': 6}
NEED = {}
for k in ['housing.rent', 'housing.mortgage', 'housing.maintenance', 'housing.property_fees', 'utilities.electricity',
          'utilities.water', 'utilities.gas', 'utilities.internet', 'utilities.mobile', 'transport.car_insurance',
          'transport.car_licence', 'family.allowance', 'family.childcare', 'health.medication', 'health.insurance',
          'education.school']: NEED[k] = 'fixed'
for k in ['food.groceries', 'food.work_meals', 'transport.fuel', 'transport.public', 'transport.parking_tolls',
          'transport.car_service', 'family.children', 'health.medical', 'education.tutoring', 'household.supplies']:
    NEED[k] = 'flexneed'
for k in ['family.support', 'giving.zakat']: NEED[k] = 'commitment'
for k in ['food.eating_out', 'food.delivery', 'transport.ride_hailing', 'family.gifts', 'education.courses',
          'household.help', 'household.clothing', 'household.personal_care', 'leisure.entertainment', 'leisure.travel',
          'leisure.hobbies', 'subscriptions.item', 'giving.charity']: NEED[k] = 'want'

ASSUMPTIONS = {
    'A1': 'Records are taken exactly as in state.json; records that look like duplicates are NOT merged (the spec gives the engine no dedupe rule).',
    'A2': 'Scenario = recommended: after step 6 the order is starter reserve, costly debt, rest of lifestyle, fuller reserve, goals (flex debts first), long term.',
    'A3': 'A spending line with no cadence is monthly. An income or spend amount with cadence "irregular" is a monthly figure.',
    'A4': 'Income with no stability field is fixed (basis = typical). Annual income counts amount/12 every month.',
    'A5': '"low" on a variable income is in the same cadence as the income (an annual income with low 2000 has a monthly basis of 2000/12).',
    'A6': 'Months to a due date = (due year - 2026)*12 + (due month - 12), at least 1: a bill due any day of January 2027 has 1 month.',
    'A7': 'An annual spend line is a dated cost: essential (catalog need fixed or flexneed) -> step 3 known costs; a want -> goals step; a commitment category (zakat) -> step 4 at the pace to its next due date. Missing day = 1st.',
    'A8': 'An "irregular" record with a due date is a one-off dated cost, placed by its category as in A7. Its ongoing pace after the due date is 0.',
    'A9': 'Debt placement: consequence legal/priority -> step 2; kind family/friend (or consequence relational) with agreed=true -> step 5 after contract debts; family/friend not agreed -> flexible (goals step) at balance/months to expectedBy, else balance/12; anything else -> step 5 contract.',
    'A10': 'A debt payment with cadence "once" on a date is asked at payment/months to that date (A6), capped at balance.',
    'A11': 'A savings circle whose payoutDate is before asOf is collected -> its contribution is a step-2 priority payment; otherwise a step-4 commitment. Ended circles (endsOn < asOf) unfunded.',
    'A12': 'Reserve = balances of accounts with role "savings", converted, minus goal "saved" amounts held in them. Gold accounts (role store) and spending accounts are not reserve.',
    'A13': '"Needs and required payments" for the reserve targets = step 1 needs + steps 2, 4 and 5 asks (all must-pays except the known-cost catch-up pace). A week = monthly x 12/52.',
    'A14': 'Fuller target = (A13 monthly + ongoing pace of essential known costs, i.e. annual amount/12) x reserveMonths(policy.js). Fuller gap = target - max(reserve, starter target); monthly = gap/24.',
    'A15': 'Starter monthly = max(0, target - reserve)/6.',
    'A16': 'Costly = effective rate > 18.75 (term rate), or a credit card with no rate. A card with no rate is amortised at 0% (extra = max(0, balance/24 - minimum)).',
    'A17': 'Flat rate -> effective: remaining term N = "remaining" payments; flat total interest = P*f*N/12; payment factor (1+f*N/12)/N; monthly rate r solves the annuity equation (bisection); APR = 12r, effective = (1+r)^12-1. Amortisation uses the monthly rate r (nominal APR/12 for a quoted reducing rate).',
    'A18': 'Costly extra = amortising payment over 24 months at the monthly rate on the current balance, minus the required payment; one debt at a time, highest rate first.',
    'A19': 'Goals and dated wants: pace = (target converted - saved)/months to deadline (A6), funded earliest deadline first; flexible family debts are funded before goals; a goal with no deadline takes what is left.',
    'A20': 'Sharing in shortfall: needs by survival rank, equal ranks pro rata to amount; priority debts pro rata to payment within legal then priority; known costs earliest due first; commitments in order gameya, support, zakat; contract debts pro rata to balance (a debt with no balance shares by payment).',
    'A21': 'Rounding: each line converted and made monthly, then rounded once to integer minor units (half away from zero); pro-rata shares use largest remainder.',
    'A22': 'Gold value = mg/1000 x purity/1000 x price per gram 24k (EGP), then into the planning currency.',
    'A23': 'Long-term step: nothing in any state, so 0.',
}


def rnd(x):  # Fraction -> int minor units, half away from zero
    x = F(x) * 100
    n = abs(x.numerator) * 2 + x.denominator
    q = n // (2 * x.denominator)
    return q if x >= 0 else -q


def conv(value, snap, plan_cur):
    """Return Fraction in planning currency major units, or None if no rate."""
    if value is None: return None
    if 'mg' in value:
        egp = F(value['mg'], 1000) * F(value['purity'], 1000) * snap['gold24']
        cur_amt, cur = egp, 'EGP'
    else:
        cur_amt, cur = F(str(value['amt'])), value.get('cur', plan_cur)
    fx = snap['fx']
    if cur == plan_cur: return cur_amt
    if cur not in fx or plan_cur not in fx: return None
    return cur_amt * fx[cur] / fx[plan_cur]


def months_to(d):
    y, m = int(d[:4]), int(d[5:7])
    return max(1, (y - AS_OF.year) * 12 + (m - AS_OF.month))


def next_annual(month, day):
    y = AS_OF.year if (month, day or 1) >= (AS_OF.month, AS_OF.day) else AS_OF.year + 1
    return f'{y}-{month:02d}-{(day or 1):02d}'


def monthly(amt, cad):
    t = (cad or {}).get('type', 'monthly')
    return {'monthly': amt, 'irregular': amt, 'weekly': amt * 52 / 12, 'biweekly': amt * 26 / 12,
            'semimonthly': amt * 2, 'annual': amt / 12, 'quarterly': amt / 3}.get(t)


def largest_remainder(total, weights):
    """Share `total` (int minor) by weights; returns ints summing to total."""
    W = sum(weights)
    if W == 0: return [0] * len(weights)
    raw = [F(total) * w / W for w in weights]
    fl = [r.numerator // r.denominator for r in raw]
    rest = total - sum(fl)
    order = sorted(range(len(raw)), key=lambda i: (-(raw[i] - fl[i]), i))
    for i in order[:rest]: fl[i] += 1
    return fl


def flat_to_monthly(flat_pct, n):
    f = F(flat_pct) / 100
    factor = (1 + f * n / 12) / n  # payment per unit principal
    lo, hi = 0.0, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        ann = (1 - (1 + mid) ** -n) / mid if mid else n
        if 1 / ann > float(factor): hi = mid
        else: lo = mid
    return (lo + hi) / 2


def amort_payment(B, r, n):
    if r == 0: return B / n
    return B * r / (1 - (1 + r) ** -n)


def months_to_clear(B, r, pmt, cap=360):
    b, m, interest = B, 0, 0.0
    while b > 1e-9 and m < cap:
        i = b * r; interest += i
        if pmt <= i: return None, None
        b = b + i - pmt; m += 1
    return m, interest


def run(pid, snapname='validation'):
    s = json.load(open(os.path.join(RUNS, pid, 'r1', 'state.json')))
    snap = SNAP[snapname]; pc = s['planCur']
    out = {'id': pid, 'planCur': pc, 'snapshot': snapname, 'scenario': 'recommended', 'dropped': [], 'lines': {}}
    L = out['lines']

    # incomes
    inc_typ = inc_basis = 0
    incs = []
    for i in s.get('incomes', []):
        v = conv(i.get('value'), snap, pc)
        if v is None: out['dropped'].append(i['id']); continue
        typ = rnd(monthly(v, i.get('cadence')))
        if i.get('stability') == 'variable':
            if i.get('low') is not None:
                basis = rnd(monthly(conv(i['low'], snap, pc), i.get('cadence')))
            else:
                basis = rnd(monthly(v, i.get('cadence')) * VAR_BASIS)
        else:
            basis = typ
        incs.append({'id': i['id'], 'typical': typ, 'basis': basis})
        inc_typ += typ; inc_basis += basis
    out['incomes'] = incs; out['incomeTypical'] = inc_typ; out['incomeBasis'] = inc_basis

    needs, wants, known, social, goalsq = [], [], [], [], []
    ongoing_known = 0
    for sp in s.get('spend', []):
        v = conv(sp.get('value'), snap, pc)
        if v is None: out['dropped'].append(sp['id']); continue
        cad = sp.get('cadence') or {'type': 'monthly'}
        kind = NEED.get(sp['cat'])
        if cad['type'] == 'annual':
            due = next_annual(cad['month'], cad.get('day'))
            pace = rnd(v / months_to(due))
            rec = {'id': sp['id'], 'cat': sp['cat'], 'ask': pace, 'due': due, 'ongoing': rnd(v / 12)}
            if kind in ('fixed', 'flexneed'): known.append(rec); ongoing_known += rec['ongoing']
            elif kind == 'commitment': social.append({**rec, 'kind': 'zakat' if sp['cat'] == 'giving.zakat' else 'support'})
            else: goalsq.append({**rec, 'deadline': due})
            continue
        m = rnd(monthly(v, cad))
        rec = {'id': sp['id'], 'cat': sp['cat'], 'ask': m}
        if kind in ('fixed', 'flexneed'): needs.append(rec)
        elif kind == 'commitment': social.append({**rec, 'kind': 'zakat' if sp['cat'] == 'giving.zakat' else 'support'})
        else: wants.append(rec)
    for ir in s.get('irregular', []):
        v = conv(ir.get('value'), snap, pc)
        if v is None: out['dropped'].append(ir['id']); continue
        kind = NEED.get(ir['cat'])
        rec = {'id': ir['id'], 'cat': ir['cat'], 'ask': rnd(v / months_to(ir['due'])), 'due': ir['due'], 'ongoing': 0}
        if kind in ('fixed', 'flexneed'): known.append(rec)
        elif kind == 'commitment': social.append({**rec, 'kind': 'support'})
        else: goalsq.append({**rec, 'deadline': ir['due']})

    # savings circles
    prio_legal, prio_prio, std_contract, std_family, flex = [], [], [], [], []
    for g in s.get('gameya', []):
        if g.get('endsOn') and g['endsOn'] < AS_OF.isoformat(): continue
        c = rnd(monthly(conv(g['contribution'], snap, pc), g.get('cadence')))
        if g.get('payoutDate') and g['payoutDate'] < AS_OF.isoformat():
            prio_prio.append({'id': g['id'], 'ask': c, 'w': c, 'gameyaCollected': True})
        else:
            social.append({'id': g['id'], 'ask': c, 'kind': 'gameya'})

    # debts
    debts_out = []
    for d in s.get('debts', []):
        bal = conv(d.get('value'), snap, pc)
        pay = conv(d.get('payment'), snap, pc)
        if bal is None and pay is not None and d.get('remaining'): bal = pay * d['remaining']
        cad = d.get('cadence') or {}
        if pay is not None and cad.get('type') == 'once':
            ask = pay / months_to(cad['date'])
        elif pay is not None:
            ask = monthly(pay, cad if cad.get('type') else {'type': 'monthly'})
        else:
            ask = None
        if ask is not None and bal is not None: ask = min(ask, bal)
        # rate
        r = None; eff = None
        if d.get('apr') is not None:
            if d.get('rateType') == 'flat':
                r = flat_to_monthly(d['apr'], d.get('remaining') or COSTLY_M)
            else:
                r = d['apr'] / 1200
            eff = ((1 + r) ** 12 - 1) * 100
        family = d.get('kind') in ('family', 'friend') or d.get('consequence') == 'relational'
        rec = {'id': d['id'], 'balance': rnd(bal) if bal is not None else None, 'ask': rnd(ask) if ask is not None else None,
               'monthlyRate': r, 'aprNominal': r * 1200 if r is not None else None, 'effective': eff}
        if d.get('consequence') == 'legal': prio_legal.append({**rec, 'w': rec['ask']}); rec['step'] = 'priority/legal'
        elif d.get('consequence') == 'priority': prio_prio.append({**rec, 'w': rec['ask']}); rec['step'] = 'priority/priority'
        elif family and d.get('agreed'): std_family.append(rec); rec['step'] = 'standard/family'
        elif family:
            mm = months_to(d['expectedBy']) if d.get('expectedBy') else INFORMAL_H
            rec['ask'] = rnd(bal / mm); rec['step'] = 'flex'; rec['flexMonths'] = mm
            flex.append({**rec, 'deadline': d.get('expectedBy') or '9999'})
        else: std_contract.append(rec); rec['step'] = 'standard/contract'
        # costly
        rec['costly'] = bool((eff is not None and eff > float(SAVING_RATE)) or
                             (d.get('kind') == 'credit_card' and d.get('apr') is None) or
                             (r is not None and pay is not None and bal is not None and float(pay) <= float(bal) * r))
        if rec['costly'] and bal is not None and pay is not None:
            pm = amort_payment(float(bal), r or 0.0, COSTLY_M)
            rec['amortPayment'] = rnd(F(pm)); rec['extraAsk'] = max(0, rec['amortPayment'] - rnd(pay))
        if r is not None and pay is not None and bal is not None:
            m, intr = months_to_clear(float(bal), r, float(pay))
            rec['monthsToClearReducing'] = m; rec['interestReducing'] = rnd(F(intr)) if intr is not None else None
            rec['contractRemaining'] = d.get('remaining')
        elif pay is not None and bal is not None:
            rec['monthsToClearAt0'] = -(-int(rnd(bal)) // int(rnd(pay)))
        debts_out.append(rec)
    out['debts'] = debts_out

    # goals
    for g in s.get('goals', []):
        t = conv(g.get('target'), snap, pc)
        if t is None: out['dropped'].append(g['id']); continue
        saved = conv(g.get('saved'), snap, pc) or 0
        rem = max(F(0), t - saved)
        if g.get('deadline'):
            goalsq.append({'id': g['id'], 'ask': rnd(rem / months_to(g['deadline'])), 'deadline': g['deadline'], 'target': rnd(t)})
        else:
            goalsq.append({'id': g['id'], 'ask': None, 'deadline': '9999', 'target': rnd(t), 'remaining': rnd(rem)})

    # reserve
    held = {}
    for g in s.get('goals', []):
        if g.get('heldIn') and g.get('saved'): held[g['heldIn']] = held.get(g['heldIn'], 0) + conv(g['saved'], snap, pc)
    reserve = 0
    for a in s.get('accounts', []):
        if a.get('role') != 'savings' or not a.get('balance'): continue
        v = conv(a['balance'], snap, pc)
        if v is None: out['dropped'].append(a['id']); continue
        reserve += max(F(0), v - held.get(a['id'], 0))
    out['reserveNow'] = rnd(reserve)

    # ladder
    pool = inc_basis
    def fund(step, items, ask_key='ask'):
        nonlocal pool
        tot = sum(i[ask_key] or 0 for i in items)
        got = min(pool, tot); pool -= got
        L[step] = {'ask': tot, 'funded': got, 'items': {i['id']: i[ask_key] for i in items}}
        return tot, got

    first_missed = None
    req_total = 0
    for step, items in [('needs', needs), ('priority', prio_legal + prio_prio), ('known', sorted(known, key=lambda x: x['due'])),
                        ('social', social), ('standard', std_contract + std_family)]:
        tot, got = fund(step, items)
        req_total += tot
        if got < tot and first_missed is None: first_missed = step
    out['requiredTotal'] = req_total
    out['shortfall'] = max(0, req_total - inc_basis)
    out['firstStepShort'] = first_missed
    # shortfall split detail for needs (survival rank)
    if L['needs']['funded'] < L['needs']['ask']:
        left = L['needs']['funded']; det = {}
        for rk in sorted({SURVIVAL.get(n['cat'], 9) for n in needs}):
            grp = [n for n in needs if SURVIVAL.get(n['cat'], 9) == rk]
            t = sum(n['ask'] for n in grp)
            if left >= t:
                for n in grp: det[n['id']] = n['ask']
                left -= t
            else:
                sh = largest_remainder(left, [n['ask'] for n in grp]); left = 0
                for n, x in zip(grp, sh): det[n['id']] = x
        L['needs']['fundedItems'] = det
    if L['priority']['funded'] < L['priority']['ask'] and L['priority']['ask']:
        left = L['priority']['funded']; det = {}
        for grp in (prio_legal, prio_prio):
            t = sum(x['ask'] for x in grp)
            if left >= t:
                for x in grp: det[x['id']] = x['ask']
                left -= t
            else:
                sh = largest_remainder(left, [x['ask'] for x in grp]); left = 0
                for x, v in zip(grp, sh): det[x['id']] = v
        L['priority']['fundedItems'] = det

    keep = [{'id': w['id'], 'ask': rnd(F(w['ask'], 100) * WANT_KEEP)} for w in wants]
    fund('living', keep)
    out['protectedLifestyle'] = L['living']['ask']

    costly_any = any(d['costly'] for d in debts_out)
    req_monthly = L['needs']['ask'] + L['priority']['ask'] + L['social']['ask'] + L['standard']['ask']
    weeks = STARTER_W_COSTLY if costly_any else STARTER_W
    starter_target = rnd(F(req_monthly, 100) * 12 / 52 * weeks)
    starter_ask = rnd(F(max(0, starter_target - out['reserveNow']), 100) / STARTER_M)
    out['starter'] = {'weeks': weeks, 'target': starter_target, 'ask': starter_ask}
    fund('starter', [{'id': 'starter', 'ask': starter_ask}])

    costly = sorted([d for d in debts_out if d.get('extraAsk') is not None], key=lambda d: -(d['effective'] or 0))
    fund('costly', [{'id': costly[0]['id'], 'ask': costly[0]['extraAsk']}] if costly else [])

    fund('lifestyleRest', [{'id': w['id'], 'ask': w['ask'] - k['ask']} for w, k in zip(wants, keep)])

    rm = reserve_months(s)
    fuller_target = rnd(F(req_monthly + ongoing_known, 100) * rm)
    fuller_ask = rnd(F(max(0, fuller_target - max(out['reserveNow'], starter_target)), 100) / RESERVE_H)
    out['fuller'] = {'months': rm, 'target': fuller_target, 'ask': fuller_ask, 'ongoingKnown': ongoing_known}
    fund('fuller', [{'id': 'fuller', 'ask': fuller_ask}])

    flex.sort(key=lambda x: (x['deadline'], x['id']))
    fund('flexDebts', flex)
    goalsq.sort(key=lambda x: (x['deadline'], x['id']))
    gfund = {}
    for g in goalsq:
        a = g['ask'] if g['ask'] is not None else pool
        got = min(pool, a); pool -= got; gfund[g['id']] = {'ask': g['ask'], 'funded': got}
    L['goals'] = gfund
    out['free'] = pool
    out['status_guess'] = 'needs_clarification' if not s.get('incomes') else ('shortfall' if out['shortfall'] > 0 else 'ok-or-timing')
    return out


def reserve_months(p):
    rm = {'base': 3, 'variableIncome': 2, 'dependants': 1, 'singleEarner': 1, 'cap': 9}
    tot = rm['base']
    if any(i.get('stability') == 'variable' for i in p.get('incomes', [])): tot += rm['variableIncome']
    kids = len((p.get('household') or {}).get('children') or [])
    if kids > 0 or any(sp['cat'] == 'family.support' for sp in p.get('spend', [])): tot += rm['dependants']
    earners = len(p.get('incomes', [])) > 1 or ((p.get('household') or {}).get('partner') or {}).get('earns')
    if ((p.get('household') or {}).get('adults') or 1) > 1 and not earners: tot += rm['singleEarner']
    return min(rm['cap'], tot)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; snapname = args[0] if args else 'validation'
    os.makedirs(OUT, exist_ok=True)
    for pid in ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']:
        o = run(pid, snapname)
        path = os.path.join(OUT, f'{pid}.json' if snapname == 'validation' else f'{pid}.{snapname}.json')
        if os.path.exists(path) and '--force' not in sys.argv:
            print('exists, not overwriting', path); continue
        o['assumptions'] = ASSUMPTIONS
        json.dump(o, open(path, 'w'), indent=1, default=str)
        print(pid, 'income', o['incomeBasis'] / 100, 'required', o['requiredTotal'] / 100, 'shortfall', o['shortfall'] / 100, 'free', o['free'] / 100)
