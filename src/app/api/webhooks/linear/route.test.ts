import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A one-table fake: tickets by number, with the live marker nonce and the link. The update applies its .eq/.is filters
// the way PostgREST would, so the single-use nonce is exercised, not just the call shape.
type Row = { id: string; number: number; linear_marker_nonce: string | null; linear_issue_id: string | null }
const h = vi.hoisted(() => ({ rows: [] as Row[], updates: [] as Array<{ values: Record<string, unknown>; number: unknown }>, inserts: [] as Array<[string, unknown]> }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: vi.fn() }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: vi.fn() }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({
    rpc: vi.fn(),
    from: (table: string) => ({
      update: (values: Record<string, unknown>) => {
        const eqs: Array<[string, unknown]> = []
        const nulls: string[] = []
        const q = {
          eq: (c: string, v: unknown) => { eqs.push([c, v]); return q },
          is: (c: string) => { nulls.push(c); return q },
          select: async () => {
            h.updates.push({ values, number: eqs.find(([c]) => c === 'number')?.[1] })
            const hit = h.rows.filter((r) => eqs.every(([c, v]) => (r as Record<string, unknown>)[c] === v) && nulls.every((c) => (r as Record<string, unknown>)[c] === null))
            hit.forEach((r) => Object.assign(r, values))
            return { data: hit.map((r) => ({ id: r.id })) }
          },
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
const NONCE = '0123456789abcdef'
const send = (description: string, secret = SECRET, identifier = 'BUD-412') => {
  const raw = JSON.stringify({ type: 'Issue', action: 'create', webhookTimestamp: Date.now(), data: { identifier, description } })
  const sig = createHmac('sha256', secret).update(raw).digest('hex')
  return POST(new Request('http://x', { method: 'POST', body: raw, headers: { 'linear-signature': sig } }))
}
const ticket = () => h.rows[0]!

describe('/api/webhooks/linear issue create', () => {
  beforeEach(() => {
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', SECRET)
    h.updates.length = 0
    h.inserts.length = 0
    h.rows = [{ id: 't1', number: 124, linear_marker_nonce: NONCE, linear_issue_id: null }]
  })
  afterEach(() => vi.unstubAllEnvs())

  it('links the ticket named by a signed marker', async () => {
    expect((await send(`## Facts\n\n${signTicketMarker(124, NONCE, SECRET)}`)).status).toBe(200)
    expect(h.updates).toEqual([{ values: { linear_issue_id: 'BUD-412', linear_issue_url: 'https://linear.app/buddget/issue/BUD-412', linear_marker_nonce: null }, number: 124 }])
    expect(ticket()).toMatchObject({ linear_issue_id: 'BUD-412', linear_marker_nonce: null })
    expect(h.inserts.map(([t]) => t)).toEqual(['support_ticket_events', 'support_ticket_messages'])
  })

  it('the marker is single use: copied into a second issue after an unlink, it links nothing', async () => {
    const marker = signTicketMarker(124, NONCE, SECRET)
    await send(marker)
    Object.assign(ticket(), { linear_issue_id: null }) // staff unlink; the nonce stays consumed
    h.inserts.length = 0
    await send(marker, SECRET, 'BUD-999')
    expect(ticket().linear_issue_id).toBeNull()
    expect(h.inserts).toEqual([])
  })

  it('a marker from an older click links nothing once a newer nonce was issued', async () => {
    ticket().linear_marker_nonce = 'fedcba9876543210'
    await send(signTicketMarker(124, NONCE, SECRET))
    expect(ticket().linear_issue_id).toBeNull()
    expect(h.inserts).toEqual([])
  })

  it('the legacy nonce-less marker links nothing', async () => {
    await send(`buddget-ticket: 124.${'a'.repeat(32)}`)
    expect(h.updates).toEqual([])
  })

  it('an unsigned marker links nothing', async () => {
    expect((await send('buddget-ticket: 124')).status).toBe(200)
    expect(h.updates).toEqual([])
  })

  it('a signed marker re-pointed at another ticket links nothing', async () => {
    const [, nonce, tag] = signTicketMarker(124, NONCE, SECRET).split('.')
    await send(`buddget-ticket: 7.${nonce}.${tag}`)
    expect(h.updates).toEqual([])
  })

  it('a bad webhook signature is refused before anything is read', async () => {
    expect((await send(signTicketMarker(124, NONCE, SECRET), 'wrong')).status).toBe(401)
    expect(h.updates).toEqual([])
  })
})
