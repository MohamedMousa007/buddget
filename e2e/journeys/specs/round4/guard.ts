/* eslint-disable react-hooks/rules-of-hooks -- Playwright fixtures call use() */
// Campaign 2026-11-30 guard: every round4 spec imports `test` from here, never from lib/fixtures directly.
// - Aborts every request to a GoTrue endpoint that can send email, and fails the test if one was attempted.
// - Refuses to run against anything but dev.buddget.app (owner rule 2026-11-29).
// - Counts /api/budget/ai calls; a test reaches the real model only when it opts in with `realAi: true`.
import { test as journey, expect } from '../../lib/fixtures'

const EMAIL_ENDPOINTS = ['/auth/v1/otp', '/auth/v1/recover', '/auth/v1/signup', '/auth/v1/resend', '/auth/v1/magiclink']

export type AiAnswer = { status?: number; json: unknown } | 'real' | 'hang'
export type AiHandler = (op: string, body: Record<string, unknown>) => AiAnswer | undefined

export const test = journey.extend<{ authGuard: void; realAi: boolean; ai: AiHandler | null }>({
  realAi: [false, { option: true }],
  ai: [null, { option: true }],
  authGuard: [async ({ context, realAi, ai }, use, info) => {
    if (!/^https:\/\/dev\.buddget\.app/.test(process.env.QA_BASE ?? '')) throw new Error('round4 runs only against QA_BASE=https://dev.buddget.app')
    const hits: string[] = []
    await context.route((url) => EMAIL_ENDPOINTS.some((p) => url.pathname.includes(p)), (route) => {
      hits.push(new URL(route.request().url()).pathname)
      return route.abort('blockedbyclient')
    })
    let aiCalls = 0
    let realCalls = 0
    await context.route('**/api/budget/ai', async (route) => {
      aiCalls++
      const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
      const op = String(body.op ?? body.operation ?? '')
      const answer = ai?.(op, body) ?? (realAi ? 'real' : { status: 503, json: { error: 'qa stub: AI off' } })
      if (answer === 'real') { realCalls++; return route.continue() }
      if (answer === 'hang') return // never answered: exercises the client timeout
      return route.fulfill({ status: answer.status ?? 200, contentType: 'application/json', body: JSON.stringify(answer.json) })
    })
    await use()
    info.annotations.push({ type: 'qa-ai', description: `calls ${aiCalls}, real ${realCalls}` })
    expect(hits, `email-capable auth endpoints were attempted: ${hits.join(', ')}`).toEqual([])
  }, { auto: true }],
})
export { expect }
