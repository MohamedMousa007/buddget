'use client'

import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, Search, Check, Plus } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { ModalShell } from '@/components/modals/ModalShell'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/input'
import { useLocale, useT } from '@/lib/i18n'
import { cardKindLabel } from '@/components/features/accounts/accountDisplay'
import { PAYMENT_BRANDS, brandIssuesType } from '@/lib/payment/paymentMethodDefaults'
import { rgba } from '@/lib/utils/color'
import type { PaymentMethodType } from '@/lib/store/types'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { BrandMark } from '@/components/features/accounts/BrandMark'
import { bankLogoSrc } from '@/lib/payment/bankLogos'

/**
 * App-wide provider chooser over the {@link PAYMENT_BRANDS} catalogue — searchable, Popular/All
 * sections, custom-provider CTA. Filter to a single money-holding type with `issuesType`
 * (e.g. `bank_account` for a savings pocket hides wallets/rails). Shared by payment-method setup
 * and savings-pocket creation so there is ONE provider pool, not per-surface hardcoded lists.
 *
 * Pass `items` to list your own options (the pocket picker) instead of the catalogue: same sheet,
 * search over the item names, no Popular/All sections. Without `items` nothing changes.
 */
export interface ProviderPickerItem {
  id: string
  name: string
  subtitle?: string
  /** The leading tile: an icon in the option's colour. */
  glyph: ReactNode
  /** End-aligned value, e.g. the current balance. */
  trailing?: ReactNode
  /** Section the row is listed under ("Goals", "Savings"); items with a group are shown in labelled sections with counts. */
  group?: string
  /** 0–1: a small progress bar after the subtitle (a goal's way to its target). */
  progress?: number
  /** Listed but not pickable (greyed); the subtitle says why. */
  disabled?: boolean
}

export interface ProviderPickerSheetProps {
  open: boolean
  selectedId: string | null
  /** Catalogue mode only. */
  popularIds?: string[]
  onPick: (id: string) => void
  /** The pinned CTA ("Add custom", or `customLabel`). Omit to hide it. */
  onCustom?: (term: string) => void
  onClose: () => void
  /** Locked context: only show providers that issue this type. */
  issuesType?: PaymentMethodType
  /** Hide providers whose primary type is one of these (the card-only form hides wallets: their cards live inside the wallet account). */
  excludeTypes?: PaymentMethodType[]
  zIndexClassName?: string
  /** Options to list instead of the brand catalogue. */
  items?: ProviderPickerItem[]
  title?: string
  searchPlaceholder?: string
  /** Replaces the CTA label. */
  customLabel?: string | ((query: string) => string)
  /** One line under the title. */
  subtitle?: ReactNode
  /** Title of the no-match state; default "Nothing called …". */
  emptyLabel?: (query: string) => string
  /** Items mode: the state shown when there is nothing to list at all. Its action replaces the pinned CTA. */
  emptyList?: { title: string; description?: string; icon?: ReactNode; action?: { label: string; onClick: () => void } }
  /** A back arrow beside the title (a second step, e.g. a bank's accounts). */
  onBack?: () => void
  /** No search field (a short list). */
  hideSearch?: boolean
}

/** Items whose name or subtitle contains the query (case-insensitive); all of them for an empty query. */
export function filterPickerItems(items: readonly ProviderPickerItem[], query: string): ProviderPickerItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...items]
  return items.filter((i) => `${i.name} ${i.subtitle ?? ''}`.toLowerCase().includes(q))
}

/** Items split into their sections in first-seen order, or null when no item names a group. */
export function groupPickerItems(items: readonly ProviderPickerItem[]): [string, ProviderPickerItem[]][] | null {
  if (!items.some((i) => i.group)) return null
  const out = new Map<string, ProviderPickerItem[]>()
  for (const it of items) {
    const key = it.group ?? ''
    out.set(key, [...(out.get(key) ?? []), it])
  }
  return [...out.entries()]
}

