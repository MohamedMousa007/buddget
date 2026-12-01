// S3 (2026-12-01): runs the legacy e2e/api scripts and the s3-api-probe copy against QA_BASE with qa-e2e users
// made by createConfirmedUser (no email), instead of the fixed qa-api-*/qa-sec-* accounts. Users are deleted in finally.
// Usage: QA_BASE=https://dev.buddget.app npx tsx e2e/journeys/specs/round4/s3-api-run.ts one <auth-matrix|input-matrix|nan-probe|money-rpc>...
//        npx tsx e2e/journeys/specs/round4/s3-api-run.ts probe <net|ttl>          (one user)
//        npx tsx e2e/journeys/specs/round4/s3-api-run.ts two <cross-user|probe-rls>... (two users, B seeded)
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { PASSWORD, createConfirmedUser, deleteUser, qaEmail, insertRows } from '../../lib/admin'
import { env } from '../../lib/env'

const [mode, ...jobs] = process.argv.slice(2)
const pwFile = join(mkdtempSync(join(tmpdir(), 's3-')), 'qa_pw_s3.txt')
writeFileSync(pwFile, PASSWORD)
process.env.QA_PW_FILE = pwFile
const made: string[] = []
const mk = async (tag: string) => { const e = qaEmail(tag); const id = await createConfirmedUser(e); made.push(e); return { email: e, id } }
const uuid = () => crypto.randomUUID()

;(async () => {
  try {
    const A = await mk('s3a')
    const B = mode === 'two' ? await mk('s3b') : { email: 'qa-e2e-none@buddget-qa.test', id: uuid() }
    const rowIds: Record<string, string> = {}
    if (mode === 'two') {
      // B rows for cross-user.mjs (fixed ids it hard-codes) and for probe-rls (fresh ids passed by env).
      await insertRows('notifications', B.id, [{ id: 'bbbb0606-0000-4000-8000-0000000000a1', type: 'info', title: 'qa', message: 'qa' }])
      await insertRows('user_devices', B.id, [{ device_id: 'bbbb0606-0000-4000-8000-0000000000d1', platform: 'android', name: 'QA B phone' }])
      for (const k of ['1', '2', '3', '4']) rowIds[k] = uuid()
      await insertRows('payment_methods', B.id, [{ id: rowIds['1'], name: 'QA sec B bank', type: 'bank_account', currency: 'EGP' }])
      await insertRows('debts', B.id, [{ id: rowIds['2'], name: 'QA sec B loan', amount: 100, currency: 'EGP', direction: 'i_owe' }])
      await insertRows('savings_accounts', B.id, [{ id: rowIds['3'], name: 'QA sec B pocket', currency: 'EGP', opening_balance: 50 }])
      await insertRows('expenses', B.id, [{ id: rowIds['4'], amount: 10, currency: 'EGP', category: 'Food', description: 'qa sec b', expense_date: '2026-11-18' }])
      console.log('seeded B rows')
    }
    // lib.mjs USERS are hard-coded; a preload rewrites them in each child process.
    const pre = join(pwFile, '..', 'pre.mjs')
    writeFileSync(pre, `import { USERS } from '${resolve('e2e/api/lib.mjs')}'\nUSERS.A.id='${A.id}';USERS.A.email='${A.email}';USERS.B.id='${B.id}';USERS.B.email='${B.email}'\n`)
    const childEnv = { ...process.env, QA_PW_FILE: pwFile, SB_URL: env('NEXT_PUBLIC_SUPABASE_URL'), SB_KEY: env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
      S3_A_EMAIL: A.email, S3_A_ID: A.id, S3_B_EMAIL: B.email, S3_B_ID: B.id, ...Object.fromEntries(Object.entries(rowIds).map(([k, v]) => [`S3_BROW_${k}`, v])) }
    for (const j of jobs) {
      console.log(`\n=== ${j} ===`)
      const args = j.startsWith('probe-') || mode === 'probe'
        ? ['e2e/journeys/specs/round4/s3-api-probe.mjs', j.replace('probe-', '')]
        : ['--import', pre, j.includes('/') ? j : `e2e/api/${j}.mjs`]
      const r = spawnSync('node', args, { env: childEnv, stdio: 'inherit', timeout: 240_000 })
      console.log(`=== ${j} exit ${r.status} ===`)
    }
    if (mode === 'two') {
      // Server-side checks (service role, B only): did any A call change B's rows? And what does balance_view give A for B's account?
      const { rows } = await import('../../lib/admin')
      const n = (await rows('notifications', B.id, 'id=eq.bbbb0606-0000-4000-8000-0000000000a1&select=is_read'))[0]
      const d = await rows('user_devices', B.id, 'select=name,revoked_at,is_main')
      console.log('B notif is_read', n?.is_read, '| B devices', JSON.stringify(d))
      const aDev = await rows('user_devices', A.id, 'select=name,device_id')
      console.log('A device rows', aDev.length, 'A has B device_id', aDev.some((x: any) => x.device_id === 'bbbb0606-0000-4000-8000-0000000000d1'))
      const tok = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), 'Content-Type': 'application/json' }, body: JSON.stringify({ email: A.email, password: PASSWORD }) }).then((x) => x.json())
      const bv = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/rpc/balance_view`, { method: 'POST', headers: { apikey: env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_payment_method: rowIds['1'] }) })
      const bj: any = await bv.json().catch(() => null)
      console.log('A balance_view(B pm)', bv.status, 'keys', bj && typeof bj === 'object' ? Object.keys(bj).join(',') : typeof bj, 'status', bj?.status)
    }
  } finally {
    for (const e of made) await deleteUser(e).catch((x) => console.log('delete failed', String(x).slice(0, 80)))
    console.log(`deleted ${made.length}`)
  }
})()
