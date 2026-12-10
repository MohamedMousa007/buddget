/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import { expect, type Page } from '@playwright/test'
import { env } from '../../lib/env'
import { localWait } from '../../lib/fixtures'
import { seed } from '../round3/seed'

// Wave 1 re-run (2026-12-10): the planner specs seeded income by writing `buddget-storage` and reloading, and the first
// server pull replaced it ("Comes in EGP 0", #186). Seed on the server with the service role instead, then wait until the
// store holds it, as round3 does.

/** A monthly salary on the server, pulled into the store. */
export async function seedIncome(page: Page, userId: string, amount: number) {
  const dom = 27
  await seed(page, userId, 'income_sources', [{ name: 'Salary', amount, currency: 'EGP', is_recurring: true, recurring_frequency: 'monthly', day_of_month: dom, payday_days: [dom], source_type: 'salary', effective_start: new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10) }])
  await localWait(page, (s) => (s.incomeSources ?? []).find((x: any) => x.name === 'Salary' && Number(x.amount) === amount), 30_000)
}

/** Monthly instalment debts on the server (what is owed each month), pulled into the store. */
export async function seedOwed(page: Page, userId: string, list: { name: string; balance: number; pay: number }[]) {
  await seed(page, userId, 'debts', list.map((d) => ({
    name: d.name, amount: d.balance, currency: 'EGP', debt_type: 'installment', direction: 'i_owe', status: 'active',
    installment_amount: d.pay, installment_count: Math.ceil(d.balance / d.pay), installment_frequency: 'monthly',
  })))
  await localWait(page, (s) => (s.debts ?? []).filter((x: any) => list.some((d) => d.name === x.name)).length === list.length, 30_000)
}

/** Arabic for this user: user_settings on the server (a pull overwrites a local-only change), the store and the cookie. */
export async function useArabic(page: Page, userId: string) {
  const key = env('SUPABASE_SECRET_KEY')
  const r = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/user_settings?user_id=eq.${userId}`, {
    method: 'PATCH', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ language: 'ar' }),
  })
  if (r.status >= 300) throw new Error(`user_settings language ${r.status}`)
  await page.evaluate(() => {
    const k = 'buddget-storage'
    const j = JSON.parse(localStorage.getItem(k) ?? '{"state":{},"version":0}')
    j.state.settings = { ...(j.state.settings ?? {}), language: 'ar' }
    localStorage.setItem(k, JSON.stringify(j))
    document.cookie = 'bdg-lang=ar; path=/'
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar', { timeout: 30_000 })
}