export function ProviderPickerSheet({
  open, selectedId, popularIds = [], onPick, onCustom, onClose, issuesType, excludeTypes, zIndexClassName,
  items, title, searchPlaceholder, customLabel: customLabelOverride, subtitle, emptyLabel, emptyList, onBack, hideSearch = false,
}: ProviderPickerSheetProps) {
  const t = useT()
  const { locale } = useLocale()
  const [query, setQuery] = useState('')
  // Escape/back are handled by ModalShell's LIFO stack — no extra handler here (would double-peel).

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const ids = Object.keys(PAYMENT_BRANDS).filter(
      (id) => (!issuesType || brandIssuesType(PAYMENT_BRANDS[id], issuesType)) && !excludeTypes?.includes(PAYMENT_BRANDS[id].type)
        && (!PAYMENT_BRANDS[id].retired || id === selectedId),
    )
    if (q) {
      const hits = ids.filter((id) => (`${PAYMENT_BRANDS[id].name} ${PAYMENT_BRANDS[id].full ?? ''}`).toLowerCase().includes(q))
      return hits.map((id) => ({ kind: 'item' as const, id }))
    }
    const popular = popularIds.filter((id) => ids.includes(id))
    const rest = ids.filter((id) => !popular.includes(id))
    return [
      ...(popular.length
        ? [
            { kind: 'header' as const, label: t.paymentMethods.popularOptions },
            ...popular.map((id) => ({ kind: 'item' as const, id })),
          ]
        : []),
      { kind: 'header' as const, label: t.paymentMethods.allProviders },
      ...rest.map((id) => ({ kind: 'item' as const, id })),
    ]
  }, [query, popularIds, t, issuesType, excludeTypes, selectedId])

  const customLabel = typeof customLabelOverride === 'function' ? customLabelOverride(query.trim()) : customLabelOverride ?? (query.trim()
    ? t.paymentMethods.addCustomNamed.replace('{q}', query.trim())
    : t.paymentMethods.addCustom)
  const shownItems = useMemo(() => (items ? filterPickerItems(items, query) : null), [items, query])
  const sections = useMemo(() => (shownItems ? groupPickerItems(shownItems) : null), [shownItems])

  const term = query.trim()
  const noMatch = Boolean(term) && (shownItems ? shownItems.length === 0 : rows.length === 0)
  const nothing = !term && items?.length === 0 ? emptyList : undefined
  const outline = (label: string, onClick: () => void) => <Button variant="outline" size="touch" onClick={onClick}>{label}</Button>
  const ghost = 'border-0 bg-transparent px-2'
  // A bank or wallet picker says "bank"; every other picker keeps the generic wording.
  const banks = !items && (issuesType === 'bank_account' || issuesType === 'wallet' || Boolean(excludeTypes?.includes('wallet')))
  const named = (s: string) => s.replace('{q}', term)
  const emptyNode = noMatch ? (
    <EmptyState variant="card" size="section" className={ghost} iconTone="neutral" icon={<Search />}
      title={emptyLabel?.(term) ?? named(banks ? t.paymentMethods.noBankNamed : t.paymentMethods.noMatchNamed)}
      description={banks ? undefined : t.paymentMethods.noMatchHint}
      action={onCustom ? outline(banks ? named(t.paymentMethods.addNamed) : customLabel, () => onCustom(query)) : undefined} />
  ) : nothing ? (
    <EmptyState variant="card" size="section" className={ghost} iconTone="neutral" icon={nothing.icon}
      title={nothing.title} description={nothing.description}
      action={nothing.action ? outline(nothing.action.label, nothing.action.onClick) : undefined} />
  ) : null
  // One primary action: when the empty state carries one, the pinned CTA steps aside.
  const showPinned = onCustom && !(noMatch || nothing?.action)

  const itemRow = (it: ProviderPickerItem) => {
    const sel = selectedId === it.id
    return (
      <SelectableCard key={it.id} selected={sel} disabled={it.disabled} onClick={() => onPick(it.id)} className="min-h-14 gap-3 rounded-[14px] px-3 py-2">
        <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px]">{it.glyph}</span>
        <span className="min-w-0 flex-1 text-start">
          <span dir="auto" className="block truncate text-[0.90625rem] font-semibold text-[var(--color-brand-text-primary)]">{it.name}</span>
          {it.subtitle || it.progress !== undefined ? (
            <span className="mt-0.5 flex items-center gap-2 text-[0.6875rem] font-medium text-[var(--color-brand-text-muted)]">
              {it.subtitle ? <span dir="auto" className="truncate">{it.subtitle}</span> : null}
              {it.progress !== undefined ? (
                <span aria-hidden className="block h-1 w-12 shrink-0 overflow-hidden rounded-full bg-[var(--color-brand-sunken)]">
                  <span className="block h-full rounded-full bg-[var(--color-brand-primary)]" style={{ width: `${Math.round(Math.min(1, Math.max(0, it.progress)) * 100)}%` }} />
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        {it.trailing}
        {sel && <Check className="h-[18px] w-[18px] shrink-0 text-[var(--color-brand-primary-ink)]" />}
      </SelectableCard>
    )
  }

  return (
    <ModalShell open={open} onBackdropClick={onClose} scrollChild zIndexClassName={zIndexClassName} panelClassName="h-[64dvh] md:w-[420px]">
      <div data-tour-target="provider-picker" className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <V3SheetHeader title={title ?? t.paymentMethods.chooseProvider} subtitle={subtitle} onClose={onClose}
          leading={onBack ? <IconButton aria-label={t.common.back} onClick={onBack} variant="sheetAction"><ArrowLeft className="rtl:rotate-180" /></IconButton> : undefined} />
        {hideSearch ? null : (
        <div className="relative mb-2.5 shrink-0">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-brand-text-muted)]" />
          <Input
            value={query} onChange={(e) => setQuery(e.target.value)}
            autoCapitalize="none"
            placeholder={searchPlaceholder ?? t.paymentMethods.searchProviderPlaceholder}
            className="h-12 rounded-xl border-[var(--color-brand-border)] bg-[var(--color-brand-bg)] ps-10 pe-3 text-[0.9375rem] text-[var(--color-brand-text-primary)] text-start"
          />
        </div>
        )}
        {emptyNode ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{emptyNode}</div>
        ) : shownItems ? (
          <div role="radiogroup" aria-label={title} className="native-scroll -mx-1 flex max-h-[52dvh] min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
            {sections ? sections.map(([group, list]) => (
              <div key={group} role="presentation" className="flex flex-col gap-0.5">
                <div className="px-1.5 pb-1 pt-2.5 text-[0.5625rem] font-semibold uppercase tracking-[0.1em] text-[var(--color-brand-text-muted)]">
                  {group} · <span className="font-mono-numbers">{list.length}</span>
                </div>
                {list.map(itemRow)}
              </div>
            )) : shownItems.map(itemRow)}
          </div>
        ) : (
        <div className="native-scroll -mx-1 flex max-h-[52dvh] min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
          {rows.map((r, i) => {
            if (r.kind === 'header') {
              return (
                <div key={`h-${r.label}-${i}`} className="px-1.5 pb-1 pt-2.5 text-[0.5625rem] font-semibold uppercase tracking-[0.1em] text-[var(--color-brand-text-muted)]">
                  {r.label}
                </div>
              )
            }
            const b = PAYMENT_BRANDS[r.id]
            const col = b.colors[0]
            const sel = selectedId === r.id
            const logo = bankLogoSrc(r.id)
            return (
              <SelectableCard
                key={`${r.id}-${i}`}
                selected={sel}
                onClick={() => onPick(r.id)}
                className="min-h-14 gap-3 rounded-[14px] px-3 py-2"
              >
                {logo ? <BrandMark name={b.name} color={col} size={38} logo={logo} /> : (
                <span
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] text-[0.75rem] font-extrabold"
                  style={{ background: rgba(col, 0.18), color: col }}
                >
                  {b.short}
                </span>
                )}
                <span className="min-w-0 flex-1 text-start">
                  <span className="block truncate text-[0.90625rem] font-semibold text-[var(--color-brand-text-primary)]">{b.name}</span>
                  <span className="block text-[0.6875rem] font-medium text-[var(--color-brand-text-muted)]">
                    {/* Device round 4, finding 19: the kind in the reader's language; the English legal name only in English. */}
                    {cardKindLabel(issuesType ?? b.type, t.accountsPage)}{b.full && locale !== 'ar' ? ` · ${b.full}` : ''}
                  </span>
                </span>
                {sel && <Check className="h-[18px] w-[18px] shrink-0 text-[var(--color-brand-primary-ink)]" />}
              </SelectableCard>
            )
          })}
        </div>
        )}
        {showPinned ? (
        <Button
          variant="ghost" size="cta-block" onClick={() => onCustom(query)}
          className="sheet-cta mt-2.5 shrink-0 border-[var(--color-brand-primary)]/30 bg-[var(--color-brand-primary)]/10 text-sm font-semibold text-[var(--color-brand-primary-ink)]"
        >
          <Plus className="h-[18px] w-[18px]" />
          {customLabel}
        </Button>
        ) : null}
      </div>
    </ModalShell>
  )
}
