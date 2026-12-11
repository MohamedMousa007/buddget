import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LedgerRowBase } from './LedgerRow'

const props = { cat: 1 as const, icon: null, name: 'Goals, and money owed to family', status: '37%', tone: 'mut' as const, ariaLabel: 'x', onOpen: () => undefined }
const nameClass = (html: string) => html.match(/<span class="([^"]*)">Goals, and money owed to family<\/span>/)![1]

describe('LedgerRowBase name', () => {
  it('ends in an ellipsis by default (every existing row looks the same)', () => {
    expect(nameClass(renderToStaticMarkup(h('ul', null, h(LedgerRowBase, props))))).toMatch(/\btruncate\b/)
  })

  it('wraps onto a second line when asked, so a long step name is read whole', () => {
    const cls = nameClass(renderToStaticMarkup(h('ul', null, h(LedgerRowBase, { ...props, wrapName: true }))))
    expect(cls).toMatch(/\bline-clamp-2\b/)
    expect(cls).not.toMatch(/\btruncate\b/)
  })
})
