import { create } from 'zustand'
import { observeRequest } from '@/hooks/useNetworkStatus'

export const SECOND_FACTOR_CODE = 'second_factor_required'
export const SECOND_FACTOR_HEADER = 'x-second-factor-required'

/**
 * While `open`, AuthProvider renders the code screen in place of the whole app (no shell, no sync), and there is no way
 * past it except the code or signing out. `checked` is the session id the boot check has cleared or opened the gate for:
 * until it matches the current session, nothing of the app renders either.
 */
interface GateState {
  open: boolean
  checked: string | null
  /** Called by a request wrapper when the server refused with second_factor_required. Idempotent. */
  raise: () => void
  /** A fresh sign-in on an untrusted device needs the code now. Idempotent. */
  demand: () => void
  resolve: () => void
  markChecked: (sessionId: string) => void
}

const listeners = new Set<() => void>()
/** Runs once each time the challenge is passed (used to resume the interrupted sync). */
export function onSecondFactorResolved(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const useSecondFactorGate = create<GateState>((set, get) => ({
  open: false,
  checked: null,
  raise: () => {
    if (!get().open) set({ open: true })
  },
  demand: () => set({ open: true }),
  resolve: () => {
    set({ open: false })
    listeners.forEach((fn) => fn())
  },
  markChecked: (sessionId) => set({ checked: sessionId }),
}))

/** True while the server is known to refuse this session: writers skip the doomed round-trip. */
export function isSecondFactorBlocked(): boolean {
  return useSecondFactorGate.getState().open
}

/** Detects the refusal in any shape it arrives: a PostgREST error object, an error message, or a JSON body. */
export function isSecondFactorError(err: unknown): boolean {
  if (!err) return false
  if (typeof err === 'string') return err.includes(SECOND_FACTOR_CODE)
  if (typeof err === 'object') {
    const e = err as { code?: unknown; message?: unknown; error?: unknown }
    return e.code === SECOND_FACTOR_CODE || e.error === SECOND_FACTOR_CODE || (typeof e.message === 'string' && e.message.includes(SECOND_FACTOR_CODE))
  }
  return false
}

async function responseIsRefusal(res: Response, checkBody: boolean): Promise<boolean> {
  if (res.status !== 403) return false
  if (res.headers.get(SECOND_FACTOR_HEADER) === 'true') return true
  if (!checkBody) return false
  return isSecondFactorError(await readBoundedJson(res.clone()))
}

const BODY_MAX_CHARS = 4096
const BODY_TIMEOUT_MS = 2000

/** Reads at most BODY_MAX_CHARS within BODY_TIMEOUT_MS; any failure yields null (not a refusal). */
async function readBoundedJson(res: Response): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const text = await Promise.race([
      res.text(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), BODY_TIMEOUT_MS)
      }),
    ])
    if (text === null || text.length > BODY_MAX_CHARS) return null
    return JSON.parse(text)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    void res.body?.cancel().catch(() => {})
  }
}

/** Raises the gate when a response is the server's second-factor refusal. Returns the response untouched. */
export async function noteSecondFactorResponse(res: Response, checkBody = true): Promise<Response> {
  if (await responseIsRefusal(res, checkBody)) useSecondFactorGate.getState().raise()
  return res
}

/** fetch for supabase-js: every PostgREST/sync call passes through here. Never alters the response. */
export const secondFactorAwareFetch: typeof fetch = async (input, init) => {
  // BUD-127: a Supabase answer is proof the network works; a failure may ask for one reachability check.
  const res = await observeRequest(() => fetch(input, init))
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return noteSecondFactorResponse(res, url.includes('/rest/v1/'))
}
