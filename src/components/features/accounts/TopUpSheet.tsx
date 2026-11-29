'use client'

import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { WalletCards } from 'lucide-react'
import { ModalShell } from '@/components/modals/ModalShell'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { AmountField } from '@/components/ui/AmountField'
import { PendingRow } from '@/components/ui/PendingRow'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { useActionToast } from '@/components/ui/ActionToast'
import type { PendingConfirmation } from '@/hooks/useSmsConfirmations'
import { ensureCashAccount, setOpeningBalance } from '@/lib/accounts/actions'
import { holdsBalance, isTracked } from '@/lib/accounts/kinds'
import { cashAccountId } from '@/lib/accounts/resolve'
import { defaultTopUpSource, guessTopUp, topUpCard } from '@/lib/accounts/topUpSource'
import { useAccounts } from '@/lib/accounts/useAccounts'
import { useTopUpMergeCopy } from '@/lib/i18n/topUpMergeCopy'
import type { TopUpAnswer } from '@/lib/sms/heldTopUp'
import { answerTopUp } from '@/lib/sms/confirmActions'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { usePendingSmsStore } from '@/lib/store/usePendingSmsStore'
import { tryConvertCurrency } from '@/lib/utils/currency'
import { AccountPicker } from './AccountPicker'
import { accountDisplayName, moneyFlex } from './accountDisplay'

type Choice = TopUpAnswer['source']

/** One amber row per held "money loaded" message on Accounts, each opening its "Where did the money come from?" sheet. */
export const topUpRowKey = (logId: string) => `topup:${logId}`

/** `only`: the row keys this slot shows (AccountsPendingRows); absent = all. */
export function TopUpPendingRows({ only }: { only?: ReadonlySet<string> }) {
  const c = useTopUpMergeCopy().topUp
  const all = usePendingSmsStore((s) => s.topUps)
  const topUps = only ? all.filter((h) => only.has(topUpRowKey(h.id))) : all
  const methods = useFinanceStore((s) => s.paymentMethods)
  const [open, setOpen] = useState<PendingConfirmation | null>(null)
  if (topUps.length === 0 && !open) return null
  return (
    <>
      {topUps.map((held) => {
        const card = topUpCard(methods, held)
        const amount = moneyFlex(held.amount ?? 0, held.currency ?? '')
        return (
          <PendingRow key={held.id} tone="amber" icon={WalletCards} onPress={() => setOpen(held)}
            title={c.rowTitle(amount, card ? accountDisplayName(card) : held.bank_name ?? held.sender ?? '')} subtitle={c.rowSub} />
        )
      })}
      {open ? <TopUpSheet key={open.id} held={open} onClose={() => setOpen(null)} /> : null}
    </>
  )
}

/**
 * "Top up 1,500 EGP": four equal answers to where the money came from. My account = a transfer (net worth unchanged),
 * Cash = cash down (an untracked Cash asks once how much is on hand), Somewhere else = money enters tracking, not
 * income, It was income = income. The likely answer is preselected from the message.
 */
