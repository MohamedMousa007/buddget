import { writeOnboardingRecord } from '@/components/features/onboarding/useOnboarding'
import { isNative } from '@/lib/native/isNative'
import { navigate } from '@/lib/navigation/navigate'
import { getNavPath } from '@/lib/navigation/navStore'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { IncomeVaries, OnboardingRecord, TourRecord, TourStopId, TourStopStatus } from '@/lib/store/types'
import { useTourSession } from './tourSession'
import { withStatus } from './tourStatus'

export { withStatus }

export const TOUR_FLAG = 'onboarding_v2'

export const TOUR_STOPS: readonly TourStopId[] = ['flow', 'accounts', 'sms', 'income', 'subs', 'savings', 'debts', 'goals', 'budget']

/** The stops this platform runs: Bank messages only where SMS capture exists (the apps). */
export function tourStops(smsAvailable: boolean): TourStopId[] {
  return TOUR_STOPS.filter((s) => smsAvailable || s !== 'sms')
}

/** A stop this platform lacks (a synced `sms` read on the web) reads as the next one it has. */
export function currentStop(stop: TourStopId, stops: readonly TourStopId[]): TourStopId {
  if (stops.includes(stop)) return stop
  return TOUR_STOPS.slice(TOUR_STOPS.indexOf(stop) + 1).find((s) => stops.includes(s)) ?? stops[stops.length - 1]
}

/** Null on the last stop. */
export function nextStop(stop: TourStopId, stops: readonly TourStopId[]): TourStopId | null {
  return stops[stops.indexOf(currentStop(stop, stops)) + 1] ?? null
}

export const newTour = (stops: readonly TourStopId[]): TourRecord => ({ stop: stops[0], paused: false, status: {} })

export const movedTo = (t: TourRecord, stop: TourStopId, stops: readonly TourStopId[]): TourRecord => ({ ...t, stop: currentStop(stop, stops) })

/** The last stop stays where it is: finishing is its own step. */
export function advanced(t: TourRecord, stops: readonly TourStopId[]): TourRecord {
  const next = nextStop(t.stop, stops)
  return { ...t, stop: next ?? currentStop(t.stop, stops) }
}

/** Skip never downgrades a stop the user already closed. */
export function skipped(t: TourRecord, stops: readonly TourStopId[]): TourRecord {
  const stop = currentStop(t.stop, stops)
  const closed = t.status[stop] === 'done' || t.status[stop] === 'none'
  return advanced(closed ? t : withStatus(t, stop, 'skipped'), stops)
}

export const markedNone = (t: TourRecord, stops: readonly TourStopId[]): TourRecord => advanced(withStatus(t, currentStop(t.stop, stops), 'none'), stops)

export const pausedTour = (t: TourRecord): TourRecord => ({ ...t, paused: true })

/** "Keep going": back to the stop the user paused on. */
export const resumedTour = (t: TourRecord): TourRecord => ({ ...t, paused: false })

/** A Later row: the tour runs again, at that stop. Its status stays until the stop really closes. */
export const resumedAt = (t: TourRecord, stop: TourStopId, stops: readonly TourStopId[]): TourRecord => ({ ...movedTo(t, stop, stops), paused: false })

/** The tour is on screen: started, not paused and not finished. */
export const tourRunning = (r: OnboardingRecord | undefined): boolean => !!r?.tour && !r.tour.paused && !r.doneAt

/**
 * Budget is the last stop: once it is closed (an approved plan, Later or Skip) or a plan is already activated, the finish
 * begins. A built plan still in review is not enough, so the finish never opens over the review.
 */
export const atFinish = (t: TourRecord, stops: readonly TourStopId[], hasActivePlan: boolean): boolean =>
  currentStop(t.stop, stops) === 'budget' && (t.status.budget !== undefined || hasActivePlan)

/** Finishing stamps `doneAt`, so neither the tour nor the start screens ever open again; the stops keep their status. */
export const finishedRecord = (t: TourRecord, now: Date): Pick<OnboardingRecord, 'tour' | 'doneAt' | 'skippedAt'> => ({
  tour: { ...t, paused: false },
  doneAt: now.toISOString(),
  skippedAt: undefined,
})

const savedTour = () => useFinanceStore.getState().profile.financialProfile?.onboarding?.tour

/** Every writer but `startTour` is a no-op without a tour, so callers such as the budget builder never create a record for a user who has none. */
function update(change: (t: TourRecord, stops: readonly TourStopId[]) => TourRecord): TourRecord | undefined {
  const t = savedTour()
  if (!t) return undefined
  const next = change(t, tourStops(isNative()))
  writeOnboardingRecord({ tour: next })
  if (next.stop !== t.stop) useTourSession.getState().resetStop()
  return next
}

/** Starts the tour once; a tour already under way is kept. */
export function startTour(): TourRecord {
  const existing = savedTour()
  if (existing) return existing
  const t = newTour(tourStops(isNative()))
  writeOnboardingRecord({ tour: t })
  return t
}

export const goToTourStop = (stop: TourStopId) => update((t, stops) => movedTo(t, stop, stops))
export const nextTourStop = () => update(advanced)
export const skipTourStop = () => update(skipped)
export const markTourStopNone = () => update(markedNone)
export const pauseTour = () => update(pausedTour)
export const resumeTour = () => update(resumedTour)
export const resumeTourAt = (stop: TourStopId) => update((t, stops) => resumedAt(t, stop, stops))

/** Resume after a pause: back to the page the pause happened on (the same beat), then the tour runs again. */
export function resumeFromPause() {
  const session = useTourSession.getState()
  const path = session.resumePath
  session.setResumePath(null)
  if (path && path !== getNavPath()) navigate(path)
  return resumeTour()
}

/** Budget's `done` is written by the store's `activateBudgetPlan`, the one path every plan goes live through. */
export const setTourStopStatus = (stop: TourStopId, status: TourStopStatus) => update((t) => withStatus(t, stop, status))

/**
 * Bank messages: armed moves on (the record makes it done); a denial, "Later" or a guide closed early is a skip. An
 * answer that lands after the tour already left the stop (Skip during the permission ask) changes nothing.
 */
export function leftSms(t: TourRecord, stops: readonly TourStopId[], armed: boolean): TourRecord {
  if (currentStop(t.stop, stops) !== 'sms') return t
  return armed ? advanced(t, stops) : skipped(t, stops)
}

export const leaveSmsStop = (armed: boolean) => update((t, stops) => leftSms(t, stops, armed))

/**
 * No fixed payday: the choice is kept for the budget builder, no income source is made, and the income stop closes as
 * `none` without moving on (the confirmation comes first). A salary added later still wins: a record beats the status.
 */
export function chooseIncomeVaries(choice: IncomeVaries) {
  if (!savedTour()) return undefined
  writeOnboardingRecord({ incomeVaries: choice })
  return setTourStopStatus('income', 'none')
}

/** "No debts": with a debt already saved the record closes the stop, so it only moves on; without one it closes as `none`. */
export const saidNoDebts = (t: TourRecord, stops: readonly TourStopId[], hasDebts: boolean): TourRecord =>
  hasDebts ? advanced(t, stops) : markedNone(t, stops)

export const noDebts = (hasDebts: boolean) => update((t, stops) => saidNoDebts(t, stops, hasDebts))

export function finishTour(): OnboardingRecord | undefined {
  const t = savedTour()
  return t ? writeOnboardingRecord(finishedRecord(t, new Date())) : undefined
}
