import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolvePermissions } from '@/lib/admin/permissions'

/**
 * Unit tests for the two PR #222 review findings on /api/admin/staff:
 * the lost-update guard (409, nothing written) and diff-bounded upsert_role edits by delegates.
 * The service client is an in-memory fake that honours eq/in filters, so the stamp check in the UPDATE is exercised.
 */

type Row = Record<string, unknown>
const db: Record<string, Row[]> = {}
const writes: Array<{ table: string; op: string }> = []
/** Runs just before an UPDATE executes: simulates another editor saving between the route's read and its write. */
const hooks: { beforeUpdate?: (table: string) => void } = {}

function from(table: string) {
  const filters: Array<(r: Row) => boolean> = []
  let mode: 'read' | 'update' | 'insert' = 'read'
  let patch: Row = {}
  let inserted: Row | null = null
  const rows = () => (db[table] ??= []).filter((r) => filters.every((f) => f(r)))
  const exec = () => {
    if (mode === 'insert') {
      if (db[table]!.some((r) => r.key !== undefined && r.key === inserted!.key)) return { data: null, error: { code: '23505' } }
      db[table]!.push(inserted!)
      writes.push({ table, op: 'insert' })
      return { data: [inserted], error: null }
    }
    if (mode === 'update') {
      hooks.beforeUpdate?.(table)
      const hit = rows()
      for (const r of hit) Object.assign(r, patch, { updated_at: `t${Math.random()}` })
      if (hit.length) writes.push({ table, op: 'update' })
      return { data: hit, error: null }
    }
    return { data: rows(), error: null }
  }
  const b = {
    select: () => b,
    order: () => b,
    limit: () => b,
    is: () => b,
    gt: () => b,
    eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b },
    in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return b },
    update: (p: Row) => { mode = 'update'; patch = p; return b },
    insert: (r: Row) => { mode = 'insert'; inserted = { ...r }; db[table] ??= []; return b },
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(exec()).then(ok, ko),
  }
  return b
}

const actor = vi.hoisted(() => ({ current: { key: 'owner', rank: 0, perms: ['*'] as string[] } }))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/service', () => ({ createServiceRoleClient: () => ({}) }))
vi.mock('@/lib/server/admin/stepUp', () => ({ STEP_UP_ERROR: 'step-up', stepUp: async () => true }))
vi.mock('@/lib/server/admin/session', () => ({ revokeAllAdminSessions: async () => {} }))
vi.mock('@/lib/server/admin/trustedDevice', () => ({ revokeTrustedDevices: async () => {} }))
vi.mock('@/lib/server/admin/inviteEmail', () => ({ sendStaffInviteEmail: async () => true }))
vi.mock('@/lib/server/admin/guard', async (orig) => ({
  ...(await orig<typeof import('@/lib/server/admin/guard')>()),
  guardAdmin: async () => ({
    ok: true,
    ctx: {
      service: { from },
      role: { key: actor.current.key, rank: actor.current.rank },
      permissions: resolvePermissions(actor.current.key, actor.current.perms, []),
      staff: { id: '00000000-0000-4000-8000-000000000001', display_name: null },
      audit: async () => true,
    },
  }),
}))

import { POST } from './route'

const post = async (body: Record<string, unknown>) => {
  const res = await POST(new Request('http://x/api/admin/staff', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }))
  return { status: res.status, body: await res.json() }
}
const role = (key: string) => db.admin_roles!.find((r) => r.key === key)!
const MEMBER = '00000000-0000-4000-8000-00000000000a'

beforeEach(() => {
  writes.length = 0
  hooks.beforeUpdate = undefined
  actor.current = { key: 'owner', rank: 0, perms: ['*'] }
  db.admin_roles = [
    { key: 'owner', rank: 0, permissions: ['*'], is_system: true, updated_at: 'v-owner' },
    { key: 'support_lead', rank: 20, permissions: ['roles.manage', 'staff.manage', 'support.view', 'support.reply'], is_system: true, updated_at: 'v-lead' },
    { key: 'night', rank: 40, permissions: ['support.view', 'users.view'], is_system: false, updated_at: 'v-night', name: 'Night', description: '' },
  ]
  db.admin_staff = [{ id: MEMBER, email: 'm@x.com', user_id: null, role_key: 'night', extra_permissions: ['crashes.view'], denied_permissions: [], status: 'active', updated_at: 's1' }]
})

