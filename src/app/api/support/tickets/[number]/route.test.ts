import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  uid: vi.fn(),
  limited: vi.fn(),
  ticket: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  messages: vi.fn(),
  eqs: [] as Array<[string, unknown]>,
  orders: [] as unknown[],
  rpc: vi.fn(),
  events: vi.fn(),
  verify: vi.fn(),
  adminEvent: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/auth/resolveApiUser', () => ({ resolveApiUserId: h.uid }))
vi.mock('@/lib/server/rateLimit', () => ({ isRateLimited: h.limited }))
vi.mock('@/lib/server/adminEvents', () => ({ emitAdminEvent: h.adminEvent }))
vi.mock('@/lib/server/supportAttachments', async (orig) => ({ ...(await orig<typeof import('@/lib/server/supportAttachments')>()), verifyAttachments: h.verify }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({
    rpc: h.rpc,
    storage: { from: () => ({ createSignedUrls: async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: `https://signed/${p}` })) }) }) },
    from: (t: string) => {
      if (t === 'support_tickets') {
        const q = {
          select: () => q,
          eq: (col: string, v: unknown) => { h.eqs.push([col, v]); return q },
          maybeSingle: h.ticket,
          update: (v: unknown) => { const u = { eq: () => u, then: (r: (x: unknown) => void) => r(h.update(v)) }; return u },
        }
        return q
      }
      if (t === 'support_ticket_events') {
        const e = { select: () => e, eq: () => e, in: (_c: string, kinds: string[]) => { h.eqs.push(['event_kinds', kinds]); return e }, order: () => e, limit: () => h.events() }
        return e
      }
      const m = { select: () => m, eq: () => m, order: (...a: unknown[]) => { h.orders.push(a); return m }, limit: () => h.messages(), insert: (v: unknown) => ({ select: () => ({ single: () => h.insert(v) }) }) }
      return m
    },
  }),
}))

import { GET, POST } from './route'

const UID = '11111111-1111-4111-8111-111111111111'
const params = { params: Promise.resolve({ number: '5' }) }
const post = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }), params)
const get = () => GET(new Request('http://x'), params)
const T0 = '2026-11-24T10:00:00.000Z'
const T1 = '2026-11-24T11:00:00.000Z'

