import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ai/BuddgyIcon', () => ({ BuddgyIcon: () => createElement('i', { 'data-mark': '' }) }))

import { StudioHeading } from './StudioHeading'

const base = { mood: 'awake' as const, label: 'You', title: 'Who are you?' }

describe('StudioHeading', () => {
  it('draws the mark and label by default, with no actions wrapper', () => {
    const out = renderToStaticMarkup(createElement(StudioHeading, base))
    expect(out).toContain('data-mark')
    expect(out).toContain('You')
    expect(out).not.toContain('justify-between')
  })
  it('mark={false} drops the mark and label and keeps the title', () => {
    const out = renderToStaticMarkup(createElement(StudioHeading, { ...base, mark: false }))
    expect(out).not.toContain('data-mark')
    expect(out).not.toContain('>You<')
    expect(out).toContain('Who are you?')
  })
  it('actions sit at the end of the title line', () => {
    const out = renderToStaticMarkup(createElement(StudioHeading, { ...base, actions: createElement('button', { 'data-info': '' }, 'i') }))
    expect(out).toContain('justify-between')
    expect(out.indexOf('Who are you?')).toBeLessThan(out.indexOf('data-info'))
  })
})
