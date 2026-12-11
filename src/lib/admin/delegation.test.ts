import { describe, expect, it } from 'vitest'
import { RANK_OWNER_ONLY, canManageRole, checkMemberOverrides, checkPermissionDiff, checkRank, checkRoleAssignment, checkRolePermissions, checkRouteEdit, defaultNewRoleRank, type Actor } from './delegation'
import { resolvePermissions } from './permissions'

const owner: Actor = { roleKey: 'owner', rank: 0, permissions: resolvePermissions('owner', [], []) }
const admin: Actor = { roleKey: 'admin', rank: 10, permissions: new Set(['roles.manage', 'staff.manage', 'notify.routing', 'support.view', 'support.reply', 'users.view', 'users.reset']) }
const lead: Actor = { roleKey: 'support_lead', rank: 20, permissions: new Set(['roles.manage', 'support.view', 'support.reply']) }

const agent = { key: 'support_agent', rank: 30 }
const engineer = { key: 'engineer', rank: 20 }

describe('canManageRole: strictly downward', () => {
  it('the owner manages every role but the owner role', () => {
    expect(canManageRole(owner, { key: 'admin', rank: 10 })).toBe(true)
    expect(canManageRole(owner, { key: 'owner', rank: 0 })).toBe(false)
  })
  it('a delegate manages only roles ranked strictly below their own', () => {
    expect(canManageRole(lead, agent)).toBe(true)
    expect(canManageRole(lead, engineer)).toBe(false) // a peer at the same rank (20)
    expect(canManageRole(lead, { key: 'support_lead', rank: 20 })).toBe(false) // their own role
    expect(canManageRole(lead, { key: 'admin', rank: 10 })).toBe(false)
    expect(canManageRole(admin, { key: 'owner', rank: 0 })).toBe(false)
  })
  it('no two rank-20 system roles can touch each other', () => {
    const peers = ['compliance', 'engineer', 'growth', 'finance', 'data_ai', 'product', 'support_lead']
    for (const a of peers) for (const b of peers) {
      expect(canManageRole({ roleKey: a, rank: 20, permissions: new Set(['roles.manage']) }, { key: b, rank: 20 })).toBe(false)
    }
  })
})

describe('checkPermissionDiff: only what you hold, only what changes', () => {
  it('lets a delegate grant and remove keys they hold', () => {
    const v = checkPermissionDiff(lead, ['support.view'], ['support.view', 'support.reply'])
    expect(v).toMatchObject({ ok: true, added: ['support.reply'], removed: [] })
  })
  it('refuses a key the delegate lacks, added or removed', () => {
    expect(checkPermissionDiff(lead, [], ['billing.grant']).ok).toBe(false)
    expect(checkPermissionDiff(lead, ['billing.grant'], []).ok).toBe(false)
  })
  it('leaves untouched keys alone, even ones the delegate lacks', () => {
    expect(checkPermissionDiff(lead, ['billing.grant', 'support.view'], ['billing.grant']).ok).toBe(true)
  })
  it('never grants an owner-only key, even for the owner', () => {
    for (const p of ['users.delete', 'financial.approve', 'notify.email_optout']) {
      expect(checkPermissionDiff(owner, [], [p]).ok).toBe(false)
      expect(checkPermissionDiff(admin, [], [p]).ok).toBe(false)
    }
  })
  it('refuses unknown keys', () => {
    expect(checkPermissionDiff(owner, [], ['nope.view']).ok).toBe(false)
  })
  it('asks for step-up when a danger key is granted', () => {
    expect(checkPermissionDiff(admin, [], ['users.reset'])).toMatchObject({ ok: true, needsStepUp: true })
    expect(checkPermissionDiff(admin, [], ['support.view'])).toMatchObject({ ok: true, needsStepUp: false })
  })
  it('a delegate can pass roles.manage further down (the rank bound stops any climb)', () => {
    expect(checkRolePermissions(lead, agent, [], ['roles.manage']).ok).toBe(true)
  })
})

describe('checkRolePermissions', () => {
  it('refuses a role at or above the actor even with held keys', () => {
    expect(checkRolePermissions(lead, engineer, [], ['support.view']).ok).toBe(false)
    expect(checkRolePermissions(lead, { key: 'support_lead', rank: 20 }, [], ['support.view']).ok).toBe(false)
  })
})

