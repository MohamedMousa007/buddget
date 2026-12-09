'use client'

import { CreditCard, Smartphone, User } from 'lucide-react'
import { BuddgyHead } from '@/components/features/onboarding/BuddgyHead'
import { DebtTypeCards, type DebtTypeKind } from '@/components/features/debts/redesign/DebtTypeCards'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import { isOwedToUser } from '@/lib/debts/debtDirection'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { Debt } from '@/lib/store/types'
import { calculateDebtRemaining } from '@/lib/utils/calculations'
import { formatWhole } from '@/lib/utils/formatters'
import { StartPage } from './StartPage'

const title = 'text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-balance text-[var(--color-brand-text-primary)]'
const lead = 'mt-1.5 text-[0.9375rem] leading-snug text-balance text-[var(--color-brand-text-secondary)]'

/** "Do you have any debts?": four visual cards, and "No debts" as the quiet way on. */
export function DebtQuestionScreen({ onBack, onPick, onNone }: { onBack: () => void; onPick: (kind: DebtTypeKind) => void; onNone: () => void }) {
  const c = useTourStartCopy().debt
  return (
    <StartPage onBack={onBack} footer={<Button variant="ghost" size="cta" className="w-full" onClick={onNone}>{c.none}</Button>}>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="max-[339px]:hidden">
          <BuddgyHead mood="curious" size={96} />
        </span>
        <h1 className={`mt-4 ${title} text-[1.75rem]`}>{c.title}</h1>
        <p className={`${lead} max-w-[32ch]`}>{c.body}</p>
        <div className="mt-5 w-full">
          <DebtTypeCards onPick={onPick} />
        </div>
      </div>
    </StartPage>
  )
}

function DebtRows({ debts }: { debts: Debt[] }) {
  const c = useTourStartCopy().debtDone
  const payments = useFinanceStore((s) => s.debtPayments)
  return (
    <Card padding="none" className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl">
      {debts.map((d) => {
        const owed = isOwedToUser(d)
        const Icon = d.debtType === 'credit_card' ? CreditCard : d.debtType === 'installment' ? Smartphone : User
        const left = formatWhole(calculateDebtRemaining(d, payments))
        return (
          <TransactionRow
            key={d.id}
            icon={<Icon className="size-5" aria-hidden />}
            iconBg="var(--color-brand-elevated)"
            iconFg={owed ? 'var(--color-brand-green)' : 'var(--color-brand-text-secondary)'}
            title={owed ? c.owesYou(d.personName || d.name) : d.name}
            subtitle={owed ? undefined : c.left(left)}
            amount={left}
            sub={String(d.currency)}
          />
        )
      })}
    </Card>
  )
}

/** What was just added, compact. Money lent shows as owed to the user, not as their debt. */
export function DebtDoneScreen({ debts, onContinue, onAnother }: { debts: Debt[]; onContinue: () => void; onAnother: () => void }) {
  const c = useTourStartCopy().debtDone
  return (
    <StartPage
      footer={
        <>
          <Button size="cta-block" className="rounded-full" onClick={onContinue}>{c.cont}</Button>
          <Button variant="ghost" size="cta" className="w-full" onClick={onAnother}>{c.another}</Button>
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-center gap-6">
        <div className="flex items-start gap-3">
          <BuddgyHead mood="done" size={48} />
          <div className="min-w-0">
            <h1 className={title}>{c.title}</h1>
            <p className={lead}>{c.body}</p>
          </div>
        </div>
        <DebtRows debts={debts} />
      </div>
    </StartPage>
  )
}

/** "Any other debts?": the last one added sits small on top, then the same four cards, smaller. */
export function DebtMoreScreen({ last, onBack, onPick, onDone }: { last: Debt | undefined; onBack: () => void; onPick: (kind: DebtTypeKind) => void; onDone: () => void }) {
  const c = useTourStartCopy().debtMore
  return (
    <StartPage onBack={onBack} footer={<Button variant="ghost" size="cta" className="w-full" onClick={onDone}>{c.done}</Button>}>
      <div className="flex flex-1 flex-col gap-6 pt-2">
        {last ? <DebtRows debts={[last]} /> : null}
        <div>
          <h1 className={title}>{c.title}</h1>
          <p className={lead}>{c.body}</p>
        </div>
        <DebtTypeCards compact onPick={onPick} />
      </div>
    </StartPage>
  )
}

/** Debt-free: a positive state, no warning. */
export function DebtNoneScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const c = useTourStartCopy().debtNone
  return (
    <StartPage onBack={onBack} footer={<Button size="cta-block" className="rounded-full" onClick={onContinue}>{c.cont}</Button>}>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <BuddgyHead mood="happy" size={96} />
        <h1 className={`mt-6 ${title}`}>{c.title}</h1>
        <p className={`${lead} max-w-[32ch]`}>{c.body}</p>
      </div>
    </StartPage>
  )
}
