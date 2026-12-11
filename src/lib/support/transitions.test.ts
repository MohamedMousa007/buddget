import { describe, expect, it } from 'vitest'
import { checkTransition, legacyStatus, REOPEN_LIMIT, statusAfterUserReply, TICKET_STATUSES, transitionError, type TicketStatus } from './transitions'

// The same matrix was run live against support_transition (migration 0395) in a rolled-back transaction on 2026-12-10;
// this table is that result, so the TypeScript copy and the SQL function cannot drift silently.
const ALLOWED: Record<'user' | 'staff', string[]> = {
  user: ['open>closed', 'in_progress>closed', 'pending>open', 'pending>closed', 'resolved>open', 'resolved>closed'],
  staff: [
    'open>in_progress', 'open>pending', 'open>resolved', 'open>closed',
    'in_progress>open', 'in_progress>pending', 'in_progress>resolved', 'in_progress>closed',
    'pending>open', 'pending>in_progress', 'pending>resolved', 'pending>closed',
    'resolved>open', 'resolved>in_progress', 'resolved>closed',
    'closed>open',
  ],
}

describe('checkTransition', () => {
  for (const actor of ['user', 'staff'] as const) {
    for (const from of TICKET_STATUSES) {
      for (const to of TICKET_STATUSES) {
        if (from === to) continue
        const expected = ALLOWED[actor].includes(`${from}>${to}`)
        it(`${actor}: ${from} -> ${to} is ${expected ? 'allowed' : 'refused'}`, () => {
          expect(checkTransition(from, to, actor).ok).toBe(expected)
        })
      }
    }
  }

  it('system acts with staff rights (the Linear webhook)', () => {
    expect(checkTransition('in_progress', 'resolved', 'system').ok).toBe(true)
    expect(checkTransition('closed', 'resolved', 'system').ok).toBe(false)
  })

  it('moving to the current status is a no-op, never an error', () => {
    for (const s of TICKET_STATUSES) expect(checkTransition(s, s, 'user')).toEqual({ ok: true, reopening: false })
  })

  it('a user cannot reopen a closed ticket; staff can', () => {
    expect(checkTransition('closed', 'open', 'user')).toEqual({ ok: false, reason: 'invalid_transition' })
    expect(checkTransition('closed', 'open', 'staff')).toEqual({ ok: true, reopening: true })
  })

  it(`"Still need help" reopens at most ${REOPEN_LIMIT} times for the user, never limited for staff`, () => {
    expect(checkTransition('resolved', 'open', 'user', REOPEN_LIMIT - 1)).toEqual({ ok: true, reopening: true })
    expect(checkTransition('resolved', 'open', 'user', REOPEN_LIMIT)).toEqual({ ok: false, reason: 'reopen_limit' })
    expect(checkTransition('resolved', 'open', 'staff', 10).ok).toBe(true)
  })

  it('only leaving resolved/closed counts as a reopen', () => {
    expect(checkTransition('pending', 'open', 'user')).toEqual({ ok: true, reopening: false })
    expect(checkTransition('resolved', 'in_progress', 'staff')).toEqual({ ok: true, reopening: true })
  })
})

describe('statusAfterUserReply', () => {
  const cases: Array<[TicketStatus, TicketStatus | null]> = [
    ['open', 'open'],
    ['in_progress', 'in_progress'],
    ['pending', 'open'],
    ['resolved', 'open'],
    ['closed', null],
  ]
  it.each(cases)('%s -> %s', (from, to) => expect(statusAfterUserReply(from)).toBe(to))
})

describe('legacyStatus', () => {
  it('old clients never see in_progress; everything else passes through', () => {
    expect(legacyStatus('in_progress')).toBe('open')
    for (const s of ['open', 'pending', 'resolved', 'closed']) expect(legacyStatus(s)).toBe(s)
  })
})

describe('transitionError', () => {
  it('maps the SQL errors to HTTP answers without leaking details', () => {
    expect(transitionError('ERROR: not_found')).toEqual({ status: 404, error: 'Not found' })
    expect(transitionError('reopen_limit')).toEqual({ status: 409, error: 'reopen_limit' })
    expect(transitionError('invalid_transition')).toEqual({ status: 409, error: 'invalid_transition' })
    expect(transitionError('connection reset')).toEqual({ status: 500, error: 'Could not update the ticket' })
  })
})
