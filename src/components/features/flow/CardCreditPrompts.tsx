'use client'

import { useMemo, useState } from 'react'
import { CreditCard } from 'lucide-react'
import { CardCreditSheet } from '@/components/features/accounts/CardCreditSheet'
import { pendingCardQuestions } from '@/lib/cards/pendingQuestions'
import { useShortDate } from '@/hooks/useShortDate'
import { useT } from '@/lib/i18n'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { PROMPT_PRIORITY, useRegisterPrompts, type Prompt } from '@/lib/store/usePromptStore'
import { formatFlex } from '@/lib/utils/formatters'

/** Registers the one question per learning key about money that came into a credit card (D47). Nothing is written until answered. */
export function CardCreditPrompts() {
  const copy = useT().prompts.cardCredit
  const shortDate = useShortDate()
  const payments = useFinanceStore((s) => s.debtPayments)
  const pending = useMemo(() => pendingCardQuestions(payments).slice(0, 3), [payments])
  const [openId, setOpenId] = useState<string | null>(null)

  const prompts: Prompt[] = pending.map((p) => ({
    key: `cardcredit:${p.id}`,
    priority: PROMPT_PRIORITY.sms,
    tone: 'brand',
    icon: CreditCard,
    title: copy.title,
    description: copy.body(`${formatFlex(p.amountPaid)} ${p.paymentCurrency} \u00b7 ${shortDate(p.date.slice(0, 10))}`),
    actions: [{ label: copy.choose, variant: 'default', onPress: () => setOpenId(p.id) }],
  }))
  useRegisterPrompts('cardCredit', prompts)
  return <CardCreditSheet payment={payments.find((p) => p.id === openId) ?? null} onClose={() => setOpenId(null)} />
}
