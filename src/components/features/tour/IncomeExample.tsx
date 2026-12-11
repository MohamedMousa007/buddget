'use client'

import { useMemo } from 'react'
import { IncomeHome, type IncomeHomeRow } from '@/components/features/income/IncomeHome'
import { Badge } from '@/components/ui/badge'
import { useShortDate } from '@/hooks/useShortDate'
import { useWeekendFirstDay } from '@/hooks/useWeekStart'
import { useLocale, useT } from '@/lib/i18n'
import { intlTag } from '@/lib/i18n/dateFormat'
import { incomeSourceTypeLabel } from '@/lib/i18n/incomeSourceLabels'
import { usePaydaysLtCopy } from '@/lib/i18n/paydaysLtCopy'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { nextPayday } from '@/lib/onboarding/payday'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { shiftToBusinessDay, toISODate } from '@/lib/utils/paydaySchedule'

const none = () => {}

/** Paydays as it looks once it works: the real Income home on the v5 example (Salary 32,000 on the 25th, Freelance 6,000), marked Example. Inert. */
export function IncomeExample() {
  const t = useT()
  const c = usePaydaysLtCopy().home
  const copy = useTourCopy()
  const shortDate = useShortDate()
  const { locale } = useLocale()
  const weekendFirst = useWeekendFirstDay()
  const base = useFinanceStore((s) => s.settings.baseCurrency)
  const { month, salaryDue, freelanceIn } = useMemo(() => {
    const today = new Date()
    return {
      month: new Intl.DateTimeFormat(intlTag(locale), { month: 'long' }).format(today),
      salaryDue: toISODate(shiftToBusinessDay(nextPayday(today, 25), weekendFirst)),
      freelanceIn: toISODate(new Date(today.getFullYear(), today.getMonth(), 1)),
    }
  }, [locale, weekendFirst])
  const salary = t.paydays.starterSalary
  const rows: IncomeHomeRow[] = [
    {
      id: 'tour-example-salary', name: salary, type: 'salary', amount: 32000, currency: base,
      line: c.cadenceNext(c.cadence.monthly, shortDate(salaryDue)), status: { tone: 'soon', text: c.statusDue(shortDate(salaryDue)) },
    },
    {
      id: 'tour-example-freelance', name: incomeSourceTypeLabel(t.income, 'side_hustle'), type: 'side_hustle', amount: 6000, currency: base,
      line: c.irregularLine, status: { tone: 'ok', text: `${c.statusReceived} ${shortDate(freelanceIn)}` },
    },
  ]

  return (
    <div inert className="relative">
      <IncomeHome
        month={month}
        base={base}
        expected={38000}
        received={6000}
        inCount={1}
        next={{ name: salary, date: shortDate(salaryDue) }}
        rows={rows}
        onOpen={none}
        onAdd={none}
      />
      <Badge tone="onBrand" size="sm" bordered={false} className="absolute end-[18px] top-2.5 text-[var(--flow-band-fg)]">{copy.accountsArrive.example}</Badge>
    </div>
  )
}
