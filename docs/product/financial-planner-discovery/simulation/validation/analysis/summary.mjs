import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, people, runNames, logStats, planStats, detStats, isFull, major } from './common.mjs'
const m = (x, cur) => (x === null || x === undefined ? '-' : `${cur} ${major(x).toLocaleString('en-US')}`)
const rows = ['| person | run | proposed | accepted | rejected | open cards | rounds | open Qs end | status | level | income basis | needs asked | priority asked (required payments) | shortfall | free | warnings | determinism 200 | determinism 50 shuffled |', '|' + '---|'.repeat(18)]
let det = { a: 0, b: 0, n: 0 }
for (const p of people) for (const r of runNames(p)) {
  const l = logStats(p, r), s = planStats(p, r), d = detStats(p, r)
  det.a += d.aN; det.b += d.bN; det.n++
  const t = s?.tiers ?? {}
  rows.push(`| ${p} | ${r}${isFull(r) ? '' : ' (extract-only)'} | ${l.proposed} | ${l.acc} | ${l.rej} | ${l.open} | ${l.rounds} | ${s?.openQs ?? '-'} | ${s?.status ?? '-'} | ${s?.level ?? '-'} | ${s ? m(s.basis, s.cur) : '-'} | ${m(t.needs?.want, s?.cur)} | ${m(t.priority?.want, s?.cur)} | ${s ? (s.shortfall ? m(s.shortfall, s.cur) : '0') : '-'} | ${s ? m(s.free, s.cur) : '-'} | ${s?.warnings.length ?? '-'}${s?.warnings.length ? ' (' + [...new Set(s.warnings)].join(', ') + ')' : ''} | ${d.a} | ${d.b} |`)
}
rows.push('', `Determinism totals over ${det.n} runs: same-input identical ${det.a}/${det.n * 200}; shuffled identical ${det.b}/${det.n * 50}.`)
writeFileSync(join(ROOT, 'results', 'summary.md'), rows.join('\n') + '\n')
console.log(rows.slice(-1)[0])
