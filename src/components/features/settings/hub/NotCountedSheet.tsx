'use client'

import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { EyeOff } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { ModalShell } from '@/components/modals/ModalShell'
import { accountIdentifier, accountTitle } from '@/components/features/accounts/accountDisplay'
import { SettingsSwitchRow } from '@/components/features/settings/SettingsSwitchRow'
import { holdsBalance, pickablePaymentMethods } from '@/lib/accounts/kinds'
import { useSettingsHubCopy } from '@/lib/i18n/settingsHubCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { PaymentMethod } from '@/lib/store/types'

/** How many accounts and cards are left out, for the settings row's subtitle. */
export function useNotCountedCount(): number {
  return useFinanceStore((s) => s.paymentMethods.filter((m) => m.excluded && !m.closedAt).length)
}

/** The one place to choose which accounts and cards are not yours: their spending, balance and debt leave your totals. */
export function NotCountedSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const copy = useSettingsHubCopy()
  const c = copy.notCounted
  const methods = useFinanceStore((s) => s.paymentMethods)
  const update = useFinanceStore((s) => s.updatePaymentMethod)
  const list = pickablePaymentMethods(methods)
  const accounts = list.filter((m) => holdsBalance(m.type))
  const cards = list.filter((m) => !holdsBalance(m.type))
  const parentOf = (m: PaymentMethod) => (m.parentId ? list.find((x) => x.id === m.parentId) : undefined)

  const row = (m: PaymentMethod) => {
    const parent = parentOf(m)
    const inherited = Boolean(parent?.excluded)
    const detail = inherited && parent ? c.follows(accountTitle(parent)) : accountIdentifier(m) ?? undefined
    return (
      <SettingsSwitchRow key={m.id} label={accountTitle(m)} hint={detail} checked={Boolean(m.excluded) || inherited} disabled={inherited} onChange={(v) => update(m.id, { excluded: v })} />
    )
  }

  return (
    <ModalShell open={open} onBackdropClick={onClose} zIndexClassName="z-[110]" panelClassName="md:w-[460px]" padContent>
      <div className="flex flex-col gap-4">
        <V3SheetHeader title={copy.items.notCounted.label} onClose={onClose} />
        <p className="text-sm leading-relaxed text-[var(--color-brand-text-secondary)]">{c.intro}</p>
        {list.length === 0 ? <EmptyState variant="card" size="section" className="border-0 bg-transparent px-2" iconTone="neutral" icon={<EyeOff />} title={c.empty} /> : null}
        <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
          {accounts.length > 0 ? <section className="space-y-2"><h3 className="text-[0.8125rem] font-bold text-[var(--color-brand-text-secondary)]">{c.accounts}</h3><div className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl border border-[var(--color-brand-border)]">{accounts.map(row)}</div></section> : null}
          {cards.length > 0 ? <section className="space-y-2"><h3 className="text-[0.8125rem] font-bold text-[var(--color-brand-text-secondary)]">{c.cards}</h3><div className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl border border-[var(--color-brand-border)]">{cards.map(row)}</div></section> : null}
        </div>
      </div>
    </ModalShell>
  )
}
