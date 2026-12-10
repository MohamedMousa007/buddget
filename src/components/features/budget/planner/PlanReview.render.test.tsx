// Device round 5: no review copy shows an unreplaced {token} ("A fuller one of EGP 20,400 ({b})"), in either language,
// on the device user's own plans. Every fold's rows are built even while the fold is closed, so all of them are read.
import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import { SNAPSHOT } from '@/lib/planner/__fixtures__/snapshot'
import { S2, deficit, memory, planFor, planOf, readFor, readOf, surplus } from '@/lib/planner/__tests__/support/device'
import type { AnswerStore } from '@/lib/planner/profile/confirmAnswer'
import { PlanReview, type PlanReviewProps } from './PlanReview'

const noop = () => undefined
const TOKEN = /\{\w+\}/

/** The planner's words, failing on any string that still holds a {token} after filling. */
function strict(locale: 'en' | 'ar') {
  const w = makePlannerWords(locale)
  const seen: string[] = []
  const t: typeof w.t = (key, params) => {
    const out = w.t(key, params)
    if (TOKEN.test(out)) seen.push(`${key}: ${out}`)
    return out
  }
  return { words: { ...w, t }, seen }
}

function render(s: AnswerStore, locale: 'en' | 'ar', app?: typeof S2) {
  const { words, seen } = strict(locale)
  const props: PlanReviewProps = {
    words, plan: app ? planFor(app, s) : planOf(s), read: { profile: (app ? readFor(app, s) : readOf(s)).profile, market: SNAPSHOT }, prefs: { debtOrder: null, trims: {}, spare: {} }, declined: [],
    inflation: null, prices: null, madeOn: null, intentName: 'Get out of debt', approving: false, failed: null,
    onConfirmOrder: noop, onAcceptTrim: noop, onUndoTrim: noop, onDeclineTrim: noop, onScenario: noop, onAcceptSpare: noop, onUndoSpare: noop, onChange: noop, onQuestions: noop, onApprove: noop, onAskChat: noop,
  }
  const html = renderToStaticMarkup(h(PlanReview, props))
  return { html, seen }
}

describe('the plan review fills every {token}', () => {
  for (const locale of ['en', 'ar'] as const) {
    for (const [name, store] of [['deficit', deficit], ['nothing answered', memory]] as const) {
      it(`${name} (${locale})`, () => {
        const { html, seen } = render(store(), locale)
        expect(seen).toEqual([])
        expect(html).not.toMatch(TOKEN)
      })
    }
  }
})

describe('D48 the spare-money proposal is the first item on the review', () => {
  for (const locale of ['en', 'ar'] as const) {
    it(`Get out of debt, device round 6 (${locale})`, () => {
      const { html, seen } = render(surplus('debt'), locale, S2)
      expect(seen).toEqual([])
      expect(html).not.toMatch(TOKEN)
      expect(html).toContain('data-spare-row="d.qnb"')
      // Council rule 4: the card's rate is unknown, so its row asks for the rate and has no amount and no Accept.
      expect(html).toContain('data-spare-amount="0"')
      expect(html.indexOf('data-spare')).toBeLessThan(html.indexOf('data-steps'))
      if (locale === 'en') expect(html).toContain('Add QNB')
      if (locale === 'en') expect(html).not.toMatch(/>Accept</)
    })
  }
})
