import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FlowLedger, FLOW_LEDGER_PAGE_DAYS, FLOW_LEDGER_PAGE_ROWS, visibleDayCount, type FlowLedgerGroup, type FlowLedgerRow } from './FlowLedger'

const days = (n: number): FlowLedgerGroup[] => Array.from({ length: n }, (_, i) => ({ key: `d${i}`, label: `Day ${i}`, rows: [] }))
const row = (k: string): FlowLedgerRow => ({ key: k, row: { icon: null, title: k, amount: '1' } })
const dense = (n: number, perDay: number): FlowLedgerGroup[] =>
  Array.from({ length: n }, (_, i) => ({ key: `d${i}`, label: `Day ${i}`, rows: Array.from({ length: perDay }, (_, j) => row(`r${i}-${j}`)) }))
const sections = (html: string) => (html.match(/<section/g) ?? []).length

describe('FlowLedger paging', () => {
  it('renders every day group when they fit in one page', () => {
    const html = renderToStaticMarkup(h(FlowLedger, { groups: days(5) }))
    expect(sections(html)).toBe(5)
    expect(html).not.toContain('Show more')
  })

  it('caps the rendered day groups and offers Show more', () => {
    const html = renderToStaticMarkup(h(FlowLedger, { groups: days(FLOW_LEDGER_PAGE_DAYS + 5) }))
    expect(sections(html)).toBe(FLOW_LEDGER_PAGE_DAYS)
    expect(html).toContain('Show more')
  })

  // P2-10: 3,000 expenses over a year is ~8 a day, so 40 days mounted ~330 swipeable rows on every Flow visit and save.
  it('also stops a page at the row cap, on a whole day', () => {
    const groups = dense(365, 8)
    const n = visibleDayCount(groups, 1)
    const rows = groups.slice(0, n).reduce((s, g) => s + g.rows.length, 0)
    expect(rows).toBeLessThanOrEqual(FLOW_LEDGER_PAGE_ROWS)
    expect(rows + 8).toBeGreaterThan(FLOW_LEDGER_PAGE_ROWS)
    const html = renderToStaticMarkup(h(FlowLedger, { groups }))
    expect(sections(html)).toBe(n)
    expect(html).toContain('Show more')
  })

  it('grows by one page of days and rows per Show more', () => {
    const groups = dense(365, 8)
    expect(visibleDayCount(groups, 2)).toBe(Math.floor((2 * FLOW_LEDGER_PAGE_ROWS) / 8))
    expect(visibleDayCount(dense(100, 1), 2)).toBe(2 * FLOW_LEDGER_PAGE_DAYS)
  })

  it('always shows the first day, however many rows it holds', () => {
    expect(visibleDayCount([{ key: 'history', rows: dense(1, FLOW_LEDGER_PAGE_ROWS * 3)[0].rows }], 1)).toBe(1)
    expect(visibleDayCount([], 1)).toBe(0)
  })
})
