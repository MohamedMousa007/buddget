import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

/** The records the Budget Builder asks the person to enter, each in its own app sheet. */
export type RecordKind = 'debt' | 'card' | 'income'

type FinanceState = ReturnType<typeof useFinanceStore.getState>

interface Spec {
  /** `activeModal` values that belong to this record's sheet(s): leaving them all means the sheet closed. */
  modals: readonly string[]
  records: (s: FinanceState) => readonly { id: string }[]
}

/**
 * A card is its debt row (that is where the plan fields live), so a saved card returns the debt's id. A debt watcher
 * also sees the card sheet, because the family step can hand over to it.
 */
const SPECS: Record<RecordKind, Spec> = {
  debt: { modals: ['addDebt', 'editDebt', 'addCreditCard'], records: (s) => s.debts },
  card: { modals: ['addCreditCard', 'editDebt'], records: (s) => s.debts.filter((d) => d.debtType === 'credit_card') },
  income: { modals: ['addPayday', 'editIncome'], records: (s) => s.incomeSources },
}

export interface OpenRecordOptions {
  /** debt: start on this family's form (and "Owed to me" for money lent). income: the payday sheet's prefill. */
  preset?: { family?: 'personal' | 'installment'; direction?: 'they_owe' }
  /** Edit this record (a card is edited through its debt's id). Absent: add a new one. */
  editingId?: string
  /** debt and card: show the "For your plan" group. */
  planFields?: boolean
  /** debt: ask whether the lender is a person or a bank or company. */
  lenderRow?: boolean
}

/**
 * Opens the app's own sheet for one record. The sheets are always mounted and driven by the settings store, so this only
 * sets that store; nothing here saves anything. Pair it with `watchSavedRecord` to learn what was saved.
 */
export function openRecordSheet(kind: RecordKind, opts: OpenRecordOptions = {}): void {
  const ui = useSettingsStore.getState()
  const plan = { debtSheetPlanFields: !!opts.planFields, debtSheetLenderRow: !!opts.lenderRow }
  if (kind === 'income') {
    if (opts.editingId) {
      ui.setEditingIncomeId(opts.editingId)
      ui.setActiveModal('editIncome')
    } else ui.openNewPayday()
    return
  }
  if (opts.editingId) {
    ui.setEditingDebtId(opts.editingId)
    ui.setActiveModal('editDebt')
  } else if (kind === 'card') ui.setActiveModal('addCreditCard')
  else ui.openDebtSheetNew(opts.preset?.family, opts.preset?.direction)
  useSettingsStore.setState(plan)
}

/**
 * Watches the stores (the tour's technique) and resolves, once that record's sheet closes, with the id that was saved:
 * the new record's id, or `editingId` when that record changed. Resolves null when the sheet closed with nothing saved
 * or the signal aborted. Call it before `openRecordSheet`; it unsubscribes whichever way it ends.
 */
export function watchSavedRecord(kind: RecordKind, opts: { editingId?: string; signal?: AbortSignal } = {}): Promise<string | null> {
  const spec = SPECS[kind]
  const before = new Map(spec.records(useFinanceStore.getState()).map((r) => [r.id, r]))
  // A save is stamped by this device when the sheet submits; a row that arrives or changes by sync carries an older stamp.
  const startedAt = new Date().toISOString()
  const stampOf = (r: { id: string }, key: 'createdAt' | 'updatedAt') => (r as Record<string, unknown>)[key]
  const fresh = (r: { id: string }, key: 'createdAt' | 'updatedAt') => {
    const at = stampOf(r, key)
    return typeof at !== 'string' || at >= startedAt
  }
  let saved: string | null = null
  let opened = spec.modals.includes(useSettingsStore.getState().activeModal ?? '')
  return new Promise((resolve) => {
    const stops: Array<() => void> = []
    const finish = (id: string | null) => {
      stops.forEach((stop) => stop())
      opts.signal?.removeEventListener('abort', onAbort)
      resolve(id)
    }
    const onAbort = () => finish(null)
    if (opts.signal?.aborted) return finish(null)
    opts.signal?.addEventListener('abort', onAbort)
    stops.push(
      useFinanceStore.subscribe((s) => {
        for (const r of spec.records(s)) {
          const isSaved = opts.editingId ? r.id === opts.editingId && before.get(r.id) !== r && fresh(r, 'updatedAt') : !before.has(r.id) && fresh(r, 'createdAt')
          if (isSaved) { saved = r.id; return }
        }
      }),
      useSettingsStore.subscribe((s) => {
        if (spec.modals.includes(s.activeModal ?? '')) opened = true
        else if (opened) finish(saved)
      }),
    )
  })
}
