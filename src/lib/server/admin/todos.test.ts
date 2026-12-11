import { describe, expect, it } from 'vitest'
import { resolvePermissions } from '@/lib/admin/permissions'
import type { RoutingStaff } from '@/lib/admin/notifyRouting'
import { canViewTodo, isSourceOpen } from './todos'

const me = (roleKey: string, perms: string[], id = 'me'): RoutingStaff => ({ id, userId: 'u', roleKey, status: 'active', notifyEmail: true, permissions: resolvePermissions(roleKey, perms, []) })
const todo = (event_key: string, over: Partial<{ assignee_staff_id: string | null; created_by: string | null }> = {}) => ({ event_key, severity: 'normal' as const, assignee_staff_id: null, created_by: null, ...over })

describe('isSourceOpen (Done is refused while this is true)', () => {
  it.each([
    ['support.ticket_new', { status: 'open', first_response_at: null }, true],
    ['support.ticket_new', { status: 'open', first_response_at: '2026-12-10' }, false],
    ['support.ticket_new', { status: 'closed', first_response_at: null }, false],
    ['support.unassigned', { status: 'pending', assignee_id: null }, true],
    ['support.unassigned', { status: 'pending', assignee_id: 'x' }, false],
    ['support.awaiting_reply', { status: 'open', last_message_from: 'user' }, true],
    ['support.awaiting_reply', { status: 'open', last_message_from: 'staff' }, false],
    ['feedback.new', { status: 'open', board_state: 'hidden' }, true],
    ['feedback.new', { status: 'open', board_state: 'published' }, false],
    ['crash.new', { status: 'new' }, true],
    ['crash.new', { status: 'acknowledged' }, false],
    ['billing.webhook_stuck', { outcome: 'received' }, true],
    ['billing.webhook_stuck', { outcome: 'applied' }, false],
    ['sms.template_quarantined', { status: 'quarantined' }, true],
    ['sms.pattern_review', { status: 'reviewed' }, false],
    ['access.financial_request', { approved_at: null, denied_at: null, revoked_at: null }, true],
    ['access.financial_request', { approved_at: null, denied_at: '2026-12-10', revoked_at: null }, false],
    ['ops.cron_stale', { stale: true }, true],
    ['leads.contact', { anything: 1 }, false],
  ] as const)('%s %j -> %s', (key, row, open) => {
    expect(isSourceOpen(key, row as Record<string, unknown>)).toBe(open)
  })
  it('a missing source is not open', () => {
    expect(isSourceOpen('crash.new', null)).toBe(false)
  })
})

describe('canViewTodo', () => {
  it('a financial request opens only for the owner, even with todos.manage', () => {
    expect(canViewTodo(todo('access.financial_request'), me('owner', []), [])).toBe(true)
    expect(canViewTodo(todo('access.financial_request'), me('admin', ['todos.manage', 'financial.approve']), [])).toBe(false)
    expect(canViewTodo(todo('access.financial_request', { assignee_staff_id: 'me' }), me('admin', []), [])).toBe(false)
  })
  it('routed, assigned, created, view permission or todos.manage', () => {
    const off = [{ event_key: 'crash.new', role_key: 'viewer', push: false, email: false }]
    expect(canViewTodo(todo('crash.new'), me('viewer', []), off)).toBe(false)
    expect(canViewTodo(todo('crash.new'), me('viewer', ['crashes.view']), off)).toBe(true)
    expect(canViewTodo(todo('crash.new', { assignee_staff_id: 'me' }), me('viewer', []), off)).toBe(true)
    expect(canViewTodo(todo('crash.new'), me('viewer', ['todos.manage']), off)).toBe(true)
    expect(canViewTodo(todo('crash.new'), me('viewer', []), [])).toBe(true)
  })
  it('a suspended member sees nothing', () => {
    expect(canViewTodo(todo('crash.new'), { ...me('owner', []), status: 'suspended' }, [])).toBe(false)
  })
})
