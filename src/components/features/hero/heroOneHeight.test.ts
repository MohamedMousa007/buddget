import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AccountsHero } from '@/components/features/accounts/AccountsHero'
import type { AccountsModel } from '@/lib/accounts/useAccounts'
import { BandNoteLine } from './BandNoteLine'
import { autoRevert, EXACT_MS, ExactFigure } from './ExactFigure'
import { HeroBand } from './HeroBand'
import { visibleCount } from './noteFit'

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
