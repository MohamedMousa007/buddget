import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }), useT: () => new Proxy({}, { get: () => new Proxy({}, { get: () => 'x' }) }) }))

import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { answer, createFlow, type ScreenAnswer } from '@/lib/budget/flow/flow'
import { NODE_BY_ID } from '@/lib/budget/flow/nodes'
import { Button } from '@/components/ui/button'
import { QuestionControl } from './QuestionControl'
import { ScreenStep } from './ScreenStep'

type El = ReactElement<Record<string, unknown>>
const find = (n: unknown, hit: (e: El) => boolean): El | undefined => {
  if (Array.isArray(n)) {
    for (const c of n) {
      const f = find(c, hit)
      if (f) return f
    }
    return undefined
  }
  if (!n || typeof n !== 'object' || !('props' in n)) return undefined
  const e = n as El
  return hit(e) ? e : find(e.props.children, hit)
}

const controls = (h: { result: { current: unknown } }): string[] => {
  const out: string[] = []
  find(h.result.current, (e) => {
    if (e.type === QuestionControl) out.push((e.props.node as { id: string }).id)
    return false
  })
  return out
}

afterEach(cleanupLite)

describe('a reopened Studio amount (IOS-02)', () => {
  // Understood → "Change: Income" reopens the card on the saved 15,000.
  const answers = { income: 15000, incomeType: 'salary', incomeStability: 'fixed', jobSecurity: 'secure', payFrequency: 'monthly', payday: 25 }
  const state = Object.entries(answers).reduce((s, [id, v]) => answer(s, id, v), createFlow('save', {}))
  const open = () => {
    const onSubmit = vi.fn<(a: ScreenAnswer[]) => void>()
    const h = renderLite(() => ScreenStep({ state, head: NODE_BY_ID.get('income')!, reopen: true, base: 'EGP', saved: false, fill: () => '', onSubmit }))
    const control = () => find(h.result.current, (e) => e.type === QuestionControl && (e.props.node as { id: string }).id === 'income')!
    const cta = () => find(h.result.current, (e) => e.type === Button)!
    return { h, control, cta, onSubmit }
  }

  it('starts on the saved number', () => {
    expect(open().control().props.value).toBe(15000)
  })

  it('stays empty once cleared, with Continue disabled, instead of snapping back to the saved number', () => {
    const { h, control, cta } = open()
    h.act(() => (control().props.onChange as (v: undefined) => void)(undefined))
    expect(control().props.value).toBeUndefined()
    expect(cta().props.disabled).toBe(true)
    // As before the fix, the card's follow-up fields wait while the amount is empty (screenNodes stops at it).
    expect(controls(h)).toEqual(['income'])
    h.act(() => (control().props.onChange as (v: number) => void)(4))
    expect(controls(h).length).toBeGreaterThan(1)
  })

  it('takes the new number after clearing, and submits it', () => {
    const { h, control, cta, onSubmit } = open()
    h.act(() => (control().props.onChange as (v: undefined) => void)(undefined))
    h.act(() => (control().props.onChange as (v: number) => void)(4500))
    expect(control().props.value).toBe(4500)
    expect(cta().props.disabled).toBe(false)
    ;(cta().props.onClick as () => void)()
    expect(onSubmit.mock.calls[0][0]).toContainEqual({ id: 'income', value: 4500 })
  })
})
