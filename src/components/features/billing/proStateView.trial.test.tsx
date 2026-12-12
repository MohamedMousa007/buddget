import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { BillingMe } from '@/lib/billing/billingStore'
import type { PlanOption } from '@/lib/billing/planOptions'

const h = vi.hoisted(() => ({ available: true, status: 'idle' as 'idle' | 'ready' | 'failed' }))
vi.mock('@/lib/billing/purchases', () => ({
  STORE_LINKS: { ios: { problem: '' }, android: { problem: '' } },
  loadPackages: vi.fn(), purchasePackage: vi.fn(), restorePurchases: vi.fn(), openManageSubscription: vi.fn(), purchaseWithOffer: vi.fn(),
  retryPurchases: vi.fn(),
  purchasesAvailable: () => h.available,
  purchasesStatus: () => h.status,
  onPurchasesChange: () => () => undefined,
}))
vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1', created_at: '2026-11-01T00:00:00Z' } }) }))
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: vi.fn() }))

import { ProStateView } from './ProStateView'
import { PlansBlock } from './PlansBlock'
import { StoreFine } from './PlansView'
import { planDisplays } from './planBilling'
import { buyLineKind, shelfOf } from '@/lib/billing/purchaseFlow'

const trialMe = { planKey: 'plus_trial', planName: 'Pro trial', status: 'trialing', trialEndsAt: '2026-12-30T00:00:00Z', billingEnabled: true, sparks: null } as unknown as BillingMe

const option = (kind: 'annual' | 'monthly', price: number, priceString: string): PlanOption => ({ kind, price: priceString, perMonth: null, pkg: { product: { price, currencyCode: 'USD', priceString } } as PlanOption['pkg'] })
const A_PRICE = /\d[.,]\d{2}\s?(EGP|AED|SAR|QAR|USD|\$)|(EGP|AED|SAR|QAR|USD|\$)\s?\d/

beforeEach(() => { h.available = true; h.status = 'idle' })

describe('the trial "Keep Pro" panel (App Store 3.1.2)', () => {
  it('carries Restore purchases, Terms, Privacy and the renewal fine print', () => {
    const html = renderToStaticMarkup(createElement(ProStateView, { me: trialMe }))
    expect(html).toContain('Restore purchases')
    expect(html).toContain('href="/legal/terms"')
    expect(html).toContain('href="/legal/privacy"')
    expect(html).toContain('Renews until you cancel')
  })
  it('while the store has not answered: a skeleton where the prices go, no price anywhere', () => {
    const html = renderToStaticMarkup(createElement(ProStateView, { me: trialMe }))
    expect(html).toContain('animate-pulse')
    expect(html).not.toContain('role="radiogroup"')
    expect(html).not.toMatch(A_PRICE)
  })
  it('when the store cannot answer (no store here): a clear message, no skeleton, no price, the legal block still there', () => {
    h.available = false
    const html = renderToStaticMarkup(createElement(ProStateView, { me: trialMe }))
    expect(html).toContain('Buying isn’t available on this device yet')
    expect(html).not.toContain('animate-pulse')
    expect(html).not.toMatch(A_PRICE)
    expect(html).toContain('Restore purchases')
  })
  it('a store that failed or returned nothing is "unavailable", which the line under the button words with Try again', () => {
    expect(shelfOf(true, 'failed', null)).toBe('unavailable')
    expect(shelfOf(true, 'ready', [])).toBe('unavailable')
    expect(shelfOf(true, 'ready', null)).toBe('loading')
    expect(buyLineKind('unavailable', false, null)).toBe('unavailable')
  })
})

describe('the plans once the store has answered', () => {
  const plans = planDisplays([option('annual', 24.99, '$24.99'), option('monthly', 4.99, '$4.99')])
  it('shows the store strings exactly', () => {
    const html = renderToStaticMarkup(createElement(PlansBlock, { plans, selected: 'annual', onSelect: () => undefined, label: 'Plans' }))
    expect(html).toContain('$24.99')
    expect(html).toContain('$4.99')
  })
  it('the fine print names the chosen plan’s price per period exactly as the store gave it, renewal and cancel any time', () => {
    expect(renderToStaticMarkup(createElement(StoreFine, { chosen: plans[0] }))).toContain('$24.99 per year, charged when you subscribe and again at each renewal. Cancel any time.')
    expect(renderToStaticMarkup(createElement(StoreFine, { chosen: plans[1] }))).toContain('$4.99 per month')
  })
  it('a placeholder only while pending, nothing when the store gave no plans', () => {
    expect(renderToStaticMarkup(createElement(PlansBlock, { plans: [], selected: 'annual', onSelect: () => undefined, label: 'Plans', pending: true }))).toContain('animate-pulse')
    expect(renderToStaticMarkup(createElement(PlansBlock, { plans: [], selected: 'annual', onSelect: () => undefined, label: 'Plans' }))).toBe('')
  })
})

// 2a67913d: the Free account's Plan and billing page (PlansView) dropped the owner's anchor prices; it shows only what the
// store returns and carries the same legal block as the trial panel.
describe('the Free plans page before and without the store', () => {
  it('while the store has not answered: a skeleton, no price, the buy button off, legal links and renewal terms present', async () => {
    const { PlansView } = await import('./PlansView')
    const html = renderToStaticMarkup(createElement(PlansView))
    expect(html).toContain('animate-pulse')
    expect(html).not.toMatch(A_PRICE)
    expect(html).not.toContain('role="radiogroup"')
    expect(html).toContain('Restore purchases')
    expect(html).toContain('href="/legal/terms"')
    expect(html).toContain('href="/legal/privacy"')
    expect(html).toContain('Renews until you cancel')
  })

  it('no store on this device: says buying is not available here, no skeleton and no price', async () => {
    h.available = false
    const { PlansView } = await import('./PlansView')
    const html = renderToStaticMarkup(createElement(PlansView))
    expect(html).toContain('Buying isn’t available on this device yet')
    expect(html).not.toContain('animate-pulse')
    expect(html).not.toMatch(A_PRICE)
    // No plan to buy (and not loading): the buy button cannot be pressed; the line under it says why.
    const buy = html.match(/<button(?:(?!<button).)*?Continue with yearly/)?.[0] ?? ''
    expect(buy).toContain('Continue with yearly')
    // The attribute itself, not the `disabled:` utility classes every button carries.
    expect(buy.slice(0, buy.indexOf('>'))).toMatch(/\sdisabled(?:=""|\s|$)/)
  })
})
