/**
 * QA campaign 2026-11-30, round 5 (W2, Buddgy chat path). Pure: no store writes, no network, no model.
 * Pins what `parseTyped`, `planTurns` and `chatPlan` do TODAY with plain assertions. A line marked "pinned" asserts
 * current behaviour that is wrong or doubtful; it turns red when the code changes, and the comment names the finding
 * (studio-graph.md section 6 "Buddgy chat path"). Walks are seeded; a failure prints `QA_CHAT {seed, ...}`.
 */
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: vi.fn() }))
vi.mock('@/lib/buddgy/client/runTurn', () => ({ runTurn: vi.fn(), TurnFailure: class extends Error {} }))
vi.mock('@/lib/budget/budgetAiClient', () => ({ refineDraft: vi.fn(), readSituation: vi.fn() }))

import type { ChatItem } from '@/lib/buddgy/client/chatTypes'
import { applyScreen, createFlow, nextQuestion, screenNodes, type ScreenAnswer } from '@/lib/budget/flow/flow'
import { knownFromStore } from '@/lib/budget/flow/known'
import { NODE_BY_ID } from '@/lib/budget/flow/nodes'
import type { FlowNode, FlowState, FlowValue } from '@/lib/budget/flow/types'
import { buildFactsFromStore, type FactsSlice } from '@/lib/budget/factsFromStore'
import { budgetStudioCopyAr, budgetStudioCopyEn } from '@/lib/i18n/budgetPage/studioCopy'
import { handoverState, initialFlow, planPhase, planProgress, planState, startPlan, type ChatPlan } from './chatPlan'
import { parseTyped } from './parseTyped'
import { screenTitle, submitScreen, typedAnswer, type PlanCtx } from './planTurns'

const NOW = new Date(2026, 10, 30)
const node = (id: string) => NODE_BY_ID.get(id) as FlowNode
const en = (id: string, text: string) => parseTyped(node(id), text, budgetStudioCopyEn.q[id])
const ar = (id: string, text: string) => parseTyped(node(id), text, budgetStudioCopyAr.q[id])

const live = {
  profile: { id: 'u', name: 'U', createdAt: '' },
  settings: { baseCurrency: 'EGP', monthStartDay: 1, noIncomeDeclared: false },
  incomeSources: [], incomeEvents: [], expenses: [], recurringExpenses: [], subscriptions: [],
  debts: [], debtPayments: [], goals: [], savingsAccounts: [], exchangeRates: {},
  budgetCategories: [], budgetPlans: [], activeBudgetPlanId: null, goldPricePerGram: 0, goldPriceAvailable: false,
  paymentMethods: [],
} as unknown as FactsSlice & { paymentMethods: [] }

const ctx = (): PlanCtx => {
  let n = 0
  return { ui: budgetStudioCopyEn, money: (v) => `EGP ${v}`, now: NOW.getTime(), newId: () => `id-${++n}` }
}
/** The builder's own start for the same store, as StudioPage opens it with no intent (mixed). */
const studioStart = (): FlowState => createFlow('mixed', knownFromStore(buildFactsFromStore(live, NOW), live.profile.financialProfile, false))

function rng(seed: number) {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
const pickOf = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]

/** A value the person could type for the head, always inside the control's range. */
function choose(x: FlowNode, r: () => number): FlowValue {
  switch (x.control) {
    case 'confirm':
      return r() > 0.3
    case 'toggle':
      return r() > 0.5
    case 'chips':
      return pickOf(r, x.opts ?? [])
    case 'multi': {
      const pool = [...(x.opts ?? [])]
      const k = 1 + Math.floor(r() * Math.min(2, x.max ?? 2, pool.length))
      return Array.from({ length: k }, () => pool.splice(Math.floor(r() * pool.length), 1)[0])
    }
    case 'stepper':
    case 'slider': {
      const lo = x.min ?? 0
      const hi = x.max ?? (x.control === 'slider' ? 100 : lo + 10)
      return lo + Math.floor(r() * (hi - lo + 1))
    }
    case 'amount':
      return x.id === 'income' ? pickOf(r, [4000, 12000, 18500, 40000]) : pickOf(r, [0, 250, 1500, 9000, 120000])
  }
}

