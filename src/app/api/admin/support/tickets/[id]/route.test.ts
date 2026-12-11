import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  audit: vi.fn(),
  emit: vi.fn(),
  insert: vi.fn(),
  ticket: {} as Record<string, unknown>,
  body: {} as Record<string, unknown>,
  profile: null as Record<string, unknown> | null,
  language: null as string | null,
  staffName: null as string | null,
  rpc: vi.fn(),
  adminEvent: vi.fn(),
  removed: vi.fn(),
  perms: ['support.view', 'support.reply', 'support.manage'] as string[],
  media: [] as Array<{ attachments: unknown }>,
  updates: [] as unknown[],
  todos: vi.fn(async (..._a: unknown[]) => 0),
  inserts: [] as Array<[string, unknown]>,
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/emitNotification', () => ({ emitNotification: h.emit }))
vi.mock('@/lib/server/notificationDedupe', () => ({ contentDedupeKey: () => 'k' }))
vi.mock('@/lib/server/userDictionary', () => ({ getUserDictionary: async () => ({ serverNotifications: { supportResolvedTitle: (s: string) => `Resolved: ${s}`, supportResolvedBody: (n: number) => `#${n}` } }) }))
vi.mock('@/lib/admin/permissions', () => ({ can: (_p: unknown, k: string) => h.perms.includes(k) }))
vi.mock('@/lib/server/adminEvents', () => ({ emitAdminEvent: h.adminEvent }))
vi.mock('@/lib/server/admin/targets', () => ({ UUID_RE: /^[0-9a-f-]{36}$/i }))
vi.mock('@/lib/server/admin/todos', () => ({ resolveAdminTodos: (...a: unknown[]) => h.todos(...a), assignAdminTodos: async () => undefined }))
vi.mock('@/lib/server/admin/bodySchemas', () => ({ ticketUpdateBody: {}, readValidated: async () => h.body }))
vi.mock('@/lib/server/admin/guard', () => {
  const table = (name: string) => {
    const q: Record<string, unknown> = {}
    Object.assign(q, {
      select: (_c?: string, o?: { head?: boolean }) => (o?.head ? { eq: async () => ({ count: 4 }) } : q),
      eq: () => q,
      maybeSingle: async () => ({ data: name === 'profiles' ? h.profile : name === 'user_settings' ? { language: h.language } : h.ticket }),
      insert: (v: unknown) => { h.inserts.push([name, v]); return name === 'support_ticket_messages' ? h.insert(v) : Promise.resolve({ error: null }) },
      limit: async () => ({ data: name === 'support_ticket_messages' ? h.media : [] }),
      update: (v: unknown) => {
        h.updates.push(v)
        // Awaitable after .eq() (plain updates) and chainable to .is().select() (conditional updates).
        const u: Record<string, unknown> = {
          eq: () => u,
          is: () => u,
          select: async () => ({ data: h.ticket.linear_issue_id ? [] : [{ id: h.ticket.id }], error: null }),
          then: (res: (r: { error: null }) => unknown) => res({ error: null }),
        }
        return u
      },
      delete: () => ({ eq: async () => ({ error: null }) }),
    })
    return q
  }
  return {
    guardAdmin: async () => ({ ok: true, ctx: { service: { from: table, rpc: h.rpc, storage: { from: () => ({ remove: h.removed }) } }, permissions: [], staff: { id: 's', email: 'e', display_name: h.staffName }, audit: h.audit } }),
    json: (b: unknown, status = 200) => Response.json(b, { status }),
    bad: (m: string, status = 400) => Response.json({ error: m }, { status }),
    maskIf: (_c: unknown, e: string) => e,
  }
})

import { POST } from './route'
import { verifiedTicketMarker } from '@/lib/integrations/linearMarker'

const ID = '11111111-1111-4111-8111-111111111111'
const call = () => POST(new Request('http://x', { method: 'POST' }), { params: Promise.resolve({ id: ID }) })

