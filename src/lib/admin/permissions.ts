/**
 * The admin portal's permission model. The DB (`admin_roles`) stores which permissions a role holds;
 * this catalog is the single list of permissions that exist, so a typo in a route guard fails typecheck.
 */

/** The only account that can hold the owner role. Mirrored by the `admin_guard_owner` DB trigger. */
export const OWNER_EMAIL = 'm.mousaofficial@gmail.com'

export const OWNER_ROLE = 'owner'

/**
 * TEMPORARY while the app is pre-public (BUD-94): these roles confirm risky actions with an in-app popup instead of
 * the emailed code. Matched by role key, never rank, so a custom role can't inherit it. Revert: set to [].
 * Covers every `stepUp()` call (14): users reset_data, delete, data export; staff upsert_role, set_role_permissions,
 * delete_role, role/permission change on update, reset_credentials, remove; publishing a security email; AI throttle
 * off; maintenance on; min_app_version; SMS pattern-review sign-off.
 */
export const INAPP_CONFIRM_ROLES: readonly string[] = [OWNER_ROLE, 'admin']

export const confirmsInApp = (roleKey: string | null | undefined): boolean => !!roleKey && INAPP_CONFIRM_ROLES.includes(roleKey)

export const PERMISSIONS = {
  'overview.view': 'See the executive dashboard',
  'analytics.view': 'See growth, engagement and retention analytics',
  'users.view': 'Browse and open user profiles',
  'users.pii': 'See full email, phone and location',
  'users.edit': 'Edit user notes and profile fields',
  'users.limits': 'Change a user’s limits and entitlements',
  'users.suspend': 'Suspend or restore user accounts',
  'users.logs': 'Read a user’s activity, SMS and device logs',
  'financial.request': 'Ask the owner for access to a user’s financial data (one time or permanent; every read is logged)',
  'financial.approve': 'Approve, deny, revoke and exclude financial data access',
  'dsr.manage': 'Export everything held about a person for a data request (needs a reason; every export is logged)',
  'users.tools': 'Run repair tools on a user (SMS pairing, push registrations)',
  'users.notify': 'Send a notification or a test push to a user',
  'users.security': 'Change a user’s sign-in security: password reset email, trusted devices, biometric sign-in',
  'users.reset': 'Reset a user’s account: erase all their data and start fresh',
  'users.delete': 'Permanently delete a user',
  'crashes.view': 'See app crashes and errors',
  'crashes.manage': 'Acknowledge and resolve crash reports',
  'sms.view': 'See the SMS pipeline, tracked SMS and the error queue',
  'sms.manage': 'Manage SMS templates and promotion rules',
  'leads.view': 'See website contact messages and waitlist sign-ups (retained 180 days)',
  'support.view': 'See the support queue',
  'support.reply': 'Reply to and update tickets',
  'support.manage': 'Assign, bulk-edit and delete tickets',
  'billing.view': 'See plans, memberships and trials',
  'billing.manage': 'Create plans and grant or change memberships',
  'billing.grant': 'Grant or remove Pro for a user, start or end a trial, bank Pro days, switch billing on or off',
  'sparks.manage': 'Add or remove a user’s Sparks, see their Sparks ledger, switch tier Spark gifts on or off',
  'loyalty.view': 'See loyalty tiers and balances',
  'loyalty.manage': 'Edit tiers, adjust points, set tier, streak and freezes, make or remove founders, reset loyalty, switch tiers on or off',
  'referrals.manage': 'See a user’s invites, approve or revoke an invite reward, mark a friend activated, switch invites on or off',
  'ai.cost.view': 'See AI spend by day, model and feature',
  'ai.cost.manage': 'Edit the AI price book',
  'flags.view': 'See feature flags',
  'flags.manage': 'Change feature flags and rollouts',
  'platform.view': 'See platform health and configuration',
  'platform.manage': 'Change platform configuration (AI limits, maintenance)',
  'emails.view': 'See email templates and the send log',
  'emails.manage': 'Edit, publish and test email templates',
  'staff.view': 'See staff and roles',
  'staff.manage': 'Invite staff and change their roles',
  'audit.view': 'Read the audit log',
  'security.view': 'See sessions and sign-in security events',
  'todos.create': 'Create to-dos in the Inbox',
  'todos.manage': 'See all open to-dos, assign anyone, dismiss',
  'notify.routing': 'Change who gets which notification, for roles below yours',
  'roles.manage': 'Change what roles can do, for roles below yours, granting only what you hold',
  'notify.email_optout': 'Turn admin notification email off for a teammate',
} as const

