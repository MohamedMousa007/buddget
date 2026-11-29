import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement as h, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AccountsHero } from '@/components/features/accounts/AccountsHero'
import { DebtPortfolioHero } from '@/components/features/debts/redesign/DebtPortfolioHero'
import { fitFigure, MIN_FIGURE, shrunkSize } from './useShrinkToFit'
import { FlowSummaryBand } from '@/components/features/flow/FlowSummaryBand'
import { inOutNote } from '@/components/features/flow/useFlowBand'
import { SavingsHero } from '@/components/features/savings-v3/SavingsHero'
import type { AccountsModel } from '@/lib/accounts/useAccounts'
import { BandNoteLine } from './BandNoteLine'
import { autoRevert, EXACT_MS, ExactFigure } from './ExactFigure'
import { HeroBand } from './HeroBand'
import { visibleCount, watchSizes } from './noteFit'

describe('note overflow: how many parts stay before "+N"', () => {
  it('keeps every part when they fit exactly, with no room needed for a chip', () => {
    expect(visibleCount([100, 80, 60], 12, 30, 264)).toBe(3)
  })
  it('moves whole parts behind the chip, leaving room for it', () => {
    expect(visibleCount([100, 80, 60], 12, 30, 263)).toBe(2) // "+1"
    expect(visibleCount([100, 80, 60], 12, 30, 221)).toBe(1) // 192 + chip 30 > 221: "+2"
  })
  it('shows the chip alone when not even the first part fits beside it', () => {
    expect(visibleCount([280, 80], 12, 30, 292)).toBe(0)
    expect(visibleCount([300], 12, 30, 292)).toBe(0)
  })
  it('has nothing to hide in an empty note', () => {
    expect(visibleCount([], 12, 30, 292)).toBe(0)
  })
  it('re-measures when either the line or the measuring row changes size (text size changes only the row)', () => {
    const observed: unknown[] = []
    let notify = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor(run: () => void) { notify = run }
      observe(el: unknown) { observed.push(el) }
      disconnect = disconnect
    })
    const [box, ghost] = [{} as Element, {} as Element]
    const run = vi.fn()
    const stop = watchSizes([box, ghost, null], run)
    expect(observed).toEqual([box, ghost])
    notify()
    expect(run).toHaveBeenCalledTimes(1)
    stop()
    expect(disconnect).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
  it('server render shows every part on a line that does not wrap', () => {
    const html = renderToStaticMarkup(h(BandNoteLine, { parts: ['ONE', null, 'TWO'], separator: ' · ' }))
    expect(html).toContain('whitespace-nowrap')
    expect(html).not.toContain('flex-wrap')
    expect(html).toContain('TWO')
  })
})

describe('exact amount swapped in place', () => {
  afterEach(() => { vi.useRealTimers() })

  it('goes back after 4 seconds, not before', () => {
    vi.useFakeTimers()
    const revert = vi.fn()
    autoRevert(revert)
    vi.advanceTimersByTime(EXACT_MS - 1)
    expect(revert).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(revert).toHaveBeenCalledTimes(1)
    expect(EXACT_MS).toBe(4000)
  })
  it('a figure that is already exact keeps its size and gets no underline when tapped', () => {
    const props = { figure: '142,180.50', exact: '142,180.50', compact: false, onToggle: () => {}, ariaLabel: 'x' }
    const tapped = renderToStaticMarkup(h(ExactFigure, { ...props, swapped: true }))
    expect(tapped).toContain('text-[32px]')
    expect(tapped).not.toContain('underline')
  })
  it('announces the exact amount in a polite live region, empty until the swap', () => {
    const props = { figure: '118.4k', exact: '118,412.50', compact: true, onToggle: () => {}, ariaLabel: 'Net worth, 118,412.50 EGP' }
    expect(renderToStaticMarkup(h(ExactFigure, { ...props, swapped: false }))).toContain('<span aria-live="polite" class="sr-only"></span>')
    expect(renderToStaticMarkup(h(ExactFigure, { ...props, swapped: true }))).toContain('<span aria-live="polite" class="sr-only">Net worth, 118,412.50 EGP</span>')
  })
  it('a second tap cancels the pending revert', () => {
    vi.useFakeTimers()
    const revert = vi.fn()
    autoRevert(revert)()
    vi.advanceTimersByTime(EXACT_MS * 2)
    expect(revert).not.toHaveBeenCalled()
  })
  it('the exact figure takes the compact one\'s place, and the label carries it either way', () => {
    const props = { figure: '118.4k', exact: '118,412.50', compact: true, onToggle: () => {}, ariaLabel: 'Net worth, 118,412.50 EGP', caption: 'Net worth' }
    const short = renderToStaticMarkup(h(ExactFigure, { ...props, swapped: false }))
    const full = renderToStaticMarkup(h(ExactFigure, { ...props, swapped: true }))
    expect(short).toContain('>118.4k</b>')
    expect(full).toContain('>118,412.50</b>')
    expect(full).not.toContain('118.4k')
    for (const html of [short, full]) expect(html).toContain('aria-label="Net worth, 118,412.50 EGP"')
  })
})