/** What the person types for that value, in the English builder's own words. */
function typed(x: FlowNode, v: FlowValue): string {
  const opts = budgetStudioCopyEn.q[x.id]?.opts
  if (Array.isArray(v)) return v.map((o) => opts?.[o] ?? o).join(', ')
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  if (typeof v === 'number') return String(v)
  return opts?.[v] ?? v
}

/** Full Studio screen for a head, every field filled with a seeded value: what the builder card submits. */
function fullScreen(s: FlowState, head: FlowNode, r: () => number): ScreenAnswer[] {
  const values: Record<string, FlowValue> = {}
  let nodes = screenNodes(s, head, values, [])
  for (let i = 0; i < 12; i++) {
    for (const x of nodes) if (!(x.id in values)) values[x.id] = choose(x, r)
    const more = screenNodes(s, head, values, [])
    if (more.length === nodes.length) break
    nodes = more
  }
  return nodes.map((x) => ({ id: x.id, value: values[x.id] }))
}

const SEEDS = Array.from({ length: Number(process.env.QA_CHAT_N ?? 40) }, (_, i) => 5000 + i * 37)
const CHAT_UNREACHABLE = ['saveTarget', 'saveObstacle', 'saveCustom', 'debtExtra']

interface TypedWalk { plan: ChatPlan; builder: FlowState; items: ChatItem[]; asked: string[]; failures: string[] }

/** Every turn typed into the composer; the builder gets the same value for the same head. "Not sure" on skippables. */
function typedWalk(seed: number): TypedWalk {
  const r = rng(seed)
  let builder = studioStart()
  let plan = startPlan(initialFlow(live, NOW), NOW.getTime())
  let items: ChatItem[] = []
  const asked: string[] = []
  const failures: string[] = []
  const c = ctx()
  const fail = (turn: number, head: string, violation: string, extra: Record<string, unknown> = {}) =>
    failures.push(`QA_CHAT ${JSON.stringify({ seed, turn, head, violation, ...extra })}`)
  for (let turn = 0; turn < 150; turn++) {
    const head = nextQuestion(planState(plan))
    const bHead = nextQuestion(builder)
    if (head?.id !== bHead?.id) fail(turn, String(head?.id), 'chat and builder heads differ', { builder: bHead?.id })
    if (!head) break
    asked.push(head.id)
    const title = screenTitle(plan, c)
    if (!title) fail(turn, head.id, 'empty question title')
    const progress = planProgress(plan)
    if (progress.n !== plan.screens.length + 1 || progress.of < progress.n) fail(turn, head.id, 'progress out of range', progress)

    if (head.skippable && r() < 0.25) {
      // pinned: no "not sure" or skip parse for typed replies (studio-graph.md section 6): the question is asked again,
      // unless the head has a chip labelled "Not sure" (cardApr, loanApr), which the label match then picks.
      const readsNotSure = en(head.id, 'not sure') !== undefined
      if ((typedAnswer(plan, items, 'not sure', c) !== null) !== readsNotSure) fail(turn, head.id, '"not sure" typed: unexpected read', { readsNotSure })
      if (typedAnswer(plan, items, 'مش عارف', c) !== null) fail(turn, head.id, '"مش عارف" typed was read as an answer')
      const skip: ScreenAnswer[] = [{ id: head.id, skip: true }]
      const step = submitScreen(plan, items, skip, c)
      plan = step.plan
      items = step.items
      builder = applyScreen(builder, skip)
      continue
    }
    const value = choose(head, r)
    const text = typed(head, value)
    const before = items.length
    const step = typedAnswer(plan, items, text, c)
    if (!step) {
      fail(turn, head.id, 'typed reply in the builder\'s own words was not read', { text, value })
      const ans: ScreenAnswer[] = [{ id: head.id, value }]
      const s2 = submitScreen(plan, items, ans, c)
      plan = s2.plan
      items = s2.items
    } else {
      const got = planState(step.plan).a[head.id]
      if (JSON.stringify(got) !== JSON.stringify(value)) fail(turn, head.id, 'typed reply read as another value', { text, value, got })
      if (step.items.length !== before + 2) fail(turn, head.id, 'turn did not add exactly two bubbles')
      const [q, a] = step.items.slice(-2)
      if (q.role !== 'buddgy' || q.text !== title) fail(turn, head.id, 'question bubble is not the screen title')
      if (a.role !== 'user' || a.text !== text.trim()) fail(turn, head.id, 'answer bubble is not what was typed')
      plan = step.plan
      items = step.items
    }
    builder = applyScreen(builder, [{ id: head.id, value }])
  }
  if (nextQuestion(planState(plan))) fail(-1, 'end', 'chat did not finish in 150 turns')
  return { plan, builder, items, asked, failures }
}

