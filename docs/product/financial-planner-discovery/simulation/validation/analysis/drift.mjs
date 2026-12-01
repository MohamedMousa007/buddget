import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, J, dir, people, runNames, isFull, logStats, planStats, major } from './common.mjs'

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
function amounts(o, out = []) {
  if (Array.isArray(o)) o.forEach((x) => amounts(x, out))
  else if (o && typeof o === 'object') {
    if ('amt' in o && ('cur' in o || 'unit' in o)) out.push(`${o.amt} ${o.cur ?? o.unit}${o.karat ? ' ' + o.karat + 'k' : ''}`)
    else if ('amt' in o) out.push(`${o.amt}`)
    for (const [k, v] of Object.entries(o)) if (k !== 'amt' && k !== 'cur') amounts(v, out)
  }
  return out
}
function dates(o, out = []) {
  if (typeof o === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(o)) out.push(o)
  else if (Array.isArray(o)) o.forEach((x) => dates(x, out))
  else if (o && typeof o === 'object') Object.values(o).forEach((v) => dates(v, out))
  return out
}
function keyOf(c) {
  const d = c.data
  if (c.domain === 'set') return `set:${c.path}`
  if (c.domain === 'answered') return `answered:${d}`
  if (c.domain === 'spend' || c.domain === 'irregular') return `${c.domain}:${d?.cat ?? norm(d?.label)}`
  if (c.domain === 'debts') return `debts:${norm(d?.creditor ?? d?.label)}`
  if (c.domain === 'accounts') return `accounts:${d?.type}/${d?.role}/${norm(d?.label)}`
  return `${c.domain}:${norm(d?.label ?? d?.name)}`
}
function sig(c) {
  const d = c.data
  const sched = [d?.cadence && JSON.stringify(d.cadence), d?.day && `day${d.day}`, d?.days && `days${d.days}`, d?.remaining != null && `rem${d.remaining}`, d?.due && `due${d.due}`].filter(Boolean)
  return { key: keyOf(c), amts: amounts(d).sort(), sched, dates: dates(d).sort(), full: `${keyOf(c)} | ${amounts(d).sort().join(',')} | ${sched.join(',')} | ${dates(d).sort().join(',')}` }
}
const out = []
const say = (s = '') => out.push(s)
const dj = {}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : 'n/a')

say('## Extraction drift'); say()
say('Signature = domain + identifying field (spend/irregular: category; debts: creditor; incomes/goals: label; set: path) + every amount with currency + schedule fields + dates. Labels are free text, so an item whose label is worded differently counts as a different signature.'); say()
for (const p of people) {
  const runs = runNames(p)
  if (p === 'v8' || runs.length < 2) continue
  const per = {}
  for (const r of runs) per[r] = J(join(dir(p, r), 'candidates.json')).map(sig)
  say(`### ${p} (runs: ${runs.join(', ')})`); say()
  say(`Candidates per run: ${runs.map((r) => `${r}=${per[r].length}`).join(', ')}`); say()
  const fullSet = new Map()
  for (const r of runs) for (const s of new Set(per[r].map((x) => x.full))) (fullSet.get(s) ?? fullSet.set(s, new Set()).get(s)).add(r)
  const all = [...fullSet.values()].filter((v) => v.size === runs.length).length
  const some = [...fullSet.values()].filter((v) => v.size > 1 && v.size < runs.length).length
  const one = [...fullSet.values()].filter((v) => v.size === 1).length
  say(`Distinct signatures: ${fullSet.size}. In every run: ${all}. In some runs: ${some}. In one run only: ${one}. Agreement rate (every-run signatures / distinct signatures): ${pct(all, fullSet.size)}.`); say()
  // by key
  const byKey = new Map()
  for (const r of runs) for (const s of per[r]) { const m = byKey.get(s.key) ?? byKey.set(s.key, {}).get(s.key); (m[r] ??= []).push(s) }
  const keysAll = [...byKey.entries()].filter(([, m]) => Object.keys(m).length === runs.length)
  const amtSame = keysAll.filter(([, m]) => new Set(Object.values(m).map((a) => a.map((x) => x.amts.join(',')).sort().join(';'))).size === 1).length
  const fullSame = keysAll.filter(([, m]) => new Set(Object.values(m).map((a) => a.map((x) => x.full).sort().join(';'))).size === 1).length
  say(`Identifying fields present in all runs: ${keysAll.length} of ${byKey.size}. Of those, amounts identical across runs: ${amtSame}; whole signature identical: ${fullSame}.`); say()
  const diffs = [...byKey.entries()].filter(([, m]) => new Set(Object.values(m).map((a) => a.map((x) => x.full).sort().join(';'))).size > 1 || Object.keys(m).length < runs.length)
  if (diffs.length) {
    say('| identifying field | ' + runs.join(' | ') + ' |'); say('|' + '---|'.repeat(runs.length + 1))
    for (const [k, m] of diffs) say(`| ${k} | ` + runs.map((r) => (m[r] ? m[r].map((x) => [x.amts.join(', '), x.sched.join(' '), x.dates.join(' ')].filter(Boolean).join(' ; ') || 'present').join(' // ') : 'absent')).join(' | ') + ' |')
    say()
  }
  dj[p] = { candidates: Object.fromEntries(runs.map((r) => [r, per[r].length])), distinct: fullSet.size, everyRun: all, someRuns: some, oneRun: one, agreement: all / fullSet.size, keysInAll: keysAll.length, keysTotal: byKey.size, amountsIdentical: amtSame, wholeIdentical: fullSame }
}

