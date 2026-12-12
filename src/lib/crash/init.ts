import { App } from '@capacitor/app'
import { APP_CLIENT_VERSION } from '@/lib/appVersion'
import { getPlatform, isNative } from '@/lib/native/isNative'
import { getOrCreateDeviceId } from '@/lib/native/deviceId'
import { scrubBreadcrumb, scrubEvent } from './scrub'

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN
const IN_DEV = process.env.NODE_ENV !== 'production'

type SentryModules = {
  Sentry: typeof import('@sentry/capacitor')
  SentryReact: typeof import('@sentry/react')
}

let started = false
let loaded: SentryModules | null = null
let pendingUserId: string | null = null
const pendingErrors: Array<{ error: unknown; area: string }> = []
const MAX_PENDING_ERRORS = 20

/**
 * Starts crash and error reporting once per page load. A no-op without a DSN, on the server, and in development
 * (unless NEXT_PUBLIC_SENTRY_DEV=1), so local work never sends reports. Events are scrubbed on the device first.
 * Sentry loads lazily, only once the guards pass.
 */
export function initCrashReporting(): void {
  if (started || typeof window === 'undefined' || !DSN) return
  if (IN_DEV && process.env.NEXT_PUBLIC_SENTRY_DEV !== '1') return
  started = true
  loadSentry().catch(() => {
    started = false
  })
}

async function loadSentry(): Promise<void> {
  const [Sentry, SentryReact, build] = await Promise.all([import('@sentry/capacitor'), import('@sentry/react'), nativeBuild()])
  Sentry.init(
    {
      dsn: DSN,
      release: `buddget@${APP_CLIENT_VERSION}`,
      dist: build,
      // native-dev.sh tags dev builds (simulator, dev TestFlight) so they stay out of production crash data.
      environment: IN_DEV ? 'development' : process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT?.trim() || 'production',
      enableNative: isNative(),
      sendDefaultPii: false,
      tracesSampleRate: 0,
      beforeSend: (event) => scrubEvent(event),
      beforeBreadcrumb: (b) => scrubBreadcrumb(b),
    },
    SentryReact.init,
  )
  loaded = { Sentry, SentryReact }
  Sentry.setTag('platform', getPlatform())
  Sentry.setUser(pendingUserId ? { id: pendingUserId } : null)
  for (const { error, area } of pendingErrors.splice(0)) noteReport(error, SentryReact.captureException(error, { tags: { area } }))
  void tagDevice(Sentry)
}

/** The raw id is half of the biometric sign-in credential and the 2-step trusted-device key, so reports carry only a short one-way hash of it. */
export async function fingerprintDeviceId(id: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`buddget-device:${id}`))
  return Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The native build number, or undefined on the web or when the plugin fails: the release still carries the version. */
async function nativeBuild(): Promise<string | undefined> {
  if (!isNative()) return undefined
  try {
    return (await App.getInfo()).build
  } catch {
    return undefined
  }
}

/** The device id arrives asynchronously; it is a tag, so a crash before it lands still reports. */
async function tagDevice(Sentry: SentryModules['Sentry']): Promise<void> {
  const build = await nativeBuild()
  if (build) Sentry.setTag('build', build)
  const id = await getOrCreateDeviceId()
  if (id) Sentry.setTag('device_id', await fingerprintDeviceId(id))
}

/** Ties reports to the signed-in account by its opaque id (never the email), and clears it on sign-out. */
export function setCrashUser(userId: string | null): void {
  pendingUserId = userId
  loaded?.Sentry.setUser(userId ? { id: userId } : null)
}

// The id each reported error got, for the error screens: an error held until Sentry loads gets its id when it is sent.
const reportIds = new WeakMap<object, string>()
const reportListeners = new Set<() => void>()

function noteReport(error: unknown, id: string): string {
  if (typeof error === 'object' && error !== null) {
    reportIds.set(error, id)
    reportListeners.forEach((listener) => listener())
  }
  return id
}

export function subscribeReports(listener: () => void): () => void {
  reportListeners.add(listener)
  return () => reportListeners.delete(listener)
}

/** The report id the person can quote to support, once the error has been sent. */
export function reportIdOf(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null ? reportIds.get(error) : undefined
}

/** Reports a caught error from an error boundary and returns the id the person can quote to support. */
export function captureAppError(error: unknown, area: string): string | undefined {
  if (loaded) return noteReport(error, loaded.SentryReact.captureException(error, { tags: { area } }))
  if (started && pendingErrors.length < MAX_PENDING_ERRORS) pendingErrors.push({ error, area })
  return undefined
}