describe('QA chat: every turn, typed, against the builder', () => {
  let memo: Array<{ seed: number; w: TypedWalk }> | null = null
  const all = () => (memo ??= SEEDS.map((seed) => ({ seed, w: typedWalk(seed) })))

  it('every turn reads the builder\'s own words back, titles the question, adds two bubbles, and finishes', () => {
    const failures = all().flatMap(({ w }) => w.failures)
    for (const f of failures.slice(0, 50)) console.log(f)
    expect(failures).toEqual([])
    for (const { w } of all()) expect(planPhase(w.plan)).toBe('ready')
  }, 120_000)

  it('the handover state holds the same answers, skips and cursor the builder reaches with the same values', () => {
    for (const { seed, w } of all()) {
      const h = handoverState(w.plan)
      expect(h.opener, `seed ${seed}`).toBe('done')
      expect(h.a, `seed ${seed}`).toEqual(w.builder.a)
      expect(h.skipped, `seed ${seed}`).toEqual(w.builder.skipped)
      expect(h.cursor, `seed ${seed}`).toBe(w.builder.cursor)
      expect(h.known, `seed ${seed}`).toEqual(w.builder.known)
    }
  }, 120_000)

  it('full Studio screens submitted through the chat give the builder\'s state, for seeded values', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const r = rng(seed + 1)
      let builder = studioStart()
      let plan = startPlan(initialFlow(live, NOW), NOW.getTime())
      let items: ChatItem[] = []
      const c = ctx()
      for (let i = 0; i < 80 && nextQuestion(builder); i++) {
        const answers = fullScreen(builder, nextQuestion(builder)!, r)
        builder = applyScreen(builder, answers)
        const step = submitScreen(plan, items, answers, c)
        plan = step.plan
        items = step.items
      }
      const h = handoverState(plan)
      expect(h.a, `seed ${seed}`).toEqual(builder.a)
      expect(h.skipped, `seed ${seed}`).toEqual(builder.skipped)
      expect(items, `seed ${seed}`).toHaveLength(plan.screens.length * 2)
    }
  }, 120_000)

  it('pinned: intent is always mixed in the chat, so save/debt-only questions never appear (studio-graph.md section 6, chatPlan.ts:36)', () => {
    // Should follow the person's aim (save, goal, debt); today initialFlow hard-codes createFlow('mixed').
    expect(initialFlow(live, NOW).intent).toBe('mixed')
    for (const { w } of all()) {
      expect(planState(w.plan).intent).toBe('mixed')
      expect(handoverState(w.plan).intent).toBe('mixed')
      expect(w.asked.filter((id) => CHAT_UNREACHABLE.includes(id))).toEqual([])
    }
  }, 120_000)
})

