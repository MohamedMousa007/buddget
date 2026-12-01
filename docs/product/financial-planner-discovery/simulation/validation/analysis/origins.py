"""Classify every number in each runs/<id>/r1/plan.json by origin, and the plan's money by the origin of the record
behind it. Read-only. Usage: python3 origins.py

Origins of an input record (from its provenance and people/<id>/base.json):
  tap      = in base.json with the same id and the record was never rewritten by extraction (onboarding taps)
  answer   = prov.source 'question' and not a base record (a guided answer; in this campaign typed by the answering tester)
  model    = prov.source 'typed' or 'voice': a number the extraction model transcribed, the guard passed and the card was accepted
Leaf numbers: input (by record origin), snapshot (rates, prices, dates of market data), policy (a policy.js constant echoed
in the plan), computed (everything else the engine produced). Booleans and strings are not counted; provenance, meta and
the hash are skipped.
"""
import json, os, collections
HERE = os.path.dirname(os.path.abspath(__file__))
V = os.path.join(HERE, '..')

INPUT_KEYS = {'amt', 'mg', 'purity', 'remaining', 'apr', 'day', 'month', 'days', 'adults', 'reserveMonths', 'priority'}
SNAP_KEYS = {'rate', 'price', 'perUnit', 'perGram24k', 'inflation'}
POLICY_KEYS = {'maxAgeDays', 'horizon', 'costlyThreshold', 'starterWeeks'}


def rec_origin(rec, base_ids):
    src = (rec.get('prov') or {}).get('source')
    if src in ('typed', 'voice'): return 'model'
    if rec.get('id') in base_ids: return 'tap'
    return 'answer'


def leaf_counts(pid):
    plan = json.load(open(os.path.join(V, 'runs', pid, 'r1', 'plan.json')))
    base = json.load(open(os.path.join(V, 'people', pid, 'base.json')))
    base_ids = {r['id'] for v in base.values() if isinstance(v, list) for r in v if isinstance(r, dict) and 'id' in r}
    c = collections.Counter()

    def walk(o, path, rec, in_input):
        if isinstance(o, dict):
            if 'prov' in o and 'id' in o: rec = o
            for k, v in o.items():
                if k in ('prov', 'meta'): continue
                sub_input = in_input or k in ('orig', 'clean', 'cadence')
                if k == 'via' or k == 'threshold': walk(v, path + [k], rec, 'snap'); continue
                walk(v, path + [k], rec, sub_input)
        elif isinstance(o, list):
            for x in o: walk(x, path, rec, in_input)
        elif isinstance(o, (int, float)) and not isinstance(o, bool):
            k = path[-1] if path else ''
            if in_input == 'snap' or k in SNAP_KEYS: c['snapshot'] += 1
            elif k in POLICY_KEYS: c['policy'] += 1
            elif (in_input and rec is not None and k in INPUT_KEYS) or (rec is not None and k in ('remaining', 'apr', 'purity', 'mg') and 'n' in path[:1]):
                c['input:' + rec_origin(rec, base_ids)] += 1
            else: c['computed'] += 1
    walk(plan, [], None, False)
    return plan, base_ids, c


def money(plan, base_ids, pid):
    """Asked money of every allocation part, by the origin of the record it came from, and whether a market value was used."""
    st = json.load(open(os.path.join(V, 'runs', pid, 'r1', 'state.json')))
    recs = {r['id']: r for v in st.values() if isinstance(v, list) for r in v if isinstance(r, dict) and 'id' in r}
    m = collections.Counter()
    conv_ids = set()
    for dom in ('incomes', 'lines', 'debts', 'irregular', 'goals'):
        for r in plan['n'].get(dom, []):
            if (r.get('conv') or {}).get('via'): conv_ids.add(r['id'])
    for x in plan['alloc']['parts']:
        ref = x.get('ref') or x['id'].split('#')[0]
        # One rule: an ask derived from a single record (its amount, a pace of it, or a keep/rest split of it) takes that
        # record's origin; only asks that no single record states (reserve paces, the costly-debt extra) are engine-set.
        if x['id'].startswith('reserve.') or x['id'].endswith('#extra'):
            m['computed (engine-set ask)'] += x['want']; continue
        r = recs.get(ref)
        o = rec_origin(r, base_ids) if r else 'computed (engine-set ask)'
        key = f'record:{o}' + (' via snapshot' if ref in conv_ids else '')
        m[key] += x['want']
    inc = collections.Counter()
    for i in plan['n']['incomes']:
        r = recs.get(i['id'])
        inc[f'record:{rec_origin(r, base_ids)}' + (' via snapshot' if (i.get('conv') or {}).get('via') else '')] += i['basis']
    return m, inc


if __name__ == '__main__':
    tot = collections.Counter(); mt = collections.Counter(); it = collections.Counter()
    for pid in ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']:
        plan, base_ids, c = leaf_counts(pid)
        m, inc = money(plan, base_ids, pid)
        n = sum(c.values())
        print(pid, 'leaf numbers', n, dict(c))
        print('   asks by origin', {k: round(v / 100) for k, v in m.items()}, ' income basis by origin', {k: round(v / 100) for k, v in inc.items()})
        tot.update(c)
        # shares within person (currencies differ, so totals are by share)
        sm = sum(m.values()) or 1
        for k, v in m.items(): mt[k] += v / sm
        si = sum(inc.values()) or 1
        for k, v in inc.items(): it[k] += v / si
    n = sum(tot.values())
    print('ALL leaf numbers', n, {k: f'{v} ({100*v/n:.1f}%)' for k, v in tot.items()})
    print('mean share of asked money by origin (8 people)', {k: f'{100*v/8:.1f}%' for k, v in mt.items()})
    print('mean share of income basis by origin (7 people with income)', {k: f'{100*v/7:.1f}%' for k, v in it.items()})