beforeEach(() => {
  Object.values(h).forEach((m) => typeof m === 'function' && 'mockReset' in m && (m as ReturnType<typeof vi.fn>).mockReset())
  h.insert.mockResolvedValue({ error: null })
  h.rpc.mockResolvedValue({ data: null, error: null })
  h.perms = ['support.view', 'support.reply', 'support.manage']
  h.media = []
  h.updates = []
  h.inserts = []
  h.profile = null
  h.language = null
  h.staffName = null
  h.ticket = { id: ID, number: 7, user_id: null, subject: 'Sync broke', status: 'open', priority: 'high', priority_suggested: null, category: 'sync', created_at: '2026-11-01', first_response_at: null, assignee_id: null }
})

describe('ADS-12 replies with nobody to notify', () => {
  it('refuses a public reply on a ticket with no app account, saves nothing', async () => {
    h.body = { op: 'reply', message: 'Fixed' }
    expect((await call()).status).toBe(409)
    expect(h.insert).not.toHaveBeenCalled()
    expect(h.audit).not.toHaveBeenCalled()
  })
  it('still allows an internal note', async () => {
    h.body = { op: 'reply', message: 'note', internal: true }
    expect((await call()).status).toBe(200)
    expect(h.insert).toHaveBeenCalled()
  })
  it('notifies when the ticket has an account', async () => {
    h.ticket = { ...h.ticket, user_id: 'u1' }
    h.body = { op: 'reply', message: 'Fixed' }
    expect((await call()).status).toBe(200)
    expect(h.emit).toHaveBeenCalled()
  })
})

describe('ADS-13 ticket delete keeps a snapshot in the audit row', () => {
  it('records subject, status and message count, not the text', async () => {
    h.body = { op: 'delete' }
    expect((await call()).status).toBe(200)
    const meta = (h.audit.mock.calls[0][1] as { metadata: Record<string, unknown> }).metadata
    expect(meta).toMatchObject({ number: 7, subject: 'Sync broke', status: 'open', messages: 4 })
  })
})

describe('replies reach the user localized, deep-linked and personalised', () => {
  beforeEach(() => {
    h.ticket = { ...h.ticket, user_id: 'u1' }
  })

  it('sends an Arabic title with the staff first name and a deep link to the ticket', async () => {
    h.language = 'ar'
    h.staffName = 'Sara Hassan'
    h.body = { op: 'reply', message: 'Done' }
    await call()
    expect(h.emit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      title: 'ردّ Sara من فريق بادجت',
      metadata: { ticketNumber: 7 },
      push: expect.objectContaining({ data: { kind: 'support_reply', ticketNumber: '7' } }),
    }))
  })

  it('fills {{first_name}} in the stored message and the push alike', async () => {
    h.profile = { display_name: 'Mona Adel', name: null }
    h.body = { op: 'reply', message: 'Hi {{first_name}}, fixed.' }
    await call()
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ body: 'Hi Mona, fixed.' }))
    expect(h.emit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ body: 'Hi Mona, fixed.' }))
  })

  it('drops {{first_name}} cleanly when the profile has no name', async () => {
    h.body = { op: 'reply', message: 'Hi {{first_name}}, fixed.' }
    await call()
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ body: 'Hi, fixed.' }))
  })

  it('leaves the placeholder alone in an internal note', async () => {
    h.body = { op: 'reply', message: 'ask {{first_name}}', internal: true }
    await call()
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ body: 'ask {{first_name}}' }))
    expect(h.emit).not.toHaveBeenCalled()
  })

  it('tells the user once when staff resolve the ticket, with a deep link', async () => {
    h.body = { op: 'update', status: 'resolved' }
    await call()
    expect(h.rpc).toHaveBeenCalledWith('support_transition', { p_ticket: ID, p_to: 'resolved', p_actor_type: 'staff', p_actor_user: null, p_staff: 's' })
    expect(h.emit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ category: 'support_resolved', dedupeKey: `ticket:${ID}:resolved`, push: { data: { kind: 'support_resolved', ticketNumber: '7' } } }))
  })
})

const STAFF_B = '22222222-2222-4222-8222-222222222222'
const STAFF_C = '33333333-3333-4333-8333-333333333333'
const rpcCalls = (name: string) => h.rpc.mock.calls.filter((c) => c[0] === name).map((c) => c[1])

