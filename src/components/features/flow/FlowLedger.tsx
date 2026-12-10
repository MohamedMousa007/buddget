'use client'

import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { SwipeToDelete, type SwipeSide } from '@/components/expenses/SwipeToDelete'
import { TransactionRow, type TransactionRowProps } from '@/components/transactions/TransactionRow'

export interface FlowLedgerRow {
  key: string
  /** Money in: gets the 3px green edge marker. */
  isIn?: boolean
  /** Highlighted as the current selection (payday history). */
  selected?: boolean
  row: TransactionRowProps
  /** Absent = not swipeable (pending captures, payday history). */
  swipe?: {
    onDelete: () => void
    deleteLabel: string
    rightAction?: { label: string; icon: ReactNode; onAction: () => void }
  }
}

export interface FlowLedgerGroup {
  key: string
  /** "Today", "Yesterday" or the weekday. Absent: no header (a single list, e.g. payday history). */
  label?: string
  /** Short date, mono — "Sep 28". */
  date?: string
  /** Signed day net, pre-formatted — excludes refunded, declined and pending rows. */
  net?: string
  /** On the first day of a month in an all-months list: "October 2026" and its row count. */
  monthHead?: { label: string; count: string }
  rows: FlowLedgerRow[]
}

/** `flush` (default) is the edge-to-edge list; `card` insets each day into a rounded card (Flow, Light touch). */
export type FlowLedgerLook = 'flush' | 'card'

/**
 * Day-grouped transaction list for Flow and Paydays history: a day header, then the rows on
 * a card surface with hairlines inset 82px (past the icon column). Rows are TransactionRow
 * unchanged — late / refunded / declined / pending ride on its titleBadge, subtitle,
 * amountColor and dimmed. The ledger cross-fades (120 ms) when its content changes.
 */
export const FLOW_LEDGER_PAGE_DAYS = 40
/** A page also stops once it holds this many rows (whole days only): a dense ledger mounts ~8 rows a day. */
export const FLOW_LEDGER_PAGE_ROWS = 60

/** How many leading day groups `pages` pages show: up to `pages` × the day cap and × the row cap, never fewer than one. */
export function visibleDayCount(groups: readonly FlowLedgerGroup[], pages: number): number {
  const maxDays = pages * FLOW_LEDGER_PAGE_DAYS
  const maxRows = pages * FLOW_LEDGER_PAGE_ROWS
  let rows = 0
  let n = 0
  while (n < groups.length && n < maxDays) {
    rows += groups[n].rows.length
    if (n > 0 && rows > maxRows) break
    n++
  }
  return n
}

export function FlowLedger({ groups, fadeKey, look = 'flush' }: { groups: FlowLedgerGroup[]; fadeKey?: string; look?: FlowLedgerLook }) {
  const t = useT()
  const [open, setOpen] = useState<{ key: string; side: SwipeSide } | null>(null)
  const [pages, setPages] = useState(1)
  const limit = visibleDayCount(groups, pages)
  return (
    <motion.div
      key={fadeKey}
      className="mt-0.5 lg:mx-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
    >
      {groups.slice(0, limit).map((g) => (
        <DayGroup key={g.key} group={g} open={open} setOpen={setOpen} look={look} />
      ))}
      {groups.length > limit ? (
        <Button variant="ghost" size="touch" onClick={() => setPages((n) => n + 1)} className="mx-auto mt-3 flex font-semibold">
          {t.common.showMore}
        </Button>
      ) : null}
    </motion.div>
  )
}

export function DayGroup({
  group,
  open,
  setOpen,
  look = 'flush',
}: {
  group: FlowLedgerGroup
  open: { key: string; side: SwipeSide } | null
  setOpen: (v: { key: string; side: SwipeSide } | null) => void
  look?: FlowLedgerLook
}) {
  const card = look === 'card'
  return (
    <section className="lg:mb-3">
      {group.monthHead ? (
        <div className="mx-5 mb-1 mt-6 flex items-baseline justify-between">
          <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]">{group.monthHead.label}</span>
          <span dir="auto" className="font-mono-numbers text-[0.71875rem] font-semibold text-[var(--color-brand-text-muted)]">{group.monthHead.count}</span>
        </div>
      ) : null}
      {group.label ? (
      <div className={cn('flex items-baseline justify-between', card ? 'px-5 pb-2 pt-4' : 'px-4 pb-1.5 pt-3')}>
        <span className="flex items-baseline gap-2">
          <span className="text-[0.8125rem] font-bold text-[var(--color-brand-text-primary)]">{group.label}</span>
          {group.date ? (
            <span className="font-mono-numbers text-xs text-[var(--color-brand-text-muted)]">{group.date}</span>
          ) : null}
        </span>
        {group.net ? (
          <span className="font-mono-numbers text-[0.78125rem] font-semibold tabular-nums text-[var(--color-brand-text-secondary)]">
            {group.net}
          </span>
        ) : null}
      </div>
      ) : null}
      <div
        className={cn(
          'border-[var(--color-brand-border)] bg-[var(--color-brand-card)]',
          card ? 'mx-4 overflow-hidden rounded-2xl border shadow-[var(--shadow-sm)]' : 'border-y lg:overflow-hidden lg:rounded-2xl lg:border',
        )}
      >
        {group.rows.map((r, i) => {
          const row = <TransactionRow {...r.row} />
          return (
            <div
              key={r.key}
              className={r.selected ? 'relative bg-[var(--color-brand-primary-soft)]' : 'relative'}
              aria-current={r.selected || undefined}
            >
              {r.selected ? (
                <span aria-hidden className="absolute inset-y-0 start-0 z-[2] w-[3px] bg-[var(--color-brand-primary)]" />
              ) : null}
              {i > 0 ? <div className={cn('h-px bg-[var(--color-brand-border)]', card ? 'ms-[68px]' : 'ms-[82px]')} /> : null}
              {r.isIn ? (
                <span
                  aria-hidden
                  className="absolute inset-y-2.5 start-0 z-[2] w-[3px] rounded-e-[3px] bg-[var(--color-brand-green)]"
                />
              ) : null}
              {r.swipe ? (
                <SwipeToDelete
                  openSide={open?.key === r.key ? open.side : null}
                  onOpenChange={(side) => setOpen(side ? { key: r.key, side } : null)}
                  onDelete={() => {
                    setOpen(null)
                    r.swipe!.onDelete()
                  }}
                  deleteLabel={r.swipe.deleteLabel}
                  rightAction={r.swipe.rightAction}
                >
                  {row}
                </SwipeToDelete>
              ) : (
                row
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
