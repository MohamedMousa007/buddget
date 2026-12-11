import { describe, expect, it } from 'vitest'
import { enterFullFlow, fullFlowActive, tabBarHidden } from './fullFlow'

describe('full-page flow marker', () => {
  it('is active while any flow is open and clears when the last one leaves', () => {
    expect(fullFlowActive()).toBe(false)
    const a = enterFullFlow()
    const b = enterFullFlow()
    expect(fullFlowActive()).toBe(true)
    a()
    expect(fullFlowActive()).toBe(true)
    b()
    expect(fullFlowActive()).toBe(false)
  })

  it('leaving twice never closes another flow', () => {
    const a = enterFullFlow()
    const b = enterFullFlow()
    a()
    a()
    expect(fullFlowActive()).toBe(true)
    b()
    expect(fullFlowActive()).toBe(false)
  })
})

describe('tabBarHidden', () => {
  it.each([
    [true, true, true],
    [true, false, false],
    [false, true, false],
    [false, false, false],
  ])('flow %s, keyboard %s -> hidden %s', (flow, keyboard, hidden) => {
    expect(tabBarHidden(flow, keyboard)).toBe(hidden)
  })
})
