'use client'

import { useState } from 'react'
import { Calendar } from 'lucide-react'
import { DatePickerField } from '@/components/ui/DatePickerField'
import { DayOfMonthSheet } from '@/components/ui/DayOfMonthSheet'
import { OptionSheet } from '@/components/ui/OptionSheet'
import { PickerRow } from '@/components/ui/PickerRow'
import { Pill } from '@/components/ui/PillButton'
import { InputRow } from '@/components/features/payments/accountFormParts'
import { SettingsSwitchRow } from '@/components/features/settings/SettingsSwitchRow'
import { SheetGroup } from '@/components/features/debts/lt/SheetParts'
import { useDebtsSubsLtCopy } from '@/lib/i18n/debtsSubsLtCopy'
import { useLightTouchCopy } from '@/lib/i18n/lightTouchCopy'
import { aprOutOfRange, type DebtPlanDraft, type PlanFieldsKind } from '@/lib/debts/planFields'
import type { DebtPaysInFull, DebtRateType, DebtStanding } from '@/lib/store/types'

const RATE_TYPES: readonly DebtRateType[] = ['reducing', 'flat']
const STANDINGS: readonly DebtStanding[] = ['legal', 'priority', 'standard', 'relational']
const PAYS: readonly DebtPaysInFull[] = ['yes', 'no', 'not_sure']

interface Props {
  kind: PlanFieldsKind
  value: DebtPlanDraft
  onChange: (patch: Partial<DebtPlanDraft>) => void
  /** The record's currency, for the payment amount. */
  currency: string
  /** Borrow only: money lent shows "Expected back by"; money owed shows the payment and due day. */
  direction?: 'i_owe' | 'they_owe'
  /** Borrow only: the lender is a person, so "a schedule was agreed" is asked. */
  family?: boolean
  /** Borrow only: false hides the monthly payment and due day (a gold debt counts in grams). Default true. */
  payment?: boolean
  zIndexClassName?: string
}

/**
 * The "For your plan" group the Budget Builder asks for inside a record's own sheet (flag planner_v3): rate and how it is
 * quoted, what follows a missed payment, an agreed schedule, when money lent is expected back, the monthly payment and its
 * due day. For a card: pays in full, monthly payment, statement day, rate. Presentational: the sheet owns the draft and
 * saves it in the same write as the record (`debtPlanPatch`). One component for the borrow, installment and card forms.
 */
export function DebtPlanFields({ kind, value, onChange, currency, direction, family = false, payment = true, zIndexClassName = 'z-[110]' }: Props) {
  const c = useDebtsSubsLtCopy().plan
  const ordinal = useLightTouchCopy().dayOfMonth.ordinal
  const [sheet, setSheet] = useState<'rate' | 'standing' | 'pays' | 'day' | null>(null)
  const isCard = kind === 'card'
  const isBorrow = kind === 'borrow'
  const owe = direction !== 'they_owe' && payment
  const day = isCard ? value.statementDay : value.dueDay
  const pick = (text: string | undefined) => (text ? <Pill>{text}</Pill> : <Pill>{c.choose}</Pill>)
  const aprBad = aprOutOfRange(value.apr)

  return (
    <>
      <SheetGroup label={c.title} note={aprBad ? c.aprRange : undefined}>
        {isCard ? (
          <PickerRow label={c.paysInFull} chevron={false} onClick={() => setSheet('pays')} value={pick(value.paysInFull ? c.paysInFullValue[value.paysInFull] : undefined)} />
        ) : null}
        <InputRow label={c.apr} value={value.apr} onChange={(apr) => onChange({ apr })} placeholder={c.aprPh} inputMode="decimal" maxLength={7} />
        {!isCard && value.apr.trim() !== '' ? (
          <PickerRow label={c.rateType} chevron={false} onClick={() => setSheet('rate')} value={pick(value.rateType ? c.rateTypeValue[value.rateType] : undefined)} />
        ) : null}
        {!isCard ? (
          <PickerRow label={c.standing} chevron={false} onClick={() => setSheet('standing')} value={pick(value.standing ? c.standingValue[value.standing] : undefined)} />
        ) : null}
        {isBorrow && family ? (
          <SettingsSwitchRow label={c.agreed} checked={value.agreed === true} onChange={(agreed) => onChange({ agreed })} />
        ) : null}
        {isBorrow && (direction === 'they_owe' || family) ? (
          <PickerRow label={c.expectedBy} value={<DatePickerField look="pill" value={value.expectedBy} onChange={(expectedBy) => onChange({ expectedBy })} />} />
        ) : null}
        {isCard || (isBorrow && owe) ? (
          <InputRow label={c.payment} value={value.payment} onChange={(payment) => onChange({ payment })} amountCurrency={currency} placeholder="0" />
        ) : null}
        {isCard || (isBorrow && owe) ? (
          <PickerRow
            label={isCard ? c.statementDay : c.dueDay}
            chevron={false}
            onClick={() => setSheet('day')}
            value={<Pill icon={<Calendar />}>{day ? ordinal(day) : c.choose}</Pill>}
          />
        ) : null}
      </SheetGroup>

      <OptionSheet
        open={sheet === 'rate'}
        onClose={() => setSheet(null)}
        title={c.rateType}
        value={value.rateType}
        onChange={(rateType) => onChange({ rateType })}
        options={RATE_TYPES.map((v) => ({ value: v, title: c.rateTypeValue[v] }))}
        zIndexClassName={zIndexClassName}
      />
      <OptionSheet
        open={sheet === 'standing'}
        onClose={() => setSheet(null)}
        title={c.standing}
        value={value.standing}
        onChange={(standing) => onChange({ standing })}
        options={STANDINGS.map((v) => ({ value: v, title: c.standingValue[v] }))}
        zIndexClassName={zIndexClassName}
      />
      <OptionSheet
        open={sheet === 'pays'}
        onClose={() => setSheet(null)}
        title={c.paysInFull}
        value={value.paysInFull}
        onChange={(paysInFull) => onChange({ paysInFull })}
        options={PAYS.map((v) => ({ value: v, title: c.paysInFullValue[v] }))}
        zIndexClassName={zIndexClassName}
      />
      <DayOfMonthSheet
        open={sheet === 'day'}
        value={day}
        title={isCard ? c.statementDay : c.dueDay}
        onChange={(d) => onChange(isCard ? { statementDay: d } : { dueDay: d })}
        onClose={() => setSheet(null)}
        zIndexClassName={zIndexClassName}
      />
    </>
  )
}
