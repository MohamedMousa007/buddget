import { beforeEach, describe, expect, it, vi } from 'vitest'

// A tiny admin_credentials row with the filters the route uses, so the single-use / 15-minute window is real logic.
const h = vi.hoisted(() => ({
  row: null as null | { user_id: string; setup_completed_at: string | null; reset_requested_at: string | null; password_hash: string },
  allow: true,
  codeOk: true,
  known: true,
  revoke: vi.fn(),
  revokeTrusted: vi.fn(),
  bioDelete: vi.fn(),
  audit: vi.fn(),
}))

function table(name: string) {
  const filters: ((r: NonNullable<typeof h.row>) => boolean)[] = []
  let patch: Record<string, unknown> | null = null
  const q = {
    select: () => q,
    update: (p: Record<string, unknown>) => { patch = p; return q },
    delete: () => { h.bioDelete(name); return q },
    eq: (c: string, v: unknown) => { filters.push((r) => (r as Record<string, unknown>)[c] === v); return q },
    not: (c: string) => { filters.push((r) => (r as Record<string, unknown>)[c] != null); return q },
    gt: (c: string, v: string) => { filters.push((r) => { const x = (r as Record<string, unknown>)[c]; return typeof x === 'string' && x > v }); return q },
    match: () => (h.row && name === 'admin_credentials' && filters.every((f) => f(h.row!)) ? h.row : null),
    maybeSingle: async () => ({ data: q.match() }),
    then: (res: (v: unknown) => void) => {
      const hit = q.match()
      if (hit && patch) Object.assign(hit, patch)
      res({ data: hit ? [{ user_id: hit.user_id }] : [], error: null })
    },
  }
  return q
}

vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/admin/guard', () => ({
  guardSignIn: async () =>
    h.known
      ? { ok: true, ctx: { user: { id: 'a1', email: 'a@x.com' }, staff: { id: 's1' }, ip: '1.1.1.1', userAgent: null, audit: h.audit, service: { from: table } } }
      : { ok: false, res: new Response('{}', { status: 401 }) },
  readJson: async (req: Request) => req.json(),
  bad: (error: string, status = 400) => new Response(JSON.stringify({ error }), { status }),
  json: (b: unknown) => new Response(JSON.stringify(b)),
}))
vi.mock('@/lib/server/admin/credentials', () => ({ allowAttempt: async () => h.allow }))
vi.mock('@/lib/server/admin/crypto', async (orig) => ({ ...(await orig<typeof import('@/lib/server/admin/crypto')>()), hashPassword: async (p: string) => `hash:${p}` }))
vi.mock('@/lib/server/admin/emailCode', () => ({ verifyEmailCode: async () => h.codeOk }))
vi.mock('@/lib/server/admin/session', () => ({
  createAdminSession: async () => ({ token: 't', expiresAt: new Date(Date.now() + 1000).toISOString(), id: 'x' }),
  sessionCookie: () => 'c=1',
  revokeAllAdminSessions: h.revoke,
}))
vi.mock('@/lib/server/admin/trustedDevice', () => ({ revokeTrustedDevices: h.revokeTrusted }))

import { POST } from './route'

const NEW = 'NewPassword1234'
const post = async (password = NEW) => {
  const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ email: 'a@x.com', code: '123456', password }) }))
  return { status: res.status, body: await res.json() }
}
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

beforeEach(() => {
  h.row = { user_id: 'a1', setup_completed_at: 'then', reset_requested_at: ago(60_000), password_hash: 'old' }
  h.allow = true
  h.codeOk = true
  h.known = true
  h.revoke.mockReset()
  h.bioDelete.mockReset()
  h.audit.mockReset()
})

describe('POST /api/admin/auth/reset/confirm', () => {
  it('sets the new password, clears the lock, ends every other session and unlinks biometrics', async () => {
    h.row = { ...h.row!, ...{ failed_attempts: 3, locked_until: ago(-60_000) } }
    const r = await post()
    expect(r.status).toBe(200)
    expect(r.body.token).toBe('t')
    expect(h.row).toMatchObject({ password_hash: `hash:${NEW}`, reset_requested_at: null, failed_attempts: 0, locked_until: null })
    expect(h.revoke).toHaveBeenCalledWith(expect.anything(), 'a1')
    expect(h.bioDelete).toHaveBeenCalledWith('admin_biometric_devices')
    expect(h.revokeTrusted).toHaveBeenCalledWith(expect.anything(), 'a1')
    expect(h.audit).toHaveBeenCalledWith('auth.password_reset')
  })

  it('is single-use: a second confirm with another valid code is refused', async () => {
    expect((await post()).status).toBe(200)
    const again = await post('OtherPassword987')
    expect(again.status).toBe(401)
    expect(h.row!.password_hash).toBe(`hash:${NEW}`)
  })

  it('expires 15 minutes after the request', async () => {
    h.row!.reset_requested_at = ago(15 * 60 * 1000 + 1000)
    expect((await post()).status).toBe(401)
    expect(h.row!.password_hash).toBe('old')
  })

  it('a wrong code, no request, an unknown address and the per-account limit all answer the same', async () => {
    const answers = []
    h.codeOk = false
    answers.push(await post())
    h.codeOk = true
    h.row!.reset_requested_at = null
    answers.push(await post())
    h.row!.reset_requested_at = ago(1000)
    h.known = false
    answers.push(await post())
    h.known = true
    h.allow = false
    answers.push(await post())
    for (const a of answers) expect(a).toEqual(answers[0])
    expect(answers[0]!.status).toBe(401)
    expect(h.row!.password_hash).toBe('old')
    expect(h.revoke).not.toHaveBeenCalled()
  })

  it('rejects a weak password before touching anything', async () => {
    const r = await post('short')
    expect(r.status).toBe(400)
    expect(h.row!.reset_requested_at).not.toBeNull()
  })
})
