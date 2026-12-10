/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped store and PostgREST JSON */
import { appendFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { rows } from './admin'

/** Polls a synthetic user's server rows until `ok` holds (the client flushes on a ~500 ms debounce). */
export async function serverRows<T = any>(table: string, userId: string, query: string, ok: (r: T[]) => boolean, timeout = 30_000): Promise<T[]> {
  let last: T[] = []
  const t0 = Date.now()
  // QA_SERVER_TIMING=<file>: log how long each wait took (time-to-server after a local save, #188 P2-1).
  const timing = process.env.QA_SERVER_TIMING
  const mark = (ok: boolean) => { if (timing) appendFileSync(timing, `${test.info().title.slice(0, 12)}\t${table}\t${ok ? 'ok' : 'TIMEOUT'}\t${Date.now() - t0}\n`) }
  await expect
    .poll(async () => {
      last = await rows<T>(table, userId, query)
      return ok(last)
    }, { timeout, message: `server ${table} ${query}` })
    .toBe(true)
    .catch((e) => { mark(false); throw e })
  mark(true)
  return last
}

/** Single read without waiting. */
export const serverNow = rows
