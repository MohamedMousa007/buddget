'use client'

import { ChevronRight } from 'lucide-react'
import { ProviderPickerSheet, type ProviderPickerItem } from '@/components/features/payments/ProviderPickerSheet'
import { BrandMark } from '@/components/features/accounts/BrandMark'
import { accountDisplayName, accountIdentifier, moneyFlex } from '@/components/features/accounts/accountDisplay'
import { useAccounts } from '@/lib/accounts/useAccounts'
import { currencyClash } from '@/lib/accounts/cardFlow'
import { bankLogoForName, bankLogoSrc } from '@/lib/payment/bankLogos'
import { PAYMENT_BRANDS, PAYMENT_TYPE_META, brandIssuesType } from '@/lib/payment/paymentMethodDefaults'
import { useAccountsLtCopy } from '@/lib/i18n/accountsLtCopy'
import { useT } from '@/lib/i18n'
import type { PaymentMethod, PaymentMethodType } from '@/lib/store/types'


/** A debit card comes from a bank: card schemes (Meeza, mada, KNET...) stay out of the list and its search. */
export const isDebitBank = (id: string): boolean => PAYMENT_BRANDS[id]?.type === 'bank_account' && brandIssuesType(PAYMENT_BRANDS[id], 'debit_card')

/**
 * Debit card (WS3 3a): the bank catalogue as picker items, so banks holding your confirmed accounts carry "N accounts" and an
 * arrow in the picker's own subtitle and trailing slots. Same brands, order and Popular/All sections as the catalogue.
 */
export function debitBankItems(
  popularIds: readonly string[], excludeTypes: readonly PaymentMethodType[] | undefined, counts: ReadonlyMap<string, number>,
  labels: { popular: string; all: string; accounts: (n: number) => string; kind?: (type: PaymentMethodType) => string; fullName?: boolean },
): ProviderPickerItem[] {
  const ids = Object.keys(PAYMENT_BRANDS).filter((id) => !excludeTypes?.includes(PAYMENT_BRANDS[id].type) && !PAYMENT_BRANDS[id].retired
    && isDebitBank(id))
  const popular = popularIds.filter((id) => ids.includes(id))
  const ordered = [...popular.map((id) => [id, labels.popular] as const), ...ids.filter((id) => !popular.includes(id)).map((id) => [id, labels.all] as const)]
  return ordered.map(([id, group]) => {
    const b = PAYMENT_BRANDS[id]
    const n = counts.get(id) ?? 0
    return {
      id, group, name: b.name,
      subtitle: n > 0 ? labels.accounts(n) : `${labels.kind?.(b.type) ?? PAYMENT_TYPE_META[b.type].label}${b.full && labels.fullName !== false ? ` · ${b.full}` : ''}`,
      glyph: <BrandMark name={b.name} color={b.colors[0]} size={38} logo={bankLogoSrc(id)} />,
      trailing: n > 0 ? <ChevronRight aria-hidden className="size-4 shrink-0 text-[var(--color-brand-text-muted)] rtl:rotate-180" /> : undefined,
    }
  })
}

interface BankAccountsSheetProps {
  bank: string
  accounts: PaymentMethod[]
  cardCurrency: string
  currencyChosen: boolean
  selectedId: string | null
  zIndexClassName: string
  onPick: (account: PaymentMethod) => void
  onNew: () => void
  onClose: () => void
  /** Back to the bank picker. */
  onBack: () => void
}

/** A short list needs no search field. */
const SEARCH_FROM = 6

/**
 * WS3 3b: the bank's accounts, nothing preselected. Other-currency accounts stay listed, greyed with the reason, once the card's
 * currency is chosen. The pinned CTA is "New {Bank} account". Mount it only while open: it reads every balance.
 */
export function BankAccountsSheet({ bank, accounts, cardCurrency, currencyChosen, selectedId, zIndexClassName, onPick, onNew, onClose, onBack }: BankAccountsSheetProps) {
  const lt = useAccountsLtCopy().cardFlow
  const t = useT().accountsPage
  const model = useAccounts()
  const ordered = [...accounts].sort((a, b) => Number(String(b.currency) === cardCurrency) - Number(String(a.currency) === cardCurrency))
  const items: ProviderPickerItem[] = ordered.map((a) => {
    const cur = String(a.currency)
    const view = model.accounts.find((v) => v.method.id === a.id)
    const clash = currencyClash(a, cardCurrency, currencyChosen)
    const cards = view?.cards.length ?? 0
    return {
      id: a.id, name: accountDisplayName(a), disabled: clash,
      subtitle: clash ? lt.otherCurrency(cur, cardCurrency) : [cur, a.label ? null : accountIdentifier(a), cards > 0 ? t.cardsCount(cards) : null].filter(Boolean).join(' · '),
      glyph: <BrandMark name={bank} color={a.color ?? PAYMENT_TYPE_META[a.type].color} size={38} logo={bankLogoForName(bank)} />,
      trailing: view?.balance ? <span dir="ltr" className="shrink-0 font-mono-numbers text-sm font-medium text-[var(--color-brand-text-primary)]">{moneyFlex(view.balance.balance, cur)} <span className="text-xs text-[var(--color-brand-text-muted)]">{cur}</span></span> : undefined,
    }
  })
  return (
    <ProviderPickerSheet open items={items} selectedId={selectedId} title={bank} subtitle={lt.whichAccount} zIndexClassName={zIndexClassName}
      onPick={(id) => { const a = accounts.find((x) => x.id === id); if (a && !currencyClash(a, cardCurrency, currencyChosen)) onPick(a) }}
      onCustom={onNew} customLabel={lt.newAccountAt(bank)} onClose={onClose} onBack={onBack} hideSearch={accounts.length < SEARCH_FROM} />
  )
}
