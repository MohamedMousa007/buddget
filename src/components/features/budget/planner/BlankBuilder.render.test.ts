// S9: the Build it yourself page renders from a real plan: lines saved by the answers, the app's own costs shown but not
// editable, no income asks for it, nothing to use yet disables the button, and the words never say "loans".
import { describe, expect, it } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AT, STARTS } from '@/lib/planner/__fixtures__/appRecords'
import { buildOn } from '@/lib/planner/__tests__/support/plans'
import { addBlankLine } from '@/lib/planner/blank/lines'
import { fromStore, type BuilderAnswer } from '@/lib/planner/profile/fromStore'
import type { AnswerStore } from '@/lib/planner/profile/confirmAnswer'
import { makePlannerWords } from '@/lib/i18n/planner/plannerWords'
import type { PlannerAnswer } from '@/lib/store/types'
import { BlankBuilder } from './BlankBuilder'

const noop = () => {}
function page(start: keyof typeof STARTS, lines: { cat: string; label?: string; amount: number }[], locale: 'en' | 'ar' = 'en') {
  const store: AnswerStore = { plannerAnswers: [], writePlannerAnswer: (a: PlannerAnswer) => { store.plannerAnswers = [...store.plannerAnswers, a] } }
  let n = 0
  for (const l of lines) addBlankLine(store, l, 'EGP', { newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` })
  const answers = store.plannerAnswers.map((a) => ({ q: a.q, ...(a.body as object) })) as BuilderAnswer[]
  const { profile } = fromStore(STARTS[start], { at: AT, builder: { answers } })
  const { plan } = buildOn(profile)
  const app = new Set(((fromStore(STARTS[start], { at: AT }).profile.spend ?? []) as { id: string }[]).map((r) => r.id))
  const html = renderToStaticMarkup(h(BlankBuilder, { words: makePlannerWords(locale), plan, profile, appIds: app, cur: 'EGP', failed: null, onUse: noop, onClose: noop, onIncome: noop }))
  return { html, text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') }
}

describe('Build it yourself on the new engine', () => {
  it('shows the lines saved so far, the app subscription as not editable, and the library', () => {
    const { text, html } = page('mohamed', [{ cat: 'food.groceries', amount: 4000 }, { cat: 'transport.fuel', label: 'Bus pass', amount: 300 }])
    expect(text).toContain('Lines you added')
    expect(text).toContain('Groceries')
    expect(text).toContain('Bus pass')
    expect(text).toContain('Netflix')
    expect(text).toContain('Change it where you added it')
    expect(text).toContain('Housing')
    expect(html).toContain('data-blank-summary')
    expect(html).not.toContain('data-no-income')
  })
  it('with no income it asks for it, and with no line the button is off', () => {
    const { html, text } = page('omar', [])
    expect(html).toContain('data-no-income')
    expect(text).toContain('Tell me what comes in')
    expect(text).toContain('Add at least one line')
    expect(html).toMatch(/<button[^>]*disabled[^>]*>\s*Use this plan/)
  })
  it('reads in Arabic too, and neither language says loans', () => {
    const en = page('mohamed', [{ cat: 'food.groceries', amount: 4000 }])
    const ar = page('mohamed', [{ cat: 'food.groceries', amount: 4000 }], 'ar')
    expect(ar.text).not.toBe(en.text)
    expect(ar.text).toContain('أضفتها')
    expect(`${en.text} ${ar.text}`).not.toMatch(/\bloans?\b|قرض|قروض/i)
  })
})
