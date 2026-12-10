import { describe, expect, it } from 'vitest'
import type { Actor } from './delegation'
import { PERMISSION_KEYS } from './permissions'
import { canToggle, diffSize, levelCounts, matchesQuery, permissionDiff, setGroup, visibleGroups } from './roleEditor'

const actor = (roleKey: string, rank: number, perms: string[]): Actor => ({ roleKey, rank, permissions: new Set(perms) })
const owner = actor('owner', 0, ['*'])
const lead = actor('support_lead', 20, ['roles.manage', 'support.view', 'support.reply'])
const agentRole = { key: 'support_agent', rank: 30 }

describe('permissionDiff', () => {
  it('lists added and removed keys in catalogue order and ignores unknown keys', () => {
    const d = permissionDiff(['users.view', 'support.view', 'bogus'], ['support.view', 'support.reply', 'overview.view', 'nope'])
    expect(d).toEqual({ added: ['overview.view', 'support.reply'], removed: ['users.view'] })
    expect(diffSize(d)).toBe(3)
  })
  it('is empty when only the order changes', () => {
    expect(diffSize(permissionDiff(['a.b', 'support.view', 'users.view'], ['users.view', 'support.view']))).toBe(0)
  })
})

describe('levelCounts', () => {
  it('counts each key once by level', () => {
    expect(levelCounts(['support.view', 'support.view', 'support.reply', 'users.reset', '*'])).toEqual({ view: 1, act: 1, danger: 1 })
  })
})

describe('search and filters', () => {
  it('matches the key or the plain-language label', () => {
    expect(matchesQuery('users.pii', 'PHONE')).toBe(true)
    expect(matchesQuery('users.pii', 'pii')).toBe(true)
    expect(matchesQuery('users.pii', 'crash')).toBe(false)
    expect(matchesQuery('users.pii', '  ')).toBe(true)
  })
  it('drops empty groups and honours "show only granted"', () => {
    const groups = visibleGroups({ query: '', onlyGranted: true, granted: new Set(['support.view', 'crashes.view']) })
    expect(groups.map((g) => g.key)).toEqual(['support', 'health'])
    expect(new Set(groups.flatMap((g) => g.perms))).toEqual(new Set(['support.view', 'crashes.view']))
  })
  it('every catalogue key shows up in exactly one group with no filter', () => {
    const all = visibleGroups({ query: '', onlyGranted: false, granted: new Set() }).flatMap((g) => g.perms)
    expect(all.length).toBe(PERMISSION_KEYS.length)
    expect(new Set(all).size).toBe(PERMISSION_KEYS.length)
  })
})

describe('canToggle mirrors the server bounds', () => {
  it('owner can toggle anything but owner-only keys, on any role but the owner role', () => {
    expect(canToggle(owner, agentRole, 'users.reset')).toBe(true)
    expect(canToggle(owner, agentRole, 'users.delete')).toBe(false)
    expect(canToggle(owner, { key: 'owner', rank: 0 }, 'support.view')).toBe(false)
  })
  it('a delegate toggles only keys they hold, only on lower roles, only with roles.manage', () => {
    expect(canToggle(lead, agentRole, 'support.reply')).toBe(true)
    expect(canToggle(lead, agentRole, 'users.view')).toBe(false)
    expect(canToggle(lead, { key: 'support_lead', rank: 20 }, 'support.view')).toBe(false)
    expect(canToggle(lead, { key: 'compliance', rank: 20 }, 'support.view')).toBe(false)
    expect(canToggle(actor('x', 20, ['support.view']), agentRole, 'support.view')).toBe(false)
  })
})

describe('setGroup', () => {
  it('switches only the toggleable keys and keeps the rest', () => {
    const allowed = (p: string) => p !== 'support.manage'
    expect(new Set(setGroup(['support.manage', 'users.view'], ['support.view', 'support.reply', 'support.manage'], true, allowed))).toEqual(new Set(['support.manage', 'users.view', 'support.view', 'support.reply']))
    expect(new Set(setGroup(['support.view', 'support.manage'], ['support.view', 'support.manage'], false, allowed))).toEqual(new Set(['support.manage']))
  })
})
