'use client'

import { useState } from 'react'
import { ResolveRow, ResolveSheet, ResolveTile } from '@/components/modals/ResolveSheet'
import { Button } from '@/components/ui/button'
import { useActionToast } from '@/components/ui/ActionToast'
import { syncFinanceNow } from '@/components/sync/SupabaseFinanceSync'
import { answerCardCreditAction } from '@/lib/sms/flagActions'
import { CARD_CREDIT_LABELS, type CardCreditLabel } from '@/lib/cards/creditLadder'
import { useShortDate } from '@/hooks/useShortDate'
import { useT } from '@/lib/i18n'
import { formatFlex } from '@/lib/utils/formatters'
import type { DebtPayment } from '@/lib/store/types'

// A refund is only ever matched to a purchase by the server: picked here it could lower no category, so it is not offered.
const CHOICES = CARD_CREDIT_LABELS.filter((l) => l !== 'refund')

/**
 * "What was this money into your card?" (D47): the question and the one-tap change are the same sheet. A change of an
 * automatic row offers the other rows the rule filled, and rewrites them only on that second tap.
 */
export function CardCreditSheet({ payment, onClose, zClassName }: { payment: DebtPayment | null; onClose: () => void; zClassName?: string }) {
  const copy = useT().prompts.cardCredit
  const shortDate = useShortDate()
  const toast = useActionToast()
  const [busy, setBusy] = useState(false)
  const [earlier, setEarlier] = useState<{ label: CardCreditLabel; count: number } | null>(null)

  const close = () => {
    setEarlier(null)
    onClose()
  }
  const send = async (label: CardCreditLabel, applyToEarlier = false) => {
    if (!payment) return
    setBusy(true)
    const res = await answerCardCreditAction(payment.id, label, applyToEarlier)
    setBusy(false)
    if (!res.ok) return toast(copy.failed)
    void syncFinanceNow().catch(() => undefined)
    if (res.earlier > 0) return setEarlier({ label, count: res.earlier })
    toast(copy.saved)
    close()
  }
  const current: CardCreditLabel | null = payment ? (payment.creditLabel ?? 'card_payment') : null
  const subtitle = payment ? `${formatFlex(payment.amountPaid)} ${payment.paymentCurrency} · ${shortDate(payment.date.slice(0, 10))}` : undefined

  return (
    <ResolveSheet
      zClassName={zClassName}
      open={payment !== null}
      onClose={close}
      busy={busy}
      title={copy.sheetTitle}
      subtitle={earlier ? copy.earlierBody(earlier.count) : subtitle}
      primary={earlier ? { label: copy.earlierApply, loading: busy, onPress: () => void send(earlier.label, true) } : { label: copy.close, onPress: close }}
      secondary={earlier ? { label: copy.earlierKeep, onPress: close } : undefined}
    >
      {earlier
        ? null
        : CHOICES.map((label) => (
            <ResolveRow
              key={label}
              state="plain"
              leading={<ResolveTile label={copy.labels[label]} />}
              title={copy.labels[label]}
              sub={payment?.creditAnsweredAt && label === current ? copy.current : undefined}
              trailing={
                <Button variant="link" size="touch" disabled={busy} onClick={() => void send(label)}>
                  {copy.pick}
                </Button>
              }
            />
          ))}
    </ResolveSheet>
  )
}
