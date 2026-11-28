'use client'

import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ArrowDown, Landmark } from 'lucide-react'
import { ResolveRow, ResolveSheet } from '@/components/modals/ResolveSheet'
import { PendingRow } from '@/components/ui/PendingRow'
import { useActionToast } from '@/components/ui/ActionToast'
import { mergeCandidateFor, mergeCandidatesFor } from '@/lib/accounts/identity/tailClash'
import { confirmProvisional, mergeIntoCandidate, rowsOn } from '@/lib/accounts/provisional'
import { useReattribute } from '@/lib/accounts/useReattribute'
import { useT } from '@/lib/i18n'
import { useTopUpMergeCopy } from '@/lib/i18n/topUpMergeCopy'
import { decomposePaymentMethodName } from '@/lib/payment/paymentMethodDefaults'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { PaymentMethod } from '@/lib/store/types'
import { BrandMark } from './BrandMark'
import { accountColor, accountDisplayName, accountTitle } from './accountDisplay'

const bankOf = (m: PaymentMethod) => decomposePaymentMethodName(m.name, m.last4).provider || accountTitle(m)
const countOn = (rows: ReturnType<typeof rowsOn>) => rows.expenseIds.length + rows.toExpenseIds.length + rows.incomeIds.length

/**
 * "Is CIB ••5521 your CIB Current?": one teal row on Accounts for each provisional account with exactly one likely
 * match (mergeCandidateFor). Never a dialog on open; the row opens the question.
 */
export function MergePromptRows() {
  const c = useTopUpMergeCopy().merge
  const { methods, expenses, incomeEvents } = useFinanceStore(useShallow((s) => ({ methods: s.paymentMethods, expenses: s.expenses, incomeEvents: s.incomeEvents })))
  const [openId, setOpenId] = useState<string | null>(null)
  const prompts = useMemo(() => methods.flatMap((p) => {
    const target = p.provisional && p.last4 ? mergeCandidateFor(methods, p.id) : undefined
    return target ? [{ p, target, count: countOn(rowsOn({ expenses, incomeEvents }, p.id)) }] : []
  }), [methods, expenses, incomeEvents])
  if (prompts.length === 0 && !openId) return null
  return (
    <>
      {prompts.map(({ p, target, count }) => (
        <PendingRow key={p.id} tone="teal" icon={Landmark} onPress={() => setOpenId(p.id)}
          title={c.rowTitle(`${bankOf(p)} ••${p.last4}`, accountDisplayName(target))} subtitle={c.rowSub(count)} />
      ))}
      {openId ? <MergeAccountSheet key={openId} provisionalId={openId} onClose={() => setOpenId(null)} /> : null}
    </>
  )
}

/**
 * The question: the provisional account, its history moving onto the real one, which learns the number. Yes merges
 * (toast with a real Undo: digits and history go back); No keeps it as its own account, which also stops the asking.
 * The candidate is read again at tap time; two candidates ask "Which one?".
 */
export function MergeAccountSheet({ provisionalId, onClose }: { provisionalId: string; onClose: () => void }) {
  const all = useT()
  const c = useTopUpMergeCopy().merge
  const toast = useActionToast()
  const reattribute = useReattribute()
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
    void reattribute(provisionalId, live.last4)
    onClose()
  }

  if (!p?.provisional || !p.last4) return null
  const bank = bankOf(p)
  const mark = (m: PaymentMethod) => <BrandMark name={accountTitle(m)} color={accountColor(m)} size={36} />
  return (
    <ResolveSheet open onClose={onClose}
      title={candidates.length > 1 ? c.which : c.title(bank, p.last4)} subtitle={c.subtitle}
      note={candidates.length === 0 ? { text: c.changed, tone: 'warning' } : undefined}
      primary={candidates.length === 0
        ? { label: c.no, onPress: no }
        : { label: target ? c.yes(accountDisplayName(target)) : c.which, onPress: yes, disabled: !target }}
      secondary={candidates.length === 0 ? undefined : { label: c.no, onPress: no }}>
      <ResolveRow state="plain" leading={mark(p)} title={`${bank} ••${p.last4}`} sub={target ? c.moves(count, accountDisplayName(target)) : undefined} />
      {candidates.length === 1 ? (
        <>
          <ArrowDown className="mx-auto size-4 text-[var(--color-brand-text-muted)]" aria-hidden />
          <ResolveRow state="plain" leading={mark(candidates[0])} title={accountDisplayName(candidates[0])} sub={`${c.learns} ••${p.last4}`} />
        </>
      ) : candidates.map((m) => (
        <ResolveRow key={m.id} state={m.id === picked ? 'selected' : 'idle'} onToggle={() => setPicked(m.id)}
          leading={mark(m)} title={accountDisplayName(m)} sub={`${c.learns} ••${p.last4}`} />
      ))}
    </ResolveSheet>
  )
}
