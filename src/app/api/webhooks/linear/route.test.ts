import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ updates: [] as Array<{ values: unknown; number: unknown }>, inserts: [] as Array<[string, unknown]> }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: vi.fn() }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: vi.fn() }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({
    rpc: vi.fn(),
    from: (table: string) => ({
      update: (values: unknown) => {
        const q = {
          eq: (_c: string, number: unknown) => { h.updates.push({ values, number }); return q },
          is: () => q,
          select: async () => ({ data: [{ id: 't1' }] }),
        }
        return q
      },
      insert: async (v: unknown) => { h.inserts.push([table, v]); return { error: null } },
      select: () => ({ eq: () => ({ limit: async () => ({ data: [] }) }) }),
    }),
  }),
}))

import { POST } from './route'
import { signTicketMarker } from '@/lib/integrations/linearMarker'

const SECRET = 'whsec-test'
const send = (description: string, secret = SECRET) => {
  const raw = JSON.stringify({ type: 'Issue', action: 'create', webhookTimestamp: Date.now(), data: { identifier: 'BUD-412', description } })
  const sig = createHmac('sha256', secret).update(raw).digest('hex')
  return POST(new Request('http://x', { method: 'POST', body: raw, headers: { 'linear-signature': sig } }))
}

describe('/api/webhooks/linear issue create', () => {
  beforeEach(() => {
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', SECRET)
    h.updates.length = 0
    h.inserts.length = 0
  })
  afterEach(() => vi.unstubAllEnvs())

  it('links the ticket named by a signed marker', async () => {
    expect((await send(`## Facts\n\n${signTicketMarker(124, SECRET)}`)).status).toBe(200)
    expect(h.updates).toEqual([{ values: { linear_issue_id: 'BUD-412', linear_issue_url: 'https://linear.app/buddget/issue/BUD-412' }, number: 124 }])
    expect(h.inserts.map(([t]) => t)).toEqual(['support_ticket_events', 'support_ticket_messages'])
  })

  it('an unsigned marker links nothing', async () => {
    expect((await send('buddget-ticket: 124')).status).toBe(200)
    expect(h.updates).toEqual([])
  })

  it('a signed marker re-pointed at another ticket links nothing', async () => {
    const tag = signTicketMarker(124, SECRET).split('.')[1]
    await send(`buddget-ticket: 7.${tag}`)
    expect(h.updates).toEqual([])
  })

  it('a bad webhook signature is refused before anything is read', async () => {
    expect((await send(signTicketMarker(124, SECRET), 'wrong')).status).toBe(401)
    expect(h.updates).toEqual([])
  })
})
