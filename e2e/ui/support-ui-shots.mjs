// Support UI shots (design critique of the feedback / ticket screens): one synthetic user (qa-e2e-supportui-*), tickets in
// every user-visible stage seeded through the app's own API (submit, attachment upload) plus staff replies and status moves
// through the service role (the same table rows and `support_transition` calls the admin desk makes), then every user
// screen captured at 393x852 in EN and AR, light and dark. Signed in through the auth API; @supabase/ssr writes the cookies.
// The user, its tickets and its uploads are deleted in a finally, then the qa-e2e-supportui count is printed (count only).
// Run against the deployed dev build:  BASE=https://dev.buddget.app node e2e/ui/support-ui-shots.mjs
//   env: OUT=docs/qa/prelaunch/support-ui-shots  COMBOS=en-light,ar-dark  QA_ENV_FILE=<path to .env.local>
import fs from 'node:fs'
import crypto from 'node:crypto'
import { chromium } from '@playwright/test'

const env = { ...process.env }
for (const f of ['.env.local', process.env.QA_ENV_FILE].filter(Boolean)) if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(l); if (m && !env[m[1]]) env[m[1]] = m[2] }
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, KEY = env.SUPABASE_SECRET_KEY, PUB = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const BASE = (env.BASE || '').replace(/\/$/, '')
if (!URL_ || !KEY || !PUB || !BASE) throw new Error('BASE, NEXT_PUBLIC_SUPABASE_URL, the publishable key and SUPABASE_SECRET_KEY are required')
const OUT = env.OUT || 'docs/qa/prelaunch/support-ui-shots'
const COMBOS = (env.COMBOS || 'en-light,en-dark,ar-light,ar-dark').split(',')
const PW = 'Qa-Sup-' + crypto.randomBytes(8).toString('hex') + '!x'
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }
async function rest(path, init = {}) {
  const r = await fetch(`${URL_}${path}`, { ...init, headers: { ...H, Prefer: 'return=representation', ...(init.headers ?? {}) } })
  const t = await r.text(); let j = t; try { j = JSON.parse(t) } catch {}
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]} -> ${r.status} ${String(t).slice(0, 300)}`)
  return j
}
const ins = (table, body) => rest(`/rest/v1/${table}`, { method: 'POST', body: JSON.stringify(body) })
const patch = (table, q, body) => rest(`/rest/v1/${table}?${q}`, { method: 'PATCH', body: JSON.stringify(body) })
const rpc = (fn, body) => rest(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(body) })

async function countQa() {
  let n = 0
  for (let page = 1; page < 100; page++) {
    const r = await rest(`/auth/v1/admin/users?page=${page}&per_page=200`)
    const users = r.users ?? []
    n += users.filter((u) => String(u.email ?? '').startsWith('qa-e2e-supportui')).length
    if (users.length < 200) break
  }
  return n
}

// ---- session: the auth API, cookies written by @supabase/ssr itself ----
async function signIn(email) {
  const { createServerClient } = await import('@supabase/ssr')
  const jar = []
  const sb = createServerClient(URL_, PUB, { cookies: { getAll: () => [], setAll: (list) => { for (const c of list) jar.push(c) } } })
  const { data, error } = await sb.auth.signInWithPassword({ email, password: PW })
  if (error) throw new Error('session: ' + error.message)
  if (!jar.length) throw new Error('session: @supabase/ssr wrote no cookies')
  return { token: data.session.access_token, cookies: jar.filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, url: BASE, sameSite: 'Lax', secure: BASE.startsWith('https') })) }
}

// ---- app API as the user ----
async function api(token, path, body) {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`${path} -> ${r.status} ${JSON.stringify(j).slice(0, 200)}`)
  return j
}
async function uploadPng(token, png) {
  const { path, signedUrl } = await api(token, '/api/support/attachments', { mime: 'image/png', size: png.length })
  const r = await fetch(signedUrl, { method: 'PUT', headers: { 'Content-Type': 'image/png', 'x-upsert': 'false', apikey: PUB }, body: png })
  if (!r.ok) throw new Error('upload PUT ' + r.status)
  return { path, mime: 'image/png', size: png.length }
}

const STAFF = 'Mona from buddget'
const TICKETS = [
  { key: 'reply', topic: 'problem', msg: 'My CIB balance shows 2,400 less than the bank app after I moved money to my wallet yesterday.', image: true, staff: 'Thanks for the screenshot. Did the transfer show up twice in Flow, once as an expense and once as a transfer?', to: ['pending'] },
  { key: 'progress', topic: 'question', msg: 'How do I split one grocery receipt across two budget categories?', staff: 'Good question, I am checking how the split works on Android and will come back to you today.', to: ['in_progress'] },
  { key: 'received', topic: 'idea', msg: 'Please add a home screen widget that shows what I can still spend today.' },
  { key: 'arabic', topic: 'problem', msg: 'الرصيد غير صحيح بعد التحويل إلى المحفظة، يظهر أقل بـ 2,400 جنيه من تطبيق البنك.' },
  { key: 'resolved', topic: 'billing', msg: 'I was charged twice for Pro this month, on the 3rd and again on the 4th.', staff: 'You were right, the second charge was a duplicate. We refunded it today; it reaches your card in 3 to 5 days.', to: ['resolved'] },
  { key: 'closed', topic: 'problem', msg: 'Reports crashed when I opened last month on my phone.', staff: 'Fixed in version 1.0.4, update the app and it opens again.', to: ['resolved', 'closed'] },
]

async function seed(uid, token, png) {
  await patch('profiles', `id=eq.${uid}`, { display_name: 'Layla Hassan', name: 'Layla Hassan', base_currency: 'EGP', country: 'EG', city: 'Cairo' })
  await rest('/rest/v1/user_settings?on_conflict=user_id', { method: 'POST', body: JSON.stringify({ user_id: uid, language: 'en', theme: 'light', sms_tracking_enabled: false, timezone: 'Africa/Cairo', month_start_day: 1 }), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } })
  const made = {}
  for (const t of TICKETS) {
    const attachments = t.image ? [await uploadPng(token, png)] : undefined
    const res = await api(token, '/api/support/submit', { topic: t.topic, message: t.msg, context: { platform: 'web', locale: 'en', appVersion: '1.0' }, ...(attachments ? { attachments } : {}) })
    const row = (await rest(`/rest/v1/support_tickets?number=eq.${res.number}&user_id=eq.${uid}&select=id,number,subject`))[0]
    if (t.staff) await ins('support_ticket_messages', { ticket_id: row.id, author_type: 'staff', author_label: STAFF, body: t.staff, internal: false })
    for (const to of t.to ?? []) await rpc('support_transition', { p_ticket: row.id, p_to: to, p_actor_type: 'staff', p_actor_user: null, p_staff: null })
    made[t.key] = row
  }
  return made
}

async function cleanup(uid) {
  // support_tickets.user_id is ON DELETE SET NULL: delete the rows (messages and events cascade) before the user.
  await rest(`/rest/v1/support_tickets?user_id=eq.${uid}`, { method: 'DELETE' }).catch((e) => console.log('ticket cleanup', String(e).slice(0, 120)))
  const objs = await fetch(`${URL_}/storage/v1/object/list/support-attachments`, { method: 'POST', headers: H, body: JSON.stringify({ prefix: `${uid}/`, limit: 100 }) }).then((r) => r.json()).catch(() => [])
  const prefixes = Array.isArray(objs) ? objs.map((o) => `${uid}/${o.name}`) : []
  if (prefixes.length) await fetch(`${URL_}/storage/v1/object/support-attachments`, { method: 'DELETE', headers: H, body: JSON.stringify({ prefixes }) }).catch(() => undefined)
  await rest(`/auth/v1/admin/users/${uid}`, { method: 'DELETE' })
}

// ---- capture ----
const HIDE = 'nextjs-portal,#__next-build-watcher,[data-nextjs-toast]{display:none!important} *{caret-color:transparent!important}'
const T = {
  en: { entry: 'Contact support', inbox: 'Your messages', progressSubj: 'How do I split', replySubj: 'My CIB balance', resolvedSubj: 'I was charged twice', closedSubj: 'Reports crashed', receivedSubj: 'Please add a home', problem: 'Something is wrong', close: 'Close conversation', keep: 'Keep open', back: 'Back', send: 'Send message', discardKeep: 'Keep writing' },
  ar: { entry: 'تواصل مع الدعم', inbox: 'رسائلك', progressSubj: 'How do I split', replySubj: 'My CIB balance', resolvedSubj: 'I was charged twice', closedSubj: 'Reports crashed', receivedSubj: 'Please add a home', problem: 'هناك مشكلة', close: 'أغلق المحادثة', keep: 'اتركها مفتوحة', back: 'رجوع', send: 'أرسل الرسالة', discardKeep: 'تابع الكتابة' },
}

async function newCtx(b, who, loc, theme) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: false, reducedMotion: 'reduce', colorScheme: theme, timezoneId: 'Africa/Cairo', locale: loc === 'ar' ? 'ar-EG' : 'en-US', bypassCSP: true })
  await ctx.route(/\/api\/flags(\?|$)/, async (r) => { let flags = {}; try { flags = (await (await r.fetch()).json()).flags ?? {} } catch {} await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ flags: { ...flags, onboarding_v1: false, onboarding_v2: false } }) }) })
  await ctx.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { if (!document.getElementById('qa-hide')) { const s = document.createElement('style'); s.id = 'qa-hide'; s.textContent = css; document.head.appendChild(s) } }) }, HIDE)
  await ctx.addCookies([{ name: 'bdg-lang', value: loc, url: BASE }, ...(await signIn(who)).cookies])
  return ctx
}

const email = `qa-e2e-supportui-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}@buddget-qa.test`
const u = await rest('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password: PW, email_confirm: true }) })
const uid = u.id
const extra = []
const report = []
try {
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  // A real PNG (the server checks magic bytes): a small rendered card that reads like an app screenshot.
  const pngPage = await b.newPage({ viewport: { width: 360, height: 640 } })
  await pngPage.setContent('<body style="margin:0;font:16px system-ui;background:#f4f7f6"><div style="padding:24px"><div style="background:#fff;border-radius:16px;padding:20px;box-shadow:0 1px 3px #0002"><div style="color:#566b68">CIB · Balance</div><div style="font:700 34px ui-monospace;margin-top:8px">EGP 27,600.00</div><div style="color:#be343a;margin-top:12px">2,400 less than the bank app</div></div></div></body>')
  const png = await pngPage.screenshot()
  await pngPage.close()

  const first = await signIn(email)
  const made = await seed(uid, first.token, png)
  console.log('seeded tickets', Object.keys(made).length)

  let shotsDone = 0
  for (const combo of env.EMPTY_ONLY ? [] : COMBOS) {
    const [loc, theme] = combo.split('-')
    const t = T[loc]
    await patch('user_settings', `user_id=eq.${uid}`, { language: loc, theme })
    const ctx = await newCtx(b, email, loc, theme)
    const p = await ctx.newPage(); p.setDefaultTimeout(30000)
    const shot = async (name) => {
      await p.evaluate(() => document.activeElement?.blur?.()).catch(() => undefined)
      await p.waitForTimeout(600)
      const file = `${OUT}/${combo}/${name}.png`
      fs.mkdirSync(`${OUT}/${combo}`, { recursive: true })
      await p.screenshot({ path: file, animations: 'disabled' })
      report.push(file); shotsDone++
    }
    const setPrefs = () => p.evaluate(([lang, th]) => { const k = 'buddget-storage'; const j = JSON.parse(localStorage.getItem(k) || '{"state":{}}'); j.state = j.state || {}; j.state.settings = { ...(j.state.settings || {}), theme: th, language: lang }; localStorage.setItem(k, JSON.stringify(j)); document.cookie = 'bdg-lang=' + lang + '; path=/' }, [loc, theme])
    const openHelp = async () => {
      await p.goto(`${BASE}/settings/help`, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await p.waitForFunction((l) => document.documentElement.lang?.startsWith(l), loc, { timeout: 30000 })
      await p.getByText(t.entry, { exact: true }).first().waitFor({ timeout: 60000 })
      await p.evaluate(() => document.fonts.ready)
      await p.waitForTimeout(1500)
    }
    const sheet = () => p.locator('[role="dialog"]').last()
    const openInbox = async () => {
      await p.getByText(t.inbox, { exact: true }).first().click()
      // Seeded data must be on screen before anything is captured.
      await sheet().getByText(t.replySubj).first().waitFor({ timeout: 30000 }).catch(() => { throw new Error('seeded tickets not visible: stopping before capture') })
      await p.waitForTimeout(800)
    }
    const backToList = async () => { await sheet().getByRole('button', { name: t.back }).first().click(); await sheet().getByText(t.replySubj).first().waitFor(); await p.waitForTimeout(500) }
    const openThread = async (subj) => { await sheet().getByText(subj).first().click(); await p.waitForTimeout(2500) }

    await p.goto(`${BASE}/settings/help`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('buddget-storage') || 'null')?.state?.profile?.id } catch { return false } }, null, { timeout: 90000 })
    await setPrefs()
    await openHelp()
    await shot('01-help-entry')

    // Your messages, grouped.
    await openInbox()
    await shot('02-list-grouped')
    await sheet().locator('.overflow-y-auto').first().evaluate((el) => { el.scrollTop = el.scrollHeight })
    await p.waitForTimeout(500)
    await shot('03-list-grouped-bottom')

    // Threads.
    await openThread(t.replySubj); await shot('04-thread-needs-reply'); await backToList()
    await openThread(t.progressSubj); await shot('05-thread-in-progress')
    await sheet().getByRole('button', { name: t.close }).first().click(); await p.waitForTimeout(900); await shot('06-close-confirm')
    await p.getByRole('button', { name: t.keep }).first().click(); await p.waitForTimeout(600)
    // Draft in the reply bar, then Back: the discard prompt.
    await sheet().locator('textarea').last().fill('One more detail: it happens on the web too.')
    await shot('07-thread-composer-draft')
    await sheet().getByRole('button', { name: t.back }).first().click(); await p.waitForTimeout(900); await shot('08-discard-confirm')
    await p.getByRole('button', { name: t.discardKeep }).first().click(); await p.waitForTimeout(500)
    await sheet().locator('textarea').last().fill(''); await backToList()
    await openThread(t.receivedSubj); await shot('09-thread-received'); await backToList()
    await openThread(t.resolvedSubj); await shot('10-thread-resolved-did-it-solve'); await backToList()
    await openThread(t.closedSubj); await shot('11-thread-closed'); await backToList()
    await openThread('الرصيد غير صحيح'); await shot('12-thread-arabic-text'); await backToList()

    // New message: empty, then topic + message + attachments with one failed upload.
    await sheet().getByRole('button', { name: loc === 'ar' ? 'رسالة جديدة' : 'New message' }).first().click(); await p.waitForTimeout(900)
    await shot('13-new-empty')
    await sheet().getByText(t.problem, { exact: true }).click()
    await sheet().locator('textarea').first().fill(loc === 'ar' ? 'الإشعار يصل مرتين لكل عملية شراء.' : 'Every card purchase sends me two notifications.')
    const input = sheet().locator('input[type=file]')
    await input.setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png }, { name: 'b.png', mimeType: 'image/png', buffer: png }])
    await p.waitForFunction(() => !document.querySelector('[role="dialog"] [role="progressbar"]'), null, { timeout: 30000 }).catch(() => undefined)
    await p.route(/\/storage\/v1\/object\/upload\/sign\//, (r) => r.abort())
    await input.setInputFiles([{ name: 'c.png', mimeType: 'image/png', buffer: png }])
    await p.waitForTimeout(2500)
    await p.unroute(/\/storage\/v1\/object\/upload\/sign\//)
    await shot('14-new-filled-attachments-error')
    await sheet().locator('.overflow-y-auto').first().evaluate((el) => { el.scrollTop = el.scrollHeight })
    await shot('15-new-filled-bottom')

    // Offline: the list fails to load.
    await sheet().getByRole('button', { name: t.back }).first().click(); await p.waitForTimeout(700)
    const discard = p.getByRole('button', { name: loc === 'ar' ? 'تجاهل' : 'Discard', exact: true })
    if (await discard.isVisible().catch(() => false)) { await discard.click(); await p.waitForTimeout(600) }
    await sheet().getByText(t.replySubj).first().waitFor()
    await shot('16-list-after-discard')
    await ctx.setOffline(true)
    await p.keyboard.press('Escape'); await p.waitForTimeout(800)
    await p.getByText(t.inbox, { exact: true }).first().click(); await p.waitForTimeout(3000)
    await shot('17-list-offline')
    await ctx.setOffline(false)
    await ctx.close()
  }

  // Empty list + a real send: a second user with no tickets, EN light and AR dark (the submit rate limit is 10 an hour).
  for (const combo of ['en-light', 'ar-dark'].filter((c) => COMBOS.includes(c))) {
    const [loc, theme] = combo.split('-')
    // A fresh empty user per combo: the send below gives the user a conversation.
    const email2 = email.replace('qa-e2e-supportui-', `qa-e2e-supportui-empty-${combo}-`)
    const uid2 = (await rest('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email: email2, password: PW, email_confirm: true }) })).id
    extra.push(uid2)
    await patch('profiles', `id=eq.${uid2}`, { display_name: 'Omar Nabil', name: 'Omar Nabil', base_currency: 'EGP', country: 'EG', city: 'Cairo' })
    const t = T[loc]
    await rest('/rest/v1/user_settings?on_conflict=user_id', { method: 'POST', body: JSON.stringify({ user_id: uid2, language: loc, theme, sms_tracking_enabled: false, timezone: 'Africa/Cairo', month_start_day: 1 }), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } })
    const ctx = await newCtx(b, email2, loc, theme)
    const p = await ctx.newPage(); p.setDefaultTimeout(30000)
    const shot = async (name) => { await p.waitForTimeout(400); fs.mkdirSync(`${OUT}/${combo}`, { recursive: true }); await p.screenshot({ path: `${OUT}/${combo}/${name}.png`, animations: 'disabled' }); report.push(name) }
    await p.goto(`${BASE}/settings/help`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('buddget-storage') || 'null')?.state?.profile?.id } catch { return false } }, null, { timeout: 90000 })
    await p.evaluate(([lang, th]) => { const k = 'buddget-storage'; const j = JSON.parse(localStorage.getItem(k) || '{"state":{}}'); j.state.settings = { ...(j.state.settings || {}), theme: th, language: lang }; localStorage.setItem(k, JSON.stringify(j)) }, [loc, theme])
    await p.goto(`${BASE}/settings/help`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await p.getByText(t.entry, { exact: true }).first().waitFor({ timeout: 60000 })
    await p.waitForTimeout(1500)
    await p.getByText(t.inbox, { exact: true }).first().click()
    const dlg = p.locator('[role="dialog"]').last()
    await dlg.getByText(loc === 'ar' ? 'لا توجد رسائل بعد' : 'No messages yet').waitFor({ timeout: 30000 })
    await shot('20-list-empty')
    await dlg.getByRole('button', { name: loc === 'ar' ? 'رسالة جديدة' : 'New message' }).first().click(); await p.waitForTimeout(800)
    await dlg.getByText(t.problem, { exact: true }).click()
    await dlg.locator('textarea').first().fill(loc === 'ar' ? 'الإشعار يصل مرتين لكل عملية شراء بالبطاقة.' : 'Every card purchase sends me two notifications.')
    await shot('21-new-ready-to-send')
    // Hold the submit for a moment so the sending state can be seen, then let it through.
    await p.route(/\/api\/support\/submit/, async (r) => { await new Promise((res) => setTimeout(res, 2500)); await r.continue() })
    await dlg.getByRole('button', { name: t.send }).click()
    await p.waitForTimeout(700)
    await shot('22-sending')
    await p.waitForTimeout(2600)
    await shot('23-sent-confirmation')
    await p.waitForTimeout(3500)
    await shot('24-sent-thread-settled')
    await ctx.close()
  }
  await b.close()
  console.log('shots', shotsDone)
} finally {
  for (const id of extra) await cleanup(id).catch((e) => console.log('cleanup failed', String(e).slice(0, 200)))
  await cleanup(uid).catch((e) => console.log('cleanup failed', String(e).slice(0, 200)))
  console.log('qa-e2e-supportui users left:', await countQa())
}
console.log(report.length, 'files')
