/**
 * BUD-133: the rows a hand retire or release leaves must match what record_sms_template_shadow leaves (the pg suite checks
 * that against the real function); here, the edges of the pure builders.
 */
import { describe, expect, it } from 'vitest'
import { releasedState, retiredState } from './quarantineExit'

const NOW = '2026-12-11T12:00:00.000Z'

describe('retiredState', () => {
  it('stops matching for good and stamps both times with the same instant', () => {
    expect(retiredState(NOW)).toEqual({ status: 'retired', retired_at: NOW, ai_enabled: false, updated_at: NOW })
  })

  it('never touches the tier, the failure history or the quarantine date', () => {
    const keys = Object.keys(retiredState(NOW))
    for (const k of ['tier', 'prev_tier', 'failure_count', 'hard_fail', 'quarantined_at', 'shadow_agreements']) expect(keys).not.toContain(k)
  })
})

describe('releasedState', () => {
  it('goes back to the remembered tier when it is a valid one', () => {
    expect(releasedState({ tier: 'template', prev_tier: 'curated_db' }, NOW).tier).toBe('curated_db')
    expect(releasedState({ tier: 'curated_db', prev_tier: 'template' }, NOW).tier).toBe('template')
  })

  it('keeps the current tier when the remembered one is missing, empty or not a tier the table accepts', () => {
    for (const prev_tier of [null, '', 'quarantine', 'CURATED_DB', ' curated_db']) {
      expect(releasedState({ tier: 'template', prev_tier }, NOW).tier).toBe('template')
    }
  })

  it('clears every counter the shadow exoneration resets, and forgets the remembered tier', () => {
    expect(releasedState({ tier: 'template', prev_tier: 'curated_db' }, NOW)).toEqual({
      status: 'active', tier: 'curated_db', prev_tier: null, shadow_agreements: 0, failure_count: 0, hard_fail: false, quarantined_at: null, updated_at: NOW,
    })
  })

  it('does not change the row it was given', () => {
    const row = Object.freeze({ tier: 'template', prev_tier: 'curated_db' })
    releasedState(row, NOW)
    expect(row).toEqual({ tier: 'template', prev_tier: 'curated_db' })
  })
})
