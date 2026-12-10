import { describe, expect, it } from 'vitest'
import type { Actor } from './delegation'
import { PERMISSION_KEYS } from './permissions'
import { ROUTABLE_EVENTS, canToggle, diffSize, levelCounts, matchesQuery, permissionDiff, resetDraft, routedEventCounts, setGroup, visibleGroups } from './roleEditor'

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

describe('routedEventCounts', () => {
  it('counts every routable event as on unless both channels are off', () => {
    const [a, b] = ROUTABLE_EVENTS
    const counts = routedEventCounts(['x', 'y'], [
      { role_key: 'x', event_key: a!.key, push: false, email: false },
      { role_key: 'x', event_key: b!.key, push: false, email: true },
      { role_key: 'y', event_key: 'access.financial_request', push: false, email: false },
    ])
    expect(counts).toEqual({ x: ROUTABLE_EVENTS.length - 1, y: ROUTABLE_EVENTS.length })
  })

  it('leaves out manual to-dos and owner-only events', () => {
    expect(ROUTABLE_EVENTS.some((e) => e.key === 'manual' || e.forcedPermission)).toBe(false)
  })
})

describe('resetDraft', () => {
  it('moves only the keys the actor may toggle toward the defaults', () => {
    const toggleable = (p: string) => canToggle(lead, agentRole, p as never)
    const next = resetDraft(['support.view', 'users.view', 'crashes.view'], ['support.view', 'support.reply', 'users.view'], toggleable)
    // support.reply is held by the lead, so it is added; users.view and crashes.view are not, so they stay as stored.
    expect(new Set(next)).toEqual(new Set(['support.view', 'support.reply', 'users.view', 'crashes.view']))
  })

  it('for the owner it is exactly the defaults', () => {
    const next = resetDraft(['support.view', 'crashes.view'], ['users.view'], (p) => canToggle(owner, agentRole, p))
    expect(next).toEqual(['users.view'])
  })
})
