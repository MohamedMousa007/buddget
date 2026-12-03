import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerBackGuard, runBackGuards } from './backGuard'
import { isNavLocked, lockBack } from './navLock'

const offs: (() => void)[] = []
afterEach(() => offs.splice(0).forEach((off) => off()))

describe('isNavLocked', () => {
  it('locks nothing without lockedExcept', () => {
    expect(isNavLocked('/flow', undefined)).toBe(false)
    expect(isNavLocked(null, undefined)).toBe(false)
  })
  it('keeps only the named tab open, and locks +', () => {
    expect(isNavLocked('/accounts', '/accounts')).toBe(false)
    expect(isNavLocked('/flow', '/accounts')).toBe(true)
    expect(isNavLocked('/wealth', '/accounts')).toBe(true)
    expect(isNavLocked(null, '/accounts')).toBe(true)
  })
})

describe('lockBack', () => {
  it('consumes back and returns to the guide', () => {
    const onBack = vi.fn()
    offs.push(lockBack(onBack))
    expect(runBackGuards()).toBe(true)
    expect(onBack).toHaveBeenCalledTimes(1)
  })
  it('lets a sheet opened later close first', () => {
    const onBack = vi.fn()
    const closeSheet = vi.fn(() => true)
    offs.push(lockBack(onBack))
    const offSheet = registerBackGuard(closeSheet)
    expect(runBackGuards()).toBe(true)
    expect(closeSheet).toHaveBeenCalledTimes(1)
    expect(onBack).not.toHaveBeenCalled()
    offSheet()
    expect(runBackGuards()).toBe(true)
    expect(onBack).toHaveBeenCalledTimes(1)
  })
  it('stops guarding once the lock is lifted', () => {
    const onBack = vi.fn()
    lockBack(onBack)()
    expect(runBackGuards()).toBe(false)
    expect(onBack).not.toHaveBeenCalled()
  })
})
