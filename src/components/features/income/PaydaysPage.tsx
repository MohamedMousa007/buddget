'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ArrowUpDown, Briefcase, Building2, Calendar, CalendarCheck, CalendarCog, Check, ChevronLeft, ChevronRight, Contrast, GripVertical, HandCoins, Minus, MoreVertical, Pencil, Plus, Trash2, TrendingUp, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/EmptyState'
import { OptionSheet } from '@/components/ui/OptionSheet'
import { CardActionMenu, type CardMenuItem } from '@/components/ui/CardActionMenu'
import { IconButton } from '@/components/ui/IconButton'
import { PickerRow } from '@/components/ui/PickerRow'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { useActionToast } from '@/components/ui/ActionToast'
import { IncomeHome } from '@/components/features/income/IncomeHome'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { SkeletonList } from '@/components/ui/SkeletonList'
import { HeroBand } from '@/components/features/hero/HeroBand'
import { FlowLedger, type FlowLedgerRow } from '@/components/features/flow/FlowLedger'
import { BrandMark } from '@/components/features/accounts/BrandMark'
import { accountColor, accountTitle } from '@/components/features/accounts/accountDisplay'
import { IncomeTypeIcon } from '@/components/features/income/IncomeTypeIcon'
import { PayCycleSheet } from '@/components/features/income/PayCycleSheet'
import { PaydayActionsCard } from '@/components/features/income/PaydayActionsCard'
import { useIncomeResolution } from '@/components/features/flow/IncomePrompts'
import { creditSenderFromTitle } from '@/lib/income/creditSender'
import { paydayBadge } from '@/components/features/income/paydayBadge'
import { paydayMethodId, paydayMethodLabel } from '@/lib/income/paydayMethod'
import { paydayHeroFacts } from '@/lib/income/paydayHero'
import { paydayState, recentPaydays } from '@/lib/income/paydaySummary'
import { moveInOrder, sortOrderPatches } from '@/lib/income/paydayOrder'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { fillSlots } from '@/lib/ui/fillSlots'
import { tryConvertCurrency } from '@/lib/utils/currency'
import { cn } from '@/lib/utils'
import { incomeSourceTypeLabel } from '@/lib/i18n/incomeSourceLabels'
import { usePaydaysLtCopy, type IncomeNoun } from '@/lib/i18n/paydaysLtCopy'
import { useDebtsSubsLtCopy } from '@/lib/i18n/debtsSubsLtCopy'
import { formatLocalized, intlTag } from '@/lib/i18n/dateFormat'
import { bankLogoForName } from '@/lib/payment/bankLogos'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore, type PaydayPrefill } from '@/lib/store/useSettingsStore'
import { getMonthRange, recurringActiveForWindow } from '@/lib/utils/calculations'
import { buildOccurrences, isRealizedOccurrence, type IncomeOccurrence } from '@/lib/utils/incomeOccurrences'
import { formatFlex, formatWhole } from '@/lib/utils/formatters'
import { toISODate } from '@/lib/utils/paydaySchedule'
import { useShortDate } from '@/hooks/useShortDate'
import { useWeekendFirstDay } from '@/hooks/useWeekStart'
import { useLocale, useT } from '@/lib/i18n'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { IncomeExample } from '@/components/features/tour/IncomeExample'
import type { Dictionary } from '@/lib/i18n'
import type { IncomeSourceType, PaymentMethod } from '@/lib/store/types'

/** Every payday of the last two years reaches the history; the hero reads the same run. */
const RUN_LEN = 26

const STARTERS: { type: IncomeSourceType; icon: LucideIcon; name: keyof Dictionary['paydays']; sub: keyof Dictionary['paydays'] }[] = [
  { type: 'salary', icon: Briefcase, name: 'starterSalary', sub: 'starterSalarySub' },
  { type: 'rental', icon: Building2, name: 'starterRental', sub: 'starterRentalSub' },
  { type: 'investment', icon: TrendingUp, name: 'starterDividends', sub: 'starterDividendsSub' },
]

