'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { IncomeVariesSheet } from '@/components/features/income/IncomeVariesSheet'
import { useWeekendFirstDay } from '@/hooks/useWeekStart'
import { useLocale } from '@/lib/i18n'
import { formatLocalized } from '@/lib/i18n/dateFormat'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { paydayHeroFacts } from '@/lib/income/paydayHero'
import { recentPaydays } from '@/lib/income/paydaySummary'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { menuStopBeat } from '@/lib/onboarding/menuStopBeat'
import { chooseIncomeVaries, nextTourStop } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import type { IncomeSource } from '@/lib/store/types'
import { sourcePaydayDays } from '@/lib/utils/paydaySchedule'
import { holeBox } from './geometry'
import { popTarget } from './popTarget'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useMenuGo } from './useMenuGo'
import { useTourLayout } from './useTourLayout'

const PAYDAYS = '/paydays'
const RUN_LEN = 26

/** The saved source's next payday through the Paydays engine (weekend rule included), and how far it moved off its date. */
function useNextPayday(source: IncomeSource | undefined) {
  const events = useFinanceStore((s) => s.incomeEvents)
  const monthStartDay = useFinanceStore((s) => s.settings.monthStartDay)
  const weekendFirst = useWeekendFirstDay()
  const { locale } = useLocale()
  return useMemo(() => {
    if (!source || source.irregular) return null
    const today = new Date()
    const run = recentPaydays(source, events, format(addMonths(today, 1), 'yyyy-MM'), monthStartDay, RUN_LEN, today, weekendFirst)
    const next = paydayHeroFacts(run, today).next
    if (!next) return null
    const due = parseISO(next.dueDate)
    const days = sourcePaydayDays(source)
    const nominal = days?.length === 1 ? new Date(due.getFullYear(), due.getMonth(), Math.min(days[0], new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate())) : null
    const shift = nominal ? differenceInCalendarDays(due, nominal) : 0
    return {
      date: formatLocalized(due, 'EEEE d MMMM', locale),
      moved: nominal && shift !== 0 && Math.abs(shift) <= 2
        ? { day: nominal.getDate(), month: formatLocalized(nominal, 'MMMM', locale), weekday: formatLocalized(nominal, 'EEEE', locale), shift }
        : null,
    }
  }, [source, events, monthStartDay, weekendFirst, locale])
}

/**
 * The Income stop: the profile menu opens by itself with the ring on Income, Paydays with example data, the real empty
 * state with the ring on Salary, the real payday sheet untouched (one line above it), then the saved payday. "No regular
 * income" asks what the income is like, keeps the answer and closes the stop as `none`. `quiet` keeps state, draws nothing.
 */
export function IncomeStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const arrived = useTourSession((s) => s.incomeArrived)
  const setArrived = useTourSession((s) => s.setArrived)
  const setExample = useTourSession((s) => s.setExample)
  const source = useFinanceStore((s) => s.incomeSources.filter((i) => i.isRecurring).at(-1))
  const saidNone = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour?.status.income === 'none')
  const varies = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.incomeVaries)
  const paydayOpen = useSettingsStore((s) => s.activeModal === 'addPayday')
  const [asking, setAsking] = useState(false)
  const beat = menuStopBeat({ onPage: path === PAYDAYS, arrived, hasRecord: !!source, sheetOpen: paydayOpen || asking, saidNone })
  const goAt = useMenuGo('menu-income', beat === 'go' && !quiet)
  const layout = useTourLayout(beat === 'go' ? goAt : beat === 'do' ? 'income-salary' : null)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null
  const payday = useNextPayday(source)

  const prevBeat = useRef(beat)
  useEffect(() => {
    if (beat === 'see' && prevBeat.current === 'sheet') popTarget('income-sources')
    prevBeat.current = beat
  }, [beat])

  useEffect(() => {
    if (beat !== 'arrive') return
    setExample('income')
    return () => setExample(null)
  }, [beat, setExample])

  const leave = () => {
    setArrived({ incomeArrived: false })
    nextTourStop()
  }

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    if (beat === 'go') {
      // On the open menu the bubble rests below it, so it never hides the rows it points into.
      return goAt === 'menu-income' ? { ...copy.incomeGo, mode: 'fixed' as const } : { ...copy.incomeGo, primary: { label: copy.accountsGo.cta, onClick: () => navigate(PAYDAYS) } }
    }
    if (beat === 'arrive') return { ...copy.incomeArrive, mode: 'fixed' as const, primary: { label: copy.incomeArrive.cta, onClick: () => setArrived({ incomeArrived: true }) } }
    if (beat === 'do') return { title: copy.incomeDo.title, text: copy.incomeDo.text, ghost: { label: copy.incomeDo.none, onClick: () => setAsking(true) } }
    if (beat === 'sheet') return { title: asking ? copy.incomeSheet.varies : copy.incomeSheet.payday }
    if (beat === 'none') {
      return { ...copy.incomeNone, mode: 'fixed' as const, primary: { label: copy.incomeNone.cta, onClick: leave }, ghost: { label: copy.incomeNone.change, onClick: () => setAsking(true) } }
    }
    if (!source) return null
    const moved = payday?.moved
    return {
      title: payday ? copy.incomeSee.payday(payday.date) : copy.incomeSee.added(source.name),
      text: moved ? copy.incomeSee.shifted(moved.day, moved.month, moved.weekday, moved.shift) : undefined,
      mood: 'happy',
      mode: 'fixed',
      primary: { label: copy.incomeSee.next, onClick: leave },
    }
  })()

  return (
    <>
      <IncomeVariesSheet
        open={asking}
        initial={varies}
        onClose={() => setAsking(false)}
        onDone={(choice) => {
          chooseIncomeVaries(choice)
          setAsking(false)
        }}
      />
      {!quiet && layout && bubble ? (
        <>
          <TourSpotlight hole={hole} dim={beat !== 'arrive'} sheetOpen={layout.sheetOpen} />
          <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
        </>
      ) : null}
    </>
  )
}
