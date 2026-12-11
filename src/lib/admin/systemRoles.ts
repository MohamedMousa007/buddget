import type { Permission } from './permissions'

/**
 * What each system role holds out of the box: the 0123 and 0168 seeds plus every later migration that appended to them
 * (0136, 0158, 0170, 0172, 0173, 0184, 0187, 0206, 0238, 0313, 0390). Matched against the live rows on 2026-12-10.
 * "Reset to defaults" in the role editor loads this into the draft; it saves through the normal, delegation-bounded
 * diff. When a migration adds a permission to a system role, add it here too (systemRoles.test.ts checks the catalogue).
 */
export const SYSTEM_ROLE_DEFAULTS: Readonly<Record<string, readonly Permission[]>> = {
  admin: [
    'overview.view', 'analytics.view', 'users.view', 'users.pii', 'users.edit', 'users.limits', 'users.suspend', 'users.logs', 'users.tools',
    'users.notify', 'users.security', 'users.reset', 'financial.request', 'dsr.manage', 'sms.view', 'sms.manage', 'support.view', 'support.reply',
    'support.manage', 'leads.view', 'billing.view', 'billing.manage', 'billing.grant', 'sparks.manage', 'loyalty.view', 'loyalty.manage',
    'referrals.manage', 'ai.cost.view', 'ai.cost.manage', 'crashes.view', 'crashes.manage', 'flags.view', 'flags.manage', 'platform.view',
    'platform.manage', 'emails.view', 'emails.manage', 'staff.view', 'staff.manage', 'audit.view', 'security.view', 'todos.create',
  ],
  support_lead: [
    'overview.view', 'analytics.view', 'users.view', 'users.pii', 'users.edit', 'users.limits', 'users.suspend', 'users.logs', 'users.tools',
    'users.notify', 'users.security', 'financial.request', 'dsr.manage', 'sms.view', 'support.view', 'support.reply', 'support.manage', 'leads.view',
    'billing.view', 'loyalty.view', 'emails.view', 'audit.view', 'todos.create',
  ],
  support_agent: ['users.view', 'users.logs', 'users.tools', 'sms.view', 'support.view', 'support.reply', 'todos.create'],
  engineer: [
    'overview.view', 'analytics.view', 'users.view', 'users.logs', 'sms.view', 'sms.manage', 'flags.view', 'flags.manage', 'platform.view',
    'platform.manage', 'security.view', 'audit.view', 'emails.view', 'emails.manage', 'ai.cost.view', 'crashes.view', 'crashes.manage', 'todos.create',
  ],
  finance: ['overview.view', 'analytics.view', 'users.view', 'billing.view', 'billing.manage', 'loyalty.view', 'ai.cost.view', 'ai.cost.manage', 'todos.create'],
  growth: ['overview.view', 'analytics.view', 'users.view', 'billing.view', 'loyalty.view', 'loyalty.manage', 'flags.view', 'emails.view', 'leads.view', 'todos.create'],
  viewer: ['overview.view', 'analytics.view', 'todos.create'],
  product: ['overview.view', 'analytics.view', 'users.view', 'support.view', 'billing.view', 'loyalty.view', 'flags.view', 'todos.create'],
  data_ai: ['overview.view', 'analytics.view', 'sms.view', 'flags.view', 'platform.view', 'ai.cost.view', 'crashes.view', 'crashes.manage', 'todos.create'],
  compliance: ['overview.view', 'users.view', 'users.pii', 'support.view', 'audit.view', 'security.view', 'dsr.manage', 'financial.request', 'todos.create'],
}

export const systemDefaults = (roleKey: string): readonly Permission[] | null => SYSTEM_ROLE_DEFAULTS[roleKey] ?? null