/**
 * Paydays (Light touch `page-paydays`): one payday at a time in the centred column. A rounded hero (type, cadence and
 * the account it lands in, the amount, next payday, on-time count and the last six paydays), Log a payday and Edit
 * payday, then its history. Other paydays are a chip row above the hero; add and pay cycle sit at the end. One-time
 * income never lives here: it is a row in Flow.
 */
export function PaydaysPage() {
  const t = useT()
  const c = usePaydaysLtCopy()
  const lt = useDebtsSubsLtCopy().payday
  const shortDate = useShortDate()
  const { locale } = useLocale()
  const weekendFirst = useWeekendFirstDay()
  const { dataReady, incomeSources, incomeEvents, paymentMethods, monthStartDay, base, rates, updateIncomeSource } = useFinanceStore(
    useShallow((s) => ({
      dataReady: s.dataReady,
      incomeSources: s.incomeSources,
      incomeEvents: s.incomeEvents,
      paymentMethods: s.paymentMethods,
      monthStartDay: s.settings.monthStartDay,
      base: s.settings.baseCurrency,
      rates: s.exchangeRates,
      updateIncomeSource: s.updateIncomeSource,
    })),
  )
  const { monthFilter, openNewPayday, setActiveModal, setEditingIncomeId, openAmountReceived, openAssignIncome } = useSettingsStore(
    useShallow((s) => ({
      openAssignIncome: s.openAssignIncome,
      monthFilter: s.monthFilter,
      openNewPayday: s.openNewPayday,
      setActiveModal: s.setActiveModal,
      setEditingIncomeId: s.setEditingIncomeId,
      openAmountReceived: s.openAmountReceived,
    })),
  )
  const tourExample = useTourSession((s) => s.example === 'income')
  // "Open in Paydays" from an income detail lands straight on that payday.
  const [pickedId, setPickedId] = useState<string | null>(() => useSettingsStore.getState().paydayFocusId)
  useEffect(() => {
    useSettingsStore.getState().setPaydayFocusId(null)
  }, [])
  const [menu, setMenu] = useState<DOMRect | null>(null)
  const confirm = useConfirm()
  const showToast = useActionToast()
  const deleteIncomeSource = useFinanceStore((s) => s.deleteIncomeSource)
  const [cycleOpen, setCycleOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  // Reorder (the order Flow's In chips and the add-income picker follow): null = not reordering.
  const [order, setOrder] = useState<readonly string[] | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const reordering = order !== null

  // Hardware / gesture back leaves the reorder, then a source page, before leaving Income.
  useEffect(() => {
    if (!reordering) return
    return registerBackGuard(() => { setOrder(null); return true })
  }, [reordering])
  useEffect(() => {
    if (!pickedId || reordering) return
    return registerBackGuard(() => { setPickedId(null); setSelectedKey(null); return true })
  }, [pickedId, reordering])

  const streams = useMemo(() => {
    const { start, end } = getMonthRange(monthFilter, monthStartDay)
    return incomeSources
      .filter((s) => s.isRecurring && recurringActiveForWindow(s, start, end))
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.createdAt.localeCompare(b.createdAt))
  }, [incomeSources, monthFilter, monthStartDay])
  const source = streams.find((s) => s.id === pickedId)

  const today = useMemo(() => new Date(), [])
  // The newest credit that probably fills a payday and is not linked yet (the same one Flow badges Not assigned).
  const stray = useIncomeResolution().matches[0]

  // This month across every source, each converted to the main currency (one with no rate is left out, never mixed in),
  // plus each source's row on the Income home: its cadence, next date and whether this month is in.
  const home = useMemo(() => {
    const todayISO = toISODate(today)
    const per = streams.map((s) => {
      const occ = buildOccurrences(s, incomeEvents, monthFilter, monthStartDay)
      const e = tryConvertCurrency(s.amount, s.currency, base, rates)
      // Irregular income expects nothing: it counts only once it arrives.
      const exp = e == null || s.irregular ? 0 : e * occ.length
      const rec = e == null ? 0 : occ.filter(isRealizedOccurrence).reduce((sum, o) => sum + (tryConvertCurrency(o.amount, o.currency, base, rates) ?? 0), 0)
      const open = occ.find((o) => !isRealizedOccurrence(o))
      const allIn = occ.length > 0 && !open
      const runAhead = recentPaydays(s, incomeEvents, format(addMonths(today, 1), 'yyyy-MM'), monthStartDay, RUN_LEN, today, weekendFirst)
      const upcoming = s.irregular ? undefined : paydayHeroFacts(runAhead, today).next
      const freq = s.recurringFrequency ?? 'monthly'
      return { exp, rec, allIn, upcoming, row: {
        id: s.id,
        name: s.name,
        type: s.sourceType,
        icon: s.icon,
        amount: s.amount,
        currency: s.currency,
        method: paymentMethods.find((m) => m.id === paydayMethodId(s, paymentMethods)),
        line: s.irregular ? c.home.irregularLine : allIn && upcoming ? c.home.cadenceNext(c.home.cadence[freq], shortDate(upcoming.dueDate)) : c.home.cadence[freq],
        status: allIn
          ? { tone: 'ok' as const, text: c.home.statusReceived }
          : s.irregular
            ? { tone: 'soon' as const, text: '' }
            : open
            ? { tone: open.dueDate <= todayISO ? ('due' as const) : ('soon' as const), text: c.home.statusDue(shortDate(open.dueDate)) }
            : { tone: 'soon' as const, text: upcoming ? c.home.statusDue(shortDate(upcoming.dueDate)) : '' },
      } }
    })
    const soonest = per.filter((p) => p.upcoming).sort((a, b) => a.upcoming!.dueDate.localeCompare(b.upcoming!.dueDate))[0]
    return {
      expected: per.reduce((s, p) => s + p.exp, 0),
      received: per.reduce((s, p) => s + p.rec, 0),
      inCount: per.filter((p) => p.allIn).length,
      rows: per.map((p) => p.row),
      next: soonest ? { name: soonest.row.name, date: shortDate(soonest.upcoming!.dueDate) } : null,
    }
  }, [streams, incomeEvents, monthFilter, monthStartDay, base, rates, today, weekendFirst, paymentMethods, c, shortDate])
  // Up to next month, so the next payday is in the run even late in this one.
  const run = useMemo(
    () => (source ? recentPaydays(source, incomeEvents, format(addMonths(today, 1), 'yyyy-MM'), monthStartDay, RUN_LEN, today, weekendFirst) : []),
    [source, incomeEvents, monthStartDay, today, weekendFirst],
  )

  const add = (prefill?: PaydayPrefill) => openNewPayday(prefill)
  const column = 'mx-auto w-full max-w-[var(--page-max)] px-4 pb-6 pt-4 lg:px-6'

  if (tourExample) {
    return (
      <div className={column}>
        <IncomeExample />
      </div>
    )
  }

  if (!dataReady) {
    return (
      <div className={column}>
        <SkeletonList rows={4} />
      </div>
    )
  }

  if (streams.length === 0) {
    return (
      <div className={column}>
        <div className="lg:mx-auto lg:mt-6 lg:max-w-md">
          <EmptyState
            variant="card"
            size="page"
            icon={<HandCoins strokeWidth={1.8} />}
            title={c.home.emptyTitle}
            description={c.home.emptyBody}
            action={<Button variant="link" size="touch" className="font-semibold text-[var(--color-brand-primary-ink)]" onClick={() => add()}>{c.home.somethingElse}</Button>}
          >
            <div className="flex flex-col gap-2">
              {STARTERS.map((s) => (
                <SelectableCard key={s.type} as="action" data-tour-target={`income-${s.type}`} onClick={() => add({ sourceType: s.type, name: t.paydays[s.name] as string })}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-green-soft)] text-[var(--color-brand-green)]">
                    <s.icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[0.9375rem] font-bold text-[var(--color-brand-text-primary)]">{t.paydays[s.name] as string}</span>
                    <span className="text-[0.78125rem] text-[var(--color-brand-text-secondary)]">{t.paydays[s.sub] as string}</span>
                  </span>
                  <ChevronRight className="size-[18px] shrink-0 text-[var(--color-brand-text-muted)] rtl:rotate-180" strokeWidth={2} aria-hidden />
                </SelectableCard>
              ))}
            </div>
          </EmptyState>
        </div>
      </div>
    )
  }

  const move = (id: string, to: number) => setOrder((prev) => (prev ? moveInOrder(prev, id, to) : prev))
  const commitOrder = () => {
    if (order) for (const p of sortOrderPatches(order, streams)) updateIncomeSource(p.id, { sortOrder: p.sortOrder })
    setOrder(null)
  }
  // Drag by the handle (mouse, touch or pen): the row under the pointer's Y is where the dragged one goes.
  const startDrag = (id: string) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setDragId(id)
    const onMove = (ev: PointerEvent) => {
      const items = Array.from(listRef.current?.children ?? []) as HTMLElement[]
      const idx = items.findIndex((el) => { const r = el.getBoundingClientRect(); return ev.clientY >= r.top && ev.clientY <= r.bottom })
      if (idx >= 0) move(id, idx)
    }
    const onUp = () => {
      setDragId(null)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  const handleKey = (id: string, i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); move(id, i - 1) }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(id, i + 1) }
  }

  if (order) {
    const shown = order.map((id) => streams.find((s) => s.id === id)).filter((s): s is (typeof streams)[number] => Boolean(s))
    return (
      <div className={column}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[0.8125rem] font-bold text-[var(--color-brand-text-primary)]">{t.paydays.reorderAria}</h2>
          <Button size="touch" onClick={commitOrder}>{t.common.done}</Button>
        </div>
        <p className="mx-0.5 mb-3 text-[0.78125rem] text-[var(--color-brand-text-secondary)]">{t.paydays.reorderHelp}</p>
        <Card padding="none" className="overflow-hidden">
          <div ref={listRef} className="divide-y divide-[var(--color-hairline)]">
            {shown.map((s, i) => {
              const acct = paydayMethodLabel(s, paymentMethods)
              return (
                <div key={s.id} className={cn('flex min-h-[60px] items-center gap-3 ps-4', dragId === s.id && 'bg-[var(--color-brand-elevated)]')}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-green-soft)] text-[var(--color-brand-green)]">
                    <IncomeTypeIcon type={s.sourceType} icon={s.icon} className="h-5 w-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span dir="auto" className="truncate text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{s.name}</span>
                    <span className="truncate text-[0.78125rem] text-[var(--color-brand-text-secondary)]">
                      <span className="font-mono-numbers">{formatFlex(s.amount)}</span> {s.currency}{acct ? ` → ${acct}` : ''}
                    </span>
                  </span>
                  <button data-raw-button-ok="a drag handle sized to the 44px touch target"
                    type="button"
                    aria-label={`${t.paydays.dragHandle}: ${s.name}`}
                    onPointerDown={startDrag(s.id)}
                    onKeyDown={handleKey(s.id, i)}
                    className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-[var(--color-brand-text-muted)] active:cursor-grabbing"
                  >
                    <GripVertical className="size-5" aria-hidden />
                  </button>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    )
  }

  const monthName = new Intl.DateTimeFormat(intlTag(locale), { month: 'long' }).format(new Date(`${monthFilter}-01T00:00:00`))
  const moreSheet = (
    <>
      <PayCycleSheet open={cycleOpen} onClose={() => setCycleOpen(false)} />
      {/* Pay cycle and reorder sit behind one quiet row at the end of the home. */}
      <Button variant="ghost" size="touch" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" className="mt-3 px-1 text-[0.8125rem] font-semibold text-[var(--color-brand-text-secondary)]">
        <CalendarCog aria-hidden />
        {c.more}
        <ChevronRight aria-hidden className="rtl:rotate-180" />
      </Button>
      <OptionSheet<string>
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={c.sources}
        subtitle={home.expected > 0
          ? fillSlots(t.paydays.receivedLine, { month: monthName, received: formatWhole(home.received), expected: formatWhole(home.expected), currency: base })
          : undefined}
        value={null}
        onChange={(v) => {
          if (v === 'cycle') setCycleOpen(true)
          else if (v === 'reorder') setOrder(streams.map((s) => s.id))
        }}
        options={[
          { value: 'cycle', title: c.payCycle, icon: <CalendarCog /> },
          ...(streams.length > 1 ? [{ value: 'reorder', title: t.paydays.reorderAria, icon: <ArrowUpDown /> }] : []),
        ]}
      />
    </>
  )

  if (!source) {
    return (
      <div className={column}>
        <IncomeHome
          month={monthName}
          base={base}
          expected={home.expected}
          received={home.received}
          inCount={home.inCount}
          next={home.next}
          rows={home.rows}
          onOpen={(id) => { setPickedId(id); setSelectedKey(null) }}
          onAdd={() => add()}
          assign={stray ? {
            amount: formatFlex(stray.event.amount),
            from: creditSenderFromTitle(stray.event),
            date: shortDate(stray.event.receivedDate),
            onOpen: () => openAssignIncome({ eventId: stray.event.id }),
          } : undefined}
          irregularNote={streams.some((s) => s.irregular)}
        />
        {moreSheet}
      </div>
    )
  }

  const noun: IncomeNoun = source.sourceType === 'salary' ? 'salary' : 'income'
  const facts = paydayHeroFacts(run, today)
  const freq = source.recurringFrequency ?? 'monthly'
  const irregular = Boolean(source.irregular)
  const freqLabel = irregular ? c.home.cadence.irregular : freq === 'monthly' ? t.addIncome.freqMonthly : freq === 'weekly' ? t.addIncome.freqWeekly : t.addIncome.freqBiweekly
  const typeLabel = incomeSourceTypeLabel(t.income, source.sourceType)
  const account = paydayMethodLabel(source, paymentMethods)
  const landsIn = paymentMethods.find((m) => m.id === paydayMethodId(source, paymentMethods))
  const toLog = run.find((o) => o.actionable && !isRealizedOccurrence(o))
  const selected = run.find((o) => o.key === selectedKey)
  const editPayday = () => {
    setEditingIncomeId(source.id)
    setActiveModal('editIncome')
  }
  const logOne = (o: IncomeOccurrence) => openAmountReceived(source.id, o.key, o.dueDate.slice(0, 7))
  const menuItems: CardMenuItem[] = [
    { label: c.source.edit(noun), icon: <Pencil className="size-4 shrink-0" />, onSelect: editPayday },
    ...(toLog ? [{ label: c.source.logPast(noun), icon: <Plus className="size-4 shrink-0" />, onSelect: () => logOne(toLog) }] : []),
    // Same guard and path as the edit sheet's delete: a shared plan's source is not deleted here; Undo brings it back.
    ...(source.sharedPlanId ? [] : [{
      label: c.source.delete(noun),
      destructive: true,
      icon: <Trash2 className="size-4 shrink-0" />,
      onSelect: () => void confirm({ title: c.source.deleteTitle(noun), body: c.source.deleteBody, confirmLabel: t.common.delete, destructive: true })
        .then((ok) => {
          if (!ok) return
          deleteIncomeSource(source.id)
          setPickedId(null)
          showToast(t.moneyFlows.incomeDeleted, { undo: () => useFinanceStore.getState().restoreIncomeSource(source), undoLabel: t.common.undo })
        }),
    }]),
  ]
  const todayISO = toISODate(today)
  // An irregular month with nothing in is not a missed payday: it stays out of the history.
  const history = run.filter((o) => o.eventId || (!o.irregular && o.dueDate <= todayISO)).reverse()
  const rows: FlowLedgerRow[] = history.map((o) => {
    const ev = o.eventId ? incomeEvents.find((e) => e.id === o.eventId) : undefined
    const state = paydayState(o, today)
    const arrived = shortDate(ev?.receivedDate ?? o.dueDate)
    const expectedOnly = !ev || state.kind === 'missed'
    // What arrived is shown in the currency it arrived in; an open or missed payday shows what was expected.
    const amount = expectedOnly ? source.amount : ev.amount
    const currency = expectedOnly ? source.currency : ev.currency
    const pm = paymentMethods.find((m) => m.id === (ev?.paymentMethodId || paydayMethodId(source, paymentMethods)))
    const badge = state.kind === 'received' || state.kind === 'arrivedLate' ? null : paydayBadge(state, t, shortDate(o.dueDate))
    return {
      key: o.key,
      selected: o.key === selectedKey,
      row: {
        icon: pm ? <AccountLogo method={pm} /> : <IncomeTypeIcon type={source.sourceType} icon={source.icon} className="h-5 w-5" />,
        iconBg: pm ? 'transparent' : 'var(--color-brand-green-soft)',
        iconFg: 'var(--color-brand-green)',
        onClick: () => setSelectedKey((k) => (k === o.key ? null : o.key)),
        title: c.rowTitle(typeLabel, formatLocalized(parseISO(o.dueDate), 'MMMM', locale)),
        titleBadge: badge ? <Badge variant={badge.variant} size="xs" className="shrink-0">{badge.label}</Badge> : undefined,
        subtitle: (
          <span className="truncate">
            {!ev
              ? state.kind === 'missed' ? c.missedSub(shortDate(o.dueDate)) : c.openSub(shortDate(o.dueDate))
              : state.kind === 'missed'
                ? c.missedSub(shortDate(o.dueDate))
                : state.kind === 'partial'
                  ? c.partialSub(arrived, formatFlex(ev.amount), formatFlex(source.amount))
                  : state.kind === 'arrivedLate'
                    ? c.lateSub(arrived, state.days)
                    : c.onTimeSub(arrived)}
          </span>
        ),
        amount: (
          <>
            <span className={state.kind === 'missed' ? 'line-through' : undefined}>{expectedOnly ? '' : '+'}{formatFlex(amount)}</span>{' '}
            <span className="text-[0.6875rem] text-[var(--color-brand-text-muted)]">{currency}</span>
          </>
        ),
        amountColor: expectedOnly ? 'var(--color-brand-text-muted)' : 'var(--color-brand-green)',
        sub: expectedOnly ? lt.expected : undefined,
      },
    }
  })

  return (
    <div className={column}>
      <Button variant="ghost" size="touch" onClick={() => { setPickedId(null); setSelectedKey(null) }} className="-ms-2 mb-1 px-2 text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">
        <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
        {c.source.back}
      </Button>

      <HeroBand
        contained
        label={`${typeLabel} · ${freqLabel}${landsIn ? ` → ${accountTitle(landsIn)}` : ''}`}
        aside={
          <IconButton aria-label={c.source.more} aria-haspopup="menu" aria-expanded={menu !== null} variant="sheetAction" onClick={(e) => setMenu(e.currentTarget.getBoundingClientRect())}>
            <MoreVertical size={16} />
          </IconButton>
        }
        numbers={
          <p className="flex min-w-0 items-center gap-3">
            {/* The icon the user chose for this source (its type), not the bank logo. */}
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--flow-band-fg)] text-[var(--flow-band-b)]">
              <IncomeTypeIcon type={source.sourceType} icon={source.icon} className="size-5" />
            </span>
            <span className="font-mono-numbers text-[32px] font-semibold leading-none tracking-[-0.03em]">{irregular ? '≈ ' : ''}{formatFlex(source.amount)}</span>
            <span className="truncate text-[0.8125rem] text-[var(--flow-band-fg-2)]">{irregular ? c.eachMonthAvg(source.currency) : freq === 'monthly' ? c.eachMonth(source.currency) : c.eachPayday(source.currency)}</span>
          </p>
        }
        note={irregular ? <span>{c.irregularNote}</span> : facts.last.length ? (
          <span>{c.onTime} <b className="font-mono-numbers font-semibold text-[var(--flow-band-fg)]">{c.ofN(facts.onTime, facts.last.length)}</b></span>
        ) : undefined}
        extra={facts.last.length ? <MonthCircles occ={facts.last} today={today} locale={locale} selectedKey={selectedKey} onSelect={(k) => setSelectedKey((cur) => (cur === k ? null : k))} /> : undefined}
      />
      <CardActionMenu anchor={menu} items={menuItems} onClose={() => setMenu(null)} title={source.name} />

      {irregular ? null : toLog ? (
        <Card className="mt-3 p-4">
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary-ink)]"><CalendarCheck className="size-[18px]" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{c.source.dueTitle(formatLocalized(parseISO(toLog.dueDate), 'MMMM', locale), noun, shortDate(toLog.dueDate))}</span>
              <span className="block text-xs text-[var(--color-brand-text-secondary)]">{c.source.dueBody}</span>
            </span>
          </div>
          <Button size="cta-block" onClick={() => logOne(toLog)} className="mt-3">{c.source.confirm}</Button>
        </Card>
      ) : facts.next ? (
        <Card className="mt-3 flex min-h-14 items-center gap-3 px-4 py-3">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-secondary)]"><Calendar className="size-[18px]" /></span>
          <span className="text-[0.875rem] font-medium text-[var(--color-brand-text-primary)]">{c.source.nextLine(noun, shortDate(facts.next.dueDate), differenceInCalendarDays(parseISO(facts.next.dueDate), today))}</span>
        </Card>
      ) : null}

      <p className="mx-1 mb-2 mt-5 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]">{c.source.details}</p>
      <Card padding="none" divide className="overflow-hidden">
        <PickerRow label={c.source.amount} onClick={editPayday} value={<span className="font-mono-numbers">{formatFlex(source.amount)} {source.currency}</span>} />
        <PickerRow label={c.source.howOften} onClick={editPayday} value={freqLabel} />
        <PickerRow label={c.source.paidInto} onClick={editPayday} value={<span dir="auto" className="truncate">{account ?? c.noAccount}</span>} />
      </Card>

      {selected ? <PaydayActionsCard source={source} occ={selected} /> : null}

      {rows.length ? (
        <>
          <p className="mx-1 mb-2 mt-6 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]">{c.history}</p>
          <div className="-mx-4">
            <FlowLedger look="card" groups={[{ key: 'history', rows }]} />
          </div>
        </>
      ) : null}
    </div>
  )
}

