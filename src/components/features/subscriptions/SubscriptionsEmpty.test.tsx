import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SubscriptionsEmpty } from './SubscriptionsEmpty'

const noop = () => {}
const render = (onScan?: () => void) => renderToStaticMarkup(createElement(SubscriptionsEmpty, { onPickBrand: noop, onAdd: noop, onScan }))

/** Flag `subs_sms_scan` (off by default): the page passes `onScan` only when it is on. */
describe('the subscriptions empty state and SMS scanning', () => {
  it('with scanning off: no Scan my SMS, no SMS line, one Add a subscription action carrying the tour ring', () => {
    const out = render()
    expect(out).not.toContain('Scan my SMS')
    expect(out).not.toContain('SMS')
    expect(out).not.toContain('Add one myself')
    expect(out).toContain('Add a subscription')
    expect(out).toContain('data-tour-target="subs-add"')
  })
  it('with scanning on: Scan my SMS first, then Add one myself, as before', () => {
    const out = render(noop)
    expect(out).toContain('Scan my SMS')
    expect(out).toContain('Add one myself')
    expect(out.indexOf('Scan my SMS')).toBeLessThan(out.indexOf('Add one myself'))
  })
})
