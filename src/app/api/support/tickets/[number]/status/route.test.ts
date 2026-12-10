import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ uid: vi.fn(), ticket: vi.fn(), rpc: vi.fn(), event: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/auth/resolveApiUser', () => ({ resolveApiUserId: h.uid }))
vi.mock('@/lib/server/supportOwnTicket', () => ({ ownTicket: h.ticket }))
vi.mock('@/lib/server/adminEvents', () => ({ emitAdminEvent: h.event }))
vi.mock('@/lib/supabase/service', () => ({ createServiceRoleClient: () => ({ rpc: h.rpc }) }))

import { POST } from './route'

const UID = '11111111-1111-4111-8111-111111111111'
const params = { params: Promise.resolve({ number: '5' }) }
const send = (action: string) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ action }) }), params)
const ticket = (status: string, reopen_count = 0) => ({ id: 't1', number: 5, status, reopen_count })

describe('POST /api/support/tickets/[number]/status', () => {
  beforeEach(() => {
    for (const m of [h.uid, h.ticket, h.rpc, h.event]) m.mockReset()
    h.uid.mockResolvedValue(UID)
    h.rpc.mockImplementation(async (_n: string, a: { p_to: string }) => ({ data: [{ status: a.p_to }], error: null }))
  })

  it("answers 404 for someone else's ticket and never calls the database function", async () => {
    h.ticket.mockResolvedValue(null)
    expect((await send('close')).status).toBe(404)
    expect((await send('reopen')).status).toBe(404)
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('"This solved it" closes a resolved ticket as the user, passing the user id for the ownership re-check', async () => {
    h.ticket.mockResolvedValue(ticket('resolved'))
    expect(await (await send('close')).json()).toEqual({ ok: true, stage: 'closed' })
    expect(h.rpc).toHaveBeenCalledWith('support_transition', { p_ticket: 't1', p_to: 'closed', p_actor_type: 'user', p_actor_user: UID, p_staff: null })
    expect(h.event).not.toHaveBeenCalled()
  })

  it('the user can close an open, in-progress or waiting ticket too', async () => {
    for (const s of ['open', 'in_progress', 'pending']) {
      h.ticket.mockResolvedValue(ticket(s))
      expect((await send('close')).status).toBe(200)
    }
  })

  it('"Still need help" reopens a resolved ticket and tells the staff', async () => {
    h.ticket.mockResolvedValue(ticket('resolved', 1))
    expect(await (await send('reopen')).json()).toEqual({ ok: true, stage: 'open' })
    expect(h.event).toHaveBeenCalledWith('support.reopened', 't1')
  })

  it('stops reopening after 3 times', async () => {
    h.ticket.mockResolvedValue(ticket('resolved', 3))
    const res = await send('reopen')
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'reopen_limit' })
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('cannot reopen anything but a resolved ticket, and cannot touch a closed one', async () => {
    for (const s of ['open', 'pending', 'closed']) {
      h.ticket.mockResolvedValue(ticket(s))
      expect((await send('reopen')).status).toBe(409)
    }
    h.ticket.mockResolvedValue(ticket('closed'))
    expect((await send('close')).status).toBe(200)
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('maps a refusal from the database function (a race) to 409/404', async () => {
    h.ticket.mockResolvedValue(ticket('resolved'))
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'invalid_transition' } })
    expect((await send('close')).status).toBe(409)
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'not_found' } })
    expect((await send('close')).status).toBe(404)
  })

  it('refuses unknown actions', async () => {
    h.ticket.mockResolvedValue(ticket('open'))
    expect((await send('delete')).status).toBe(400)
  })
})
