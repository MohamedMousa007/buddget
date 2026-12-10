import { describe, expect, it } from 'vitest'
import { groupConversations, replyFailure, submitBlocker, userStage } from './userStage'

describe('userStage', () => {
  it('reads the stored stage first', () => {
    expect(userStage({ stage: 'in_progress', display_status: 'waiting' })).toBe('in_progress')
    expect(userStage({ stage: 'pending', display_status: 'open' })).toBe('needs_reply')
    expect(userStage({ stage: 'resolved', display_status: 'resolved' })).toBe('resolved')
    expect(userStage({ stage: 'closed', display_status: 'closed' })).toBe('closed')
  })
  it('an open ticket the team answered last needs the user', () => {
    expect(userStage({ stage: 'open', display_status: 'waiting' })).toBe('needs_reply')
    expect(userStage({ stage: 'open', display_status: 'open' })).toBe('received')
  })
  it('falls back to display_status on a server without stage', () => {
    expect(userStage({ display_status: 'open' })).toBe('received')
    expect(userStage({ display_status: 'waiting' })).toBe('needs_reply')
    expect(userStage({ display_status: 'resolved' })).toBe('resolved')
    expect(userStage({ stage: null, display_status: 'closed' })).toBe('closed')
  })
})

describe('groupConversations', () => {
  it('orders the groups reply, open, done, keeps row order and drops empty groups', () => {
    const rows = [
      { n: 1, stage: 'closed', display_status: 'closed' as const },
      { n: 2, stage: 'in_progress', display_status: 'waiting' as const },
      { n: 3, stage: 'pending', display_status: 'waiting' as const },
      { n: 4, stage: 'open', display_status: 'open' as const },
      { n: 5, stage: 'resolved', display_status: 'resolved' as const },
    ]
    expect(groupConversations(rows).map((g) => [g.group, g.rows.map((r) => r.n)])).toEqual([
      ['reply', [3]],
      ['open', [2, 4]],
      ['done', [1, 5]],
    ])
    expect(groupConversations([rows[0]!]).map((g) => g.group)).toEqual(['done'])
    expect(groupConversations([])).toEqual([])
  })
})

describe('submitBlocker', () => {
  const ok = { topic: 'problem' as const, message: 'The balance is wrong', uploading: false, online: true }
  it('needs a topic first: there is no default', () => {
    expect(submitBlocker({ ...ok, topic: null })).toBe('topic')
  })
  it('needs at least 10 characters, trimmed', () => {
    expect(submitBlocker({ ...ok, message: '  short    ' })).toBe('length')
    expect(submitBlocker({ ...ok, message: '1234567890' })).toBeNull()
  })
  it('waits for uploads, then for a connection', () => {
    expect(submitBlocker({ ...ok, uploading: true })).toBe('uploading')
    expect(submitBlocker({ ...ok, online: false })).toBe('offline')
    expect(submitBlocker(ok)).toBeNull()
  })
})

describe('replyFailure', () => {
  it('tells the reopen limit from a closed conversation', () => {
    expect(replyFailure(409, { error: 'reopen_limit' })).toBe('reopen_limit')
    expect(replyFailure(409, { error: 'This request is closed' })).toBe('closed')
    expect(replyFailure(409, null)).toBe('closed')
  })
  it('anything else is a plain failure to retry', () => {
    expect(replyFailure(500, { error: 'reopen_limit' })).toBe('failed')
    expect(replyFailure(429, null)).toBe('failed')
  })
})
