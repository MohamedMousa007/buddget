'use client'

import { PaymentMethodSetupSheet } from '@/components/features/payments/PaymentMethodSetupSheet'
import { useCardDeleteBody } from '@/components/features/accounts/useCardDeleteBody'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { useT } from '@/lib/i18n'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

/**
 * Debt-tab credit-card add & edit — the SAME payment-method setup sheet (§6 unify),
 * locked to the Credit card type. Add auto-creates the card's debt + persists terms;
 * Edit opens the linked payment method prefilled (card edit routes here, not to the
 * generic debt form).
 */
export function AddCreditCardSheet() {
  const all = useT()
  const t = all.debts
  const confirm = useConfirm()
  const cardDeleteBody = useCardDeleteBody()
  const deletePaymentMethod = useFinanceStore((s) => s.deletePaymentMethod)
  const activeModal = useSettingsStore((s) => s.activeModal)
  const setActiveModal = useSettingsStore((s) => s.setActiveModal)
  const editingDebtId = useSettingsStore((s) => s.editingDebtId)
  const setEditingDebtId = useSettingsStore((s) => s.setEditingDebtId)
  const planFields = useSettingsStore((s) => s.debtSheetPlanFields)
  const resetDebtSheetIntent = useSettingsStore((s) => s.resetDebtSheetIntent)
  const baseCurrency = useFinanceStore((s) => s.settings.baseCurrency)
  const debts = useFinanceStore((s) => s.debts)
  const paymentMethods = useFinanceStore((s) => s.paymentMethods)

  const editingDebt = activeModal === 'editDebt' ? debts.find((d) => d.id === editingDebtId) : undefined
  const isCardEdit = editingDebt?.debtType === 'credit_card'
  const editingPm = isCardEdit ? paymentMethods.find((m) => m.id === editingDebt?.linkedPaymentMethodId) ?? null : null

  const open = activeModal === 'addCreditCard' || isCardEdit

  const close = () => {
    setEditingDebtId(null)
    setActiveModal(null)
    resetDebtSheetIntent()
  }

  const removeCard = async () => {
    if (!editingDebt || !editingPm) return
    if (!(await confirm({ title: t.deleteCardLabel, body: cardDeleteBody(editingPm.id), destructive: true }))) return
    // The card and its debt go together: a used card closes and keeps what it owes, an unused one is removed with its debt.
    if (!deletePaymentMethod(editingPm.id)) return
    close()
  }

  return (
    <PaymentMethodSetupSheet
      open={open}
      editing={editingPm}
      baseCurrency={baseCurrency}
      lockType="credit_card"
      titleOverride={isCardEdit ? t.editCreditCardTitle : t.addCreditCardBtn}
      planFields={planFields}
      onClose={close}
      onDelete={removeCard}
      deleteLabel={t.deleteCardLabel}
    />
  )
}
