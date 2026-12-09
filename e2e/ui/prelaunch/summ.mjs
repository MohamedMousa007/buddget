// Summarises e2e/ui/prelaunch/sweep.mjs output: per route, axe violations, layout findings and console errors across combos.
// Usage: node e2e/ui/prelaunch/summ.mjs <dir with sweep.json>  -> prints markdown-ish text and writes summary.json beside it
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2] ?? new URL('./out/', import.meta.url).pathname
const rows = JSON.parse(readFileSync(dir + '/sweep.json', 'utf8'))
const by = {}
for (const r of rows) {
  const R = (by[r.route] ??= { url: new Set(), load: [], axe: {}, small: {}, overflow: {}, offscreen: {}, overlap: {}, trunc: {}, clipped: {}, bidi: new Set(), errors: {}, fail: [], themeMiss: [], langMiss: [], empty: [] })
  if (r.error) { R.fail.push(`${r.combo}: ${r.error}`); continue }
  R.url.add(r.url); R.load.push(r.loadMs)
  for (const v of r.axe ?? []) { const k = `${v.id} (${v.impact})`; const a = (R.axe[k] ??= { help: v.help, combos: [], ex: v.ex }); a.combos.push(`${r.combo}:${v.n}`) }
  for (const e of r.errors ?? []) { const k = `${e.kind}: ${e.text.slice(0, 160)}`; const a = (R.errors[k] ??= { n: 0, combos: new Set(), stack: e.stack, loc: e.loc }); a.n++; a.combos.add(r.combo) }
  for (const [vp, m] of Object.entries(r.vps)) {
    const tag = `${r.combo}@${vp}`
    const [lang, theme] = r.combo.split('-')
    if ((theme === 'dark') !== m.dark) R.themeMiss.push(tag)
    if (m.lang !== lang) R.langMiss.push(`${tag} lang=${m.lang}`)
    if (m.empty) R.empty.push(tag)
    if (m.hOverflow) (R.overflow[m.hOverflow] ??= []).push(tag + ' ' + m.shot)
    for (const s of m.small) (R.small[`${s.t} ${s.w}x${s.h} (hit ${s.ew}x${s.eh})`] ??= []).push(tag)
    for (const s of m.offscreen) (R.offscreen[`${s.t} [${s.l},${s.r}]`] ??= []).push(tag + ' ' + m.shot)
    for (const s of m.overlap) (R.overlap[`${s.a} <> ${s.b} ${s.frac} top=${s.top}`] ??= []).push(tag + ' ' + m.shot)
    for (const s of m.trunc) (R.trunc[`${s.t}${s.ell ? ' …' : ' (clipped)'}`] ??= []).push(tag + ' ' + m.shot)
    for (const s of m.clippedBtn) (R.clipped[`${s.t} ${s.sw}/${s.cw} ${s.sh}/${s.ch}`] ??= []).push(tag + ' ' + m.shot)
    if (lang === 'ar') for (const s of m.bidi) R.bidi.add(s)
  }
}
const ser = JSON.parse(JSON.stringify(by, (k, v) => (v instanceof Set ? [...v] : v)))
writeFileSync(dir + '/summary.json', JSON.stringify(ser, null, 1))
for (const [route, R] of Object.entries(ser)) {
  console.log(`\n## /${route}  -> ${R.url.join(',')}  load ${Math.min(...R.load)}-${Math.max(...R.load)}ms`)
  if (R.fail.length) console.log('  FAIL', R.fail)
  if (R.themeMiss.length) console.log('  theme mismatch', R.themeMiss.length)
  if (R.langMiss.length) console.log('  lang mismatch', R.langMiss.slice(0, 3))
  if (R.empty.length) console.log('  empty main', R.empty.length)
  for (const [k, a] of Object.entries(R.axe)) console.log('  AXE', k, a.help, a.combos.join(' '), JSON.stringify(a.ex).slice(0, 400))
  for (const [k, a] of Object.entries(R.errors)) console.log('  ERR', a.n, k, a.combos.join(' '), a.loc ?? '', (a.stack ?? '').split('\n').slice(0, 3).join(' | ').slice(0, 300))
  for (const [k, a] of Object.entries(R.overflow)) console.log('  OVERFLOW', k, a.length, a[0])
  for (const [k, a] of Object.entries(R.offscreen)) console.log('  OFFSCREEN', k, a.length, a[0])
  for (const [k, a] of Object.entries(R.overlap)) console.log('  OVERLAP', k, a.length, a[0])
  for (const [k, a] of Object.entries(R.clipped)) console.log('  CLIPPED', k, a.length, a[0])
  for (const [k, a] of Object.entries(R.small)) console.log('  SMALL', k, a.length)
  for (const [k, a] of Object.entries(R.trunc)) console.log('  TRUNC', k, a.length, a[0])
}
