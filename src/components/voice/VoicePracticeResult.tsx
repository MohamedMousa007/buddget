'use client'

import { Mic } from 'lucide-react'
import { CategoryIcon } from '@/components/dashboard/CategoryIcon'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { ModalShell } from '@/components/modals/ModalShell'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { VoicePracticeResult as Result } from '@/hooks/useVoiceExpense'
import { categoryChipColors } from '@/lib/expenses/categoryChip'
import { useT } from '@/lib/i18n'
import { categoryLabel } from '@/lib/i18n/categoryLabel'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { formatFlex } from '@/lib/utils/formatters'

export interface VoicePracticeResultProps {
  result: Result | null
  onTryAgain: () => void
  onDone: () => void
}

/** What the practice run heard, drawn as the row it would become (paid in Cash, today). Nothing here is saved. */
export function VoicePracticeResult({ result, onTryAgain, onDone }: VoicePracticeResultProps) {
  const t = useT()
  const c = useTourCopy().practice
  const base = useFinanceStore((s) => s.settings.baseCurrency)
  const args = result?.parse.args ?? {}
  const category = typeof args.category === 'string' ? args.category : 'Other'
  const amount = typeof args.amount === 'number' ? args.amount : 0
  const currency = typeof args.currency === 'string' ? args.currency : base
  const colors = categoryChipColors(category)

  return (
    <ModalShell open={!!result} onBackdropClick={onDone} padContent>
      {result ? (
        <div className="flex flex-col gap-4 pb-[max(env(safe-area-inset-bottom,0px),16px)]">
          <V3SheetHeader title={c.title} subtitle={c.badge} onClose={onDone} />
          <p className="flex items-center gap-2 self-start rounded-full bg-[var(--color-brand-elevated)] py-1.5 pe-3.5 ps-2 text-[0.8125rem] text-[var(--color-brand-text-secondary)]">
            <Mic className="size-[15px] shrink-0" aria-hidden />
            <span dir="auto">“{result.transcript}”</span>
          </p>
          <Card padding="none" className="overflow-hidden rounded-2xl">
            <TransactionRow
              icon={<CategoryIcon category={category} className="h-5 w-5" />}
              iconBg={colors.bg}
              iconFg={colors.fg}
              caption={categoryLabel(t, category)}
              captionColor={colors.fg}
              title={result.parse.description}
              subtitle={`${c.cash} · ${c.today}`}
              amount={`−${formatFlex(amount)}`}
              sub={currency}
            />
          </Card>
          <p className="text-[0.8125rem] leading-snug text-[var(--color-brand-text-secondary)]">{c.note}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="cta" className="flex-1 rounded-full" onClick={onTryAgain}>
              <Mic aria-hidden />
              {c.tryAgain}
            </Button>
            <Button size="cta" className="flex-1 rounded-full" onClick={onDone}>
              {c.done}
            </Button>
          </div>
        </div>
      ) : null}
    </ModalShell>
  )
}
