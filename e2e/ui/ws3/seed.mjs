// Seeds the WS3 "full" synthetic user with the service role and writes e2e/ui/ws3/.user.json ({email,id}).
// Accounts: CIB Current (no number: the merge candidate), CIB Dollar USD ••7740, NBE Payroll ••7713, a provisional CIB ••5521,
// QNB credit card ••6019 with no QNB account (2c), Banque Misr Prepaid ••1234, Vodafone Cash; a held 1,500 top-up on the prepaid
// card; two debts, a goal with savings, two budget plans (one active), a month of spending and a salary.
import { writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import * as L from './lib.mjs'
const u = await L.newUser(process.argv[2] ?? 'full')
const uid = u.id
const now = new Date(); const iso = (d) => d.toISOString()
const daysAgo = (n) => iso(new Date(Date.now() - n * 864e5))
const opening = daysAgo(40)
const pm = (o) => ({ currency: 'EGP', color: '#1f6feb', opening_at: opening, ...o })
const ids = Object.fromEntries(['cib', 'cibUsd', 'nbe', 'prov', 'qnbCc', 'bm', 'vc'].map((k) => [k, randomUUID()]))
await L.insert('payment_methods', uid, [
  pm({ id: ids.cib, name: 'CIB Current', type: 'bank_account', opening_balance: 24300 }),
  pm({ id: ids.cibUsd, name: 'CIB Dollar', type: 'bank_account', currency: 'USD', last4: '7740', opening_balance: 1250 }),
  pm({ id: ids.nbe, name: 'NBE Payroll', type: 'bank_account', last4: '7713', opening_balance: 31400 }),
  pm({ id: ids.prov, name: 'CIB ••5521', type: 'bank_account', last4: '5521', provisional: true, opening_balance: null, opening_at: null }),
  pm({ id: ids.qnbCc, name: 'QNB Credit', type: 'credit_card', last4: '6019', opening_balance: null, opening_at: null }),
  pm({ id: ids.bm, name: 'Banque Misr Prepaid', type: 'prepaid_card', last4: '1234', opening_balance: 0 }),
  pm({ id: ids.vc, name: 'Vodafone Cash', type: 'wallet', opening_balance: 1195 }),
])
// spending this month, some on the provisional account (its "transactions waiting")
const exp = (amount, description, category, method, d) => ({ amount, description, category, payment_method_id: method, expense_date: daysAgo(d).slice(0, 10), currency: 'EGP' })
await L.insert('expenses', uid, [
  exp(2150, 'Carrefour', 'Food', ids.prov, 2), exp(700, 'Uber', 'Transport', ids.prov, 3), exp(450, 'Pharmacy', 'Health', ids.prov, 4),
  exp(3200, 'Rent share', 'Rent', ids.cib, 6), exp(890, 'Groceries', 'Food', ids.nbe, 5), exp(1200, 'Electricity', 'Utilities', ids.cib, 8),
]).catch((e) => console.log('expenses', e.message))
await L.insert('debts', uid, [
  { name: 'Car loan', amount: 127000, remaining_amount: 86400, starting_balance: 127000, currency: 'EGP', debt_type: 'installment', direction: 'i_owe', creditor: 'NBE', installment_amount: 3200, installment_count: 40, installment_frequency: 'monthly', installment_start_date: daysAgo(400).slice(0, 10), payment_due_day: 5, status: 'active' },
  { name: 'QNB Credit', amount: 8420, remaining_amount: 8420, currency: 'EGP', debt_type: 'credit_card', direction: 'i_owe', linked_payment_method_id: ids.qnbCc, credit_limit: 30000, payment_due_day: 25, status: 'active' },
  { name: 'Ahmed', amount: 3000, remaining_amount: 3000, currency: 'EGP', debt_type: 'personal', direction: 'i_owe', person: 'Ahmed', status: 'active' },
]).catch((e) => console.log('debts', e.message))
const goalId = randomUUID()
await L.insert('goals', uid, [{ id: goalId, name: 'Wedding', emoji: '💍', category: 'wedding', target_amount: 120000, currency: 'EGP', status: 'active', target_date: '2027-12-01' }]).catch((e) => console.log('goals', e.message))
await L.insert('savings_accounts', uid, [
  { name: 'Wedding', type: 'bank', category: 'savings', currency: 'EGP', current_balance: 54000, opening_balance: 54000, goal_id: goalId, held_in_payment_method_id: ids.nbe },
  { name: 'Car service', type: 'bank', category: 'savings', currency: 'EGP', current_balance: 6000, opening_balance: 6000, held_in_payment_method_id: ids.cib },
]).catch((e) => console.log('savings', e.message))
// budget plans
const p1 = randomUUID(), p2 = randomUUID()
await L.insert('budget_plans', uid, [
  { id: p1, name: 'Balanced', status: 'ready', intent: 'custom', origin: 'manual', income_override: 30000 },
  { id: p2, name: 'Ramadan', status: 'ready', intent: 'custom', origin: 'manual', income_override: 30000 },
]).catch((e) => console.log('plans', e.message))
const line = (plan, name, amount, block, i, cats, extra = {}) => ({ plan_id: plan, name, amount, block, sort_order: i, icon: 'circle', currency: 'EGP', expense_categories: cats, ...extra })
await L.insert('budget_categories', uid, [
  line(p1, 'Rent and bills', 9000, 'bills', 0, ['Rent', 'Utilities']), line(p1, 'Groceries', 4500, 'everyday', 1, ['Food']),
  line(p1, 'Transport', 2000, 'everyday', 2, ['Transport']), line(p1, 'Savings', 5400, 'goals', 3, [], { is_savings: true }),
  line(p2, 'Rent and bills', 9000, 'bills', 0, ['Rent', 'Utilities']), line(p2, 'Groceries', 6000, 'everyday', 1, ['Food']),
  line(p2, 'Savings', 3000, 'goals', 2, [], { is_savings: true }),
]).catch((e) => console.log('lines', e.message))
await L.patch('profiles', 'id', uid, { active_budget_plan_id: p1, name: 'Mona' }).catch((e) => console.log('profile', e.message))
await L.patch('user_settings', 'user_id', uid, { sms_tracking_enabled: true }).catch((e) => console.log('settings', e.message))
// held "money loaded" on the prepaid card (3e)
await L.insert('sms_parse_log', uid, [{ source: 'sms', status: 'logged', parsed_ok: true, awaiting_confirmation: true, failure_code: 'top_up_source', kind: 'instant_transfer_in', amount: 1500, currency: 'EGP', bank_name: 'Banque Misr', account_last4: '1234', sender: 'BanqueMisr', clean_title: 'Card load', received_at: daysAgo(0.2), raw_body: 'Your Banque Misr prepaid card ending 1234 was loaded with EGP 1,500.00.' }]).catch((e) => console.log('sms', e.message))
writeFileSync(new URL('./.user.json', import.meta.url), JSON.stringify({ ...u, ids, goalId, p1, p2 }))
console.log('seeded', uid)
