import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ email: 'a@x.com', cred: null as Record<string, unknown> | null, recordFailure: vi.fn(), verify: vi.fn(), audit: vi.fn(), session: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/admin/guard', () => ({
  SIGN_IN_ERROR: 'same',
  guardSignIn: async () => ({ ok: true, ctx: { user: { id: 'a1', email: h.email }, staff: { id: 's1' }, service: { from: () => ({ update: () => ({ eq: async () => ({}) }) }) }, audit: h.audit } }),
  readJson: async (req: Request) => req.json(),
  bad: (error: string, status = 400) => new Response(JSON.stringify({ error }), { status }),
  json: (b: unknown) => new Response(JSON.stringify(b)),
}))
vi.mock('@/lib/server/admin/credentials', () => ({
  allowAttempt: async () => true,
  loadCredentials: async () => h.cred,
  isLocked: (c: { locked_until: string | null }) => !!c.locked_until && new Date(c.locked_until).getTime() > Date.now(),
  recordFailure: h.recordFailure,
  clearFailures: vi.fn(),
}))
vi.mock('@/lib/server/admin/crypto', () => ({ hashPassword: async () => 'h', verifyPassword: h.verify }))
vi.mock('@/lib/server/admin/emailCode', () => ({ verifyEmailCode: async () => false }))
vi.mock('@/lib/server/admin/session', () => ({ createAdminSession: h.session, sessionCookie: () => 'c=1' }))
vi.mock('@/lib/server/admin/trustedDevice', () => ({ findTrustedDevice: async () => null, readTrustedDeviceToken: () => null, rememberDevice: vi.fn(), touchTrustedDevice: vi.fn() }))

import { POST } from './route'
import { OWNER_EMAIL } from '@/lib/admin/permissions'
import { OWNER_PASSWORD_ONLY_UNTIL } from '@/lib/server/admin/passwordOnly'

const post = () => POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ email: 'a@x.com', password: 'pw', code: '123456' }) }))

beforeEach(() => {
  h.cred = { user_id: 'a1', password_hash: 'x', setup_completed_at: 'now', failed_attempts: 0, locked_until: null }
  h.recordFailure.mockReset().mockResolvedValue({ locked: false })
  h.verify.mockReset().mockResolvedValue(false)
  h.audit.mockReset()
  h.email = 'a@x.com'
  h.session.mockReset().mockResolvedValue({ token: 't', expiresAt: new Date(Date.now() + 1000).toISOString(), id: 'x' })
  vi.useRealTimers()
})

describe('POST /api/admin/auth/login uniform replies (F-07)', () => {
  it('a locked account gets the same 401 as a wrong password', async () => {
    h.cred!.locked_until = new Date(Date.now() + 60_000).toISOString()
    const locked = await post()
    h.cred!.locked_until = null
    const wrong = await post()
    expect(locked.status).toBe(401)
    expect(await locked.json()).toEqual(await wrong.json())
  })

  it('the lockout still trips and is audited, but the reply does not say so', async () => {
    h.recordFailure.mockResolvedValue({ locked: true })
    const res = await post()
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'same' })
    expect(h.recordFailure).toHaveBeenCalledTimes(1)
    expect(h.audit).toHaveBeenCalledWith('auth.login_failed', { metadata: { locked: true } })
  })
})

describe('temporary owner password-only window', () => {
  const at = (ms: number) => vi.useFakeTimers({ now: ms, toFake: ['Date'] })

  it('lets the owner in with the right password and no code, on a 4-hour session, audited as password_only', async () => {
    at(OWNER_PASSWORD_ONLY_UNTIL - 60_000)
    h.email = OWNER_EMAIL
    h.verify.mockResolvedValue(true)
    const res = await post()
    expect(res.status).toBe(200)
    expect(h.session).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ lifetimeMs: 4 * 60 * 60 * 1000 }))
    expect(h.audit).toHaveBeenCalledWith('auth.login', { metadata: { via: 'password_only' } })
  })

  it('still needs the right password, and never applies to other staff or after it lapses', async () => {
    at(OWNER_PASSWORD_ONLY_UNTIL - 60_000)
    h.email = OWNER_EMAIL
    expect((await post()).status).toBe(401)
    h.verify.mockResolvedValue(true)
    h.email = 'a@x.com'
    expect((await post()).status).toBe(401)
    at(OWNER_PASSWORD_ONLY_UNTIL)
    h.email = OWNER_EMAIL
    expect((await post()).status).toBe(401)
  })
})
