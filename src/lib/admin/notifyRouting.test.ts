import { describe, expect, it } from 'vitest'
import { resolvePermissions } from './permissions'
import { isRoutedTo, resolveRecipients, type RouteRow, type RoutingStaff } from './notifyRouting'

const staff = (id: string, roleKey: string, perms: string[], over: Partial<RoutingStaff> = {}): RoutingStaff => ({
  id, userId: `u-${id}`, roleKey, status: 'active', notifyEmail: true, permissions: resolvePermissions(roleKey, perms, []), ...over,
})
const OWNER = staff('own', 'owner', [])
const ADMIN = staff('adm', 'admin', ['support.view', 'crashes.view'])
const LEAD = staff('lead', 'support_lead', ['support.view'])
const VIEWER = staff('view', 'viewer', [])
const team = [OWNER, ADMIN, LEAD, VIEWER]

const todo = (eventKey: string, over: Partial<{ severity: 'urgent' | 'high' | 'normal' | 'low'; assigneeStaffId: string | null }> = {}) => ({ eventKey, severity: 'normal' as const, assigneeStaffId: null, ...over })
const ids = (r: { staffId: string }[]) => r.map((x) => x.staffId).sort()

describe('resolveRecipients', () => {
  it('every role gets every event by default (no saved routes)', () => {
    expect(ids(resolveRecipients({ todo: todo('crash.new'), staff: team, routes: [], phase: 'raise', backupRoleKey: 'admin' }))).toEqual(['adm', 'lead', 'own', 'view'])
  })

  it('a role switched off for an event does not hear it; channels follow the route', () => {
    const routes: RouteRow[] = [{ event_key: 'crash.new', role_key: 'viewer', push: false, email: false }, { event_key: 'crash.new', role_key: 'support_lead', push: true, email: false }]
    const r = resolveRecipients({ todo: todo('crash.new'), staff: team, routes, phase: 'raise', backupRoleKey: null })
    expect(ids(r)).toEqual(['adm', 'lead', 'own'])
    expect(r.find((x) => x.staffId === 'lead')).toMatchObject({ push: true, email: false })
  })

  it('financial requests go only to holders of financial.approve (the owner), whatever the routes say', () => {
    const routes: RouteRow[] = [{ event_key: 'access.financial_request', role_key: 'owner', push: false, email: false }]
    for (const phase of ['raise', 'remind', 'escalate', 'backup'] as const) {
      expect(ids(resolveRecipients({ todo: todo('access.financial_request', { severity: 'urgent' }), staff: team, routes, phase, backupRoleKey: 'admin' }))).toEqual(['own'])
    }
  })

  it('escalation adds the owner even when his role is switched off', () => {
    const routes: RouteRow[] = [{ event_key: 'crash.new', role_key: 'owner', push: false, email: false }]
    expect(ids(resolveRecipients({ todo: todo('crash.new'), staff: team, routes, phase: 'remind', backupRoleKey: null }))).not.toContain('own')
    expect(ids(resolveRecipients({ todo: todo('crash.new'), staff: team, routes, phase: 'escalate', backupRoleKey: null }))).toContain('own')
  })

  it('the backup phase adds the backup role', () => {
    const routes: RouteRow[] = [{ event_key: 'crash.new', role_key: 'admin', push: false, email: false }]
    expect(ids(resolveRecipients({ todo: todo('crash.new'), staff: team, routes, phase: 'backup', backupRoleKey: 'admin' }))).toContain('adm')
  })

  it('a claimed item reminds only its assignee', () => {
    expect(ids(resolveRecipients({ todo: todo('crash.new', { assigneeStaffId: 'lead' }), staff: team, routes: [], phase: 'remind', backupRoleKey: null }))).toEqual(['lead'])
  })

  it('a suspended staff member is excluded, and a suspended assignee falls back to the routed roles', () => {
    const suspended = { ...LEAD, status: 'suspended' }
    const r = resolveRecipients({ todo: todo('crash.new', { assigneeStaffId: 'lead' }), staff: [OWNER, ADMIN, suspended], routes: [], phase: 'remind', backupRoleKey: null })
    expect(ids(r)).toEqual(['adm', 'own'])
  })

  it('notify_email off removes email but keeps push', () => {
    const r = resolveRecipients({ todo: todo('crash.new'), staff: [OWNER, { ...ADMIN, notifyEmail: false }], routes: [], phase: 'raise', backupRoleKey: null })
    expect(r.find((x) => x.staffId === 'adm')).toMatchObject({ push: true, email: false })
  })

  it('the owner always gets email for escalations and urgent items, even with his email off', () => {
    const quietOwner = { ...OWNER, notifyEmail: false }
    expect(resolveRecipients({ todo: todo('crash.new'), staff: [quietOwner], routes: [], phase: 'escalate', backupRoleKey: null })[0]).toMatchObject({ email: true })
    expect(resolveRecipients({ todo: todo('crash.new', { severity: 'urgent' }), staff: [quietOwner], routes: [], phase: 'raise', backupRoleKey: null })[0]).toMatchObject({ email: true })
    expect(resolveRecipients({ todo: todo('crash.new'), staff: [quietOwner, ADMIN], routes: [], phase: 'raise', backupRoleKey: null }).find((x) => x.staffId === 'own')).toMatchObject({ email: false })
  })

  it('no phone linked means email only', () => {
    const r = resolveRecipients({ todo: todo('crash.new'), staff: [OWNER, { ...ADMIN, userId: null }], routes: [], phase: 'raise', backupRoleKey: null })
    expect(r.find((x) => x.staffId === 'adm')).toMatchObject({ push: false, email: true })
  })

  it('never returns an empty set: with nobody deliverable, the owner is told', () => {
    const routes: RouteRow[] = ['owner', 'admin'].map((role_key) => ({ event_key: 'crash.new', role_key, push: false, email: false }))
    const r = resolveRecipients({ todo: todo('crash.new'), staff: [OWNER, ADMIN], routes, phase: 'raise', backupRoleKey: null })
    expect(r).toEqual([{ staffId: 'own', push: true, email: true, reason: 'fallback' }])
  })
})

describe('isRoutedTo', () => {
  it('follows routes, assignment and forced permissions', () => {
    const routes: RouteRow[] = [{ event_key: 'crash.new', role_key: 'viewer', push: false, email: false }]
    expect(isRoutedTo(todo('crash.new'), VIEWER, routes)).toBe(false)
    expect(isRoutedTo(todo('crash.new', { assigneeStaffId: 'view' }), VIEWER, routes)).toBe(true)
    expect(isRoutedTo(todo('access.financial_request'), ADMIN, [])).toBe(false)
    expect(isRoutedTo(todo('access.financial_request'), OWNER, [])).toBe(true)
  })
})
