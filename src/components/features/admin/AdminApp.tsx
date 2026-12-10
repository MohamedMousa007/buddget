'use client'

import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { canAny, type Permission } from '@/lib/admin/permissions'
import { ADMIN_NAV } from '@/lib/admin/nav'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/EmptyState'
import { AdminShell } from './AdminShell'
import { ADMIN_LOCKED_EVENT, adminFetch, adminPost, errorMessage, setAdminToken } from './adminClient'
import { adminNavigate, syncAdminRoute, useAdminRoute } from './adminRouter'
import { AuthFrame } from './auth/AuthFrame'
import { SetupFlow } from './auth/SetupFlow'
import { SignInScreen } from './auth/SignInScreen'
import { StepUpProvider } from './ui/StepUp'
import { Loading } from './ui/Panel'
import type { AdminStatus } from './types'

const LOADERS: Record<string, () => Promise<{ default: ComponentType<{ status: AdminStatus }> }>> = {
  inbox: () => import('./views/InboxView'),
  notifications: () => import('./views/NotifySettingsView'),
  overview: () => import('./views/OverviewView'),
  analytics: () => import('./views/AnalyticsView'),
  users: () => import('./views/UsersView'),
  leads: () => import('./views/LeadsView'),
  support: () => import('./views/SupportView'),
  sms: () => import('./views/SmsView'),
  crashes: () => import('./views/CrashesView'),
  platform: () => import('./views/PlatformView'),
  emails: () => import('./views/EmailsView'),
  flags: () => import('./views/FlagsView'),
  plans: () => import('./views/PlansView'),
  'ai-cost': () => import('./views/AiCostView'),
  loyalty: () => import('./views/LoyaltyView'),
  staff: () => import('./views/StaffView'),
  audit: () => import('./views/AuditView'),
  security: () => import('./views/SecurityView'),
}
const VIEWS: Record<string, ComponentType<{ status: AdminStatus }>> = Object.fromEntries(
  Object.entries(LOADERS).map(([key, load]) => [key, lazy(load)]),
)

const STATUS_CACHE = 'bdg-admin-status'

/** The last unlocked status, so the portal can paint at once and confirm with the server behind it. */
function readCachedStatus(): AdminStatus | null {
  try {
    const raw = sessionStorage.getItem(STATUS_CACHE)
    const cached = raw ? (JSON.parse(raw) as AdminStatus) : null
    return cached?.isStaff && cached.session && new Date(cached.session.expiresAt).getTime() > Date.now() ? cached : null
  } catch {
    return null
  }
}

function writeCachedStatus(status: AdminStatus | null) {
  try {
    if (status?.isStaff && status.session) sessionStorage.setItem(STATUS_CACHE, JSON.stringify(status))
    else sessionStorage.removeItem(STATUS_CACHE)
  } catch {
    /* storage unavailable: the portal just waits for the server */
  }
}

/** The first section this person may open — used when the default (overview) is above their role. */
function firstAllowed(perms: ReadonlySet<string>): string {
  for (const g of ADMIN_NAV) {
    for (const i of g.items) if (i.anyOf.length === 0 || canAny(perms, i.anyOf as readonly Permission[])) return i.section
  }
  return 'security'
}

type Phase = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; status: AdminStatus }

export function AdminApp() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [flow, setFlow] = useState<'setup' | 'reset' | null>(null)
  // Whether this tab had the portal open, so a session that runs out says so instead of just showing sign-in.
  const unlockedRef = useRef(false)
  const [sessionEnded, setSessionEnded] = useState(false)
  const route = useAdminRoute()

  const refresh = useCallback(async () => {
    try {
      const status = await adminFetch<AdminStatus>('/api/admin/auth/status')
      const unlocked = !!(status.isStaff && status.session)
      setSessionEnded(unlockedRef.current && !unlocked)
      unlockedRef.current = unlocked
      if (unlocked) setFlow(null)
      writeCachedStatus(status)
      setPhase({ kind: 'ready', status })
    } catch (e) {
      writeCachedStatus(null)
      setPhase({ kind: 'error', message: errorMessage(e) })
    }
  }, [])

  useEffect(() => {
    syncAdminRoute()
  }, [])

  useEffect(() => {
    // Paint the portal from the last known status and load the section's code while the server confirms.
    const cached = readCachedStatus()
    if (cached) {
      unlockedRef.current = true
      setPhase({ kind: 'ready', status: cached })
    }
    void LOADERS[route.section]?.()
    void refresh()
    const onLocked = () => void refresh()
    window.addEventListener(ADMIN_LOCKED_EVENT, onLocked)
    return () => window.removeEventListener(ADMIN_LOCKED_EVENT, onLocked)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only the section the page opened on is preloaded
  }, [refresh])

  const lock = useCallback(async () => {
    await adminPost('/api/admin/auth/logout', {}).catch(() => undefined)
    writeCachedStatus(null)
    setAdminToken(null)
    unlockedRef.current = false
    await refresh()
  }, [refresh])

  if (phase.kind === 'loading') {
    return <AuthFrame title="Opening the portal"><Loading rows={2} /></AuthFrame>
  }
  if (phase.kind === 'error') {
    return (
      <AuthFrame title="Can’t reach the server">
        <div className="space-y-4">
          <EmptyState title={phase.message} />
          <Button type="button" size="cta-block" onClick={() => { setPhase({ kind: 'loading' }); void refresh() }}>Try again</Button>
        </div>
      </AuthFrame>
    )
  }

  const { status } = phase
  if (!status.isStaff || !status.session) {
    return flow
      ? <SetupFlow key={flow} mode={flow} onDone={() => void refresh()} onBack={() => setFlow(null)} />
      : <SignInScreen biometricEnrolled={!!status.biometricEnrolled} sessionEnded={sessionEnded} onSignedIn={() => void refresh()} onSetup={() => setFlow('setup')} onForgot={() => setFlow('reset')} />
  }

  const perms = new Set(status.permissions ?? [])
  const navItem = ADMIN_NAV.flatMap((g) => g.items).find((i) => i.section === route.section)
  const allowed = navItem && (navItem.anyOf.length === 0 || canAny(perms, navItem.anyOf as readonly Permission[]))
  const View = allowed ? VIEWS[route.section] : undefined

  if (!View) {
    // A deep link to a section this role cannot see lands on the first one it can.
    queueMicrotask(() => adminNavigate(firstAllowed(perms), {}, { replace: true }))
    return null
  }

  return (
    <StepUpProvider roleKey={status.staff?.role}>
      <AdminShell status={status} onLock={() => void lock()}>
        <Suspense fallback={<Card padding="lg"><Loading rows={6} /></Card>}>
          <View status={status} />
        </Suspense>
      </AdminShell>
    </StepUpProvider>
  )
}
