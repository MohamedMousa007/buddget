import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const env = vi.hoisted(() => ({ native: true, flags: {} as Record<string, boolean> }))
vi.mock('@/lib/native/useIsNativeClient', () => ({ useIsNativeClient: () => env.native }))
vi.mock('@/lib/flags/useFeatureFlag', () => ({
  useFeatureFlag: (key: string, enabled = true) => (enabled ? (env.flags[key] ?? false) : null),
}))

import { AmountField } from './AmountField'
import { AmountHero } from './AmountHero'

const noop = () => {}
const field = (props: Record<string, unknown> = {}) => renderToStaticMarkup(h(AmountField, { value: '', onChange: noop, ...props }))
const hero = () => renderToStaticMarkup(h(AmountHero, { value: '', onChange: noop, currency: 'EGP' }))

describe('custom_numpad flag (IOS-01/02/05)', () => {
  beforeEach(() => {
    env.native = true
    env.flags = {}
  })

  it('flag off on native: an amount is a real input with the decimal keyboard, not the pad trigger', () => {
    const html = field({ currency: 'EGP' })
    expect(html).toMatch(/<input[^>]*inputMode="decimal"/)
    expect(html).not.toContain('<button')
  })

  it('flag off on native: a whole-number field (payday) gets the numeric keyboard', () => {
    expect(field({ mode: 'integer' })).toMatch(/<input[^>]*inputMode="numeric"/)
  })

  it('flag off on native: the hero amount is a real input too', () => {
    const html = hero()
    expect(html).toMatch(/<input[^>]*inputMode="decimal"/)
  })

  it('flag on on native: the pad path is unchanged (a button, no input)', () => {
    env.flags = { custom_numpad: true }
    const html = field({ currency: 'EGP', value: '12' })
    expect(html).toContain('<button')
    expect(html).not.toContain('<input')
    expect(hero()).not.toContain('<input')
  })

  it('web ignores the flag and keeps its input', () => {
    env.native = false
    env.flags = { custom_numpad: true }
    expect(field()).toMatch(/<input[^>]*inputMode="decimal"/)
  })
})
