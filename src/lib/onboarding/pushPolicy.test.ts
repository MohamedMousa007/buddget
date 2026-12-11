import { describe, expect, it } from 'vitest'
import { deferPushPrompt, journeyHoldsPush, pushBootAction } from './pushPolicy'

const base = { v: 1 as const, step: 4, startedAt: '2026-11-01T10:00:00Z' }

describe('deferPushPrompt', () => {
  it('holds the prompt while the journey is open, so it is asked with context', () => {
    expect(deferPushPrompt(base, true)).toBe(true)
  })
  it('asks an account that has never answered', () => {
    expect(deferPushPrompt(undefined, false)).toBe(false)
    expect(deferPushPrompt(base, false)).toBe(false)
  })
  it('never asks again after "not now", however long ago', () => {
    expect(deferPushPrompt({ ...base, push: 'later', pushLaterAt: '2026-11-10T10:00:00Z' }, false)).toBe(true)
    expect(deferPushPrompt({ ...base, push: 'later', pushLaterAt: '2025-10-10T10:00:00Z' }, false)).toBe(true)
  })
})

describe('pushBootAction', () => {
  it('never shows the OS dialog cold: a phone that was not asked gets the pre-prompt first', () => {
    expect(pushBootAction('prompt', undefined, false, false)).toBe('ask')
  })
  it('registers silently once the OS permission is already granted', () => {
    expect(pushBootAction('granted', undefined, false, false)).toBe('register')
  })
  it('leaves a denied phone and an opted-out account alone', () => {
    expect(pushBootAction('denied', undefined, false, false)).toBe('skip')
    expect(pushBootAction('granted', undefined, false, true)).toBe('skip')
  })
  it('holds the pre-prompt while the journey is open and after any "not now"', () => {
    expect(pushBootAction('prompt', base, true, false)).toBe('skip')
    expect(pushBootAction('prompt', { ...base, push: 'later', pushLaterAt: '2026-11-10T10:00:00Z' }, false, false)).toBe('skip')
    expect(pushBootAction('prompt', { ...base, push: 'later', pushLaterAt: '2025-01-10T10:00:00Z' }, false, false)).toBe('skip')
  })
})

describe('journeyHoldsPush', () => {
  it('holds the boot pre-prompt for an open journey, but not for a paused tour', () => {
    expect(journeyHoldsPush('resume', base)).toBe(true)
    expect(journeyHoldsPush('resume', { ...base, tour: { stop: 'income', paused: true, status: {} } })).toBe(false)
    expect(journeyHoldsPush('hidden', base)).toBe(false)
  })
})
