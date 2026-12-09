'use client'

import { useMemo } from 'react'
import { useLocale } from '@/lib/i18n'
import { makePlannerWords, type PlannerWords } from '@/lib/i18n/planner/plannerWords'

export type { PlannerWords }

/** The Budget Builder's words in the person's language (flag planner_v3). */
export function usePlannerCopy(): PlannerWords {
  const { locale } = useLocale()
  return useMemo(() => makePlannerWords(locale === 'ar' ? 'ar' : 'en'), [locale])
}
