// Summarise an audit workflow journal: node audit-summary.mjs <journal.jsonl> <maxVerify>
import fs from 'node:fs'
const [file, mv = '4'] = process.argv.slice(2)
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const label = {}, val = {}
for (const r of rows) { if (r.type === 'started') label[r.key] = r.label; if (r.type === 'result') val[label[r.key]] = r.value ?? r.result }
const SEV = { P0: 0, P1: 1, P2: 2, P3: 3 }
const out = []
for (const [lab, res] of Object.entries(val)) {
  if (!lab?.startsWith('audit:') || !res) continue
  const lane = lab.slice(6)
  const ranked = [...(res.findings || [])].sort((a, b) => SEV[a.severity] - SEV[b.severity])
  const checked = ranked.filter(f => f.severity !== 'P3').slice(0, +mv)
  ranked.forEach(f => {
    const i = checked.indexOf(f), v = i >= 0 ? val[`verify:${lane}:${i + 1}`] : null
    out.push({ lane, verdict: v?.verdict ?? 'UNVERIFIED', sev: v?.severity ?? f.severity, title: f.title, at: `${f.file}:${f.line}`, scenario: f.failure_scenario, fix: f.suggested_fix, reason: v?.reasoning, test: v?.failing_test, needs: v?.needs })
  })
}
out.sort((a, b) => SEV[a.sev] - SEV[b.sev])
fs.writeFileSync(file.replace(/journal\.jsonl$/, 'summary.json'), JSON.stringify(out, null, 2))
for (const f of out) console.log(`${f.verdict.padEnd(10)} ${f.sev} [${f.lane}] ${f.title} (${f.at})`)
