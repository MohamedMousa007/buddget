'use client'

import { useMemo } from 'react'
import { useLocale } from '@/lib/i18n'
import { createPlannerCopy, type PlannerCopy } from '@/lib/i18n/planner/plannerCopy'
import { fmt } from '@/lib/planner/money'

export type PlannerWords = PlannerCopy & {
  /** A figure inside right-to-left text keeps its own direction. */
  ltr: (x: string | number) => string
  money: (minor: number, cur: string) => string
}

/** The Budget Builder's words in the person's language (flag planner_v3). */
export function usePlannerCopy(): PlannerWords {
  const { locale } = useLocale()
  return useMemo(() => {
    const copy = createPlannerCopy(locale === 'ar' ? 'ar' : 'en')
    const ltr = (x: string | number) => (copy.locale === 'ar' ? `⁦${x}⁩` : String(x))
    return { ...copy, ltr, money: (minor, cur) => ltr(fmt(minor, cur)) }
  }, [locale])
}