export type Permission = keyof typeof PERMISSIONS

/** Permissions only the owner holds, whatever a role says. */
export const OWNER_ONLY: readonly Permission[] = ['users.delete', 'financial.approve', 'notify.email_optout']

export const isOwnerOnly = (p: string): boolean => (OWNER_ONLY as readonly string[]).includes(p)

/** How much a permission can do: reading, acting, or something hard to undo (granting it needs step-up). */
export type PermissionLevel = 'view' | 'act' | 'danger'

const DANGER: readonly Permission[] = [
  'users.reset', 'users.delete', 'users.suspend', 'users.security', 'users.limits', 'billing.grant', 'billing.manage', 'sparks.manage',
  'loyalty.manage', 'financial.approve', 'dsr.manage', 'platform.manage', 'flags.manage', 'staff.manage', 'roles.manage', 'notify.routing',
  'emails.manage', 'notify.email_optout', 'users.pii',
]

export function permissionLevel(p: Permission): PermissionLevel {
  if (DANGER.includes(p)) return 'danger'
  return p.endsWith('.view') || p === 'financial.request' ? 'view' : 'act'
}

export interface PermissionGroup { key: string; label: string; prefixes: readonly string[] }

/** The groups the role editor shows, in order. Every key belongs to exactly one (the first group whose prefix matches). */
export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  { key: 'insights', label: 'Insights', prefixes: ['overview.', 'analytics.'] },
  { key: 'users', label: 'Users', prefixes: ['users.', 'financial.', 'dsr.'] },
  { key: 'support', label: 'Support desk & leads', prefixes: ['support.', 'leads.'] },
  { key: 'inbox', label: 'Inbox & notifications', prefixes: ['todos.', 'notify.'] },
  { key: 'health', label: 'Product health', prefixes: ['crashes.', 'sms.', 'platform.', 'emails.', 'flags.'] },
  { key: 'money', label: 'Monetization', prefixes: ['billing.', 'sparks.', 'loyalty.', 'referrals.', 'ai.'] },
  { key: 'governance', label: 'Governance', prefixes: ['staff.', 'roles.', 'audit.', 'security.'] },
]

export function permissionGroup(p: string): string {
  return PERMISSION_GROUPS.find((g) => g.prefixes.some((x) => p.startsWith(x)))?.key ?? 'governance'
}

export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[]

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(PERMISSIONS, value)
}

export type PermissionSet = ReadonlySet<string>

/** `*` is the owner's wildcard. */
export function can(perms: PermissionSet, permission: Permission): boolean {
  return perms.has('*') || perms.has(permission)
}

export function canAny(perms: PermissionSet, needed: readonly Permission[]): boolean {
  return needed.some((p) => can(perms, p))
}

/**
 * Effective permissions of a staff member: their role's plus their individual grants, minus their individual denies
 * (a deny beats both). Owner-only permissions are stripped from everyone but the owner, whom nothing here can limit.
 */
export function resolvePermissions(roleKey: string, rolePermissions: readonly string[], extra: readonly string[], denied: readonly string[] = []): Set<string> {
  if (roleKey === OWNER_ROLE) return new Set(['*'])
  const out = new Set<string>()
  for (const p of [...rolePermissions, ...extra]) {
    if (isPermission(p) && !OWNER_ONLY.includes(p) && !denied.includes(p)) out.add(p)
  }
  return out
}

/** Can `actorRank` manage someone / something at `targetRank`? Lower rank number = more powerful. */
export function outranks(actorRank: number, targetRank: number): boolean {
  return actorRank < targetRank
}