describe('Accounts hero', () => {
  const model = { freeInBase: 42180, heldInBase: 0, approx: false, accounts: [] } as unknown as AccountsModel
  const html = renderToStaticMarkup(h(AccountsHero, {
    model, currency: 'EGP', netWorth: 18_412_345.5, creditOwed: 0, segments: [], hidden: false, onToggleHidden: () => {},
  }))

  it('names both figures with their exact amounts', () => {
    expect(html).toMatch(/aria-label="[^"]*42,180[^"]*EGP"/)
    expect(html).toMatch(/aria-label="[^"]*18,412,345\.5[^"]*EGP"/)
  })
  it('reserves the note line with no note, so it is as tall as a hero with one', () => {
    expect(html).toContain('min-h-[1.21875rem]')
  })
})

describe('Accounts note with a shortfall', () => {
  const model = { freeInBase: 42180, heldInBase: 60000, approx: false, accounts: [] } as unknown as AccountsModel
  const html = renderToStaticMarkup(h(AccountsHero, {
    model, currency: 'EGP', netWorth: 100000, creditOwed: 1500, segments: [], hidden: false, onToggleHidden: () => {},
    short: { text: 'CIB is short 2,400', onPress: () => {} },
  }))
  const line = html.slice(html.indexOf('<span dir="auto" class="flex items-center whitespace-nowrap"'))

  it('leads with the short part, bold, before set aside and owed on cards', () => {
    expect(line).toMatch(/^<span dir="auto"[^>]*><span><button[^>]*font-bold[^>]*>CIB is short 2,400<\/button>/)
    expect(line.indexOf('CIB is short')).toBeLessThan(line.indexOf('60,000'))
    expect(line.indexOf('60,000')).toBeLessThan(line.indexOf('1,500'))
  })
  it('is one non-wrapping line, and whole parts past the width go behind "+N"', () => {
    expect(line).not.toContain('flex-wrap')
    // No layout engine, so widths are given: on a narrow line the short part stays and the other two become "+2".
    expect(visibleCount([130, 120, 140], 0, 36, 252)).toBe(1)
    expect(visibleCount([130, 120, 140], 0, 36, 292)).toBe(2)
  })
})

describe('a figure that does not fit shrinks, the unit stays', () => {
  it('shrinks by exactly the overflow, never grows, never goes below the floor', () => {
    expect(shrunkSize(32, 130, 0)).toBe(32)
    expect(shrunkSize(32, 130, 26)).toBe(25)
    expect(shrunkSize(26, 130, -4)).toBe(26)
    expect(shrunkSize(32, 130, 100)).toBe(MIN_FIGURE)
  })
  it('Debts: the unit cannot shrink, and an empty note is a blank reserved line', () => {
    const html = renderToStaticMarkup(h(DebtPortfolioHero, {
      owed: 138420, base: 'EGP', clearedPct: 0, borrowedTotal: 0, activeCount: 1, nextPayment: null, overdue: null,
      dueThisMonth: 0, paidThisMonth: 0, debtFreeDate: null, unplannedCount: 0, lastClearedAt: null, paidOff: 0, clearedCount: 0,
    }))
    expect(html).toMatch(/<span class="shrink-0 whitespace-nowrap[^"]*">EGP<\/span>/)
    expect(html).not.toContain('—')
    expect(html).toContain('min-h-[1.21875rem]')
  })
})