describe('QA parseTyped: amounts', () => {
  it('Arabic-Indic and Persian digits, Arabic thousands and decimal marks', () => {
    expect(en('income', '١٨٥٠٠')).toBe(18500)
    expect(en('income', '۱۸۵۰۰')).toBe(18500)
    expect(en('income', '١٨٬٥٠٠')).toBe(18500)
    expect(en('income', '١٨٥٠٠٫٥')).toBe(18500.5)
    expect(ar('income', '۱۸٬۵۰۰ جنيه')).toBe(18500)
  })

  it('pinned: the Arabic comma "،" as a thousands separator is not read (two numbers), so the question is asked again', () => {
    expect(en('income', '18،500')).toBeUndefined()
    expect(en('income', '١٨،٥٠٠')).toBeUndefined()
  })

  it('Latin separators and decimals', () => {
    expect(en('income', '18,500')).toBe(18500)
    expect(en('income', '1,234,567')).toBe(1234567)
    expect(en('income', '18500.75')).toBe(18500.75)
    expect(en('income', '18.500')).toBeUndefined() // European thousands dot: unread
    expect(en('income', '18500.123')).toBeUndefined()
    expect(en('income', '12.345.678')).toBeUndefined()
    expect(en('income', '1 000')).toBeUndefined() // space thousands: two numbers
  })

  it('pinned: "18,50" is read as 18.5 (decimal comma), so a take-home pay of 18.5 is accepted', () => {
    expect(en('income', '18,50')).toBe(18.5)
  })

  it('currency words and symbols around the number', () => {
    expect(en('income', 'EGP 18000')).toBe(18000)
    expect(en('income', '18000 EGP')).toBe(18000)
    expect(en('income', '18000 ج.م')).toBe(18000)
    expect(ar('income', '١٨٠٠٠ جنيه')).toBe(18000)
    expect(en('income', 'AED 12,000')).toBe(12000)
    expect(ar('income', '12000 درهم')).toBe(12000)
    expect(en('income', 'SAR 9500')).toBe(9500)
    expect(ar('income', '٩٥٠٠ ريال')).toBe(9500)
    expect(ar('income', 'ر.س 9500')).toBe(9500)
  })

  it('k, m, million and Arabic thousand', () => {
    expect(en('income', '12k')).toBe(12000)
    expect(en('income', '12K')).toBe(12000)
    expect(en('income', '12.5k')).toBe(12500)
    expect(en('income', '12k EGP')).toBe(12000)
    expect(en('income', '1.2m')).toBeCloseTo(1200000, 0)
    expect(en('income', '2 million')).toBe(2000000)
    expect(ar('income', '18 ألف')).toBe(18000)
    expect(ar('income', '٥ الف')).toBe(5000)
  })

  it('pinned: a spaced "12 k" reads as 12, and the plural "٥ آلاف" reads as 5 (unit dropped, no re-ask)', () => {
    expect(en('income', '12 k')).toBe(12)
    expect(ar('income', '٥ آلاف')).toBe(5)
  })

  it('ENG-21 fixed: zero is read as 0 for income too (no regular income is a valid answer); "0.0" is refused everywhere', () => {
    expect(en('income', '0')).toBe(0)
    expect(en('income', '٠')).toBe(0)
    expect(en('income', '000')).toBe(0)
    expect(en('rent', '0')).toBe(0)
    expect(en('rent', '٠٠')).toBe(0)
    // pinned: "0.0" is not read as zero for income either (only all-zero digits are; extractAmount needs > 0).
    expect(en('income', '0.0')).toBeUndefined()
    // pinned: "0.0" rent is not read as zero (extractAmount needs > 0), unlike "0".
    expect(en('rent', '0.0')).toBeUndefined()
  })

  it('pinned: a minus sign is dropped, so "-500" rent reads as 500', () => {
    expect(en('rent', '-500')).toBe(500)
  })

  it('not sure, words, ranges, empty and whitespace are not read', () => {
    for (const t of ['not sure', 'Not sure', 'مش عارف', 'no idea', 'between 10 and 20', '1e9', '', '   ', '\n\t ']) {
      expect(en('income', t), JSON.stringify(t)).toBeUndefined()
      expect(en('rent', t), JSON.stringify(t)).toBeUndefined()
    }
  })

  it('very long input', () => {
    expect(en('income', `${'x'.repeat(5000)} 4500`)).toBe(4500)
    expect((en('income', `${'9'.repeat(20)}`) as number) / 1e20).toBeCloseTo(1, 6)
    // pinned: 400 digits overflow to Infinity and are accepted as the income (no upper bound, no finiteness check).
    expect(en('income', '9'.repeat(400))).toBe(Infinity)
    expect(en('income', '1 '.repeat(2000))).toBeUndefined()
  })
})

