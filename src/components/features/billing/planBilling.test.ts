import { describe, expect, it } from 'vitest'
import type { BillingMe } from '@/lib/billing/billingStore'
import type { PlanOption } from '@/lib/billing/planOptions'
import type { ProThisMonth } from '@/lib/loyalty/rewardsTypes'
import { inStoreFormat, isStoreSubscriber, money, monthView, multipleLabel, planDisplays, planPageStateOf } from './planBilling'

const me = (over: Partial<BillingMe>): BillingMe => ({ planKey: 'free', planName: 'Free', status: 'active', trialEndsAt: null, billingEnabled: true, sparks: null, ...over })
const sub = { fromStore: true, billingIssue: false, graceEndsAt: null, willRenew: true, renewsAt: '2027-11-17T00:00:00Z', productId: 'pro_annual', memberSince: '2026-11-17T00:00:00Z' }

describe('which Plan and billing page a person gets', () => {
  it('Free, a trial and a member each get their own page', () => {
    expect(planPageStateOf(me({}))).toBe('free')
    expect(planPageStateOf(me({ planKey: 'plus_trial', status: 'trialing', trialEndsAt: '2026-12-16T00:00:00Z' }))).toBe('trial')
    expect(planPageStateOf(me({ planKey: 'plus', subscription: sub }))).toBe('pro')
  })
  it('a member whose Pro ended is back on the Free page; a cancelled period still running stays on the member page', () => {
    expect(planPageStateOf(me({ status: 'expired', subscription: sub }))).toBe('free')
    expect(planPageStateOf(me({ planKey: 'plus', status: 'canceled', subscription: { ...sub, willRenew: false } }))).toBe('pro')
  })
  it('only a paying store subscriber counts as one: not a trial, not a gift', () => {
    expect(isStoreSubscriber(me({ planKey: 'plus', subscription: sub }))).toBe(true)
    expect(isStoreSubscriber(me({ planKey: 'plus', subscription: { ...sub, fromStore: false } }))).toBe(false)
    expect(isStoreSubscriber(me({ planKey: 'plus_trial', status: 'trialing', trialEndsAt: '2026-12-16T00:00:00Z', subscription: sub }))).toBe(false)
    expect(isStoreSubscriber(me({}))).toBe(false)
  })
})

describe('the plans block prices', () => {
  it('before the store answers there are no plans, so no price can be shown', () => {
    expect(planDisplays([])).toEqual([])
  })
  it('the store price wins once the store answers', () => {
    const option = (kind: 'annual' | 'monthly', price: number, priceString: string): PlanOption => ({ kind, price: priceString, perMonth: kind === 'annual' ? '10.00 AED' : null, pkg: { product: { price, currencyCode: 'AED', priceString } } as PlanOption['pkg'] })
    const [yearly, monthly] = planDisplays([option('annual', 120, '120.00 AED'), option('monthly', 20, '20.00 AED')])
    expect(yearly).toMatchObject({ price: '120.00 AED', perMonth: '10.00 AED', struck: '240.00 AED', savePct: 50 })
    expect(yearly!.option.kind).toBe('annual')
    expect(monthly!.price).toBe('20.00 AED')
  })
  it('twelve months struck through are written like the store\'s own prices (BUD-139: not "59.88 USD" beside "$24.99")', () => {
    const option = (kind: 'annual' | 'monthly', price: number, priceString: string, perMonth: string | null = null): PlanOption => ({ kind, price: priceString, perMonth, pkg: { product: { price, currencyCode: 'USD', priceString } } as PlanOption['pkg'] })
    const [yearly] = planDisplays([option('annual', 24.99, '$24.99'), option('monthly', 4.99, '$4.99')])
    expect(yearly).toMatchObject({ price: '$24.99', struck: '$59.88', perMonth: '$2.08' })
  })
  it('copies the store\'s symbol, place, decimal mark and grouping', () => {
    expect(inStoreFormat('$4.99', 59.88, 'USD')).toBe('$59.88')
    expect(inStoreFormat('AED 19.99', 239.88, 'AED')).toBe('AED 239.88')
    expect(inStoreFormat('69.99 EGP', 839.88, 'EGP')).toBe('839.88 EGP')
    expect(inStoreFormat('4,99 €', 59.88, 'EUR')).toBe('59,88 €')
    expect(inStoreFormat('1.234,50 €', 14814, 'EUR')).toBe('14.814,00 €')
    expect(inStoreFormat('$1,000', 12000, 'USD')).toBe('$12,000')
    expect(inStoreFormat('¥500', 6000, 'JPY')).toBe('¥6000')
  })
  it('falls back to the app\'s own format when the store string has no plain number', () => {
    expect(inStoreFormat('٤٫٩٩ US$', 59.88, 'USD')).toBe(money('USD', 59.88))
  })
})

describe('Pro this month', () => {
  const month = (credits: number, answers: number, receipts: number): ProThisMonth => ({
    aiAnswers: { thisMonth: answers, lastMonth: 100 }, receiptsScanned: { thisMonth: receipts, lastMonth: 0 }, creditsUsed: { thisMonth: credits, lastMonth: credits }, monthStart: '2026-11-01',
    freeCaps: { aiCreditsWeek: 15, aiCreditsSession: 6, balanceViewsPerMonth: 10, budgetPlansMax: 2, advisorFreePerMonth: 1, smsAiCallsPerMonth: 30 },
  })
  it('heavy use: several times Free’s allowance, every limit passed, Free’s stop marked along each bar', () => {
    const v = monthView(month(455, 200, 30), 19)
    expect(Math.round(v.multiple)).toBe(7)
    expect(multipleLabel(v.multiple)).toBe('7×')
    expect(v.passed).toBe(4)
    expect(v.tiles.find((t) => t.key === 'answers')).toMatchObject({ value: 200, cap: 29, capPct: 14, deltaPct: 100 })
    expect(v.tiles.find((t) => t.key === 'views')).toMatchObject({ value: 19, cap: 10, approx: false, capPct: 53 })
  })
  it('light use stays inside Free: nothing passed, the mark at the end of the bar', () => {
    const v = monthView(month(10, 20, 1), 2)
    expect(v.multiple).toBeLessThan(1)
    expect(v.passed).toBe(0)
    expect(v.tiles.every((t) => t.capPct === 100)).toBe(true)
  })
  it('no use at all still draws', () => {
    const v = monthView(month(0, 0, 0), 0)
    expect(v.tiles.map((t) => t.value)).toEqual([0, 0, 0, 0])
    expect(v.passed).toBe(0)
  })
})
