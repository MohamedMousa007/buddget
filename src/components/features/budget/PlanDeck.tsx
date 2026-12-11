'use client'

import { useCallback } from 'react'
import { Copy, GitCompare, Hammer, Info, Pencil, Plus, Sparkles, Star, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { type CardMenuItem } from '@/components/ui/CardActionMenu'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/input'
import { SelectableCard } from '@/components/ui/SelectableCard'
import type { PlanSummary } from '@/lib/budget/planSummary'
import type { IncomeDrift } from '@/lib/planner/incomeDrift'
import type { BudgetPlan, Currency } from '@/lib/store/types'
import { formatWhole } from '@/lib/utils/formatters'
import { blockColor, percentText, inlineMoney } from './chromeFormat'
import { useBudgetDeckCopy } from './useDeckCopy'

export interface PlanDeckProps {
  look?: 'sheet'
  plans: BudgetPlan[]
  activeId: string | null
  selectedId: string
  summaries: Record<string, PlanSummary>
  /** Each plan's own income (what it is sized on), by plan id. */
  incomes: Record<string, number>
  /** P-17: plans the planner would build on another income today, by plan id (only the active and selected ones). */
  drift?: Record<string, IncomeDrift>
  base: Currency
  /** Month label the active plan has been active since, e.g. "Oct". */
  activeSince: string | null
  /** Budget being renamed (controlled so the page's overflow menu can start it). */
  renamingId: string | null
  onRenaming: (id: string | null) => void
  onSelect: (id: string) => void
  onActivate: (id: string) => void
  onDuplicate: (id: string) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  onCompare: (id: string) => void
  onNew: () => void
  /** Resume the builder for a draft plan. */
  onContinue: (id: string) => void
  /** P-17: build a new plan on today's income (a draft resumes instead). */
  onRebuild?: (id: string) => void
  /** Adds "Ask Buddgy" to the action row (before Delete) so the row is never short of an item. */
  onAdjust?: () => void
  adjustLabel?: string
}

/** The page's compact look: tapping a card opens the sheet look on that plan. */
export type PlanStripProps = Pick<PlanDeckProps, 'plans' | 'activeId' | 'summaries' | 'incomes' | 'drift' | 'onSelect' | 'onNew'> & { look: 'strip' }

/** A plan with amounts it never learned has no honest savings rate: a dash, not the inflated figure. */
const savingsText = (s: PlanSummary | undefined) => (s?.unknownAny ? '—' : percentText(s?.savingsRate ?? 0))

export function activeFirst(plans: BudgetPlan[], activeId: string | null): BudgetPlan[] {
  return [...plans].sort((x, y) => Number(y.id === activeId) - Number(x.id === activeId))
}

function stateLabel(plan: BudgetPlan, activeId: string | null, c: ReturnType<typeof useBudgetDeckCopy>['deck']): string {
  return plan.id === activeId ? c.active : plan.status === 'draft' ? c.draft : plan.status === 'archived' ? c.archived : c.ready
}

/** The selected budget's actions in one row; Delete stays last, the Buddgy action sits just before it. */
function actionRow(items: CardMenuItem[], onAdjust?: () => void, label?: string): Array<CardMenuItem & { brand?: boolean }> {
  if (!onAdjust || !label) return items
  const last = items[items.length - 1]
  return [...items.slice(0, -1), { label, icon: <Sparkles className="size-5" />, onSelect: onAdjust, brand: true }, last]
}

type PlanActions = Pick<PlanDeckProps, 'plans' | 'onDuplicate' | 'onDelete' | 'onCompare'>

/** The per-budget actions, shared by the switcher sheet and the page's overflow menu. */
export function planActionItems(id: string, p: PlanActions, copy: ReturnType<typeof useBudgetDeckCopy>, onRename: () => void): CardMenuItem[] {
  const c = copy.deck
  return [
    { label: c.duplicate, icon: <Copy className="size-5" />, onSelect: () => p.onDuplicate(id) },
    { label: c.rename, icon: <Pencil className="size-5" />, onSelect: onRename },
    ...(p.plans.length > 1 ? [{ label: copy.compare.action, icon: <GitCompare className="size-5" />, onSelect: () => p.onCompare(id) }] : []),
    { label: c.delete, icon: <Trash2 className="size-5" />, destructive: true, onSelect: () => p.onDelete(id) },
  ]
}

/** Swipeable cards of every budget: `look="strip"` on the page; the default, with the selected one's actions, in the sheet. */
export function PlanDeck(p: PlanDeckProps | PlanStripProps) {
  return p.look === 'strip' ? <PlanStrip {...p} /> : <SheetDeck {...p} />
}

function PlanStrip(p: PlanStripProps) {
  const c = useBudgetDeckCopy().deck
  return (
    <div className="native-scroll hide-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 py-0.5">
      {activeFirst(p.plans, p.activeId).map((plan) => {
        const active = plan.id === p.activeId
        const state = stateLabel(plan, p.activeId, c)
        const figures = [
          [c.income, formatWhole(p.incomes[plan.id] ?? 0)],
          [c.saves, savingsText(p.summaries[plan.id])],
        ]
        return (
          <SelectableCard
            key={plan.id}
            as="action"
            layout="stack"
            surface="card"
            aria-label={c.cardLabel(plan.name, state)}
            aria-haspopup="dialog"
            onClick={() => p.onSelect(plan.id)}
            className={`w-[214px] shrink-0 snap-start rounded-[18px] ${active ? 'border-[var(--color-brand-primary)] ring-1 ring-[var(--color-brand-primary)]' : ''}`}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span dir="auto" className="min-w-0 truncate text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{plan.name}</span>
              <Badge variant={active ? 'positive' : 'muted'}>{state}</Badge>
            </span>
            {/* Fills the card: each block's share of the plan's own total (the sheet's bar is share of income). */}
            <span className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
              {p.summaries[plan.id]?.flow.filter((f) => f.amount > 0).map((f) => (
                <span key={f.block} className="block h-full" style={{ flex: `${f.amount} 1 0%`, background: blockColor(f.block) }} />
              ))}
            </span>
            <span className="flex gap-3.5 text-xs text-[var(--color-brand-text-muted)]">
              {figures.map(([label, value]) => (
                <span key={label}>
                  <span className="block">{label}</span>
                  <span className="font-mono-numbers text-[0.84375rem] font-semibold text-[var(--color-brand-text-primary)]">{value}</span>
                </span>
              ))}
            </span>
            {/* The card is a button: the note is text only here; its action lives in the switcher sheet. */}
            {active && p.drift?.[plan.id] ? (
              <span dir="auto" className="font-mono-numbers text-xs text-[var(--color-brand-text-secondary)]">{c.rebuiltToday(formatWhole(p.drift[plan.id].rebuilt))}</span>
            ) : null}
          </SelectableCard>
        )
      })}
      <SelectableCard
        as="action"
        layout="stack"
        surface="card"
        onClick={p.onNew}
        className="min-h-11 w-[120px] shrink-0 snap-start items-center justify-center gap-1.5 rounded-[18px] border-dashed text-center"
      >
        <Plus className="size-5 text-[var(--color-brand-primary-ink)]" aria-hidden />
        <span className="text-[0.84375rem] font-semibold text-[var(--color-brand-primary-ink)]">{c.newPlan}</span>
      </SelectableCard>
    </div>
  )
}

function SheetDeck(p: PlanDeckProps) {
  const copy = useBudgetDeckCopy()
  const c = copy.deck
  const renaming = p.renamingId
  const setRenaming = p.onRenaming
  const selected = p.plans.find((x) => x.id === p.selectedId) ?? p.plans[0]
  const isActive = selected?.id === p.activeId

  // Opened on a given plan, its card must be the one in view: the actions below belong to it. Horizontal only, on mount.
  const showSelected = useCallback((box: HTMLDivElement | null) => {
    const card = box?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!box || !card) return
    const b = box.getBoundingClientRect()
    const r = card.getBoundingClientRect()
    box.scrollLeft += r.left - b.left - (b.width - r.width) / 2
  }, [])

  const commitRename = (name: string) => {
    if (renaming && name.trim()) p.onRename(renaming, name.trim())
    setRenaming(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={showSelected} role="radiogroup" aria-label={c.title} className="native-scroll hide-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
        {p.plans.map((plan) => {
          const sum = p.summaries[plan.id]
          const active = plan.id === p.activeId
          return (
            <SelectableCard
              key={plan.id}
              as="radio"
              layout="stack"
              surface="card"
              selected={plan.id === selected?.id}
              aria-label={c.cardLabel(plan.name, stateLabel(plan, p.activeId, c))}
              onClick={() => p.onSelect(plan.id)}
              className="min-h-[188px] w-[250px] shrink-0 snap-center gap-3 p-3.5"
            >
              <span className="flex w-full items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-[17px] font-semibold text-[var(--color-brand-text-primary)]">{plan.name}</span>
                  <Badge variant="muted" className="mt-1">{c.intent[plan.intent ?? 'custom']}</Badge>
                </span>
                <Badge variant={active ? 'positive' : 'muted'}>{stateLabel(plan, p.activeId, c)}</Badge>
              </span>
              <span className="flex h-3.5 w-full gap-0.5">
                {sum?.flow.map((f) => (
                  <span key={f.block} className="block h-full rounded" style={{ width: `${f.percent}%`, background: blockColor(f.block) }} />
                ))}
              </span>
              <span className="grid w-full grid-cols-2 gap-2">
                <span>
                  <span className="block text-xs text-[var(--color-brand-text-muted)]">{c.income}</span>
                  <span className="font-mono-numbers text-sm font-semibold text-[var(--color-brand-text-primary)]">{inlineMoney(p.incomes[plan.id] ?? 0, p.base)}</span>
                </span>
                <span>
                  <span className="block text-xs text-[var(--color-brand-text-muted)]">{c.savingsRate}</span>
                  <span className="font-mono-numbers text-sm font-semibold text-[var(--color-brand-text-primary)]">{savingsText(sum)}</span>
                </span>
              </span>
              <span className="text-xs text-[var(--color-brand-text-secondary)]">
                {active && p.activeSince ? c.activeSince(p.activeSince) : c.lines(sum?.lineCount ?? 0)}
              </span>
            </SelectableCard>
          )
        })}
        <SelectableCard
          as="action"
          layout="stack"
          surface="card"
          onClick={p.onNew}
          className="min-h-[188px] w-[250px] shrink-0 snap-center items-center justify-center gap-2 border-dashed text-center"
        >
          <Plus className="size-6 text-[var(--color-brand-primary-ink)]" aria-hidden />
          <span className="text-[17px] font-semibold text-[var(--color-brand-text-primary)]">{c.newPlan}</span>
          <span className="text-xs text-[var(--color-brand-text-secondary)]">{c.newPlanSub}</span>
        </SelectableCard>
      </div>

      {selected ? (
        <>
          {renaming === selected.id ? (
            <Input
              size="brand"
              autoFocus
              defaultValue={selected.name}
              placeholder={c.renamePlaceholder}
              onBlur={(e) => commitRename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename(e.currentTarget.value)
                if (e.key === 'Escape') setRenaming(null)
              }}
            />
          ) : null}
          {p.drift?.[selected.id] && p.onRebuild ? (
            <Card padding="md" className="flex flex-col items-start gap-2" role="note">
              <span className="flex items-start gap-2 text-xs text-[var(--color-brand-text-secondary)]">
                <Info className="mt-px size-4 shrink-0" aria-hidden />
                <span dir="auto" className="font-mono-numbers">{c.builtOn(formatWhole(p.drift[selected.id].built), formatWhole(p.drift[selected.id].rebuilt))}</span>
              </span>
              <Button size="touch" variant="outline" onClick={() => p.onRebuild?.(selected.id)}>
                {selected.status === 'draft' ? c.reviewDraft : c.buildNew}
              </Button>
            </Card>
          ) : null}
          {selected.status === 'draft' ? (
            <Button size="cta" className="w-full" onClick={() => p.onContinue(selected.id)}>
              <Hammer />
              {c.continueBuilding}
            </Button>
          ) : (
            <Button size="cta" className="w-full" disabled={isActive} onClick={() => p.onActivate(selected.id)}>
              <Star />
              {isActive ? c.active : c.setActive}
            </Button>
          )}
          <div className="flex gap-1">
            {actionRow(planActionItems(selected.id, p, copy, () => setRenaming(selected.id)), p.onAdjust, p.adjustLabel).map((it) => (
              <div key={it.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <IconButton variant={it.destructive ? 'danger' : it.brand ? 'brand' : 'outlined'} size="lg" aria-label={it.label} onClick={it.onSelect}>
                  {it.icon}
                </IconButton>
                <span className="w-full truncate text-center text-xs font-medium text-[var(--color-brand-text-secondary)]">{it.label}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