describe('reply reliability', () => {
  it('a failed insert answers 500: no status move, no audit, no push', async () => {
    h.ticket = { ...h.ticket, user_id: 'u1' }
    h.insert.mockResolvedValue({ error: { message: 'boom' } })
    h.body = { op: 'reply', message: 'Fixed' }
    expect((await call()).status).toBe(500)
    expect(h.rpc).not.toHaveBeenCalled()
    expect(h.audit).not.toHaveBeenCalled()
    expect(h.emit).not.toHaveBeenCalled()
  })
})

describe('split send', () => {
  beforeEach(() => { h.ticket = { ...h.ticket, user_id: 'u1' } })
  it.each([
    [undefined, 'pending'],
    ['wait', 'pending'],
    ['progress', 'in_progress'],
    ['resolve', 'resolved'],
  ])('then=%s moves the ticket to %s through support_transition', async (then, to) => {
    h.body = { op: 'reply', message: 'On it', then }
    expect((await call()).status).toBe(200)
    expect(rpcCalls('support_transition')).toEqual([{ p_ticket: ID, p_to: to, p_actor_type: 'staff', p_actor_user: null, p_staff: 's' }])
    expect(h.updates).toContainEqual(expect.objectContaining({ first_response_at: expect.any(String) }))
  })
  it('Send & resolve also tells the user it is resolved', async () => {
    h.body = { op: 'reply', message: 'Fixed', then: 'resolve' }
    await call()
    expect(h.emit.mock.calls.map((c) => (c[1] as { category: string }).category)).toEqual(['support_resolved', 'support_reply'])
  })
  it('an internal note never moves the status or notifies the user', async () => {
    h.body = { op: 'reply', message: 'note', internal: true, then: 'resolve' }
    await call()
    expect(rpcCalls('support_transition')).toEqual([])
    expect(h.emit).not.toHaveBeenCalled()
  })
})

describe('mentions', () => {
  const token = (id: string) => `@[Omar](staff:${id})`
  it('a public reply keeps the name and never carries a staff id to the user', async () => {
    h.ticket = { ...h.ticket, user_id: 'u1' }
    h.body = { op: 'reply', message: `${token(STAFF_B)} fixed it` }
    await call()
    expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ body: '@Omar fixed it', internal: false }))
    expect(JSON.stringify(h.emit.mock.calls)).not.toContain(STAFF_B)
    expect(rpcCalls('support_assign')).toEqual([])
  })
  it('a note mention adds each person as a collaborator and raises support.mentioned once each; malformed tokens are ignored', async () => {
    h.body = { op: 'reply', internal: true, message: `${token(STAFF_B)} ${token(STAFF_C)} ${token(STAFF_B)} @[Me](staff:00000000-0000-4000-8000-00000000000s)` }
    await call()
    expect(rpcCalls('support_assign')).toEqual([
      { p_ticket: ID, p_target: STAFF_B, p_role: 'collaborator', p_actor: 's' },
      { p_ticket: ID, p_target: STAFF_C, p_role: 'collaborator', p_actor: 's' },
    ])
    expect(h.adminEvent.mock.calls).toEqual([['support.mentioned', ID, STAFF_B], ['support.mentioned', ID, STAFF_C]])
  })
  it('an inactive or unknown teammate raises nothing', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'inactive_staff' } })
    h.body = { op: 'reply', internal: true, message: token(STAFF_B) }
    expect((await call()).status).toBe(200)
    expect(h.adminEvent).not.toHaveBeenCalled()
  })
})