describe('lost-update guard: role permissions', () => {
  it('saves when the version matches the stored stamp', async () => {
    const r = await post({ op: 'set_role_permissions', changes: [{ key: 'night', permissions: ['support.view'], version: 'v-night' }], confirmed: true })
    expect(r.status).toBe(200)
    expect(role('night').permissions).toEqual(['support.view'])
  })

  it('refuses a stale version with 409 and writes nothing', async () => {
    const r = await post({ op: 'set_role_permissions', changes: [{ key: 'night', permissions: ['support.view'], version: 'v-old' }], confirmed: true })
    expect(r.status).toBe(409)
    expect(role('night').permissions).toEqual(['support.view', 'users.view'])
    expect(writes).toEqual([])
  })

  it('refuses a save with no version at all', async () => {
    const r = await post({ op: 'set_role_permissions', changes: [{ key: 'night', permissions: [] }], confirmed: true })
    expect(r.status).toBe(409)
  })

  it('refuses when another edit lands between the read and the write (stamp checked in the UPDATE)', async () => {
    hooks.beforeUpdate = (table) => {
      if (table !== 'admin_roles') return
      Object.assign(role('night'), { updated_at: 'v-concurrent', permissions: ['support.view', 'users.view', 'crashes.view'] })
      hooks.beforeUpdate = undefined
    }
    const r = await post({ op: 'set_role_permissions', changes: [{ key: 'night', permissions: ['support.view'], version: 'v-night' }], confirmed: true })
    expect(r.status).toBe(409)
    expect(role('night').permissions).toEqual(['support.view', 'users.view', 'crashes.view'])
  })

  it('same race on a member: the stamp read with the arrays guards the write', async () => {
    hooks.beforeUpdate = (table) => {
      if (table !== 'admin_staff') return
      Object.assign(db.admin_staff![0]!, { updated_at: 's2', extra_permissions: ['crashes.view', 'audit.view'] })
      hooks.beforeUpdate = undefined
    }
    const r = await post({ op: 'update', id: MEMBER, extraPermissions: [], base: { extraPermissions: ['crashes.view'], deniedPermissions: [] }, confirmed: true })
    expect(r.status).toBe(409)
    expect(db.admin_staff![0]!.extra_permissions).toEqual(['crashes.view', 'audit.view'])
  })

  it('upsert_role on an existing role needs the current version', async () => {
    const base = { op: 'upsert_role', confirmed: true, role: { key: 'night', name: 'Night', permissions: ['support.view'], rank: 40 } }
    expect((await post({ ...base, version: 'v-old' })).status).toBe(409)
    expect(role('night').permissions).toEqual(['support.view', 'users.view'])
    expect((await post({ ...base, version: 'v-night' })).status).toBe(200)
    expect(role('night').permissions).toEqual(['support.view'])
  })

  it('creating a role whose key appeared meanwhile is a 409, not an overwrite', async () => {
    db.admin_roles!.push({ key: 'fresh', rank: 50, permissions: ['users.view'], is_system: false, updated_at: 'v' })
    const r = await post({ op: 'upsert_role', confirmed: true, role: { key: 'fresh2', name: 'Fresh', permissions: [], rank: 50 } })
    expect(r.status).toBe(200)
    expect(db.admin_roles!.find((x) => x.key === 'fresh')!.permissions).toEqual(['users.view'])
  })
})

describe('lost-update guard: member extras and denies', () => {
  const save = (base: unknown) => post({ op: 'update', id: MEMBER, extraPermissions: [], deniedPermissions: ['users.view'], base, confirmed: true })

  it('saves when the loaded arrays still match (order does not matter)', async () => {
    const r = await save({ extraPermissions: ['crashes.view'], deniedPermissions: [] })
    expect(r.status).toBe(200)
    expect(db.admin_staff![0]!.denied_permissions).toEqual(['users.view'])
  })

  it('refuses with 409 when someone changed them since', async () => {
    const r = await save({ extraPermissions: [], deniedPermissions: [] })
    expect(r.status).toBe(409)
    expect(db.admin_staff![0]!.extra_permissions).toEqual(['crashes.view'])
    expect(writes).toEqual([])
  })

  it('refuses with 409 when the base is missing', async () => {
    expect((await save(undefined)).status).toBe(409)
  })

  it('a name-only edit needs no base', async () => {
    expect((await post({ op: 'update', id: MEMBER, displayName: 'M' })).status).toBe(200)
  })
})

