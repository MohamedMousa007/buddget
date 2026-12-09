import { describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ui/PickerSheet', () => ({ PickerSheet: ({ children }: { children: ReactNode }) => createElement('div', null, children) }))
vi.mock('@/hooks/useMonthlyStats', () => ({ useMonthlyStats: () => ({ categoryBudgetCaps: { Food: 1000 }, categorySpending: { Food: 200 } }) }))

import { CategoryPickerSheet } from './CategoryPickerSheet'

const props = { open: true, value: 'Food', onChange: () => {}, onClose: () => {} }
const render = (extra: object = {}) => renderToStaticMarkup(createElement(CategoryPickerSheet, { ...props, ...extra }))

describe('CategoryPickerSheet', () => {
  it('default lists the expense categories with what is left', () => {
    const out = render()
    expect(out).toContain('Rent')
    expect(out).toContain('font-mono-numbers')
  })
  it('options replace the list with their own labels', () => {
    const out = render({ options: [{ id: 'Food', label: 'Eating out' }, { id: 'Custom', label: 'My group' }], showLeft: false })
    expect(out).toContain('Eating out')
    expect(out).toContain('My group')
    expect(out).not.toContain('Rent')
  })
  it('showLeft={false} hides the left bar and line', () => {
    const out = render({ showLeft: false })
    expect(out).not.toContain('font-mono-numbers')
    expect(out).not.toContain('h-1 w-full')
  })
})