describe('assignment permissions', () => {
  const replyOnly = () => { h.perms = ['support.view', 'support.reply'] }
  const assign = (role: string, targetId: string | null) => { h.body = { op: 'assign', role, targetId }; return call() }

  it('refuses a malformed assignee id before any permission or database work', async () => {
    replyOnly()
    expect((await assign('owner', 'not-a-uuid')).status).toBe(400)
    expect(h.rpc).not.toHaveBeenCalled()
  })
  it('support.reply cannot assign others or unassign (the gap fixed in v1), and the database is never called', async () => {
    replyOnly()
    h.ticket = { ...h.ticket, assignee_id: STAFF_B }
    expect((await assign('owner', STAFF_C)).status).toBe(403)
    expect((await assign('owner', null)).status).toBe(403)
    h.body = { op: 'update', assigneeId: null }
    expect((await call()).status).toBe(403)
    expect(rpcCalls('support_assign')).toEqual([])
  })
  it('support.reply adds a collaborator only on a ticket they own', async () => {
    replyOnly()
    h.ticket = { ...h.ticket, assignee_id: STAFF_B }
    expect((await assign('collaborator', STAFF_C)).status).toBe(403)
    h.ticket = { ...h.ticket, assignee_id: 's' }
    h.rpc.mockResolvedValue({ data: STAFF_C, error: null })
    expect((await assign('collaborator', STAFF_C)).status).toBe(200)
    expect(h.adminEvent).toHaveBeenCalledWith('support.assigned', ID, STAFF_C)
  })
  it('support.manage reassigns anyone; the new owner gets support.assigned and it is audited', async () => {
    h.ticket = { ...h.ticket, assignee_id: STAFF_B }
    h.rpc.mockResolvedValue({ data: STAFF_C, error: null })
    expect((await assign('owner', STAFF_C)).status).toBe(200)
    expect(rpcCalls('support_assign')).toEqual([{ p_ticket: ID, p_target: STAFF_C, p_role: 'owner', p_actor: 's' }])
    expect(h.adminEvent).toHaveBeenCalledWith('support.assigned', ID, STAFF_C)
    expect(h.audit).toHaveBeenCalledWith('support.assign', expect.objectContaining({ metadata: { role: 'owner', targetId: STAFF_C } }))
  })
  it('an inactive target is refused by the database function and answers 400', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'inactive_staff' } })
    expect((await assign('owner', STAFF_C)).status).toBe(400)
    expect(h.adminEvent).not.toHaveBeenCalled()
  })
})

describe('status, priority and triage', () => {
  it('an illegal status change from the desk answers 409', async () => {
    h.ticket = { ...h.ticket, status: 'closed' }
    h.rpc.mockResolvedValue({ data: null, error: { message: 'invalid_transition' } })
    h.body = { op: 'update', status: 'resolved' }
    expect((await call()).status).toBe(409)
    expect(h.emit).not.toHaveBeenCalled()
  })
  it('refuses an unknown status before reaching the database', async () => {
    h.body = { op: 'update', status: 'archived' }
    expect((await call()).status).toBe(400)
    expect(h.rpc).not.toHaveBeenCalled()
  })
  it('a priority change goes through support_set_priority, which recomputes the SLA', async () => {
    h.body = { op: 'update', priority: 'urgent' }
    await call()
    expect(rpcCalls('support_set_priority')).toEqual([{ p_ticket: ID, p_priority: 'urgent', p_staff: 's', p_accept: false }])
  })
  it('Accept applies the suggestion as staff; nothing to accept answers 409', async () => {
    h.body = { op: 'triage_accept' }
    expect((await call()).status).toBe(409)
    h.ticket = { ...h.ticket, priority_suggested: 'urgent' }
    expect((await call()).status).toBe(200)
    expect(rpcCalls('support_set_priority')).toEqual([{ p_ticket: ID, p_priority: 'urgent', p_staff: 's', p_accept: true }])
  })
})

describe('Linear link', () => {
  it('stores only a validated identifier and a link built from it', async () => {
    h.body = { op: 'linear_link', ref: 'https://linear.app/buddget/issue/BUD-412/sms-not-added' }
    expect(await (await call()).json()).toEqual({ ok: true, identifier: 'BUD-412', url: 'https://linear.app/buddget/issue/BUD-412' })
    expect(h.updates).toContainEqual({ linear_issue_id: 'BUD-412', linear_issue_url: 'https://linear.app/buddget/issue/BUD-412', linear_marker_nonce: null })
    expect(h.inserts).toContainEqual(['support_ticket_events', expect.objectContaining({ kind: 'linked', to_value: 'BUD-412' })])
  })
  it('refuses anything that is not a Linear issue', async () => {
    h.body = { op: 'linear_link', ref: 'https://evil.example/issue/BUD-1' }
    expect((await call()).status).toBe(400)
    expect(h.updates).toEqual([])
  })
  it('unlinking needs support.manage', async () => {
    h.perms = ['support.view', 'support.reply']
    h.body = { op: 'linear_unlink' }
    expect((await call()).status).toBe(403)
  })
})