export function TopUpSheet({ held, onClose }: { held: PendingConfirmation; onClose: () => void }) {
  const c = useTopUpMergeCopy().topUp
  const toast = useActionToast()
  const dropTopUp = usePendingSmsStore((s) => s.dropTopUp)
  const { methods, expenses, rates } = useFinanceStore(useShallow((s) => ({ methods: s.paymentMethods, expenses: s.expenses, rates: s.exchangeRates })))
  const { accounts } = useAccounts()
  const card = topUpCard(methods, held)
  const amount = held.amount ?? 0
  const currency = held.currency ?? ''
  const sources = useMemo(
    () => accounts.filter((a) => a.method.id !== card?.id && a.method.type !== 'cash' && holdsBalance(a.method.type) && !a.method.closedAt && !a.method.provisional),
    [accounts, card?.id],
  )
  const [guess] = useState(() => guessTopUp(expenses, held, card?.id))
  // Nothing better known: My account, from the best account (defaultTopUpSource; an EGP load rarely comes from dollars).
  const [choice, setChoice] = useState<Choice | null>(guess?.choice === 'income' ? 'income' : sources.length > 0 ? 'account' : null)
  const [accountId, setAccountId] = useState(() => defaultTopUpSource(
    sources.map((a) => ({ id: a.method.id, currency: String(a.method.currency), free: a.balance ? a.balance.free : null })),
    currency,
    guess?.choice === 'account' && guess.fundingExpenseId ? guess.accountId : undefined,
  ) ?? '')
  const cash = methods.find((m) => m.id === cashAccountId(methods))
  const cashUntracked = !cash || !isTracked(cash)
  const [cashNow, setCashNow] = useState('')
  const [busy, setBusy] = useState(false)

  const cashValue = Number(cashNow)
  const source = sources.find((a) => a.method.id === accountId)?.method
  const valid = choice !== null && (choice !== 'account' || !!source)
    && (choice !== 'cash' || !cashUntracked || (cashNow !== '' && Number.isFinite(cashValue) && cashValue >= 0))

  const answer = (): TopUpAnswer => {
    if (choice === 'account' && source) {
      const accountAmount = String(source.currency) === currency ? null : tryConvertCurrency(amount, currency, String(source.currency), rates)
      const fundingExpenseId = guess?.choice === 'account' && guess.accountId === source.id ? guess.fundingExpenseId : undefined
      return { source: 'account', paymentMethodId: source.id, ...(accountAmount != null ? { accountAmount } : {}), ...(fundingExpenseId ? { fundingExpenseId } : {}) }
    }
    if (choice === 'cash') return cashUntracked ? { source: 'cash', cashOnHand: cashValue, cashCurrency: String(cash?.currency ?? currency) } : { source: 'cash' }
    return { source: choice as 'outside' | 'income' }
  }

  const save = async () => {
    if (!valid || busy) return
    setBusy(true)
    const ok = await answerTopUp(held.id, answer())
    setBusy(false)
    if (!ok) {
      toast(c.failed)
      return
    }
    // The server already gave Cash this opening balance; written here too so the screen does not wait for the sync.
    // The cash on hand now already reflects the load, and legs before the opening instant are not counted again.
    if (choice === 'cash' && cashUntracked) setOpeningBalance(ensureCashAccount(), cashValue)
    dropTopUp(held.id)
    toast(c.saved)
    onClose()
  }

  // A request in flight cannot be walked away from: its answer decides whether the row leaves.
  const close = busy ? () => {} : onClose

  const options: { key: Choice; title: string; hint: string }[] = [
    { key: 'account', title: c.account, hint: sources.length === 0 ? c.noOtherAccounts : c.accountHint },
    { key: 'cash', title: c.cash, hint: c.cashHint(moneyFlex(amount, currency)) },
    { key: 'outside', title: c.outside, hint: c.outsideHint },
    { key: 'income', title: c.income, hint: c.incomeHint },
  ]

  return (
    <ModalShell open onBackdropClick={close} scrollChild>
      <div className="flex min-h-0 flex-1 flex-col">
        <V3SheetHeader onClose={close}>
          <V3SheetHeader.Title>{c.title(moneyFlex(amount, currency), currency)}</V3SheetHeader.Title>
          {card ? (
            <V3SheetHeader.Subtitle>
              <span dir="auto">{accountDisplayName(card)}</span>
              {card.last4 ? <span dir="ltr"> {'••'}{card.last4}</span> : null}
            </V3SheetHeader.Subtitle>
          ) : null}
        </V3SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          <p id="top-up-question" className="mb-2 text-sm font-semibold text-[var(--color-brand-text-primary)]">{c.question}</p>
          <div role="radiogroup" aria-labelledby="top-up-question" className="flex flex-col gap-2">
            {options.map((o) => (
              <div key={o.key}>
                <SelectableCard selected={choice === o.key} onClick={() => setChoice(o.key)} disabled={o.key === 'account' && sources.length === 0} className="h-auto w-full py-3">
                  <RadioMark on={choice === o.key} />
                  <span className="min-w-0 flex-1 text-start">
                    <span className="block text-[0.9375rem] font-semibold text-[var(--color-brand-text-primary)]">{o.title}</span>
                    <span className="block text-xs text-[var(--color-brand-text-secondary)]">{o.hint}</span>
                  </span>
                </SelectableCard>
                {o.key === 'account' && choice === 'account' && sources.length > 0 ? (
                  <Card padding="none" className="mt-1.5 rounded-2xl px-3.5">
                    <AccountPicker accounts={sources} value={accountId} onChange={setAccountId} />
                  </Card>
                ) : null}
                {o.key === 'cash' && choice === 'cash' && cashUntracked ? (
                  <div className="mt-1.5">
                    <AmountField value={cashNow} onChange={setCashNow} currency={String(cash?.currency ?? currency)} label={c.cashAsk} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
        <div className="shrink-0 border-t border-[var(--color-brand-border)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <Button size="cta-block" onClick={save} disabled={!valid || busy} className="font-semibold">{c.save}</Button>
        </div>
      </div>
    </ModalShell>
  )
}

/** The visible radio circle on each answer; the card's role carries the state for screen readers. */
function RadioMark({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={on
      ? 'flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-brand-primary)]'
      : 'size-5 shrink-0 rounded-full border-2 border-[var(--color-brand-border-strong)]'}>
      {on ? <span className="size-2.5 rounded-full bg-[var(--color-brand-primary)]" /> : null}
    </span>
  )
}
