import { describe, expect, it, vi } from 'vitest'
import { createElement as h, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { budgetDeckCopyEn } from '@/lib/i18n/budgetPage/deckCopy'
import { summarizePlan } from '@/lib/budget/planSummary'
import type { BudgetBlock, BudgetPlan } from '@/lib/store/types'
import { PlanDeck, type PlanStripProps } from './PlanDeck'

vi.mock('./useDeckCopy', () => ({ useBudgetDeckCopy: () => budgetDeckCopyEn }))

const plan = (id: string, name: string, status: BudgetPlan['status'] = 'archived'): BudgetPlan => ({ id, name, categories: [], createdAt: '2026-01-01T00:00:00Z', status })
const plans = [plan('r', 'Ramadan'), plan('d', 'Trip', 'draft'), plan('b', 'Balanced')]

const props = (over: Partial<PlanStripProps> = {}): PlanStripProps => ({
  look: 'strip', plans, activeId: 'b', summaries: {}, incomes: { b: 30000 }, onSelect: () => {}, onNew: () => {}, ...over,
})

type Node = ReactElement<{ onClick?: () => void; children?: ReactNode }>
/** The strip has no state, so its element tree can be walked and its handlers fired without a DOM. */
function clickables(strip: PlanStripProps): Node[] {
  const root = PlanDeck(strip) as ReactElement<PlanStripProps>
  const walk = (n: ReactNode): Node[] => {
    if (Array.isArray(n)) return n.flatMap(walk)
    if (!isValidElement(n)) return []
    const el = n as Node
    return el.props.onClick ? [el] : walk(el.props.children)
  }
  return walk((root.type as (p: PlanStripProps) => ReactNode)(root.props))
}

describe('PlanDeck look="strip"', () => {
  it('lists the active plan first, the others in their order, and New plan last', () => {
    const html = renderToStaticMarkup(h(PlanDeck, props()))
    const at = ['Balanced', 'Ramadan', 'Trip', 'New plan'].map((s) => html.indexOf(s))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
    expect(html).toContain('aria-label="Balanced, Active"')
    expect(html).toContain('aria-label="Trip, Draft"')
    expect(html).toContain('30,000')
  })

  it('sizes the bar segments by block amount and leaves empty blocks out', () => {
    const line = (id: string, amount: number, block: BudgetBlock) => ({ id, name: id, amount, block, icon: 'wallet', subcategories: [], currency: 'EGP' as const })
    const balanced = { ...plans[2], categories: [line('rent', 9000, 'bills'), line('food', 4500, 'everyday'), line('car', 2000, 'everyday'), line('save', 5400, 'goals')] }
    const html = renderToStaticMarkup(h(PlanDeck, props({ plans: [balanced], summaries: { b: summarizePlan(balanced, 30000, 'EGP', {}) } })))
    expect([...html.matchAll(/flex:([\d.]+) 1 0%;background:var\((--[\w-]+)\)/g)].map((m) => [Number(m[1]), m[2]])).toEqual([
      [9000, '--color-cat-4'], [6500, '--color-cat-5'], [5400, '--color-cat-2'],
    ])
  })

  it('reports the tapped plan', () => {
    const onSelect = vi.fn()
    clickables(props({ onSelect }))[1].props.onClick?.()
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('r')
  })

  it('sends the last card to the new-plan flow, not to a plan', () => {
    const onSelect = vi.fn()
    const onNew = vi.fn()
    clickables(props({ onSelect, onNew })).at(-1)?.props.onClick?.()
    expect(onNew).toHaveBeenCalledOnce()
    expect(onSelect).not.toHaveBeenCalled()
  })
})
