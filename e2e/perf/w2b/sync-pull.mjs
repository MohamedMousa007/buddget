// Wave 2B: sync pull size and time for the perf users (e2e/perf/out/users.json), signed in through the auth API.
// Times sync_pull_v2 (full and delta) and sync_changed_since 3 times each with curl; prints JSON. Usage: node e2e/perf/w2b/sync-pull.mjs <password>
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL, PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const users = JSON.parse(readFileSync(new URL('../out/users.json', import.meta.url)))
const pw = process.argv[2]
const out = {}
for (const who of ['small', 'large']) {
  const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: users[who].email, password: pw }) })
  const tok = (await r.json()).access_token
  if (!tok) throw new Error('sign-in failed for ' + who)
  const call = (fn, body, withRaw) => {
    const s = execFileSync('curl', ['-s', '-o', '/dev/null', '--compressed', '-w', '%{http_code} %{size_download} %{time_starttransfer} %{time_total}', '-X', 'POST', `${SB}/rest/v1/rpc/${fn}`,
      '-H', `apikey: ${PUB}`, '-H', `Authorization: Bearer ${tok}`, '-H', 'Content-Type: application/json', '--data', JSON.stringify(body)]).toString().split(' ')
    const raw = !withRaw ? null : execFileSync('curl', ['-s', '-X', 'POST', `${SB}/rest/v1/rpc/${fn}`, '-H', `apikey: ${PUB}`, '-H', `Authorization: Bearer ${tok}`, '-H', 'Content-Type: application/json', '--data', JSON.stringify(body)], { maxBuffer: 1 << 28 })
    return { status: +s[0], wireBytes: +s[1], ttfbMs: Math.round(+s[2] * 1000), totalMs: Math.round(+s[3] * 1000), rawBytes: raw ? raw.length : undefined }
  }
  const since = new Date(Date.now() - 60_000).toISOString()
  const res = { full: [], delta: [], probe: [] }
  for (let i = 0; i < 3; i++) {
    res.full.push(call('sync_pull_v2', {}, i === 0))
    res.delta.push(call('sync_pull_v2', { p_since: since }, i === 0))
    res.probe.push(call('sync_changed_since', { p_since: since }))
  }
  out[who] = res
}
console.log(JSON.stringify(out, null, 1))
