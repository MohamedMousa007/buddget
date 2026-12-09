import { describe, expect, it } from 'vitest'
import { accountsBeat, type AccountsFacts } from './accountsBeat'

const facts = (f: Partial<AccountsFacts> = {}): AccountsFacts => ({ onAccounts: true, arrived: false, free: false, hasAccount: false, sheetOpen: false, ...f })

describe('accountsBeat', () => {
  it('points at the tab until the user is on Accounts', () => {
    expect(accountsBeat(facts({ onAccounts: false }))).toBe('go')
    expect(accountsBeat(facts({ onAccounts: false, hasAccount: true }))).toBe('go')
  })
  it('shows the example page first, then the empty state', () => {
    expect(accountsBeat(facts())).toBe('arrive')
    expect(accountsBeat(facts({ arrived: true }))).toBe('do')
  })
  it('follows an open sheet, and a sheet closed without saving goes back to the empty state', () => {
    expect(accountsBeat(facts({ arrived: true, sheetOpen: true }))).toBe('sheet')
    expect(accountsBeat(facts({ arrived: true, sheetOpen: false }))).toBe('do')
  })
  it('is done on the saved account, not on the sheet closing', () => {
    expect(accountsBeat(facts({ arrived: true, hasAccount: true, sheetOpen: true }))).toBe('sheet')
    expect(accountsBeat(facts({ arrived: true, hasAccount: true }))).toBe('see')
  })
  it('lands on See for a user who already has an account', () => {
    expect(accountsBeat(facts({ hasAccount: true }))).toBe('see')
  })
  it('keeps free practice wherever the user is', () => {
    expect(accountsBeat(facts({ free: true, hasAccount: true }))).toBe('free')
    expect(accountsBeat(facts({ free: true, hasAccount: true, onAccounts: false, sheetOpen: true }))).toBe('free')
  })
})