describe('checkMemberOverrides: extras and denies', () => {
  const base = { extraBefore: [], extraAfter: [], deniedBefore: [], deniedAfter: [] }
  it('bounds extras like role grants', () => {
    expect(checkMemberOverrides(lead, agent, { ...base, extraAfter: ['support.reply'] }).ok).toBe(true)
    expect(checkMemberOverrides(lead, agent, { ...base, extraAfter: ['billing.grant'] }).ok).toBe(false)
  })
  it('removing a deny is a grant: only for keys the actor holds', () => {
    expect(checkMemberOverrides(lead, agent, { ...base, deniedBefore: ['billing.grant'] }).ok).toBe(false)
    expect(checkMemberOverrides(lead, agent, { ...base, deniedBefore: ['support.reply'] })).toMatchObject({ ok: true, added: ['support.reply'] })
  })
  it('adding a deny also needs the key', () => {
    expect(checkMemberOverrides(lead, agent, { ...base, deniedAfter: ['billing.grant'] }).ok).toBe(false)
  })
  it('refuses a member at or above the actor', () => {
    expect(checkMemberOverrides(lead, engineer, { ...base, extraAfter: ['support.view'] }).ok).toBe(false)
    expect(checkMemberOverrides(owner, { key: 'owner', rank: 0 }, { ...base, deniedAfter: ['users.view'] }).ok).toBe(false)
  })
  it('lifting a deny on a danger key needs step-up', () => {
    expect(checkMemberOverrides(admin, agent, { ...base, deniedBefore: ['users.reset'] })).toMatchObject({ ok: true, needsStepUp: true })
  })
})

describe('checkRoleAssignment: no escalation by moving people', () => {
  it('refuses moving a member into a role at or above the actor', () => {
    expect(checkRoleAssignment(lead, agent, { key: 'engineer', rank: 20, permissions: [] }).ok).toBe(false)
    expect(checkRoleAssignment(admin, agent, { key: 'owner', rank: 0, permissions: [] }).ok).toBe(false)
  })
  it('refuses a role holding a key the actor lacks', () => {
    expect(checkRoleAssignment(lead, agent, { key: 'viewer', rank: 90, permissions: ['billing.view'] }).ok).toBe(false)
    expect(checkRoleAssignment(lead, agent, { key: 'viewer', rank: 90, permissions: ['support.view'] }).ok).toBe(true)
  })
  it('refuses moving someone who is at or above the actor', () => {
    expect(checkRoleAssignment(lead, engineer, { key: 'viewer', rank: 90, permissions: [] }).ok).toBe(false)
  })
  it('edit a lower role then be moved into it: the role can only hold what the editor held', () => {
    // The lead edits support_agent; whatever they add they already hold, so being moved into it later grants nothing new.
    const v = checkRolePermissions(lead, agent, [], ['support.view', 'billing.grant'])
    expect(v.ok).toBe(false)
  })
})

describe('checkRouteEdit', () => {
  it('needs notify.routing and a lower role', () => {
    expect(checkRouteEdit(admin, agent).ok).toBe(true)
    expect(checkRouteEdit(admin, { key: 'admin', rank: 10 }).ok).toBe(false)
    expect(checkRouteEdit(lead, agent).ok).toBe(false)
    expect(checkRouteEdit(owner, { key: 'admin', rank: 10 }).ok).toBe(true)
    expect(checkRouteEdit(owner, { key: 'owner', rank: 0 }).ok).toBe(false)
  })
})

describe('checkRank: only the owner sets a rank value (Q5)', () => {
  const owner: Actor = { roleKey: 'owner', rank: 0, permissions: new Set(['*']) }
  const lead: Actor = { roleKey: 'support_lead', rank: 20, permissions: new Set(['roles.manage']) }

  it('a delegate keeps the stored rank of an existing role', () => {
    expect(checkRank(lead, 40, undefined, 60)).toEqual({ ok: true, rank: 40 })
    expect(checkRank(lead, 40, 40, 60)).toEqual({ ok: true, rank: 40 })
    expect(checkRank(lead, 40, 41, 60)).toEqual({ ok: false, reason: RANK_OWNER_ONLY })
    expect(checkRank(lead, 40, 39.5, 60)).toEqual({ ok: false, reason: RANK_OWNER_ONLY })
  })

  it('a delegate’s new role gets the fallback, nothing else', () => {
    expect(checkRank(lead, null, undefined, 60)).toEqual({ ok: true, rank: 60 })
    expect(checkRank(lead, null, 60, 60)).toEqual({ ok: true, rank: 60 })
    expect(checkRank(lead, null, 99, 60).ok).toBe(false)
  })

  it('the owner picks any rank of 1 or more', () => {
    expect(checkRank(owner, 40, 15, 60)).toEqual({ ok: true, rank: 15 })
    expect(checkRank(owner, null, undefined, 40)).toEqual({ ok: true, rank: 40 })
    expect(checkRank(owner, 40, 0, 60).ok).toBe(false)
    expect(checkRank(owner, 40, Number.NaN, 60).ok).toBe(false)
  })

  it('the default for a new role sits well below its creator', () => {
    expect(defaultNewRoleRank(20)).toBe(60)
  })
})