describe('/api/support/tickets/[number]', () => {
  beforeEach(() => {
    for (const m of [h.uid, h.limited, h.ticket, h.insert, h.update, h.messages, h.rpc, h.events, h.verify, h.adminEvent]) m.mockReset()
    h.rpc.mockResolvedValue({ data: [], error: null })
    h.events.mockResolvedValue({ data: [{ kind: 'created', to_value: 'open', created_at: T0 }, { kind: 'status', to_value: 'resolved', created_at: T1 }] })
    h.verify.mockImplementation(async (_s: unknown, list: unknown[]) => list)
    h.eqs.length = 0
    h.orders.length = 0
    h.uid.mockResolvedValue(UID)
    h.limited.mockResolvedValue(false)
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'resolved', last_message_at: T1, last_message_from: 'staff', user_last_read_at: T0, csat_rating: null } })
    h.insert.mockResolvedValue({ data: { id: 'm1', created_at: T1 }, error: null })
    h.update.mockReturnValue({ error: null })
    h.messages.mockResolvedValue({ data: [{ id: 'm0', author_type: 'staff', author_label: 'Sara Hassan', body: 'hi', created_at: T1, attachments: [] }] })
  })

  it('only loads a ticket owned by the caller', async () => {
    await get()
    expect(h.eqs).toContainEqual(['user_id', UID])
  })

  it('answers 404 for someone else’s ticket number', async () => {
    h.ticket.mockResolvedValue({ data: null })
    expect((await get()).status).toBe(404)
    expect((await post({ message: 'hi' })).status).toBe(404)
    expect(h.insert).not.toHaveBeenCalled()
  })

  it('marks the thread read up to the newest message and shows staff by first name only', async () => {
    const res = await get()
    const body = await res.json()
    expect(h.update).toHaveBeenCalledWith({ user_last_read_at: T1 })
    expect(body.messages[0]).toMatchObject({ author_label: 'buddget support', author_name: 'Sara' })
    expect(body.ticket).toMatchObject({ display_status: 'resolved', can_rate: true, can_reply: true })
  })

  it('does not write a read mark when nothing is new', async () => {
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'pending', last_message_at: T1, last_message_from: 'staff', user_last_read_at: T1, csat_rating: null } })
    await get()
    expect(h.update).not.toHaveBeenCalled()
  })

  it('never shows a staff email as a name', async () => {
    h.messages.mockResolvedValue({ data: [{ id: 'm0', author_type: 'staff', author_label: 'ops@buddget.app', body: 'hi', created_at: T1, attachments: [] }] })
    const body = await (await get()).json()
    expect(body.messages[0].author_name).toBeNull()
    expect(JSON.stringify(body)).not.toContain('ops@buddget.app')
  })

  it('a reply reopens a resolved ticket through support_transition as the user, and tells the staff', async () => {
    expect((await post({ message: 'hi' })).status).toBe(200)
    expect(h.rpc).toHaveBeenCalledWith('support_transition', { p_ticket: 't1', p_to: 'open', p_actor_type: 'user', p_actor_user: UID, p_staff: null })
    expect(h.adminEvent).toHaveBeenCalledWith('support.reopened', 't1')
    expect(h.update).not.toHaveBeenCalled()
  })

  it("a reply on a waiting ticket gives the turn back to the team; We're on it stays as it is", async () => {
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'pending' } })
    await post({ message: 'here you go' })
    expect(h.rpc).toHaveBeenCalledWith('support_transition', expect.objectContaining({ p_to: 'open' }))
    expect(h.adminEvent).toHaveBeenCalledWith('support.awaiting_reply', 't1')
    h.rpc.mockClear()
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'in_progress' } })
    expect((await post({ message: 'one more thing' })).status).toBe(200)
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('after 3 reopens a reply to a resolved ticket is refused before anything is saved', async () => {
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'resolved', reopen_count: 3 } })
    const res = await post({ message: 'still broken' })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'reopen_limit' })
    expect(h.insert).not.toHaveBeenCalled()
  })

  it('old clients never see in_progress; the v1 status travels in `stage`, with public events only', async () => {
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'in_progress', last_message_at: T1, last_message_from: 'staff', user_last_read_at: T1, csat_rating: null, reopen_count: 0 } })
    const body = await (await get()).json()
    expect(body.ticket).toMatchObject({ status: 'open', stage: 'in_progress', can_close: true, can_reopen: false })
    expect(body.ticket.events).toEqual([{ kind: 'created', to: 'open', at: T0 }, { kind: 'status', to: 'resolved', at: T1 }])
    expect(h.eqs).toContainEqual(['event_kinds', ['created', 'status', 'reopened']])
  })

  it('a file that fails the content check is left off; a reply made only of it is refused', async () => {
    const att = { path: `${UID}/33333333-3333-4333-8333-333333333333.png`, mime: 'image/png', size: 10 }
    h.verify.mockResolvedValue([])
    expect((await post({ message: '', attachments: [att] })).status).toBe(400)
    expect(await (await post({ message: 'see this', attachments: [att] })).json()).toMatchObject({ ok: true, attachmentsSaved: false })
    expect(h.insert).toHaveBeenLastCalledWith(expect.objectContaining({ attachments: [] }))
  })

  it('does not reopen a closed ticket', async () => {
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'closed' } })
    expect((await post({ message: 'hi' })).status).toBe(409)
    expect(h.insert).not.toHaveBeenCalled()
  })

  it('rejects an attachment outside the caller’s folder', async () => {
    const path = '22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.png'
    expect((await post({ message: 'see', attachments: [{ path, mime: 'image/png', size: 10 }] })).status).toBe(400)
    expect(h.insert).not.toHaveBeenCalled()
  })

  it('saves the caller’s own attachment with the message', async () => {
    const att = { path: `${UID}/33333333-3333-4333-8333-333333333333.png`, mime: 'image/png', size: 10 }
    expect((await post({ message: '', attachments: [att] })).status).toBe(200)
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ attachments: [att] }))
  })

  it('rejects an empty message with no attachment', async () => {
    expect((await post({ message: '  ' })).status).toBe(400)
  })

  it('reports a failed message insert and leaves the status alone', async () => {
    h.insert.mockResolvedValue({ data: null, error: { message: 'x' } })
    expect((await post({ message: 'hi' })).status).toBe(500)
    expect(h.update).not.toHaveBeenCalled()
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('fails closed when the rate limiter is down', async () => {
    h.limited.mockResolvedValue(true)
    expect((await post({ message: 'hi' })).status).toBe(429)
  })

  it('shows the newest messages of a long thread, oldest first, and reads up to the newest', async () => {
    const T2 = '2026-11-24T12:00:00.000Z'
    h.ticket.mockResolvedValue({ data: { id: 't1', number: 5, status: 'open', last_message_at: T2, last_message_from: 'staff', user_last_read_at: T0, csat_rating: null } })
    h.messages.mockResolvedValue({ data: [
      { id: 'm2', author_type: 'staff', author_label: 'Sara', body: 'newest', created_at: T2, attachments: [] },
      { id: 'm1', author_type: 'user', author_label: 'Customer', body: 'older', created_at: T1, attachments: [] },
    ] })
    const data = await (await get()).json()
    expect(h.orders).toContainEqual(['created_at', { ascending: false }])
    expect(data.messages.map((m: { id: string }) => m.id)).toEqual(['m1', 'm2'])
    expect(h.update).toHaveBeenCalledWith({ user_last_read_at: T2 })
  })
})
