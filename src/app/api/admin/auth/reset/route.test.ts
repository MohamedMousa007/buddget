import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  known: true,
  cred: null as Record<string, unknown> | null,
  allow: true,
  sent: { ok: true } as { ok: boolean },
  later: [] as (() => Promise<unknown>)[],
  updates: [] as Record<string, unknown>[],
  send: vi.fn(),
  audit: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('next/server', () => ({ after: (fn: () => Promise<unknown>) => { h.later.push(fn) } }))
vi.mock('@/lib/server/admin/guard', () => ({
  guardSignIn: async () =>
    h.known
      ? { ok: true, ctx: { user: { id: 'a1', email: 'a@x.com' }, audit: h.audit, service: { from: () => ({ update: (row: Record<string, unknown>) => { h.updates.push(row); return { eq: async () => ({ error: null }) } } }) } } }
      : { ok: false, res: new Response(JSON.stringify({ error: 'same' }), { status: 401 }) },
  readJson: async (req: Request) => req.json(),
  bad: (error: string, status = 400) => new Response(JSON.stringify({ error }), { status }),
  json: (b: unknown) => new Response(JSON.stringify(b)),
}))
vi.mock('@/lib/server/admin/credentials', () => ({ allowAttempt: async () => h.allow, loadCredentials: async () => h.cred }))
vi.mock('@/lib/server/admin/emailCode', () => ({ sendEmailCode: h.send }))

import { POST } from './route'

const post = async () => {
  const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ email: 'a@x.com' }) }))
  const body = await res.json()
  for (const fn of h.later.splice(0)) await fn()
  return { status: res.status, body }
}

beforeEach(() => {
  h.known = true
  h.cred = { user_id: 'a1', setup_completed_at: 'then' }
  h.allow = true
  h.later = []
  h.updates = []
  h.send.mockReset().mockResolvedValue({ ok: true })
  h.audit.mockReset()
})

describe('POST /api/admin/auth/reset', () => {
  it('a set-up staff member gets a 15-minute reset stamp and a code, after the reply', async () => {
    const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ email: 'a@x.com' }) }))
    expect(h.send).not.toHaveBeenCalled()
    expect(await res.json()).toEqual({ ok: true })
    for (const fn of h.later.splice(0)) await fn()
    expect(h.updates).toHaveLength(1)
    expect(typeof h.updates[0]!.reset_requested_at).toBe('string')
    expect(h.send).toHaveBeenCalledWith(expect.anything(), 'a@x.com', 'a1')
    expect(h.audit).toHaveBeenCalledWith('auth.reset_requested')
  })

  it('unknown, not-set-up and rate-limited accounts get the identical reply and no email', async () => {
    const ok = await post()
    h.send.mockClear()
    h.known = false
    const unknown = await post()
    h.known = true
    h.cred = { user_id: 'a1', setup_completed_at: null }
    const notSetUp = await post()
    h.cred = { user_id: 'a1', setup_completed_at: 'then' }
    h.allow = false
    const limited = await post()
    for (const r of [unknown, notSetUp, limited]) expect(r).toEqual(ok)
    expect(h.send).not.toHaveBeenCalled()
  })
})