say('## Flow drift'); say()
say('Open Qs end = questions still open in plan.json; asked = distinct question ids answered at least once in that run.'); say()
for (const p of people) {
  const runs = runNames(p).filter(isFull)
  if (runs.length < 2) continue
  const L = Object.fromEntries(runs.map((r) => [r, logStats(p, r)]))
  const P = Object.fromEntries(runs.map((r) => [r, planStats(p, r)]))
  say(`### ${p}`); say()
  say('| run | proposed | accepted | rejected | left open | rounds | question answers | open Qs end |'); say('|---|---|---|---|---|---|---|---|')
  for (const r of runs) say(`| ${r} | ${L[r].proposed} | ${L[r].acc} | ${L[r].rej} | ${L[r].open} | ${L[r].rounds} | ${L[r].qs.length} | ${P[r].openQs} |`)
  say()
  const sets = Object.fromEntries(runs.map((r) => [r, new Set(L[r].qs)]))
  const u = [...new Set(runs.flatMap((r) => [...sets[r]]))].sort()
  const some = u.filter((q) => runs.some((r) => !sets[r].has(q)))
  say(`Question ids asked in every run: ${u.length - some.length}. Asked in some runs only: ${some.length}.`)
  for (const q of some) say(`- ${q}: asked in ${runs.filter((r) => sets[r].has(q)).join(', ')}; not in ${runs.filter((r) => !sets[r].has(q)).join(', ')}`)
  say()
  dj[p] = { ...(dj[p] ?? {}), flow: Object.fromEntries(runs.map((r) => [r, { ...L[r], qs: undefined, qresults: undefined, openQs: P[r].openQs }])) }
}

say('## Plan drift (full-flow runs)'); say()
say('Money in the planning currency, major units. Share of income = difference divided by the largest income basis among the runs.'); say()
for (const p of people) {
  const runs = runNames(p).filter(isFull)
  if (runs.length < 2) continue
  const P = Object.fromEntries(runs.map((r) => [r, planStats(p, r)]))
  const cur = P[runs[0]].cur
  say(`### ${p} (${cur})`); say()
  const items = {
    status: (s) => s.status, level: (s) => s.level, 'income basis': (s) => major(s.basis), 'shortfall': (s) => major(s.shortfall), free: (s) => major(s.free),
    'first missed': (s) => s.firstMissed, warnings: (s) => s.warnings.join('+') || 'none', 'open questions': (s) => s.openQs,
  }
  for (const t of ['needs', 'priority', 'known', 'social', 'living', 'starter', 'reserve', 'goals']) { items[`step ${t} asked`] = (s) => major(s.tiers[t]?.want ?? 0); items[`step ${t} funded`] = (s) => major(s.tiers[t]?.funded ?? 0) }
  const lineKeys = [...new Set(runs.flatMap((r) => Object.keys(P[r].lines)))].sort()
  for (const k of lineKeys) items[`line ${k}`] = (s) => (k in s.lines ? major(s.lines[k]) : 'absent')
  const maxInc = Math.max(...runs.map((r) => major(P[r].basis)))
  const same = [], differ = []
  let largest = { d: 0, what: '' }
  for (const [name, f] of Object.entries(items)) {
    const vals = Object.fromEntries(runs.map((r) => [r, f(P[r])]))
    const v = Object.values(vals)
    if (new Set(v).size === 1) { same.push(name); continue }
    const nums = v.filter((x) => typeof x === 'number')
    let rng = ''
    if (nums.length === v.length) { const d = Math.max(...nums) - Math.min(...nums); rng = `min ${Math.min(...nums)}, max ${Math.max(...nums)}`; if (!name.startsWith('income') && !name.startsWith('open') && d > largest.d) largest = { d, what: name } }
    differ.push(`| ${name} | ${rng} | ${runs.map((r) => `${r}: ${vals[r]}`).join('; ')} |`)
  }
  say(`Identical across all ${runs.length} runs (${same.length} items): ${same.filter((x) => !x.startsWith('line ') && !x.startsWith('step ')).join(', ') || 'none of the headline items'}; plus ${same.filter((x) => x.startsWith('step ')).length} step totals and ${same.filter((x) => x.startsWith('line ')).length} funded lines.`); say()
  say('| item that differs | min / max | each run |'); say('|---|---|---|')
  differ.forEach((x) => say(x)); say()
  say(`Largest numeric difference (excluding income basis and counts): ${largest.d} ${cur} on "${largest.what}" = ${(100 * largest.d / maxInc).toFixed(1)}% of the largest income basis (${maxInc}). Income basis itself ranges ${Math.min(...runs.map((r) => major(P[r].basis)))} to ${maxInc}.`); say()
  dj[p] = { ...(dj[p] ?? {}), plan: { identicalStatus: new Set(runs.map((r) => P[r].status)).size === 1, identicalLevel: new Set(runs.map((r) => P[r].level)).size === 1, identicalBasis: new Set(runs.map((r) => P[r].basis)).size === 1, largestDiff: largest, largestShareOfIncome: largest.d / maxInc, maxInc } }
}
writeFileSync(join(ROOT, 'results', 'drift.md'), out.join('\n') + '\n')
writeFileSync(join(ROOT, 'results', 'drift.json'), JSON.stringify(dj, null, 2) + '\n')
for (const p of ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7']) if (dj[p]) console.log(p, dj[p].agreement?.toFixed(3), JSON.stringify(dj[p].plan ?? ''), dj[p].keysInAll + '/' + dj[p].keysTotal, 'amtSame', dj[p].amountsIdentical, 'whole', dj[p].wholeIdentical)
