import { beforeEach, describe, expect, it } from 'vitest'
import type { Debt } from '@/lib/store/types'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { debtPlanPatch, EMPTY_PLAN_DRAFT } from '@/lib/debts/planFields'
import { openRecordSheet, watchSavedRecord } from './recordSheets'

const debt = (o: Partial<Debt>): Debt => ({ id: 'd1', name: 'Car', person: 'Bank', currency: 'EGP', startingBalance: 100, direction: 'i_owe', status: 'active', debtType: 'personal', isGold: false, createdAt: '2026-01-01T00:00:00Z', ...o }) as Debt
const fin = () => useFinanceStore.getState()
const ui = () => useSettingsStore.getState()

beforeEach(() => {
  useFinanceStore.setState({ debts: [debt({ id: 'old', apr: 24, standing: 'legal' })], incomeSources: [] })
  ui().resetDebtSheetIntent()
  ui().setActiveModal(null)
})

describe('openRecordSheet', () => {
  it('opens the debt sheet on a family with the plan flags, and closing clears them', () => {
    openRecordSheet('debt', { preset: { family: 'personal', direction: 'they_owe' }, planFields: true, lenderRow: true })
    expect(ui()).toMatchObject({ activeModal: 'addDebt', debtSheetPresetFamily: 'personal', debtSheetPresetDirection: 'they_owe', debtSheetPlanFields: true, debtSheetLenderRow: true })
    ui().resetDebtSheetIntent()
    expect(ui()).toMatchObject({ debtSheetPlanFields: false, debtSheetLenderRow: false })
  })

  it('a normal open never shows the plan group (defaults unchanged)', () => {
    expect(ui().debtSheetPlanFields).toBe(false)
    expect(ui().debtSheetLenderRow).toBe(false)
    openRecordSheet('debt')
    expect(ui()).toMatchObject({ debtSheetPlanFields: false, debtSheetLenderRow: false })
  })

  it('edits a card through its debt id on the card sheet', () => {
    openRecordSheet('card', { editingId: 'cc', planFields: true })
    expect(ui()).toMatchObject({ activeModal: 'editDebt', editingDebtId: 'cc', debtSheetPlanFields: true })
  })
})

describe('watchSavedRecord', () => {
  it('returns the id of the debt the sheet saved, once it closes', async () => {
    const p = watchSavedRecord('debt')
    openRecordSheet('debt', { preset: { family: 'personal' }, planFields: true })
    const { id: _id, createdAt: _at, ...fresh } = debt({ id: 'new', ...debtPlanPatch('borrow', { ...EMPTY_PLAN_DRAFT, apr: '0' }, { direction: 'i_owe' }) })
    void _id; void _at
    const id = fin().addDebt(fresh)
    ui().resetDebtSheetIntent()
    ui().setActiveModal(null)
    await expect(p).resolves.toBe(id)
    expect(fin().debts.find((d) => d.id === id)).toMatchObject({ apr: 0 })
  })

  it('returns null when the sheet closes with nothing saved', async () => {
    const p = watchSavedRecord('debt')
    openRecordSheet('debt')
    ui().setActiveModal(null)
    await expect(p).resolves.toBeNull()
  })

  it('an edit returns the edited id, and the plan fields land in that one write', async () => {
    const p = watchSavedRecord('debt', { editingId: 'old' })
    openRecordSheet('debt', { editingId: 'old', planFields: true })
    fin().updateDebt('old', debtPlanPatch('borrow', { ...EMPTY_PLAN_DRAFT, apr: '0', standing: 'standard' }, { direction: 'i_owe' }))
    ui().setActiveModal(null)
    await expect(p).resolves.toBe('old')
    expect(fin().debts[0]).toMatchObject({ apr: 0, standing: 'standard' })
  })

  it('a card edit saves terms and plan in one updateDebt, so the watcher sees the final row', async () => {
    useFinanceStore.setState({ debts: [debt({ id: 'cc', debtType: 'credit_card', creditLimit: 1000 })] })
    const p = watchSavedRecord('card', { editingId: 'cc' })
    openRecordSheet('card', { editingId: 'cc', planFields: true })
    fin().updateDebt('cc', { creditLimit: 2000, paymentDueDay: 12, ...debtPlanPatch('card', { ...EMPTY_PLAN_DRAFT, paysInFull: 'yes', payment: '0', statementDay: 28 }) })
    ui().setActiveModal(null)
    await expect(p).resolves.toBe('cc')
    expect(fin().debts[0]).toMatchObject({ creditLimit: 2000, paysInFull: 'yes', cardPayment: 0, statementDay: 28 })
  })

  it('a record that appears or changes by sync (older timestamps) is not a save', async () => {
    const p = watchSavedRecord('debt', { editingId: 'old' })
    openRecordSheet('debt', { editingId: 'old' })
    useFinanceStore.setState({ debts: [debt({ id: 'old', apr: 1, updatedAt: '2020-01-01T00:00:00Z' } as Partial<Debt>), debt({ id: 'pulled', createdAt: '2020-01-01T00:00:00Z' })] })
    ui().setActiveModal(null)
    await expect(p).resolves.toBeNull()
    const q = watchSavedRecord('debt')
    openRecordSheet('debt')
    useFinanceStore.setState({ debts: [...fin().debts, debt({ id: 'pulled2', createdAt: '2020-01-01T00:00:00Z' })] })
    ui().setActiveModal(null)
    await expect(q).resolves.toBeNull()
  })

  it('switching from the debt sheet to the card sheet keeps the watcher and the plan flag', async () => {
    const p = watchSavedRecord('debt')
    openRecordSheet('debt', { planFields: true })
    ui().resetDebtSheetIntent()
    ui().setActiveModal('addCreditCard')
    useSettingsStore.setState({ debtSheetPlanFields: true })
    const { id: _i, createdAt: _c, ...fresh } = debt({ id: 'x', debtType: 'credit_card' })
    void _i; void _c
    const id = fin().addDebt(fresh)
    ui().setActiveModal(null)
    await expect(p).resolves.toBe(id)
  })

  it('an ordinary edit with the plan group off leaves stored plan values untouched', () => {
    fin().updateDebt('old', { name: 'Renamed' })
    expect(fin().debts[0]).toMatchObject({ name: 'Renamed', apr: 24, standing: 'legal' })
  })

  it('an abort resolves null and stops listening', async () => {
    const ac = new AbortController()
    const p = watchSavedRecord('debt', { signal: ac.signal })
    ac.abort()
    await expect(p).resolves.toBeNull()
  })
})
