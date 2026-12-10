import { computeInsightsNow } from '@/lib/insights/now'
import { countedDebtPayments, countedDebts } from '@/lib/spending/exclusion'
import { differenceInCalendarDays } from 'date-fns'
import { getMonthRange } from '@/lib/utils/calculations'
import { computeMonthlyStats } from '@/lib/utils/monthlyStats'
import { isMasked } from '@/lib/privacy/mask'
import { HIDDEN } from '@/lib/privacy/redact'
import { fin, ui } from '@/lib/buddgy/tools/stores'
import type { BuddgyMemory } from '@/lib/store/types'
import { format } from 'date-fns'

export interface ContextInput {
  now: Date
  firstName: string
  language: 'en' | 'ar'
  baseCurrency: string
  secondaryCurrency: string | null
  cycleStart: string
  cycleEnd: string
  cycleDay: number
  cycleLength: number
  /** Balance privacy for Buddgy is on: no money amounts leave the device. */
  hideAmounts: boolean
  income: number
  spent: number
  leftToSpend: number
  safeDaily: number
  pace: string
  route: string
  sheet: string | null
  counts: { debts: number; subscriptions: number; goals: number; paymentMethods: number }
  memories: string[]
  /** Findings on the Insights page: the top one's id and how many, never figures. */
  insights?: { top: string; count: number } | null
}

const r0 = (n: number) => Math.round(n)

export function renderContext(i: ContextInput): string {
  // Already in the order the reply should use, so the model can quote it as it stands.
  const amt = (n: number) => `${r0(n).toLocaleString('en-US')} ${i.baseCurrency}`
  const lines = [
    `${format(i.now, 'yyyy-MM-dd EEE HH:mm')} · cycle ${i.cycleStart}→${i.cycleEnd} (day ${i.cycleDay}/${i.cycleLength})`,
    `user ${i.firstName || '—'} · lang ${i.language} · base ${i.baseCurrency}${i.secondaryCurrency ? ` · also ${i.secondaryCurrency}` : ''}`,
    i.hideAmounts
      ? `month: amounts ${HIDDEN} · pace ${i.pace}`
      : `month: income ${amt(i.income)} · spent ${amt(i.spent)} · left ${amt(i.leftToSpend)}${i.safeDaily > 0 ? ` · safe/day ${amt(i.safeDaily)}` : ''} · pace ${i.pace}`,
    `on ${i.route}${i.sheet ? ` · sheet ${i.sheet}` : ''}`,
    `has ${i.counts.debts} debts · ${i.counts.subscriptions} subs · ${i.counts.goals} goals · ${i.counts.paymentMethods} methods`,
  ]
  if (i.insights) lines.push(`insights: ${i.insights.count} findings · top ${i.insights.top} (get_insights has the facts)`)
  if (i.memories.length > 0) lines.push(`remembered: ${i.memories.join(' | ')}`)
  return lines.join('\n')
}

const tokens = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2)

/** At most five facts: all of them when few, otherwise the ones that share words with what was asked. */
export function relevantMemories(memories: BuddgyMemory[], text: string, max = 5): string[] {
  const active = memories.filter((m) => m.status === 'active')
  if (active.length <= max) return active.map((m) => m.text)
  const asked = new Set(tokens(text))
  return active
    .map((m) => ({ m, score: tokens(m.text).filter((t) => asked.has(t)).length }))
    .sort((a, b) => b.score - a.score || b.m.updatedAt.localeCompare(a.m.updatedAt))
    .slice(0, max)
    .map((x) => x.m.text)
}

/** The Insights page's top finding as an id and a count. Left out on any error so a chat turn never fails on it. */
function topInsight(s: ReturnType<typeof fin>): ContextInput['insights'] {
  try {
    const { insights } = computeInsightsNow(s)
    return insights.length > 0 ? { top: insights[0].kind, count: insights.length } : null
  } catch {
    return null
  }
}

export function readContextInput(args: { now: Date; route: string; text: string }): ContextInput {
  const s = fin()
  const monthFilter = ui().monthFilter
  const st = computeMonthlyStats({
    expenses: s.expenses,
    incomeSources: s.incomeSources,
    incomeEvents: s.incomeEvents,
    budgetCategories: s.budgetCategories,
    budgetPlans: s.budgetPlans,
    budgetPlanActivations: s.budgetPlanActivations,
    activeBudgetPlanId: s.activeBudgetPlanId,
    savingsHoldings: s.savingsHoldings,
    savingsAccounts: s.savingsAccounts,
    savingsTransactions: s.savingsTransactions,
    debts: countedDebts(s.debts, s.paymentMethods),
    debtPayments: countedDebtPayments(s.debtPayments, s.debts, s.paymentMethods),
    settings: s.settings,
    exchangeRates: s.exchangeRates,
    goldPricePerGram: s.goldPricePerGram,
    goldPriceAvailable: s.goldPriceAvailable,
    monthFilter,
    trustLocalFinance: true,
  })
  const range = getMonthRange(monthFilter, s.settings.monthStartDay)
  const total = differenceInCalendarDays(range.end, range.start) + 1
  return {
    now: args.now,
    firstName: s.profile.name?.trim().split(/\s+/)[0] ?? '',
    language: s.settings.language === 'ar' ? 'ar' : 'en',
    baseCurrency: s.settings.baseCurrency,
    secondaryCurrency: s.settings.showSecondaryCurrency ? s.settings.secondaryCurrency : null,
    cycleStart: format(range.start, 'yyyy-MM-dd'),
    cycleEnd: format(range.end, 'yyyy-MM-dd'),
    cycleDay: Math.min(total, st.daysElapsed),
    cycleLength: total,
    hideAmounts: isMasked(s.settings.privacy, 'buddgy'),
    income: st.totalIncome,
    spent: st.totalSpentExcludingSavings,
    leftToSpend: st.leftToSpend,
    safeDaily: st.suggestedDaily,
    pace: st.paceStatus,
    route: args.route,
    sheet: ui().activeModal,
    counts: {
      debts: s.debts.filter((d) => d.status !== 'cleared').length,
      subscriptions: s.subscriptions.filter((x) => x.status === 'active' || x.status === 'trial').length,
      goals: s.goals.length,
      paymentMethods: s.paymentMethods.length,
    },
    memories: relevantMemories(s.buddgyMemories, args.text),
    insights: topInsight(s),
  }
}

export function buildContext(args: { now: Date; route: string; text: string }): string {
  return renderContext(readContextInput(args))
}
