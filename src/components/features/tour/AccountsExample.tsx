'use client'

import { useMemo } from 'react'
import { PageHero } from '@/components/layout/PageHero'
import { AccountRow } from '@/components/features/accounts/AccountRow'
import { AccountsHero } from '@/components/features/accounts/AccountsHero'
import { ProviderCard } from '@/components/features/accounts/ProviderCard'
import { accountTitle } from '@/components/features/accounts/accountDisplay'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { groupByProvider } from '@/lib/accounts/providerGroups'
import { accountTotals, type AccountView, type AccountsModel } from '@/lib/accounts/useAccounts'
import { useT } from '@/lib/i18n'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { Currency, PaymentMethod, PaymentMethodType } from '@/lib/store/types'

const same = (n: number) => n
const none = () => {}

/** The v5 example figures (CIB 44,199 + NBE 18,500 + Vodafone Cash 1,695 + Cash 1,915), in the user's own currency. */
function exampleModel(base: Currency): AccountsModel {
  const pm = (key: string, name: string, type: PaymentMethodType, extra: Partial<PaymentMethod> = {}): PaymentMethod =>
    ({ id: `tour-example-${key}`, name, type, currency: base, isDefault: false, ...extra })
  const view = (method: PaymentMethod, balance: number, cards: PaymentMethod[] = []): AccountView =>
    ({ method, cards, balance: { id: method.id, currency: base, balance, held: 0, cardHold: 0, free: balance, approx: false } })
  const cib = pm('cib', 'CIB', 'bank_account')
  const nbe = pm('nbe', 'NBE', 'bank_account')
  const accounts = [
    view(cib, 44199, [pm('cib-debit', 'CIB', 'debit_card', { parentId: cib.id, last4: '7302' })]),
    view(nbe, 18500, [pm('nbe-credit', 'NBE', 'credit_card', { parentId: nbe.id, last4: '4410' })]),
    view(pm('vodafone', 'Vodafone Cash', 'wallet'), 1695),
    view(pm('cash', 'Cash', 'cash'), 1915),
  ]
  return { accounts, standaloneCards: [], ...accountTotals(accounts, base, same), needsCash: false }
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex min-h-11 items-center gap-2 px-1">
        <h2 className="text-[17px] font-bold text-[var(--color-brand-text-primary)]">{title}</h2>
        <span className="font-mono-numbers text-[0.8125rem] font-semibold text-[var(--color-brand-text-muted)]">{count}</span>
      </div>
      <div className="flex flex-col gap-2.5">{children}</div>
    </section>
  )
}

/** Accounts as it looks with money in it: the real hero, provider cards and rows on fake data, marked Example. Inert. */
export function AccountsExample() {
  const t = useT().accountsPage
  const copy = useTourCopy()
  const base = useFinanceStore((s) => s.settings.baseCurrency)
  const { model, groups } = useMemo(() => {
    const m = exampleModel(base)
    return { model: m, groups: groupByProvider(m, base, same) }
  }, [base])
  const segments = [...groups.banks, ...groups.wallets].map((g) => ({ key: g.key, label: g.name, value: g.totalInBase }))
    .concat(groups.cash.map((a) => ({ key: a.method.id, label: accountTitle(a.method), value: a.balance?.balance ?? 0 })))
  const card = (g: (typeof groups.banks)[number]) => (
    <ProviderCard key={g.key} group={g} base={base} masked={false} onOpen={none} onFace={none} onAddCard={none} />
  )

  return (
    <div inert>
      <PageHero inset className="lg:px-0 lg:pt-0">
        <div className="relative">
          <AccountsHero model={model} currency={base} netWorth={model.totalInBase} creditOwed={0} segments={segments} hidden={false} onToggleHidden={none} />
          <Badge tone="onBrand" size="sm" bordered={false} className="absolute end-[18px] top-2.5 text-[var(--flow-band-fg)]">{copy.accountsArrive.example}</Badge>
        </div>
      </PageHero>
      <div className="space-y-5 px-4 py-4 lg:px-0 lg:pt-[var(--page-body-pt)]">
        <Section title={t.banks} count={groups.banks.length}>{groups.banks.map(card)}</Section>
        <Section title={t.walletsCash} count={groups.wallets.length + groups.cash.length}>
          {groups.wallets.map(card)}
          <Card padding="none" className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl">
            {groups.cash.map((a) => <AccountRow key={a.method.id} account={a} masked={false} onOpen={none} onAddCard={none} />)}
          </Card>
        </Section>
      </div>
    </div>
  )
}
