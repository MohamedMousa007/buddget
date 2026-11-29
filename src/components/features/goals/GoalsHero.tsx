'use client'

import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BandNoteLine } from '@/components/features/hero/BandNoteLine'
import { BAND_FG2, BAND_MIX, HeroBand } from '@/components/features/hero/HeroBand'
import { fitBigNumber } from '@/components/features/hero/fitText'
import { useShrinkToFit } from '@/components/features/hero/useShrinkToFit'
import type { GoalRow } from '@/hooks/useGoalRows'
import { intlTag } from '@/lib/i18n/dateFormat'
import { useLocale } from '@/lib/i18n'
import { useGoalsLtCopy } from '@/lib/i18n/goalsLtCopy'
import { fundingBasis } from '@/lib/goals/fundingBasis'
import { goalsHeroSum } from '@/lib/goals/goalsHeroSum'
import { useGoldQuote } from '@/hooks/useGoldQuote'
import { MASK } from '@/lib/privacy/mask'
import { useMask } from '@/lib/privacy/useMask'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { formatWhole } from '@/lib/utils/formatters'

/** Saved for goals: what the running saving goals hold, how far along they are together, the monthly pace and the next finish. */
export function GoalsHero({ rows }: { rows: GoalRow[] }) {
  const c = useGoalsLtCopy().goals
  const hidden = useMask('hero')
  const { locale } = useLocale()
  const s = useFinanceStore(
    useShallow((st) => ({
      incomeEvents: st.incomeEvents, incomeSources: st.incomeSources, expenses: st.expenses,
      budgetCategories: st.budgetCategories, budgetPlans: st.budgetPlans, activeBudgetPlanId: st.activeBudgetPlanId,
      exchangeRates: st.exchangeRates, settings: st.settings,
    })),
  )
  const base = s.settings.baseCurrency
  const gold = useGoldQuote()
  const sum = useMemo(
    () => goalsHeroSum(rows, { base, usualKeep: fundingBasis(s, new Date()).usualKeep, rates: s.exchangeRates, gold }),
    [rows, s, base, gold],
  )
  const monthly = sum.monthly
  const { line: lineRef, figure: figureRef, unit: unitRef } = useShrinkToFit()

  const pct = sum.want > 0 ? Math.min(100, Math.round((sum.saved / sum.want) * 100)) : 0
  const total = formatWhole(sum.saved)
  const next = sum.next
    ? new Date(`${sum.next.slice(0, 7)}-01T00:00:00`).toLocaleDateString(intlTag(locale), { month: 'short', year: 'numeric' })
    : null

  return (
    <HeroBand
      contained
      fixedHeight
      label={c.savedLabel}
      numbers={
        <>
          <p ref={lineRef} className="flex min-w-0 items-baseline gap-1.5">
            <span ref={figureRef} className={`shrink-0 font-mono-numbers font-semibold leading-none tracking-[-0.03em] ${hidden ? 'text-[32px]' : fitBigNumber(total)}`}>{hidden ? MASK : total}</span>
            <span ref={unitRef} className={`shrink-0 whitespace-nowrap text-[0.8125rem] ${BAND_FG2}`}>{base}</span>
          </p>
          {sum.want > 0 ? (
            <p className={`shrink-0 text-end text-[0.71875rem] leading-[1.3] ${BAND_FG2}`}>
              <b className="block font-mono-numbers text-[0.9375rem] text-[var(--flow-band-fg)]">{c.pctThere(pct)}</b>
              {hidden ? MASK : c.ofAll(formatWhole(sum.want))}
            </p>
          ) : null}
        </>
      }
      bar={
        <div className="h-1.5 overflow-hidden rounded-full" style={{ background: BAND_MIX }}>
          <span className="block h-full rounded-full bg-[var(--flow-band-fg)]" style={{ width: `${pct}%` }} />
        </div>
      }
      note={
        monthly > 0 || next ? (
          <BandNoteLine
            parts={[
              monthly > 0 ? <b className="font-mono-numbers font-semibold text-[var(--flow-band-fg)]">{hidden ? MASK : c.aMonth(formatWhole(monthly))}</b> : null,
              next ? <span className="font-mono-numbers">{c.nextFinish(next)}</span> : null,
            ]}
          />
        ) : undefined
      }
    />
  )
}
