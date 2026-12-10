import { OWNER_ROLE } from './permissions'
import { notifyEvent, type Severity } from './notifyEvents'
import type { Phase } from './todoSchedule'

/**
 * Who hears about a to-do, on which channel. The only place routing logic lives (DECISIONS Q1, Q6, anti-limbo rules).
 * Routing is always by role; a role with no saved route for an event hears it on both channels.
 */

export interface RoutingStaff {
  id: string
  userId: string | null
  roleKey: string
  status: string
  notifyEmail: boolean
  /** Effective permissions. */
  permissions: ReadonlySet<string>
}

export interface RouteRow {
  event_key: string
  role_key: string
  push: boolean
  email: boolean
}

export interface RoutingTodo {
  eventKey: string
  severity: Severity
  assigneeStaffId: string | null
}

export interface Recipient {
  staffId: string
  push: boolean
  email: boolean
  reason: 'routed' | 'assignee' | 'forced' | 'escalation' | 'backup' | 'fallback'
}

export const isOwnerStaff = (s: Pick<RoutingStaff, 'roleKey'>): boolean => s.roleKey === OWNER_ROLE

export function routeFor(routes: readonly RouteRow[], eventKey: string, roleKey: string): { push: boolean; email: boolean } {
  const r = routes.find((x) => x.event_key === eventKey && x.role_key === roleKey)
  return r ? { push: r.push, email: r.email } : { push: true, email: true }
}

const holds = (s: RoutingStaff, p: string) => s.permissions.has('*') || s.permissions.has(p)

/** Is this to-do routed to this person (so they see it in the Inbox and may claim it)? */
export function isRoutedTo(todo: RoutingTodo, s: RoutingStaff, routes: readonly RouteRow[]): boolean {
  if (s.status !== 'active') return false
  if (todo.assigneeStaffId === s.id) return true
  const ev = notifyEvent(todo.eventKey)
  if (ev.forcedPermission) return holds(s, ev.forcedPermission)
  const r = routeFor(routes, ev.key, s.roleKey)
  return r.push || r.email
}

export function resolveRecipients(args: {
  todo: RoutingTodo
  staff: readonly RoutingStaff[]
  routes: readonly RouteRow[]
  phase: Phase
  backupRoleKey: string | null
}): Recipient[] {
  const { todo, routes, phase } = args
  const active = args.staff.filter((s) => s.status === 'active')
  const ev = notifyEvent(todo.eventKey)
  const owner = active.find(isOwnerStaff)
  const out = new Map<string, Recipient>()
  const add = (s: RoutingStaff, push: boolean, email: boolean, reason: Recipient['reason']) => {
    const prev = out.get(s.id)
    out.set(s.id, prev ? { ...prev, push: prev.push || push, email: prev.email || email } : { staffId: s.id, push, email, reason })
  }

  const assignee = todo.assigneeStaffId ? active.find((s) => s.id === todo.assigneeStaffId) : undefined
  if (ev.forcedPermission) {
    // Only those who can act on it, in every phase; there is no backup (DECISIONS Q6).
    for (const s of active) if (holds(s, ev.forcedPermission)) add(s, true, true, 'forced')
  } else {
    const routed = () => {
      for (const s of active) {
        const r = routeFor(routes, ev.key, s.roleKey)
        if (r.push || r.email) add(s, r.push, r.email, 'routed')
      }
    }
    if (assignee && (phase === 'raise' || phase === 'remind')) {
      // A claimed item reminds its owner only; their role's switches still pick the channels, with push as the floor.
      const r = routeFor(routes, ev.key, assignee.roleKey)
      add(assignee, r.push || !r.email, r.email, 'assignee')
    } else {
      routed()
      if (assignee) add(assignee, true, false, 'assignee')
    }
    if (phase === 'backup' && args.backupRoleKey) {
      for (const s of active) if (s.roleKey === args.backupRoleKey) add(s, true, true, 'backup')
    }
  }
  if (phase === 'escalate' && owner) add(owner, true, true, 'escalation')

  // Channel gates: no phone linked means no push; email follows the owner's per-person switch, except that the owner
  // always gets email for escalations and urgent items sent to himself.
  const ownerMailForced = phase === 'escalate' || todo.severity === 'urgent'
  const gated = [...out.values()]
    .map((r) => {
      const s = active.find((x) => x.id === r.staffId)!
      const mailAllowed = s.notifyEmail || (isOwnerStaff(s) && ownerMailForced)
      return { ...r, push: r.push && !!s.userId, email: r.email && mailAllowed }
    })
    .filter((r) => r.push || r.email)

  // Nothing may sit unheard: with nobody deliverable, the owner is told on both channels (anti-limbo rule 1).
  if (gated.length === 0 && owner) return [{ staffId: owner.id, push: !!owner.userId, email: true, reason: 'fallback' }]
  return gated
}