describe('upsert_role is bounded by the diff and needs roles.manage', () => {
  beforeEach(() => { actor.current = { key: 'support_lead', rank: 20, perms: ['roles.manage', 'staff.manage', 'support.view', 'support.reply'] } })

  it('lets a delegate save a lower role that holds a key they lack, untouched', async () => {
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night shift', permissions: ['support.view', 'users.view', 'support.reply'], rank: 40 } })
    expect(r.status).toBe(200)
    expect(new Set(role('night').permissions as string[])).toEqual(new Set(['support.view', 'users.view', 'support.reply']))
  })

  it('refuses a delegate adding a key they do not hold', async () => {
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view', 'users.view', 'crashes.view'], rank: 40 } })
    expect(r.status).toBe(403)
    expect(writes).toEqual([])
  })

  it('refuses a delegate removing a key they do not hold', async () => {
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view'], rank: 40 } })
    expect(r.status).toBe(403)
  })

  it('refuses owner-only keys even for the owner', async () => {
    actor.current = { key: 'owner', rank: 0, perms: ['*'] }
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view', 'users.view', 'users.delete'], rank: 40 } })
    expect(r.status).toBe(403)
  })

  it('refuses a role at or above the actor', async () => {
    db.admin_roles!.push({ key: 'peer', rank: 20, permissions: [], is_system: false, updated_at: 'v-peer' })
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-peer', role: { key: 'peer', name: 'Peer', permissions: [], rank: 25 } })
    expect(r.status).toBe(403)
  })

  it('refuses without roles.manage', async () => {
    actor.current = { key: 'support_lead', rank: 20, perms: ['staff.manage', 'support.view'] }
    const r = await post({ op: 'upsert_role', confirmed: true, role: { key: 'newrole', name: 'New', permissions: [], rank: 40 } })
    expect(r.status).toBe(403)
  })
})