describe('Create in Linear draft (single-use marker nonce)', () => {
  it('stores a fresh nonce and returns a linear.new link whose marker carries it', async () => {
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', 'whsec-test')
    h.body = { op: 'linear_draft' }
    const res = await call()
    expect(res.status).toBe(200)
    const { url } = (await res.json()) as { url: string }
    const nonce = (h.updates[0] as { linear_marker_nonce: string }).linear_marker_nonce
    expect(nonce).toMatch(/^[0-9a-f]{16}$/)
    const marker = verifiedTicketMarker(new URL(url).searchParams.get('description')!, 'whsec-test')
    expect(marker).toEqual({ number: 7, nonce })
    vi.unstubAllEnvs()
  })
  it('each click rotates the nonce', async () => {
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', 'whsec-test')
    h.body = { op: 'linear_draft' }
    await call()
    await call()
    const [a, b] = h.updates as Array<{ linear_marker_nonce: string }>
    expect(a!.linear_marker_nonce).not.toBe(b!.linear_marker_nonce)
    vi.unstubAllEnvs()
  })
  it('refuses on a linked ticket and without the webhook secret', async () => {
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', 'whsec-test')
    h.body = { op: 'linear_draft' }
    h.ticket = { ...h.ticket, linear_issue_id: 'BUD-1' }
    expect((await call()).status).toBe(409)
    vi.stubEnv('LINEAR_WEBHOOK_SECRET', '')
    h.ticket = { ...h.ticket, linear_issue_id: null }
    expect((await call()).status).toBe(503)
    expect(h.updates).toEqual([])
    vi.unstubAllEnvs()
  })
})

describe('delete removes the media too', () => {
  it("removes every attachment path of the ticket's messages from the bucket", async () => {
    h.media = [{ attachments: [{ path: 'u/a.webp', mime: 'image/webp', size: 1 }] }, { attachments: [] }, { attachments: [{ path: 'u/b.mp4', mime: 'video/mp4', size: 2 }] }]
    h.body = { op: 'delete' }
    expect((await call()).status).toBe(200)
    expect(h.removed).toHaveBeenCalledWith(['u/a.webp', 'u/b.mp4'])
  })
})

describe('review fixes', () => {
  it('a support.reply teammate who does not own the ticket cannot add collaborators by mention', async () => {
    h.perms = ['support.view', 'support.reply']
    h.ticket = { ...h.ticket, assignee_id: STAFF_C }
    h.body = { op: 'reply', internal: true, message: '@[Omar](staff:' + STAFF_B + ')' }
    expect((await call()).status).toBe(200)
    expect(rpcCalls('support_assign')).toEqual([])
    expect(h.adminEvent).not.toHaveBeenCalled()
  })
  it('re-pointing an existing Linear link needs support.manage', async () => {
    h.perms = ['support.view', 'support.reply']
    h.ticket = { ...h.ticket, linear_issue_id: 'BUD-1' }
    h.body = { op: 'linear_link', ref: 'BUD-2' }
    expect((await call()).status).toBe(403)
    expect(h.updates).toEqual([])
  })
})

describe('an empty update is refused (7cdae292)', () => {
  it('answers 400 and audits nothing, clears no to-do and touches nothing', async () => {
    for (const body of [{ op: 'update' }, { op: 'update', note: 'stray field' }]) {
      h.body = body
      const res = await call()
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('Nothing to update.')
    }
    expect(h.audit).not.toHaveBeenCalled()
    expect(h.todos).not.toHaveBeenCalled()
    expect(h.rpc).not.toHaveBeenCalled()
    expect(h.updates).toEqual([])
  })

  it('an update that only clears the tags is not empty', async () => {
    h.body = { op: 'update', tags: [] }
    expect((await call()).status).toBe(200)
    expect(h.updates).toEqual([{ tags: [] }])
    expect(h.audit).toHaveBeenCalledWith('support.ticket_update', expect.anything())
    expect(h.todos).toHaveBeenCalled()
  })

  it('unassigning (assignee null) is not empty either', async () => {
    h.body = { op: 'update', assigneeId: null }
    expect((await call()).status).toBe(200)
  })
})
