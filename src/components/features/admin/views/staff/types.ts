import type { Actor } from '@/lib/admin/delegation'

export interface Member {
  id: string; email: string; user_id: string | null; display_name: string | null; department: string | null; role_key: string
  extra_permissions: string[]; denied_permissions: string[]; status: 'active' | 'suspended'; created_at: string; last_login_at: string | null
  secured: boolean; liveSessions: number; isOwner: boolean
}
/** `updated_at` is echoed back verbatim on save (lost-update guard); never parse it, JS dates drop the microseconds. */
export interface Role { key: string; name: string; description: string; rank: number; permissions: string[]; is_system: boolean; color?: string | null; updated_at?: string }
export interface StaffData {
  staff: Member[]; roles: Role[]; routeCounts?: Record<string, number>; permissions: Record<string, string>; ownerOnly: string[]; actorRank: number; ownerEmail: string
  actorIsOwner: boolean; actorRoleKey: string; actorPermissions: string[]
}

export const actorOf = (d: StaffData): Actor => ({ roleKey: d.actorRoleKey, rank: d.actorRank, permissions: new Set(d.actorIsOwner ? ['*'] : d.actorPermissions) })
export const holds = (d: StaffData, p: string): boolean => d.actorIsOwner || d.actorPermissions.includes(p)
export const memberName = (m: Pick<Member, 'display_name' | 'email'>): string => m.display_name?.trim() || m.email
