"""Compare the frozen independent figures (independent-out/<id>.json) with the engine's r1 plan.json.
Prints one markdown table per person and a totals line. Tolerance: |diff| <= TOL minor units counts as rounding."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
RUNS = os.path.join(HERE, '..', 'runs')
TOL = 5
SPEC = 'differs: specification ambiguous'
ENG = 'differs: engine wrong (against the spec text)'
MINE = 'differs: my reading was wrong'
VERDICT = {
    ('v1', 'step 4 commitments ask'): ENG + ' [C2 yearly zakat moved to goals]',
    ('v1', 'funded goals.c20'): ENG + ' [knock-on of C2]',
    ('v1', 'starter target'): SPEC + ' [C1 zakat pace not in required payments]',
    ('v1', 'fuller target'): ENG + ' for 4,375.02 [C1b known-cost ongoing pace omitted]; ' + SPEC + ' for 21,000 [C1 zakat]',
    ('v4', 'starter target'): SPEC + ' [C4 flat rate -> costly -> 1 vs 3 weeks; C1 family support]',
    ('v4', 'fuller target'): SPEC + ' [C1 family support 1,500 x 4]',
    ('v4', 'costly extra'): SPEC + ' [C4 flat-to-effective method]',
    ('v4', 'debt debts.c5 costly'): SPEC + ' [C4]',
    ('v4', 'debt debts.c5 months to clear'): MINE + ' [spec: a flat-rate loan follows its contract, 38]',
    ('v4', 'funded irregular.irregular.any.0'): MINE + ' [C5 priority protection, section 2 claim 2]',
    ('v4', 'funded irregular.irregular.any.1'): MINE + ' [C5]',
    ('v4', 'funded goals.c7'): MINE + ' [C5, plus C4 extra]',
    ('v6', 'fuller target'): ENG + ' [C1b known-cost ongoing pace 1,150 x 4 omitted]',
    ('v6', 'fuller monthly'): ENG + ' [knock-on of C1b]',
    ('v7', 'step 2 priority ask'): ENG + ' [C3 one-off legal debt filed as a known cost]',
    ('v7', 'step 3 known costs ask'): ENG + ' [C3]',
    ('v7', 'starter target'): SPEC + ' [C1/C3 one-off payment not in required payments; engine reading is the more sensible]',
    ('v7', 'starter monthly'): SPEC + ' [knock-on]',
    ('v7', 'fuller target'): SPEC + ' [C1/C3]',
    ('v7', 'fuller monthly'): SPEC + ' [knock-on]',
    ('v8', 'starter target'): SPEC + ' [C1 family support]',
    ('v8', 'fuller target'): SPEC + ' [C1 family support]',
}


def eng(pid):
    p = json.load(open(os.path.join(RUNS, pid, 'r1', 'plan.json')))
    parts = p['alloc']['parts']
    E = {}
    for i in p['n']['incomes']:
        E[f'income {i["id"]} typical'] = i['typical']; E[f'income {i["id"]} basis'] = i['basis']
    E['income basis total'] = p['alloc']['income']
    tier = lambda t, suf=None: sum(x['want'] for x in parts if x['tier'] == t and (suf is None or x['id'].endswith(suf)))
    for x in parts:
        if x['tier'] == 'needs': E[f'need {x["ref"]}'] = x['want']
    E['needs total'] = tier('needs')
    E['step 2 priority ask'] = tier('priority')
    E['step 3 known costs ask'] = tier('known')
    E['step 4 commitments ask'] = tier('social')
    E['step 5 other required ask'] = tier('standard')
    E['shortfall'] = p['alloc']['shortfall']
    E['protected lifestyle'] = tier('living', '#keep')
    E['starter target'] = p['reserve']['starterTarget']; E['starter monthly'] = p['reserve']['starterPace']
    E['fuller target'] = p['reserve']['fullTarget']; E['fuller monthly'] = p['reserve']['fullPace']
    E['costly extra'] = tier('costly')
    for d in p['n']['debts']:
        E[f'debt {d["id"]} costly'] = int(bool(d['costly']))
    for d in p['debts']['perDebt']:
        if d.get('apr') is not None: E[f'debt {d["id"]} months to clear'] = d['months']
    for g in p['n']['goals']: E[f'goal {g["id"]} pace'] = g['pace']
    for x in parts:
        if x['tier'] == 'goals' and not x['id'].startswith('goals.') and not x['id'].endswith('#flex'):
            E[f'dated want/known {x["id"]} pace'] = x['want']
        if x['id'].endswith('#flex'): E[f'flex debt {x["ref"] if "ref" in x else x["id"]} pace'] = x['want']
    for x in parts:
        if x['tier'] == 'goals': E[f'funded {x["id"].replace("#flex","")}'] = x['funded']
    for x in parts:
        if x['tier'] in ('needs', 'priority', 'known', 'social', 'standard'):
            E[f'funded (steps 1-5) {x.get("ref") or x["id"].split("#")[0]}'] = x['funded']
    fm = p['alloc']['firstMissed']
    if fm is not None:
        hit = [l['tier'] for l in p['alloc']['lines'] if l.get('label') == fm]
        E['first step not fully paid'] = hit[0] if hit else fm
    E['free money'] = p['alloc']['free']
    return E, p


def mine(pid):
    o = json.load(open(os.path.join(HERE, 'independent-out', f'{pid}.json')))
    M = {}
    for i in o['incomes']:
        M[f'income {i["id"]} typical'] = i['typical']; M[f'income {i["id"]} basis'] = i['basis']
    M['income basis total'] = o['incomeBasis']
    for k, v in o['lines']['needs']['items'].items(): M[f'need {k}'] = v
    M['needs total'] = o['lines']['needs']['ask']
    M['step 2 priority ask'] = o['lines']['priority']['ask']
    M['step 3 known costs ask'] = o['lines']['known']['ask']
    M['step 4 commitments ask'] = o['lines']['social']['ask']
    M['step 5 other required ask'] = o['lines']['standard']['ask']
    M['shortfall'] = o['shortfall']
    M['protected lifestyle'] = o['protectedLifestyle']
    M['starter target'] = o['starter']['target']; M['starter monthly'] = o['starter']['ask']
    M['fuller target'] = o['fuller']['target']; M['fuller monthly'] = o['fuller']['ask']
    M['costly extra'] = o['lines']['costly']['ask']
    for d in o['debts']:
        M[f'debt {d["id"]} costly'] = int(d['costly'])
        if d.get('monthsToClearReducing') is not None: M[f'debt {d["id"]} months to clear'] = d['monthsToClearReducing']
    for gid, g in o['lines']['goals'].items():
        if gid.startswith('goals.'): M[f'goal {gid} pace'] = g['ask'] if g['ask'] is not None else 0
        else: M[f'dated want/known {gid} pace'] = g['ask']
        M[f'funded {gid}'] = g['funded']
    for k, v in o['lines']['flexDebts']['items'].items():
        M[f'flex debt {k} pace'] = v; M[f'funded {k}'] = o['lines']['flexDebts']['funded'] if len(o['lines']['flexDebts']['items']) == 1 else None
    for step in ('needs', 'priority', 'known', 'social', 'standard'):
        L = o['lines'][step]
        for iid, ask in L['items'].items():
            if L['funded'] == L['ask']: v = ask
            elif L['funded'] == 0: v = 0
            elif 'fundedItems' in L: v = L['fundedItems'][iid]
            elif len(L['items']) == 1: v = L['funded']
            else: v = None
            M[f'funded (steps 1-5) {iid}'] = v
    if o['firstStepShort']: M['first step not fully paid'] = o['firstStepShort']
    M['free money'] = o['free']
    return M, o


def fmt(v, cur):
    if v is None: return '—'
    if isinstance(v, int) and abs(v) >= 100: return f'{v/100:,.2f}'
    return str(v)


if __name__ == '__main__':
    import sys
    tot = {'n': 0, 'same': 0, 'round': 0, 'diff': 0}
    for pid in ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8']:
        E, p = eng(pid); M, o = mine(pid)
        keys = list(dict.fromkeys(list(M.keys()) + list(E.keys())))
        print(f'\n### {pid} ({p["cur"]})\n\n| Quantity | Mine | Engine | Diff | Verdict |\n|---|---|---|---|---|')
        denom = o['incomeBasis'] or o['requiredTotal']
        big = 0
        for k in keys:
            a, b = M.get(k), E.get(k)
            if a is None or b is None: cls = 'only one side'; d = None
            elif isinstance(a, str) or isinstance(b, str):
                d = None; cls = 'same' if a == b else 'DIFF'
                tot['n'] += 1; tot[{'same': 'same', 'DIFF': 'diff'}[cls]] += 1
            else:
                d = b - a
                cls = 'same' if d == 0 else ('rounding' if abs(d) <= TOL and 'costly' not in k and 'months' not in k else 'DIFF')
                tot['n'] += 1; tot[{'same': 'same', 'rounding': 'round', 'DIFF': 'diff'}[cls]] += 1
                if cls == 'DIFF' and 'costly' not in k and 'months' not in k: big = max(big, abs(d))
            v = {'same': 'same', 'rounding': 'differs by rounding', 'only one side': 'not on both sides (not counted)'}.get(cls) or VERDICT.get((pid, k), 'UNEXPLAINED')
            print(f'| {k} | {fmt(a, 0)} | {fmt(b, 0)} | {fmt(d, 0) if d is not None else "—"} | {v} |')
        print(f'\nLargest money difference: {big/100:,.2f} = {100*big/denom:.1f}% of {"planned income" if o["incomeBasis"] else "required outgoings (income is 0)"}')
    print('\nTOTALS', tot)
