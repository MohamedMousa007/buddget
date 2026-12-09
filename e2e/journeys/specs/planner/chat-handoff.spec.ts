/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads the untyped persisted store */
import type { BrowserContext, Page } from '@playwright/test'
import { expect, goto, localState, test } from '../../lib/fixtures'
import { dialog } from '../../lib/ui'

// S10: Buddgy chat hands the budget request to the new builder behind `planner_v3` (the `planner` fixture option forces it on).
// Written for the cloud runner against dev.buddget.app; NOT run in the session that wrote it. /api/buddgy/turn is fulfilled here
// (frames per src/lib/buddgy/protocol.ts, as round4/stu-5-entry) so nothing reaches the model.
async function stubTurn(context: BrowserContext) {
  await context.route('**/api/buddgy/turn', async (route) => {
    const req = route.request()
    const cors = { 'access-control-allow-origin': req.headers()['origin'] ?? '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST,OPTIONS' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const body = (req.postDataJSON() ?? {}) as { hop?: boolean }
    const frames = [
      { t: 'meta', chatId: null, newChat: true, rolled: false, soft: false, tier: 'free' },
      ...(body.hop ? [{ t: 'text', d: 'Here is how we can build it.' }] : [{ t: 'calls', parts: [], calls: [{ name: 'start_budget_setup', args: {} }] }]),
      { t: 'done', units: 0, finish: 'STOP', truncated: false },
    ]
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join('') })
  })
}

async function askForBudget(page: Page) {
  await goto(page, '/flow')
  await page.getByRole('button', { name: 'Ask Buddgy' }).click()
  const chat = dialog(page, 'Buddgy')
  await chat.getByRole('textbox', { name: 'Ask or tell Buddgy…' }).fill('build me a budget')
  await chat.getByRole('button', { name: 'Send' }).click()
  return chat
}

test.describe('Buddgy chat hand-off to the new builder (planner_v3)', () => {
  test.use({ planner: true })

  test('H1 the budget card offers only the full builder: no in-chat questions, no AI-build cost line', async ({ page, context, user }) => {
    void user
    await stubTurn(context)
    const chat = await askForBudget(page)
    await expect(chat.getByRole('button', { name: /^Open/ }).first()).toBeVisible({ timeout: 30_000 })
    await expect(chat.getByRole('button', { name: /^Build it here with me/ })).toHaveCount(0)
    await expect(chat.getByText(/AI budget build/i)).toHaveCount(0)
  })

  test('H2 opening the builder from the chat lands on the new builder, never the Studio, and saves no plan or answer by itself', async ({ page, context, user }) => {
    void user
    await stubTurn(context)
    const chat = await askForBudget(page)
    await chat.getByRole('button', { name: /^Open/ }).first().click()
    await expect(page).toHaveURL(/\/budget-setup/, { timeout: 30_000 })
    await expect(page.locator('[data-planner-flow]')).toBeVisible({ timeout: 30_000 })
    const s = (await localState(page)) as any
    expect((s.budgetPlans ?? []).length).toBe(0)
    expect((s.plannerAnswers ?? []).length).toBe(0)
  })
})
