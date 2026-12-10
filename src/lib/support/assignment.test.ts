import { describe, expect, it } from 'vitest'
import { assignmentAllowed, type AssignRequest } from './assignment'

const ME = 'me'
const OTHER = 'other'
const req = (over: Partial<AssignRequest>): AssignRequest => ({ actorId: ME, canManage: false, ownerId: null, role: 'owner', targetId: ME, ...over })

describe('assignmentAllowed: support.reply only', () => {
  it('claims an unassigned ticket', () => expect(assignmentAllowed(req({})).ok).toBe(true))
  it('cannot take a ticket someone else owns', () => expect(assignmentAllowed(req({ ownerId: OTHER })).ok).toBe(false))
  it('cannot assign a ticket to someone else', () => expect(assignmentAllowed(req({ targetId: OTHER })).ok).toBe(false))
  it('cannot unassign anyone, not even the current owner (the gap fixed in v1)', () => {
    expect(assignmentAllowed(req({ ownerId: OTHER, targetId: null })).ok).toBe(false)
    expect(assignmentAllowed(req({ ownerId: ME, targetId: null })).ok).toBe(false)
  })
  it('adds or removes self as a collaborator on any ticket', () => {
    expect(assignmentAllowed(req({ role: 'collaborator', ownerId: OTHER, targetId: ME })).ok).toBe(true)
    expect(assignmentAllowed(req({ role: 'remove', ownerId: OTHER, targetId: ME })).ok).toBe(true)
  })
  it('adds or removes others only on tickets they own', () => {
    expect(assignmentAllowed(req({ role: 'collaborator', ownerId: ME, targetId: OTHER })).ok).toBe(true)
    expect(assignmentAllowed(req({ role: 'collaborator', ownerId: OTHER, targetId: 'third' })).ok).toBe(false)
    expect(assignmentAllowed(req({ role: 'remove', ownerId: null, targetId: OTHER })).ok).toBe(false)
  })
  it('a collaborator change needs a target', () => expect(assignmentAllowed(req({ role: 'collaborator', targetId: null, ownerId: ME })).ok).toBe(false))
})

describe('assignmentAllowed: support.manage', () => {
  it('reassigns, unassigns and edits collaborators on any ticket', () => {
    expect(assignmentAllowed(req({ canManage: true, ownerId: OTHER, targetId: 'third' })).ok).toBe(true)
    expect(assignmentAllowed(req({ canManage: true, ownerId: OTHER, targetId: null })).ok).toBe(true)
    expect(assignmentAllowed(req({ canManage: true, role: 'remove', ownerId: OTHER, targetId: 'third' })).ok).toBe(true)
  })
})
