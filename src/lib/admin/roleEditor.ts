import { canManageRole, isOwnerActor, type Actor, type RoleRef } from './delegation'
import { PERMISSIONS, PERMISSION_GROUPS, PERMISSION_KEYS, isOwnerOnly, isPermission, permissionGroup, permissionLevel, type Permission, type PermissionLevel } from './permissions'

/** Pure helpers behind the full-page role editor (search, group switches, the pending diff, level counts). */

export interface PermissionDiff { added: Permission[]; removed: Permission[] }

/** What saving `after` over `before` would change, in catalogue order. Unknown keys are ignored. */
export function permissionDiff(before: readonly string[], after: readonly string[]): PermissionDiff {
  const was = new Set(before)
  const now = new Set(after)
  return {
    added: PERMISSION_KEYS.filter((p) => now.has(p) && !was.has(p)),
    removed: PERMISSION_KEYS.filter((p) => was.has(p) && !now.has(p)),
  }
}

export const diffSize = (d: PermissionDiff): number => d.added.length + d.removed.length

/** "12 view · 6 act · 1 danger" for the roles list. The owner's wildcard counts as everything. */
export function levelCounts(perms: readonly string[]): Record<PermissionLevel, number> {
  const out: Record<PermissionLevel, number> = { view: 0, act: 0, danger: 0 }
  for (const p of new Set(perms)) if (isPermission(p)) out[permissionLevel(p)]++
  return out
}

/** Search by key or plain-language label, case-insensitive. */
export function matchesQuery(p: Permission, query: string): boolean {
  const q = query.trim().toLowerCase()
  return !q || p.toLowerCase().includes(q) || PERMISSIONS[p].toLowerCase().includes(q)
}

export interface PermissionFilter { query: string; onlyGranted: boolean; granted: ReadonlySet<string> }

/** The editor's groups with the rows that pass the filter; empty groups are dropped. */
export function visibleGroups(filter: PermissionFilter): Array<{ key: string; label: string; perms: Permission[] }> {
  return PERMISSION_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    perms: PERMISSION_KEYS.filter((p) => permissionGroup(p) === g.key && matchesQuery(p, filter.query) && (!filter.onlyGranted || filter.granted.has(p))),
  })).filter((g) => g.perms.length > 0)
}

/** May the actor switch this key on this role? Mirrors the server's delegation check (rank, held keys, owner-only). */
export function canToggle(a: Actor, role: RoleRef, p: Permission): boolean {
  if (isOwnerOnly(p) || !canManageRole(a, role)) return false
  return isOwnerActor(a) || (a.permissions.has('roles.manage') && a.permissions.has(p))
}

/** A group's master switch: sets every key the actor may toggle, leaves the rest as they are. */
export function setGroup(current: readonly string[], keys: readonly Permission[], on: boolean, toggleable: (p: Permission) => boolean): string[] {
  const next = new Set(current)
  for (const p of keys) {
    if (!toggleable(p)) continue
    if (on) next.add(p)
    else next.delete(p)
  }
  return [...next]
}
