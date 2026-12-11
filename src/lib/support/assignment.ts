/**
 * Who may change a ticket's owner and collaborators (DECISIONS.md item 3). The database function `support_assign`
 * then checks the target is active staff and writes the event trail.
 *
 *                                       support.reply   support.manage
 *   claim an unassigned ticket                yes             yes
 *   add / remove self as collaborator         yes             yes
 *   add / remove others as collaborators   own tickets        yes
 *   reassign or unassign the owner            no              yes
 */

export type AssignRole = 'owner' | 'collaborator' | 'remove'

export interface AssignRequest {
  actorId: string
  canManage: boolean
  /** The ticket's current owner. */
  ownerId: string | null
  role: AssignRole
  /** Null with role 'owner' means unassign. */
  targetId: string | null
}

export type AssignDecision = { ok: true } | { ok: false; reason: string }

export function assignmentAllowed(r: AssignRequest): AssignDecision {
  if (r.canManage) return { ok: true }
  if (r.role === 'owner') {
    if (r.targetId === r.actorId && r.ownerId === null) return { ok: true }
    if (r.targetId === r.actorId && r.ownerId === r.actorId) return { ok: true }
    return { ok: false, reason: 'Only a support manager can reassign or unassign a ticket.' }
  }
  if (!r.targetId) return { ok: false, reason: 'Choose a teammate.' }
  if (r.targetId === r.actorId || r.ownerId === r.actorId) return { ok: true }
  return { ok: false, reason: 'You can add teammates only on tickets you own.' }
}