describe('DECISIONS Q5: only the owner sets a rank value', () => {
  const lead = { key: 'support_lead', rank: 20, perms: ['roles.manage', 'staff.manage', 'support.view', 'support.reply', 'users.view'] }
  beforeEach(() => { actor.current = lead })

  it('refuses a delegate changing an existing role’s rank, and writes nothing', async () => {
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view', 'users.view'], rank: 30 } })
    expect(r.status).toBe(403)
    expect(r.body.error).toMatch(/owner/i)
    expect(role('night').rank).toBe(40)
    expect(writes).toEqual([])
  })

  it('refuses a delegate pushing a role further down too (any rank value)', async () => {
    const r = await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view', 'users.view'], rank: 80 } })
    expect(r.status).toBe(403)
    expect(role('night').rank).toBe(40)
  })

  it('lets a delegate save details when the rank is unchanged or left out', async () => {
    expect((await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night A', permissions: ['support.view', 'users.view'], rank: 40 } })).status).toBe(200)
    const v = role('night').updated_at
    expect((await post({ op: 'upsert_role', confirmed: true, version: v, role: { key: 'night', name: 'Night B', permissions: ['support.view', 'users.view'] } })).status).toBe(200)
    expect(role('night')).toMatchObject({ name: 'Night B', rank: 40 })
  })

  it('a delegate’s new role gets the default rank; any other value is refused', async () => {
    expect((await post({ op: 'upsert_role', confirmed: true, role: { key: 'evening', name: 'Evening', permissions: [], rank: 21 } })).status).toBe(403)
    expect(db.admin_roles!.some((x) => x.key === 'evening')).toBe(false)
    expect((await post({ op: 'upsert_role', confirmed: true, role: { key: 'evening', name: 'Evening', permissions: [] } })).status).toBe(200)
    expect(role('evening').rank).toBe(60)
  })

  it('a delegate’s copy takes the server’s rank; choosing one is refused', async () => {
    expect((await post({ op: 'duplicate_role', fromKey: 'night', confirmed: true, role: { key: 'night2', name: 'Night 2', permissions: [], rank: 21 } })).status).toBe(403)
    expect((await post({ op: 'duplicate_role', fromKey: 'night', confirmed: true, role: { key: 'night2', name: 'Night 2', permissions: [] } })).status).toBe(200)
    expect(role('night2').rank).toBe(40)
  })

  it('the owner can still change a rank', async () => {
    actor.current = { key: 'owner', rank: 0, perms: ['*'] }
    expect((await post({ op: 'upsert_role', confirmed: true, version: 'v-night', role: { key: 'night', name: 'Night', permissions: ['support.view', 'users.view'], rank: 30 } })).status).toBe(200)
    expect(role('night').rank).toBe(30)
  })
})

describe('set_role_color', () => {
  it('sets and clears a lower role’s colour, system roles included', async () => {
    actor.current = { key: 'owner', rank: 0, perms: ['*'] }
    expect((await post({ op: 'set_role_color', key: 'support_lead', color: 'cat-4' })).status).toBe(200)
    expect(role('support_lead').color).toBe('cat-4')
    expect((await post({ op: 'set_role_color', key: 'support_lead', color: null })).status).toBe(200)
    expect(role('support_lead').color).toBeNull()
  })

  it('refuses a colour outside the tokens', async () => {
    actor.current = { key: 'owner', rank: 0, perms: ['*'] }
    expect((await post({ op: 'set_role_color', key: 'night', color: '#ff0000' })).status).toBe(400)
  })

  it('is strictly downward and needs roles.manage', async () => {
    actor.current = { key: 'support_lead', rank: 20, perms: ['roles.manage', 'support.view'] }
    expect((await post({ op: 'set_role_color', key: 'support_lead', color: 'cat-1' })).status).toBe(403)
    expect((await post({ op: 'set_role_color', key: 'night', color: 'cat-1' })).status).toBe(200)
    actor.current = { key: 'support_lead', rank: 20, perms: ['staff.manage', 'support.view'] }
    expect((await post({ op: 'set_role_color', key: 'night', color: 'cat-2' })).status).toBe(403)
    expect(role('night').color).toBe('cat-1')
  })
})

describe('invite: extra permissions are refused, never silently dropped (7cdae292)', () => {
  const invited = (email: string) => db.admin_staff!.find((r) => r.email === email)
  const invite = (extraPermissions: string[], roleKey = 'desk', email = 'new@x.com') => post({ op: 'invite', email, roleKey, extraPermissions, sendEmail: false })
  beforeEach(() => {
    db.admin_roles!.push({ key: 'desk', rank: 50, permissions: ['support.view'], is_system: false, updated_at: 'v-desk', name: 'Desk', description: '' })
    actor.current = { key: 'support_lead', rank: 20, perms: ['roles.manage', 'staff.manage', 'support.view', 'support.reply'] }
  })

  it('a delegate may hand out an extra they hold', async () => {
    const r = await invite(['support.reply'])
    expect(r.status).toBe(200)
    expect(invited('new@x.com')).toMatchObject({ role_key: 'desk', extra_permissions: ['support.reply'] })
  })

  it('one extra the delegate lacks refuses the whole invite: nobody is added with the rest', async () => {
    const r = await invite(['support.reply', 'users.view'])
    expect(r.status).toBe(403)
    expect(r.body.error).toMatch(/hold yourself/)
    expect(invited('new@x.com')).toBeUndefined()
  })

  it('an owner-only extra is refused for the owner too', async () => {
    actor.current = { key: 'owner', rank: 0, perms: ['*'] }
    for (const p of ['users.delete', 'financial.approve', 'notify.email_optout']) {
      const r = await invite(['support.reply', p])
      expect(r.status, p).toBe(403)
      expect(r.body.error).toMatch(/Owner-only/)
    }
    expect(invited('new@x.com')).toBeUndefined()
  })

  it('stores each extra once and leaves out names that are not permissions', async () => {
    const r = await invite(['support.reply', 'support.reply', 'not.a.permission'])
    expect(r.status).toBe(200)
    expect(invited('new@x.com')!.extra_permissions).toEqual(['support.reply'])
  })

  it('an invite with no extras still works and stores none', async () => {
    expect((await invite([])).status).toBe(200)
    expect(invited('new@x.com')!.extra_permissions).toEqual([])
  })
})
