import { describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@/components/ui/PickerSheet', () => ({
  PickerSheet: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => createElement('div', null, children, footer),
}))

import { NumberPickerSheet } from './NumberPickerSheet'

const render = (value: number, min?: number) =>
  renderToStaticMarkup(createElement(NumberPickerSheet, { open: true, value, onChange: () => {}, onClose: () => {}, title: 'Dependants', presets: [0, 1, 2, 3], unit: (n) => `${n} people`, min }))

const doneDisabled = (html: string) => /<button[^>]*\sdisabled(?:=""|\s|>)[^>]*>(?:(?!<\/button>)[\s\S])*Done/.test(html)

describe('NumberPickerSheet min', () => {
  it('Done is disabled at 0 by default', () => {
    expect(doneDisabled(render(0))).toBe(true)
  })
  it('min={0} lets Done accept 0', () => {
    expect(doneDisabled(render(0, 0))).toBe(false)
  })
})