describe('long figures on a 320px screen', () => {
  // No layout engine: a line whose figure scales with its font size. Geist digits are about 0.62em wide.
  const fakeLine = (text: string, room: number, rest: number) => {
    const figure = { style: { fontSize: '' }, get offsetWidth() { return text.length * 0.62 * (parseFloat(this.style.fontSize) || 32) } }
    const line = { clientWidth: room, get scrollWidth() { return Math.max(room, figure.offsetWidth + rest) } }
    return { figure: figure as unknown as HTMLElement, line: line as unknown as HTMLElement }
  }
  // 252px inside the band, minus the 12px gap and the side figure.
  it.each([
    ['51,712.91', 252 - 12 - 70, 32],
    ['132,046.78', 252 - 12 - 78, 0],
  ])('%s fits beside the side figure', (text, room, unit) => {
    const { line, figure } = fakeLine(text, room, unit)
    fitFigure(line, figure, () => 32)
    expect(figure.offsetWidth + unit).toBeLessThanOrEqual(room)
    expect(parseFloat(figure.style.fontSize)).toBeGreaterThanOrEqual(MIN_FIGURE)
  })
  it('keeps the class size when it already fits', () => {
    const { line, figure } = fakeLine('0.00', 160, 32)
    fitFigure(line, figure, () => 32)
    expect(figure.style.fontSize).toBe('')
  })
  it('Flow: the figure cannot be squeezed and keeps its type classes', () => {
    const html = renderToStaticMarkup(h(FlowSummaryBand, { variant: 'noBudget', label: 'L', big: '132,046.78', side: '0/day', bar: { pct: 0 }, scale: ['', '', ''], contained: true }))
    expect(html).toContain('class="shrink-0 font-mono-numbers font-semibold ')
  })
  it('the big figure button keeps its start alignment and cannot be squeezed', () => {
    const html = renderToStaticMarkup(h(ExactFigure, { figure: '1', exact: '1', compact: false, swapped: false, onToggle: () => {}, ariaLabel: 'x' }))
    expect(html).toMatch(/class="relative [^"]*shrink-0 [^"]* text-start /)
    expect(html).toContain('after:content-[&#x27;&#x27;] font-mono-numbers')
  })
})

describe('HeroBand fixedHeight', () => {
  const base = { label: 'L', numbers: h('b', null, '1'), bar: h('i'), contained: true }
  it('keeps the full bar block even for a bare bar, and the note line with no note', () => {
    const html = renderToStaticMarkup(h(HeroBand, { ...base, bareBar: true, fixedHeight: true }))
    expect(html).toContain('min-h-[38.75px]')
    expect(html).toContain('min-h-[1.21875rem]')
  })
  it('is off by default', () => {
    const html = renderToStaticMarkup(h(HeroBand, { ...base, bareBar: true }))
    expect(html).not.toContain('38.75px')
    expect(html).not.toContain('min-h-')
  })
})

describe('Flow and Savings notes go through the one-line "+N" row', () => {
  const ROW = /<span dir="auto" class="flex items-center whitespace-nowrap"/
  const wealth = { total: '1', currency: 'EGP', split: [{ key: 'a', label: 'Cash', value: '1', pct: 60 }, { key: 'b', label: 'Gold', value: '1', pct: 40 }] }

  it('Flow: money in and money out are two separate parts', () => {
    const html = renderToStaticMarkup(h(Fragment, null, inOutNote('+35,500', '-16,253', 'in', 'out')))
    expect(html).toMatch(ROW)
    // Each part is drawn once on the line and once in the hidden measuring row.
    expect(html.match(/\+35,500/g)).toHaveLength(2)
    expect(html).not.toContain('gap-4')
    // No layout engine here: an inline-level box around the icon is what made Flow 154px instead of 151px.
    expect(html).not.toContain('inline-flex items-center gap-1')
    expect(html).toContain('<span class="flex items-center gap-1"><svg')
  })
  it('Savings: the added-this-month note is a part, and the slot stays when there is none', () => {
    const withNote = renderToStaticMarkup(h(SavingsHero, { ...wealth, note: h('span', null, '+5,000 added') }))
    expect(withNote).toMatch(ROW)
    expect(withNote).toContain('+5,000 added')
    const none = renderToStaticMarkup(h(SavingsHero, { ...wealth, note: null }))
    expect(none).not.toMatch(ROW)
    expect(none).toContain('min-h-[1.21875rem]')
  })
  it('Savings legend without a note is split into parts too, never wrapping', () => {
    const html = renderToStaticMarkup(h(SavingsHero, wealth))
    expect(html).toMatch(ROW)
    expect(html).not.toContain('flex-wrap')
  })
})