describe('QA parseTyped: steppers and sliders', () => {
  it('whole numbers in Arabic or Persian digits, inside the range', () => {
    expect(en('payday', '٢٥')).toBe(25)
    expect(en('payday', '۲۵')).toBe(25)
    expect(en('payday', '31')).toBe(31)
    expect(en('payday', '32')).toBeUndefined()
    expect(en('payday', '0')).toBeUndefined()
    expect(en('payday', '-1')).toBeUndefined()
    expect(en('payday', '25.5')).toBeUndefined()
    expect(en('dependents', '1,000')).toBeUndefined()
    expect(en('emergencyMonths', 'not sure')).toBeUndefined()
    expect(en('mortgageYears', '')).toBeUndefined()
    expect(en('mortgageYears', '   ')).toBeUndefined()
  })

  it('slider bounds and the Arabic percent sign', () => {
    expect(en('partnerSharePct', '٦٠٪')).toBe(60)
    expect(en('partnerSharePct', '10')).toBe(10)
    expect(en('partnerSharePct', '100')).toBe(100)
    expect(en('partnerSharePct', '101')).toBeUndefined()
    expect(en('partnerSharePct', '9')).toBeUndefined()
    expect(en('securityLean', '0')).toBe(0)
  })
})

describe('QA parseTyped: yes/no', () => {
  it('reads English and Arabic, case and punctuation folded', () => {
    expect(en('rentIncludesUtilities', 'Yes!')).toBe(true)
    expect(en('rentIncludesUtilities', 'YES')).toBe(true)
    expect(en('rentIncludesUtilities', ' ok ')).toBe(true)
    expect(ar('rentIncludesUtilities', 'نعم')).toBe(true)
    expect(ar('rentIncludesUtilities', 'أكيد')).toBe(true)
    expect(ar('rentIncludesUtilities', 'اكيد')).toBe(true)
    expect(ar('rentIncludesUtilities', 'مش صح')).toBe(false)
    expect(ar('rentIncludesUtilities', 'لأ')).toBe(false)
    expect(en('confirmIncome', 'nope')).toBe(false)
  })

  it('not sure, mixed, empty and very long replies are not read', () => {
    for (const t of ['not sure', 'مش عارف', 'yes no', '', '  ', 'y'.repeat(5000)]) expect(en('rentIncludesUtilities', t), JSON.stringify(t)).toBeUndefined()
  })
})

describe('QA parseTyped: chips and multi', () => {
  it('"Not sure" picks the unsure chip where one exists, and nothing elsewhere', () => {
    expect(en('saveTarget', 'Not sure')).toBe('unsure')
    expect(ar('saveTarget', 'لست متأكدًا')).toBe('unsure')
    expect(en('cardApr', 'not sure')).toBe('unknown')
    expect(en('loanApr', 'Not sure')).toBe('unknown')
    expect(ar('cardApr', 'مش عارف')).toBeUndefined()
    expect(en('incomeType', 'not sure')).toBeUndefined()
    expect(ar('housing', 'مش عارف')).toBeUndefined()
    expect(en('housing', '')).toBeUndefined()
  })

  it('multi splits on Latin and Arabic commas, "and", "+", "&" and "و", dedupes, and respects max', () => {
    expect(en('debtKinds', 'Credit card ، Student loan')).toEqual(['card', 'student'])
    expect(en('debtKinds', 'card, loan, card')).toEqual(['card', 'loan'])
    expect(en('debtKinds', 'card + loan & student')).toEqual(['card', 'loan', 'student'])
    expect(en('debtKinds', 'Buy now, pay later')).toEqual(['bnpl'])
    expect(ar('debtKinds', 'بطاقة ائتمان و قرض دراسي')).toEqual(['card', 'student'])
    expect(ar('debtKinds', 'اشترِ الآن وادفع لاحقًا')).toEqual(['bnpl'])
    expect(en('priorities', 'Safety net, Clear debt, Goals')).toEqual(['safety', 'debt', 'goals'])
    expect(en('priorities', 'Safety net, Clear debt, Goals, Invest')).toBeUndefined()
    expect(en('priorities', 'Safety net, safety net')).toEqual(['safety'])
    expect(en('debtKinds', ', ,')).toBeUndefined()
    expect(en('debtKinds', 'not sure')).toBeUndefined()
  })
})
