'use client'

import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ArrowDown, Landmark } from 'lucide-react'
import { ResolveRow, ResolveSheet } from '@/components/modals/ResolveSheet'
import { PendingRow } from '@/components/ui/PendingRow'
import { useActionToast } from '@/components/ui/ActionToast'
import { mergeCandidatesFor } from '@/lib/accounts/identity/tailClash'
import { confirmProvisional, mergeIntoCandidate, rowsOn } from '@/lib/accounts/provisional'
import { useT } from '@/lib/i18n'
import { useTopUpMergeCopy } from '@/lib/i18n/topUpMergeCopy'
import { decomposePaymentMethodName } from '@/lib/payment/paymentMethodDefaults'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { PaymentMethod } from '@/lib/store/types'
import { BrandMark } from './BrandMark'
import { accountColor, accountDisplayName, accountTitle } from './accountDisplay'

const bankOf = (m: PaymentMethod) => decomposePaymentMethodName(m.name, m.last4).provider || accountTitle(m)
/** "CIB ••5521", or the bank alone when the message gave no digits. */
const labelOf = (m: PaymentMethod) => (m.last4 ? `${bankOf(m)} ••${m.last4}` : bankOf(m))
const countOn = (rows: ReturnType<typeof rowsOn>) => rows.expenseIds.length + rows.toExpenseIds.length + rows.incomeIds.length

/**
 * "Is CIB ••5521 your CIB Current?": one teal row on Accounts for each provisional account that has a likely match
 * (mergeCandidatesFor, the same rule that keeps it off the "accounts found" list). Two or more matches ask "one of
 * your CIB accounts?" and the sheet asks which. Never a dialog on open; the row opens the question.
 */
export const mergeRowKey = (provisionalId: string) => `merge:${provisionalId}`

/** The provisional accounts the merge prompt asks about, with their likely matches and how many rows wait. */
export function useMergePrompts() {
  const { methods, expenses, incomeEvents } = useFinanceStore(useShallow((s) => ({ methods: s.paymentMethods, expenses: s.expenses, incomeEvents: s.incomeEvents })))
  return useMemo(() => methods.flatMap((p) => {
    const fits = mergeCandidatesFor(methods, p.id)
    return fits.length > 0 ? [{ p, fits, count: countOn(rowsOn({ expenses, incomeEvents }, p.id)) }] : []
  }), [methods, expenses, incomeEvents])
}

/** `only`: the row keys this slot shows (AccountsPendingRows); absent = all. */
export function MergePromptRows({ only }: { only?: ReadonlySet<string> }) {
  const c = useTopUpMergeCopy().merge
  const [openId, setOpenId] = useState<string | null>(null)
  const prompts = useMergePrompts().filter(({ p }) => !only || only.has(mergeRowKey(p.id)))
  if (prompts.length === 0 && !openId) return null
  return (
    <>
      {prompts.map(({ p, fits, count }) => (
        <PendingRow key={p.id} tone="teal" icon={Landmark} onPress={() => setOpenId(p.id)}
          title={fits.length === 1 ? c.rowTitle(labelOf(p), accountDisplayName(fits[0])) : c.rowTitleMany(labelOf(p), bankOf(p))} subtitle={c.rowSub(count)} />
      ))}
      {openId ? <MergeAccountSheet key={openId} provisionalId={openId} onClose={() => setOpenId(null)} /> : null}
    </>
  )
}

/**
 * The question: the provisional account, its history moving onto the real one, which learns the number. Yes merges
 * (toast with a real Undo: digits and history go back); No keeps it as its own account, which also stops the asking.
 * No moves nothing, so its Undo (asking again) is the whole of it.
 * The candidate is read again at tap time; two candidates ask "Which one?".
 */
export function MergeAccountSheet({ provisionalId, onClose }: { provisionalId: string; onClose: () => void }) {
  const all = useT()
  const c = useTopUpMergeCopy().merge
  const toast = useActionToast()
  const { methods, expenses, incomeEvents } = useFinanceStore(useShallow((s) => ({ methods: s.paymentMethods, expenses: s.expenses, incomeEvents: s.incomeEvents })))
  const p = methods.find((m) => m.id === provisionalId)
  const candidates = mergeCandidatesFor(methods, provisionalId)
  const [picked, setPicked] = useState<string | null>(null)
  const target = candidates.length === 1 ? candidates[0] : candidates.find((m) => m.id === picked)
  const count = countOn(rowsOn({ expenses, incomeEvents }, provisionalId))

  const changed = () => {
    toast(c.changed)
    onClose()
  }
  const yes = () => {
    const undo = target ? mergeIntoCandidate(provisionalId, target.id) : null
    if (!undo || !target) return changed()
    toast(c.merged(accountDisplayName(target)), { undoLabel: all.common.undo, undo })
    onClose()
  }
  const no = () => {
    const live = useFinanceStore.getState().paymentMethods.find((m) => m.id === provisionalId)
    if (!live?.provisional) return changed()
    toast(c.kept, { undoLabel: all.common.undo, undo: confirmProvisional(provisionalId) })
    onClose()
  }

  if (!p?.provisional) return null
  const bank = bankOf(p)
  const mark = (m: PaymentMethod) => <BrandMark name={accountTitle(m)} color={accountColor(m)} size={36} />
  return (
    <ResolveSheet open onClose={onClose}
      title={candidates.length > 1 ? c.which : c.title(bank, p.last4)} subtitle={c.subtitle}
      note={candidates.length === 0 ? { text: c.changed, tone: 'warning' } : undefined}
      primary={candidates.length === 0
        ? { label: c.no, onPress: no }
        : { label: target ? c.yes(accountDisplayName(target)) : c.which, onPress: yes, disabled: !target }}
      secondary={candidates.length === 0 ? undefined : { label: c.no, onPress: no, variant: 'outline' }}>
      <ResolveRow state="plain" leading={mark(p)} title={labelOf(p)} sub={target ? c.moves(count, accountDisplayName(target)) : undefined} />
      {candidates.length === 1 ? (
        <>
          <ArrowDown className="mx-auto size-4 text-[var(--color-brand-text-muted)]" aria-hidden />
          <ResolveRow state="plain" leading={mark(candidates[0])} title={accountDisplayName(candidates[0])} sub={p.last4 ? `${c.learns} ••${p.last4}` : undefined} />
        </>
      ) : candidates.map((m) => (
        <ResolveRow key={m.id} state={m.id === picked ? 'selected' : 'idle'} onToggle={() => setPicked(m.id)}
          leading={mark(m)} title={accountDisplayName(m)} sub={p.last4 ? `${c.learns} ••${p.last4}` : undefined} />
      ))}
    </ResolveSheet>
  )
}
