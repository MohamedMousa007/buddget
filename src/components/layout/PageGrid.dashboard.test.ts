import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PageGrid } from './PageGrid'

const main = h('p', null, 'main')
const rail = h('p', null, 'rail')
const html = (props: Parameters<typeof PageGrid>[0]) => renderToStaticMarkup(h(PageGrid, props))

describe('PageGrid dashboard', () => {
  it('splits into main + rail only from the rail breakpoint, and hides the rail below it', () => {
    const out = html({ primary: main, secondary: rail, stack: true, dashboard: true })
    expect(out).toContain('rail:grid')
    expect(out).toContain('rail:max-w-[var(--page-max-dash)]')
    expect(out).toMatch(/<aside class="hidden min-w-0 rail:block"><p>rail<\/p><\/aside>/)
    expect(out).toContain('class="min-w-0 rail:@container"')
    // Below the breakpoint it is the stack it was: same 640px column, rail not in the flow.
    expect(out).toContain('max-w-[var(--page-max)] lg:max-w-[var(--page-max)]')
  })

  it('without a rail, dashboard renders exactly the layout it would without the flag', () => {
    expect(html({ primary: main, stack: true, dashboard: true })).toBe(html({ primary: main, stack: true }))
  })

  it('leaves the existing lg rail mode untouched', () => {
    const out = html({ primary: main, secondary: rail })
    expect(out).not.toContain('rail:')
    expect(out).toContain('lg:grid-cols-[minmax(0,1fr)_calc(22rem+1.5rem+1px)]')
  })

  it('defines the 1100px breakpoint and the 1440px cap once, in globals.css', () => {
    const css = readFileSync(join(__dirname, '../../app/globals.css'), 'utf8')
    expect(css).toContain('--breakpoint-rail: 68.75rem;')
    expect(css).toContain('--page-max-dash: 90rem;')
  })
})
