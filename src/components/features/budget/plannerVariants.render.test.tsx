import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LedgerRowBase } from './LedgerRow'
import { SplitBarView } from './BudgetHero'
import { FreeCapsuleView } from './builder/FreeCapsule'

describe('LedgerRowBase', () => {
  const props = { cat: 2 as const, icon: h('i'), name: 'Rent', status: 'Due on the 1st', tone: 'mut' as const, amount: '5,000', sub: '40%', ariaLabel: 'Open Rent', onOpen: () => {} }
  it('draws a row with no plan behind it', () => {
    const out = renderToStaticMarkup(h('ul', null, h(LedgerRowBase, props)))
    expect(out).toContain('Rent')
    expect(out).toContain('Due on the 1st')
    expect(out).toContain('5,000')
    expect(out).toContain('aria-label="Open Rent"')
    expect(out).toContain('min-h-[52px]')
  })
  it('flagged adds the flag and tag adds the badge', () => {
    const out = renderToStaticMarkup(h('ul', null, h(LedgerRowBase, { ...props, flagged: true, tag: 'Start here', tone: 'warn' })))
    expect(out).toContain('Start here')
    expect(out).toContain('lucide-flag')
  })
})

describe('SplitBarView', () => {
  it('draws bar widths over the total and a legend with the given labels', () => {
    const out = renderToStaticMarkup(h(SplitBarView, {
      ariaLabel: 'Split',
      total: 200,
      parts: [
        { key: 'a', label: 'Needs', amount: 100, pct: 50, color: 'var(--c1)' },
        { key: 'b', label: 'Goals', amount: 50, pct: 25, color: 'var(--c2)' },
      ],
    }))
    expect(out).toContain('aria-label="Split"')
    expect(out).toContain('width:50%')
    expect(out).toContain('width:25%')
    expect(out).toContain('Needs')
    expect(out).toContain('Goals')
  })
})

describe('FreeCapsuleView', () => {
  const props = { free: 300, income: 1000, base: 'USD' as const, balanced: false, planned: 700, segments: [{ key: 'x', amount: 700, color: 'red' }] }
  it('without onToBuffer there is no buffer chip', () => {
    expect(renderToStaticMarkup(h(FreeCapsuleView, props))).not.toContain('Send to buffer')
  })
  it('with onToBuffer the chip shows', () => {
    expect(renderToStaticMarkup(h(FreeCapsuleView, { ...props, onToBuffer: () => {} }))).toContain('Send to buffer')
  })
  it('move shows was and now, and flips the arrow in RTL', () => {
    const out = renderToStaticMarkup(h(FreeCapsuleView, { ...props, move: { was: 500, now: 300 } }))
    expect(out).toContain('rtl:rotate-180')
    expect(out).toMatch(/500[\s\S]*300/)
  })
  it('default has no move line', () => {
    expect(renderToStaticMarkup(h(FreeCapsuleView, props))).not.toContain('rtl:rotate-180')
  })
})
