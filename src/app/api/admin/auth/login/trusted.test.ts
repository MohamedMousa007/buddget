import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trustedDeviceTable } from '@/lib/server/admin/__tests__/harness/trustedDeviceTable'

const h = vi.hoisted(() => ({
  userId: 'a1',
  table: null as unknown as ReturnType<typeof import('@/lib/server/admin/__tests__/harness/trustedDeviceTable').trustedDeviceTable>,
  passwordOk: true,
  codeOk: true,
  verifyCode: vi.fn(),
  sendCode: vi.fn(),
  recordFailure: vi.fn(),
  session: vi.fn(),
  audit: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/admin/guard', () => ({
  SIGN_IN_ERROR: 'same',
  guardSignIn: async () => ({
    ok: true,
    ctx: {
      user: { id: h.userId, email: 'a@x.com' }, staff: { id: 's1' }, ip: '1.1.1.1', userAgent: 'UA', audit: h.audit,
      service: { from: (name: string) => (name === 'admin_trusted_devices' ? (h.table.service as { from: (n: string) => unknown }).from(name) : { update: () => ({ eq: async () => ({}) }) }) },
    },
  }),
  guardAdmin: async () => ({ ok: false, res: new Response('{}', { status: 401 }) }),
  readJson: async (req: Request) => req.json(),
  bad: (error: string, status = 400) => new Response(JSON.stringify({ error }), { status }),
  json: (b: unknown, init?: number | ResponseInit) => new Response(JSON.stringify(b), typeof init === 'number' ? { status: init } : init),
}))
vi.mock('@/lib/server/admin/credentials', () => ({
  allowAttempt: async () => true,
  loadCredentials: async () => ({ user_id: h.userId, password_hash: 'x', setup_completed_at: 'now', failed_attempts: 0, locked_until: null }),
  isLocked: () => false,
  recordFailure: h.recordFailure,
  clearFailures: vi.fn(),
}))
vi.mock('@/lib/server/admin/crypto', async (orig) => ({ ...(await orig<typeof import('@/lib/server/admin/crypto')>()), hashPassword: async () => 'h', verifyPassword: async () => h.passwordOk }))
vi.mock('@/lib/server/admin/emailCode', () => ({ verifyEmailCode: h.verifyCode, sendEmailCode: h.sendCode }))
vi.mock('@/lib/server/admin/session', () => ({ createAdminSession: h.session, sessionCookie: () => 'bdg_admin=s; Path=/' }))

import { POST as login } from './route'
import { POST as code } from '../code/route'
import { TRUSTED_DEVICE_COOKIE } from '@/lib/server/admin/trustedDevice'

const CSRF = { 'x-requested-with': 'buddget-admin' }
const req = (body: Record<string, unknown>, cookie?: string) =>
  new Request('https://x', { method: 'POST', headers: { ...CSRF, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
const signIn = (extra: Record<string, unknown> = {}, cookie?: string) => login(req({ email: 'a@x.com', password: 'pw', code: '123456', ...extra }, cookie))
const trustCookieOf = (res: Response) => res.headers.getSetCookie().find((c) => c.startsWith(`${TRUSTED_DEVICE_COOKIE}=`))
const cookieHeader = (setCookie: string) => setCookie.split(';')[0]!

async function rememberedCookie(): Promise<string> {
  const res = await signIn({ remember: true })
  return cookieHeader(trustCookieOf(res)!)
}

beforeEach(() => {
  h.userId = 'a1'
  h.table = trustedDeviceTable()
  h.passwordOk = true
  h.verifyCode.mockReset().mockImplementation(async () => h.codeOk)
  h.codeOk = true
  h.sendCode.mockReset().mockResolvedValue({ ok: true })
  h.recordFailure.mockReset().mockResolvedValue({ locked: false })
  h.session.mockReset().mockResolvedValue({ token: 's', expiresAt: new Date(Date.now() + 1000).toISOString(), id: 'x' })
  h.audit.mockReset()
})

describe('remember this device: issuing', () => {
  it('issues a trust cookie only when ticked and the emailed code was verified, alongside the session cookie', async () => {
    const res = await signIn({ remember: true })
    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie()).toHaveLength(2)
    expect(trustCookieOf(res)).toContain('HttpOnly')
    expect(h.table.rows).toHaveLength(1)
    expect(h.table.rows[0]!.user_id).toBe('a1')
  })

  it('issues nothing when unticked, or when the sign-in fails', async () => {
    expect(trustCookieOf(await signIn())).toBeUndefined()
    expect(trustCookieOf(await signIn({ remember: 'yes' }))).toBeUndefined()
    h.codeOk = false
    expect((await signIn({ remember: true })).status).toBe(401)
    expect(h.table.rows).toHaveLength(0)
  })
})

describe('remember this device: skipping the code', () => {
  it('same admin, right password, unexpired cookie: signs in without a code, touches the row, mints no new trust', async () => {
    const cookie = await rememberedCookie()
    h.verifyCode.mockClear()
    const res = await signIn({ code: '', remember: true }, cookie)
    expect(res.status).toBe(200)
    expect(h.verifyCode).not.toHaveBeenCalled()
    expect(trustCookieOf(res)).toBeUndefined()
    expect(h.table.rows).toHaveLength(1)
    expect(h.table.rows[0]!.last_used_at).not.toBeNull()
    expect(h.audit).toHaveBeenLastCalledWith('auth.login', { metadata: { via: 'trusted_device' } })
  })

  it('the code step mails nothing for a trusted device and still mails for anyone else', async () => {
    const cookie = await rememberedCookie()
    const trusted = await code(req({ email: 'a@x.com', password: 'pw' }, cookie))
    expect(await trusted.json()).toEqual({ ok: true, codeRequired: false })
    expect(h.sendCode).not.toHaveBeenCalled()
    await code(req({ email: 'a@x.com', password: 'pw' }))
    expect(h.sendCode).toHaveBeenCalledTimes(1)
  })

  it('never waives the password: a trusted cookie with a wrong password is a counted failure', async () => {
    const cookie = await rememberedCookie()
    h.passwordOk = false
    h.session.mockClear()
    const res = await signIn({ code: '' }, cookie)
    expect(res.status).toBe(401)
    expect(h.recordFailure).toHaveBeenCalledTimes(1)
    expect(h.session).not.toHaveBeenCalled()
    expect(h.table.rows[0]!.last_used_at).toBeNull()
    const step = await code(req({ email: 'a@x.com', password: 'bad' }, cookie))
    expect(step.status).toBe(401)
  })

  it('another admin’s cookie, an expired one and a tampered one all still need the code', async () => {
    const cookie = await rememberedCookie()
    h.codeOk = false
    h.userId = 'a2'
    expect((await signIn({ code: '' }, cookie)).status).toBe(401)
    expect(await (await code(req({ email: 'a@x.com', password: 'pw' }, cookie))).json()).toEqual({ ok: true })

    h.userId = 'a1'
    const [name, value] = cookie.split('=') as [string, string]
    const tampered = `${name}=${value.slice(0, -1)}${value.endsWith('A') ? 'B' : 'A'}`
    expect((await signIn({ code: '' }, tampered)).status).toBe(401)

    h.table.rows[0]!.expires_at = new Date(Date.now() - 1000).toISOString()
    expect((await signIn({ code: '' }, cookie)).status).toBe(401)
    expect(h.table.rows).toHaveLength(0)
  })
})