function AccountLogo({ method }: { method: PaymentMethod }) {
  const title = accountTitle(method)
  return <BrandMark name={title} color={accountColor(method)} size={40} logo={bankLogoForName(title)} />
}

/** The last paydays as circles on the band: a check when it arrived, half when partly, a cross when missed. */
function MonthCircles({ occ, today, locale, selectedKey, onSelect }: {
  occ: IncomeOccurrence[]
  today: Date
  locale: Parameters<typeof formatLocalized>[2]
  selectedKey: string | null
  onSelect: (key: string) => void
}) {
  const c = usePaydaysLtCopy()
  return (
    <ol className="mt-3 flex justify-between gap-1">
      {occ.map((o) => {
        const k = paydayState(o, today).kind
        const got = k === 'received' || k === 'arrivedLate'
        const none = o.irregular && !o.eventId
        const Icon = got ? Check : none ? Minus : k === 'partial' ? Contrast : X
        const state = none ? c.states.none : k === 'received' ? c.states.received : k === 'arrivedLate' || k === 'late' ? c.states.late : k === 'partial' ? c.states.partial : c.states.missed
        const label = formatLocalized(parseISO(o.dueDate), 'MMM', locale)
        return (
          <li key={o.key}>
            {/* Tapping a payday opens its actions under the buttons (log, mark missed, undo), as the old timeline did. */}
            <button data-raw-button-ok="a payday month circle on the hero, sized by the mockup check row"
              type="button"
              aria-label={c.monthCircle(label, state)}
              aria-pressed={selectedKey === o.key}
              onClick={() => onSelect(o.key)}
              className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-xl"
            >
              <span
                aria-hidden
                className={cn('flex size-6 items-center justify-center rounded-full border-2 border-[var(--flow-band-fg)] [&_svg]:size-3.5', selectedKey === o.key && 'ring-2 ring-[var(--flow-band-fg)] ring-offset-2 ring-offset-[var(--flow-band-a)]')}
                style={got ? { background: 'var(--flow-band-fg)', color: 'var(--flow-band-a)' } : { color: 'var(--flow-band-fg)' }}
              >
                <Icon strokeWidth={2.75} />
              </span>
              <span aria-hidden className="text-[0.65625rem] font-semibold text-[var(--flow-band-fg-2)]">{label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
