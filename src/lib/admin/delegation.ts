import { OWNER_ROLE, isOwnerOnly, isPermission, permissionLevel, type Permission } from './permissions'

/**
 * Delegated management, strictly downward (DECISIONS Q5). The owner is the root of every grant. Anyone else acts only on
 * roles ranked strictly below their own (never their own role, a peer, a higher role or the owner) and changes only
 * permissions they hold themselves. Owner-only keys are never grantable. Every write path (role permissions, member
 * extras and denies, member role, notification routes) goes through these checks, so the bounds live in one place.
 */

export interface Actor {
  roleKey: string
  rank: number
  /** Effective permissions (after denies). */
  permissions: ReadonlySet<string>
}

export interface RoleRef {
  key: string
  rank: number
}

export type Verdict = { ok: true; added: Permission[]; removed: Permission[]; needsStepUp: boolean } | { ok: false; reason: string }

export const isOwnerActor = (a: Actor): boolean => a.roleKey === OWNER_ROLE || a.permissions.has('*')

/** May the actor change anything that belongs to this role (its permissions, its routes, its members)? */
export function canManageRole(a: Actor, target: RoleRef): boolean {
  if (target.key === OWNER_ROLE) return false
  if (isOwnerActor(a)) return true
  return target.key !== a.roleKey && a.rank < target.rank
}

const holds = (a: Actor, p: string): boolean => isOwnerActor(a) || a.permissions.has(p)

/**
 * Checks a change from `before` to `after`. Only the keys that change are bounded, so a delegate can save a lower role
 * that already holds a key they lack, as long as they don't touch that key. Removing a key counts as a change too: you
 * cannot take away what you could not give.
 */
export function checkPermissionDiff(a: Actor, before: readonly string[], after: readonly string[]): Verdict {
  const was = new Set(before)
  const now = new Set(after)
  const added = [...now].filter((p) => !was.has(p))
  const removed = [...was].filter((p) => !now.has(p))
  for (const p of [...added, ...removed]) {
    if (!isPermission(p)) return { ok: false, reason: `Unknown permission ${p}.` }
    if (isOwnerOnly(p) && added.includes(p)) return { ok: false, reason: 'Owner-only permissions can never be granted.' }
    if (!holds(a, p)) return { ok: false, reason: 'You can only grant or remove permissions you hold yourself.' }
  }
  return {
    ok: true,
    added: added as Permission[],
    removed: removed as Permission[],
    needsStepUp: added.some((p) => isPermission(p) && permissionLevel(p) === 'danger'),
  }
}

/** Changing what a role can do. */
export function checkRolePermissions(a: Actor, role: RoleRef, before: readonly string[], after: readonly string[]): Verdict {
  if (!canManageRole(a, role)) return { ok: false, reason: 'You can only change roles ranked below your own.' }
  return checkPermissionDiff(a, before, after)
}

/**
 * Changing a member's extras or denies. Adding a deny takes a key away and removing one gives it back, so both are
 * bounded like grants. Denies on the owner are blocked here and by the DB trigger.
 */
export function checkMemberOverrides(
  a: Actor,
  memberRole: RoleRef,
  change: { extraBefore: readonly string[]; extraAfter: readonly string[]; deniedBefore: readonly string[]; deniedAfter: readonly string[] },
): Verdict {
  if (!canManageRole(a, memberRole)) return { ok: false, reason: 'That person is at or above your level.' }
  const extra = checkPermissionDiff(a, change.extraBefore, change.extraAfter)
  if (!extra.ok) return extra
  const denied = checkPermissionDiff(a, change.deniedBefore, change.deniedAfter)
  if (!denied.ok) return denied
  return {
    ok: true,
    added: [...extra.added, ...denied.removed],
    removed: [...extra.removed, ...denied.added],
    // Lifting a deny on a danger key grants it again.
    needsStepUp: extra.needsStepUp || denied.removed.some((p) => permissionLevel(p) === 'danger'),
  }
}

/** Moving a member from one role into another: both must be below the actor, and the actor must hold all of the new role. */
export function checkRoleAssignment(a: Actor, from: RoleRef | null, to: RoleRef & { permissions: readonly string[] }): { ok: true } | { ok: false; reason: string } {
  if (from && !canManageRole(a, from)) return { ok: false, reason: 'That person is at or above your level.' }
  if (!canManageRole(a, to)) return { ok: false, reason: 'You can only assign roles below your own.' }
  if (!isOwnerActor(a) && !to.permissions.every((p) => isPermission(p) && a.permissions.has(p))) {
    return { ok: false, reason: 'You can only assign a role whose permissions you hold yourself.' }
  }
  return { ok: true }
}

/** Editing which events a role hears about. */
export function checkRouteEdit(a: Actor, role: RoleRef): { ok: true } | { ok: false; reason: string } {
  if (!holds(a, 'notify.routing')) return { ok: false, reason: 'Your role does not allow this.' }
  return canManageRole(a, role) ? { ok: true } : { ok: false, reason: 'You can only change notifications for roles below your own.' }
}

/** Rank a new role gets when the creator does not (or may not) choose one: well below the creator. */
export const defaultNewRoleRank = (creatorRank: number): number => creatorRank + 40

export const RANK_OWNER_ONLY = 'Only the owner can set or change a role’s rank.'

/**
 * Setting a role's rank (DECISIONS Q5: a delegate never sets a rank value). The owner may pick any rank of 1 or more.
 * Anyone else keeps an existing role's rank, and a role they create or copy gets `fallback`; sending any other value is
 * refused rather than silently ignored, so the editor and the API agree on what was saved.
 */
export function checkRank(a: Actor, current: number | null, requested: number | undefined, fallback: number): { ok: true; rank: number } | { ok: false; reason: string } {
  const want = requested === undefined ? undefined : Math.floor(requested)
  if (want !== undefined && !Number.isFinite(want)) return { ok: false, reason: 'Rank must be a whole number.' }
  if (isOwnerActor(a)) {
    const rank = want ?? current ?? fallback
    return rank >= 1 ? { ok: true, rank } : { ok: false, reason: 'Rank must be 1 or more.' }
  }
  const keep = current ?? fallback
  if (want !== undefined && want !== keep) return { ok: false, reason: RANK_OWNER_ONLY }
  return { ok: true, rank: keep }
}
