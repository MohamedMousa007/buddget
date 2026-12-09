'use client'

import { useMemo, useState } from 'react'
import { CreditCard } from 'lucide-react'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { Card } from '@/components/ui/card'
import { useShortDate } from '@/hooks/useShortDate'
import { useT } from '@/lib/i18n'
import { MASK } from '@/lib/privacy/mask'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { moneyFlex } from './accountDisplay'
import { CardCreditSheet } from './CardCreditSheet'

const SHOWN = 5

/** The money that came into a credit card that was not the user's own payment (D47), newest first; a tap changes what it was. */
export function CardCredits({ debtId, masked, zClassName }: { debtId: string; masked: boolean; zClassName: string }) {
  const copy = useT().prompts.cardCredit
  const shortDate = useShortDate()
  const payments = useFinanceStore((s) => s.debtPayments)
  const rows = useMemo(
    () => payments.filter((p) => p.debtId === debtId && p.creditKey).sort((a, b) => b.date.localeCompare(a.date)).slice(0, SHOWN),
    [payments, debtId],
  )
  const [openId, setOpenId] = useState<string | null>(null)
  if (rows.length === 0) return null
  return (
    <section>
      <h3 className="px-5 pb-2 pt-2 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]">{copy.section}</h3>
      <Card padding="none" divide className="mx-4 overflow-hidden rounded-2xl">
        {rows.map((p) => {
          const label = copy.labels[p.creditLabel ?? 'card_payment']
          const state = !p.creditAnsweredAt ? copy.waiting : p.creditAuto ? copy.auto : null
          return (
            <TransactionRow key={p.id} icon={<CreditCard className="size-5" />} iconBg="var(--color-brand-sunken)" iconFg="var(--color-brand-text-secondary)"
              title={label} subtitle={[shortDate(p.date.slice(0, 10)), state].filter(Boolean).join(' \u00b7 ')} onClick={() => setOpenId(p.id)}
              amount={masked ? MASK : <>+{moneyFlex(p.amountPaid, p.paymentCurrency ?? '')} <span className="text-[0.6875rem] text-[var(--color-brand-text-muted)]">{p.paymentCurrency}</span></>}
              amountColor="var(--color-brand-green)" />
          )
        })}
      </Card>
      <CardCreditSheet payment={rows.find((p) => p.id === openId) ?? null} onClose={() => setOpenId(null)} zClassName={zClassName} />
    </section>
  )
}
