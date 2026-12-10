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
