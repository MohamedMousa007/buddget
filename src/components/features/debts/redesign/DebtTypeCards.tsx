'use client'

import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, Smartphone, User } from 'lucide-react'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { cn } from '@/lib/utils'
import { addDebtTarget, type AddDebtKind } from './AddDebtOptionSheet'

/** The four kinds, money lent included: a debt owed to the user (D43), on the same debts table. */
export type DebtTypeKind = AddDebtKind | 'lend'

/** Opens each kind's real sheet: the card sheet for a card, the debt sheet's forms for the rest. */
export function openDebtType(kind: DebtTypeKind) {
  const ui = useSettingsStore.getState()
  if (kind === 'lend') return ui.openDebtSheetNew('personal', 'they_owe')
  const target = addDebtTarget(kind)
  if ('modal' in target) ui.setActiveModal(target.modal)
  else ui.openDebtSheetNew(target.family)
}

function CardFace() {
  return (
    <span className="relative block h-9 w-14 rounded-lg bg-[var(--color-brand-primary)] shadow-[var(--shadow-sm)]">
      <span className="absolute start-2 top-2 h-2 w-3 rounded-[3px] bg-[color-mix(in_srgb,var(--color-brand-on-primary)_55%,transparent)]" />
      <span className="absolute bottom-2 start-2 end-2 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-brand-on-primary)_40%,transparent)]" />
    </span>
  )
}

function Installments({ label }: { label: string }) {
  return (
    <span className="flex flex-col items-center gap-1">
      <Smartphone className="size-6 text-[var(--color-cat-3)]" aria-hidden />
      <span className="flex w-14 items-center gap-1">
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--color-brand-sunken)]">
          <span className="block h-full w-1/3 rounded-full bg-[var(--color-cat-3)]" />
        </span>
      </span>
      <span dir="auto" className="font-mono-numbers text-[0.625rem] font-semibold text-[var(--color-brand-text-muted)]">{label}</span>
    </span>
  )
}

function Person({ out }: { out: boolean }) {
  const Arrow = out ? ArrowUpRight : ArrowDownLeft
  const tone = out ? 'var(--color-brand-green)' : 'var(--color-brand-amber)'
  return (
    <span className="relative flex size-11 items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${tone} 15%, transparent)`, color: tone }}>
      <User className="size-5" aria-hidden />
      <span className="absolute -end-1 -top-1 flex size-5 items-center justify-center rounded-full bg-[var(--color-brand-card)] shadow-[var(--shadow-sm)]">
        <Arrow className="size-3.5 rtl:-scale-x-100" strokeWidth={2.6} aria-hidden />
      </span>
    </span>
  )
}

/** The debt question's four visual cards. Each opens its real sheet; nothing is written until that sheet saves. */
export function DebtTypeCards({ onPick, compact = false }: { onPick: (kind: DebtTypeKind) => void; compact?: boolean }) {
  const c = useTourStartCopy().debt
  const cards: { kind: DebtTypeKind; label: string; art: ReactNode }[] = [
    { kind: 'credit_card', label: c.card, art: <CardFace /> },
    { kind: 'installment', label: c.installment, art: <Installments label={c.progress} /> },
    { kind: 'borrow', label: c.borrowed, art: <Person out={false} /> },
    { kind: 'lend', label: c.lent, art: <Person out /> },
  ]
  return (
    <div className="grid w-full grid-cols-2 gap-2">
      {cards.map(({ kind, label, art }) => (
        <SelectableCard
          key={kind}
          as="action"
          layout="tile"
          surface="card"
          onClick={() => onPick(kind)}
          className={cn('justify-center', compact ? 'min-h-24 gap-1.5 py-2.5' : 'min-h-[120px]')}
        >
          <span className={cn('flex items-center justify-center', compact ? 'h-10 scale-[0.85]' : 'h-12')} aria-hidden>{art}</span>
          <span className="text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{label}</span>
        </SelectableCard>
      ))}
    </div>
  )
}
