'use client'

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { isNative } from '@/lib/native/isNative'
import { navigate } from '@/lib/navigation/navigate'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import {
  SupabaseFinanceSync,
  flushFinanceNow,
  suspendFinanceSync,
} from '@/components/sync/SupabaseFinanceSync'
import { AnalyticsHeartbeat } from '@/components/sync/AnalyticsHeartbeat'
import { DeviceTimeZoneSync } from '@/components/sync/DeviceTimeZoneSync'
import { NativeBootstrap } from '@/lib/native/NativeBootstrap'
import { isAppLockEnabled, unbindBiometricOnSignOut } from '@/lib/native/biometricAuth'
import { isNativeFlowActive, shouldRelock } from '@/lib/native/appLockPolicy'
import { attachPushListeners, unregisterPushToken } from '@/lib/native/pushNotifications'
import { SecondFactorGate } from '@/components/auth/SecondFactorGate'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'
import { runSecondFactorBootCheck, sessionIdOf } from '@/lib/auth/secondFactorBoot'
import { AuthModal } from '@/components/features/auth-modal/AuthModal'
import { LockScreen } from '@/components/auth/LockScreen'
import { AuthContext, type AuthContextValue, type AuthMode, useAuth } from '@/components/auth/auth-context'
import { clearBudgetData } from '@/lib/auth/clearBudgetData'
import { reconcileCacheOwner } from '@/lib/auth/cacheOwner'
import { readSplashDone, writeSplashDone } from '@/lib/auth/splashLatch'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useT } from '@/lib/i18n'
import { LandingGate } from '@/components/auth/LandingGate'
import { DevAuthBypassSeed, devQaUser } from '@/components/auth/DevAuthBypassSeed'
// Static import: lazy() made the FIRST sign-in suspend on the chunk fetch,
// flashing the spinner splash before the welcome screen painted.
import { WelcomeScreen } from '@/components/auth/WelcomeScreen'
import { useEphemeralSessionGuard } from '@/hooks/useEphemeralSessionGuard'
import { consumeExpectedSignOut } from '@/lib/auth/intentionalSignOut'
import { DialogProvider, useConfirm, type ConfirmOptions } from '@/components/ui/dialog/DialogProvider'
import { settleBeforeWipe } from '@/lib/auth/signOutFlush'
import { takePasswordUpdatedHint } from '@/components/auth/passwordUpdatedHint'
import { withTrailingSlash } from '@/lib/navigation/navigate'
import { isAuthGateBypassRoute } from '@/components/auth/authGateRoutes'

/**
 * Minimal centered splash rendered while the initial auth check is in flight.
 * Keeps the tree unmounted (no flicker of dashboard → landing for authed users
 * on reload) and matches the reset-password page's own loading treatment.
 */
function AuthLoadingSplash() {
  const t = useT()
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-brand-bg)]">
      <div
        role="status" aria-label={t.common.loading}
        className="w-8 h-8 border-2 border-[var(--color-brand-border)] border-t-[var(--color-brand-primary)] rounded-full animate-spin"
      />
    </div>
  )
}

/**
 * After a successful password reset, `/reset-password/confirm` sets an
 * HttpOnly `buddget_password_updated` cookie (via POST /api/auth/password-updated)
 * and redirects to `/`. On the next mount we ask the server whether the cookie
 * is present; if so, open the sign-in modal with the success message and let
 * the server clear the cookie in the same GET. One-shot per reset.
 */
function PasswordUpdatedCookieSync() {
  const { openAuthModal } = useAuth()
  const t = useT()
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true
    if (!takePasswordUpdatedHint()) return
    void (async () => {
      try {
        const { apiFetch } = await import('@/lib/apiBase')
        const res = await apiFetch('/api/auth/password-updated', { method: 'GET' })
        if (!res.ok) return
        const body = (await res.json()) as { pending?: boolean }
        if (body.pending === true) {
          openAuthModal('/', t.resetPassword.successSignInPrompt, 'signin')
        }
      } catch {
        /* silent — worst case the user just sees the landing without the toast */
      }
    })()
  }, [openAuthModal, t.resetPassword.successSignInPrompt])

  return null
}

/**
 * After an expired reset link, `/reset-password/confirm` redirects to
 * `/?requestReset=1`. We pick that up here and route the user straight to
 * the forgot-password step so they can request a new email without hunting.
 */
function RequestResetQuerySync() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const handled = useRef(false)
  const { openAuthModal } = useAuth()

  useEffect(() => {
    if (handled.current) return
    if (searchParams.get('requestReset') !== '1') return
    handled.current = true
    openAuthModal('/', null, 'signin', 'forgot')
    const qs = new URLSearchParams(searchParams.toString())
    qs.delete('requestReset')
    const q = qs.toString()
    router.replace(q ? `${pathname}?${q}` : pathname)
  }, [searchParams, pathname, router, openAuthModal])

  return null
}

/**
 * Supabase redirects to `/?error=auth#error=access_denied&error_code=otp_expired`
 * when the user clicks an expired password-reset link. Open the forgot-password
 * modal with an expiry message so they can request a fresh one.
 */
function AuthErrorQuerySync() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const handled = useRef(false)
  const { openAuthModal } = useAuth()
  const t = useT()

  useEffect(() => {
    if (handled.current) return
    if (searchParams.get('error') !== 'auth') return
    handled.current = true
    openAuthModal('/', t.resetPassword.errorLinkExpired, 'signin', 'forgot')
    const qs = new URLSearchParams(searchParams.toString())
    qs.delete('error')
    const q = qs.toString()
    router.replace(q ? `${pathname}?${q}` : pathname)
  }, [searchParams, pathname, router, openAuthModal, t])

  return null
}

/** Opens the auth modal when `?next=` is present (e.g. middleware redirect from /admin). */
function AuthNextQuerySync({ configured }: { configured: boolean }) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading, openAuthModal } = useAuth()
  const handled = useRef(false)

  useEffect(() => {
    if (!configured || loading || user || handled.current) return
    const next = searchParams.get('next')
    if (!next || !next.startsWith('/') || next.startsWith('//')) return
    handled.current = true
    openAuthModal(next)
    const qs = new URLSearchParams(searchParams.toString())
    qs.delete('next')
    const q = qs.toString()
    router.replace(q ? `${pathname}?${q}` : pathname)
  }, [configured, loading, user, searchParams, pathname, router, openAuthModal])

  return null
}

/** `portalHost`: the page is the admin portal on its own host. The portal has its own sign-in, so the app session never gates or runs there. */
export function AuthProvider({ children, portalHost = false }: { children: React.ReactNode; portalHost?: boolean }) {
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  useEffect(() => { pathnameRef.current = pathname }, [pathname])
  const [user, setUser] = useState<AuthContextValue['user']>(null)
  const [session, setSession] = useState<Session | null>(null)
  // Native biometric lock. `locked` gates the UI behind LockScreen while the
  // SDK keeps sole ownership of the (frozen) session. `lockedRef` lets the
  // auth-state listener ignore background events while locked; `bioLockChecked`
  // holds the initial gate decision until the async biometric-enabled read
  // resolves, so a restored session can't flash the app before we lock it.
  const [locked, setLocked] = useState(false)
  const lockedRef = useRef(false)
  const bioLockCheckedRef = useRef(!isNative())
  const setLockedBoth = useCallback((v: boolean) => {
    lockedRef.current = v
    setLocked(v)
  }, [])
  const [loading, setLoading] = useState(true)
  const dataReady = useFinanceStore((s) => s.dataReady)
  const [pendingNext, setPendingNext] = useState('/')
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMessage, setAuthModalMessage] = useState<string | null>(null)
  const [authModalInitialStep, setAuthModalInitialStep] = useState<'form' | 'forgot'>('form')
  // One-shot splash latch state — see the gate block below for semantics.
  // Declared here so the SIGNED_OUT handler and signOut() can reset it.
  // Seed from localStorage so a cold reopen of an already-signed-in account
  // skips the welcome splash entirely (straight to instant cached content).
  const [splashDoneFor, setSplashDoneFor] = useState<string | null>(() => readSplashDone())
  const [minElapsedFor, setMinElapsedFor] = useState<string | null>(null)
  const [dataPullTimedOut, setDataPullTimedOut] = useState(false)

  const configured = useMemo(() => isSupabaseConfigured(), [])

  // Tracks whether the auth modal is currently open so the onAuthStateChange
  // handler can distinguish "in-modal OTP recovery flow" from "magic link flow".
  const authModalOpenRef = useRef(false)
  useEffect(() => { authModalOpenRef.current = authModalOpen }, [authModalOpen])

  // Safety net: if getSession() never resolves (e.g. native token refresh hangs
  // on slow/no network), release the loading gate after 10 s so the user reaches
  // the landing screen instead of being stuck forever.
  useEffect(() => {
    if (!configured) return
    const id = globalThis.setTimeout(() => setLoading(false), 10_000)
    return () => globalThis.clearTimeout(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // mount-only — getSession resolves quickly on good connections

  const openAuthModal = useCallback(
    (
      next?: string,
      message?: string | null,
      _initialMode?: 'signin' | 'signup',
      initialStep?: 'form' | 'forgot',
    ) => {
      void _initialMode // legacy arg kept for call-site compatibility; morph form is email-first.
      if (next && next.startsWith('/') && !next.startsWith('//')) {
        setPendingNext(next)
      }
      setAuthModalMessage(message ?? null)
      setAuthModalInitialStep(initialStep ?? 'form')
      setAuthModalOpen(true)
    },
    [],
  )

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false)
    setAuthModalMessage(null)
  }, [])

  // New accounts get one welcome email. The server decides (atomic once-only claim); this only asks once per device.
  const welcomeUserId = user?.id ?? null
  useEffect(() => {
    if (!welcomeUserId) return
    const flag = `bdg-welcome-asked:${welcomeUserId}`
    const retryKey = `bdg-welcome-retry:${welcomeUserId}`
    const WELCOME_RETRY_MS = 60 * 60 * 1000
    const WELCOME_MAX_FAILURES = 5
    let failures = 0
    try {
      if (localStorage.getItem(flag)) return
      const [lastAt, count] = (localStorage.getItem(retryKey) ?? '').split(':').map(Number)
      failures = count || 0
      if (failures >= WELCOME_MAX_FAILURES) return
      if (lastAt && Date.now() - lastAt < WELCOME_RETRY_MS) return
    } catch {
      return
    }
    void import('@/lib/apiBase')
      .then(({ apiFetchAuth }) => apiFetchAuth('/api/auth/welcome', { method: 'POST' }))
      .then((res) => {
        if (res.ok) localStorage.setItem(flag, '1')
        else localStorage.setItem(retryKey, `${Date.now()}:${failures + 1}`)
      })
      .catch(() => undefined)
  }, [welcomeUserId])

  const t = useT()
  useEffect(() => { if (isNative()) void attachPushListeners() }, [])
  const sessionExpiredRef = useRef(t.auth.sessionExpired)
  // signOut is created above the DialogProvider it renders, so the confirm function is handed up through a ref.
  const confirmRef = useRef<((o: ConfirmOptions) => Promise<boolean>) | null>(null)
  const unsentCopyRef = useRef(t.auth)
  useEffect(() => { unsentCopyRef.current = t.auth }, [t.auth])
  useEffect(() => { sessionExpiredRef.current = t.auth.sessionExpired }, [t.auth.sessionExpired])
  const wasAuthedRef = useRef(false)
  /** Set by `signOut()` just before telling Supabase to end the session.
   *  The SIGNED_OUT handler consumes it to tell "user clicked sign out"
   *  apart from "session expired server-side" — we only want to pop the
   *  auth modal with an expiry message in the latter case. */
  const userInitiatedSignOutRef = useRef(false)

  useEffect(() => {
    if (!configured) {
      const id = globalThis.setTimeout(() => setLoading(false), 0)
      return () => globalThis.clearTimeout(id)
    }

    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, nextSession: Session | null) => {
      const incomingUser = nextSession?.user ?? null
      if (_event === 'PASSWORD_RECOVERY') {
        // The user must still choose a new password — do NOT close the modal or
        // mark them as authenticated yet. Two sub-cases:
        //   • In-modal OTP flow (modal is open): the verifyOtp callback will
        //     transition the modal to the reset-new-password step. Return early
        //     so setUser/setAuthModalOpen(false) don't interfere.
        //   • Magic-link from email (modal closed, not already on reset page):
        //     navigate to the dedicated reset page which handles its own session.
        if (!authModalOpenRef.current && !window.location.pathname.startsWith('/reset-password')) {
          window.location.replace(withTrailingSlash('/reset-password/confirm'))
        }
        return
      }
      if (_event === 'SIGNED_OUT') {
        // A real sign-out clears the lock gate: there's no session left to
        // unlock, so the landing form takes over.
        setLockedBoth(false)
        bioLockCheckedRef.current = true
        // Stop the finance sync BEFORE wiping the store, otherwise the
        // reset-to-defaults fires the subscribe listener and overwrites
        // the user's server-side settings/profile with defaults.
        try {
          suspendFinanceSync()
        } catch {
          /* no-op */
        }
        try {
          clearBudgetData()
        } catch (e) {
          console.error('[auth] clearBudgetData on SIGNED_OUT failed', e)
        }
        const intentional = consumeExpectedSignOut() || userInitiatedSignOutRef.current
        userInitiatedSignOutRef.current = false
        // Only flag "session expired" when we were authed AND this wasn't
        // the user clicking Sign Out themselves. Deliberate sign-outs drop
        // to the clean landing gate.
        if (
          !intentional &&
          wasAuthedRef.current &&
          !pathnameRef.current.startsWith('/reset-password')
        ) {
          wasAuthedRef.current = false
          setAuthModalMessage(sessionExpiredRef.current)
          setAuthModalOpen(true)
        } else {
          wasAuthedRef.current = false
        }
        // Re-arm the one-shot splash so the next sign-in gets a fresh gate.
        setSplashDoneFor(null)
        setMinElapsedFor(null)
        setDataPullTimedOut(false)
      } else if (_event === 'SIGNED_IN' && incomingUser) {
        wasAuthedRef.current = true
      }
      // While locked — or before the initial biometric-lock decision resolves on
      // native — keep the restored session owned by the SDK and hidden. Revealing
      // it here would flash the app behind the lock. `unlock()` sets state
      // explicitly once the user passes the biometric prompt. SIGNED_OUT above
      // already cleared the lock, so it flows through and drops to landing.
      if (lockedRef.current || !bioLockCheckedRef.current) return
      if (incomingUser) reconcileCacheOwner(incomingUser.id)
      setSession(nextSession)
      setUser(incomingUser)
      if (incomingUser) setAuthModalOpen(false)
    })

    void supabase.auth.getSession().then(async ({ data }: { data: { session: Session | null } }) => {
      const s = data.session
      // Native + a restored session + app-lock opted in → gate behind LockScreen.
      // The SDK keeps the session; we freeze auto-refresh so nothing rotates the
      // token while locked (sole owner → no refresh-token reuse). unlock() thaws.
      if (s?.user && isNative()) {
        try {
          if (await isAppLockEnabled()) {
            bioLockCheckedRef.current = true
            wasAuthedRef.current = true
            setLockedBoth(true)
            void supabase.auth.stopAutoRefresh()
            setLoading(false)
            return
          }
        } catch { /* fall through to a normal reveal */ }
      }
      bioLockCheckedRef.current = true
      if (s?.user) reconcileCacheOwner(s.user.id)
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) {
        setAuthModalOpen(false)
        wasAuthedRef.current = true
      }
      setLoading(false)
    })

    // Native WebViews pause the auto-refresh timer while backgrounded, so the
    // access token goes stale and API calls 401. Drive startAutoRefresh on
    // foreground (which refreshes immediately if needed) and stopAutoRefresh on
    // background. On web the SDK's own timer suffices, so this is native-only.
    let onVisibility: (() => void) | undefined
    let hiddenAt: number | null = null
    if (isNative()) {
      onVisibility = () => {
        // Locked: leave the token frozen so the SDK stays the sole owner until
        // the user unlocks. Thawing here would rotate it behind the lock screen.
        if (lockedRef.current) return
        if (document.visibilityState === 'visible') {
          const away = hiddenAt
          hiddenAt = null
          // A process that stayed alive in the background must ask again, like a cold start does.
          if (wasAuthedRef.current && !isNativeFlowActive() && shouldRelock(away, Date.now())) {
            void isAppLockEnabled().then((on) => {
              if (on && !lockedRef.current) {
                setLockedBoth(true)
                return
              }
              void supabase.auth.startAutoRefresh()
            })
            return
          }
          // startAutoRefresh alone — it already refreshes immediately if the
          // token is stale. A manual getSession() here races the SDK's refresh
          // (single-use refresh tokens) and churns auth events on every
          // foreground, e.g. right after the Android permission dialog.
          void supabase.auth.startAutoRefresh()
        } else {
          hiddenAt = Date.now()
          void supabase.auth.stopAutoRefresh()
        }
      }
      document.addEventListener('visibilitychange', onVisibility)
      if (document.visibilityState === 'visible') void supabase.auth.startAutoRefresh()
    }

    return () => {
      subscription.unsubscribe()
      if (onVisibility) document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [configured, setLockedBoth])

  const signOut = useCallback(async () => {
    if (!configured) return
    // D-2: send, then decide. The final flush runs while sync is still live; only edits the server acknowledged count
    // as sent. Anything unsent (offline, refused, or still in flight after a short wait) is the user's call, asked
    // BEFORE any teardown, so "Stay signed in" leaves the session, the store and the sync exactly as they were.
    const u = unsentCopyRef.current
    const wipe = await settleBeforeWipe(flushFinanceNow(), () =>
      confirmRef.current?.({ title: u.signOutUnsentTitle, body: u.signOutUnsentBody, confirmLabel: u.signOutAnyway, cancelLabel: u.signOutStay, destructive: true }) ?? Promise.resolve(false))
    if (!wipe) return
    // Mark as user-initiated so the SIGNED_OUT handler skips the "session expired" modal.
    userInitiatedSignOutRef.current = true
    // Suspend the subscribe listener synchronously so the upcoming store reset
    // doesn't trigger a flush that would overwrite server data with defaults.
    try { suspendFinanceSync() } catch { /* no-op */ }

    // Capture the token BEFORE clearing — the background push-unregister needs it.
    const accessToken = session?.access_token ?? null
    const userId = session?.user?.id ?? ''
    const supabase = createClient()
    // A full sign-out drops the lock gate; biometric stays enabled and re-arms
    // on the next sign-in (the session is destroyed here, so there's nothing to
    // unlock until then). Inlined (not setLockedBoth) so signOut's deps stay
    // [configured, session] — refs/setters need no dependency listing.
    lockedRef.current = false
    setLocked(false)

    // Immediately clear UI — landing gate appears now, no spinner. Callers must
    // NOT call clearBudgetData() before this: doing so flips dataReady=false
    // while mode is still 'authenticated', dropping every page to skeletons.
    setUser(null)
    setSession(null)
    // The next account on this device must not inherit this route.
    navigate('/', { replace: true })
    // Re-arm the one-shot splash for the next sign-in.
    setSplashDoneFor(null)
    setMinElapsedFor(null)
    setDataPullTimedOut(false)
    // NOTE: do NOT call router.refresh() here. On native, it triggers the
    // visibilitychange handler which calls getSession() before
    // supabase.auth.signOut() has cleared the localStorage session — the SDK
    // finds the still-valid token and fires SIGNED_IN, restoring the user.
    // The LandingGate renders automatically from setUser(null) above.

    // SECURITY: clear the session token FIRST, awaited, before the slower
    // SMS/push cleanup. If the user force-quits the app mid-teardown, the token
    // must already be gone from storage — otherwise the next launch's
    // getSession() restores it and the "signed-out" user is logged back in.
    // Flush pending writes first (token still valid). Local scope clears storage
    // with NO network round-trip, so it can't hang on a slow link.
    // Explicit sign-out only (session expiry never reaches here): free this device's biometric binding while the token is still valid.
    try { await unbindBiometricOnSignOut() } catch (e) { console.error('[auth] biometric unbind failed', e) }
    try { await supabase.auth.signOut({ scope: 'local' }) } catch (e) { console.error('[auth] signOut failed', e) }
    // Wipe localStorage + reset Zustand stores (also strips any sb-* auth keys).
    try { clearBudgetData() } catch (e) { console.error('[auth] clearBudgetData failed', e) }

    // Remaining best-effort cleanup — non-blocking, session is already gone.
    void (async () => {
      // Explicit sign-out disarms forwarding and drops the non-expiring ingest token + owner stamp, so a signed-out
      // device neither feeds the old account nor leaves a live credential behind. clearSmsCredentials (not
      // clearSmsNative) keeps the device capability and the owner-stamped queue: SmsStartupSync re-arms from the
      // account's remembered intent on the next SIGNED_IN, exactly like an account switch.
      try {
        const { clearSmsCredentials } = await import('@/lib/native/smsTracker')
        await clearSmsCredentials()
      } catch (e) { console.error('[auth] sms credential clear failed', e) }
      if (accessToken) {
        try { await unregisterPushToken(accessToken) } catch (e) { console.error('[auth] push unregister failed', e) }
        try { await (await import('@/lib/native/smsTracker')).revokeIngestToken(accessToken, userId) } catch (e) { console.error('[auth] sms token revoke failed', e) }
      }
    })()
  }, [configured, session])

  /**
   * Reveal the live session after a successful biometric prompt. The SDK still
   * owns the (frozen) session in its own storage, so we just thaw auto-refresh
   * — which refreshes the token once, in-process, single-use — and read it back.
   * No token is replayed, so refresh-token reuse detection can't fire. Returns
   * false if the SDK no longer holds a session (revoked server-side): the caller
   * then falls back to a full sign-out + email.
   */
  const unlock = useCallback(async (): Promise<boolean> => {
    if (!configured) return false
    const supabase = createClient()
    try {
      await supabase.auth.startAutoRefresh()
      const { data } = await supabase.auth.getSession()
      const s = data.session
      if (!s?.user) return false
      setLockedBoth(false)
      bioLockCheckedRef.current = true
      wasAuthedRef.current = true
      reconcileCacheOwner(s.user.id)
      setSession(s)
      setUser(s.user)
      setAuthModalOpen(false)
      return true
    } catch {
      return false
    }
  }, [configured, setLockedBoth])

  const noopSignOut = useCallback(async () => {}, [])

  // Dev-only auth bypass for local UI QA: renders the app (local store, no remote
  // sync) without a real session. Double-gated — `NODE_ENV !== 'production'` means
  // it is dead code in any production/Capacitor build, and it still needs the
  // explicit `NEXT_PUBLIC_DEV_AUTH_BYPASS=1` env flag to activate.
  const devBypass =
    process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === '1'

  const mode: AuthMode = devBypass
    ? 'authenticated'
    : !configured
      ? 'landing'
      : loading
        ? 'loading'
        : user
          ? 'authenticated'
          : 'landing'

  const value = useMemo<AuthContextValue>(
    () =>
      configured
        ? {
            user,
            session,
            loading,
            signOut,
            locked,
            unlock,
            pendingNext,
            setPendingNext,
            authModalMessage,
            authModalInitialStep,
            openAuthModal,
            closeAuthModal,
            mode,
          }
        : {
            user: devBypass ? devQaUser() : null,
            session: null,
            loading: false,
            signOut: noopSignOut,
            locked: false,
            unlock: async () => false,
            pendingNext: '/',
            setPendingNext,
            authModalMessage: null,
            authModalInitialStep: 'form' as const,
            openAuthModal,
            closeAuthModal,
            mode: 'landing',
          },
    [
      configured,
      devBypass,
      user,
      session,
      loading,
      signOut,
      locked,
      unlock,
      noopSignOut,
      pendingNext,
      authModalMessage,
      authModalInitialStep,
      openAuthModal,
      closeAuthModal,
      mode,
    ],
  )

  // Public routes (see authGateRoutes): without the bypass the gate swallows the
  // route and renders LandingGate on top of it.
  const isBypassRoute = portalHost || isAuthGateBypassRoute(pathname)

  const skipAuthModal = pathname.startsWith('/reset-password')
  const showAuthModal = configured && !loading && authModalOpen && !user && !skipAuthModal && !portalHost

  // For users who signed in without ticking "Remember me": sign them out on
  // tab close so they hit the landing gate again next session.
  useEphemeralSessionGuard(mode === 'authenticated')

  const showLandingGate = mode === 'landing' && !isBypassRoute
  const showLoadingSplash = mode === 'loading' && !isBypassRoute

  // One-shot splash latch: the welcome splash shows exactly ONCE per sign-in.
  // It holds until the initial server pull lands (dataReady) AND a 1.5 s
  // minimum has elapsed, then latches off for this user. Gating on dataReady
  // alone was level-triggered: any later dataReady=false blip (token-refresh
  // churn after the Android permission dialog, background re-pull, store
  // reset) yanked the app back to the splash after the homepage had rendered.
  // Post-latch dataReady=false periods render the per-page SkeletonLists.
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Safety valve: if the initial server pull never completes (slow/failed native
  // API call), release the splash after a hard ceiling so the user is never
  // trapped on an eternal dark screen. The pull continues in the background.
  // First pull only — reset alongside the latch on sign-out.
  const dataPullTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const gateUserId = user?.id ?? null
  const splashDone = gateUserId != null && splashDoneFor === gateUserId
  // True from the very first authenticated frame until the latch flips — the
  // homepage can never paint mid-splash (the latch only flips in a timeout).
  const showWelcomeScreen = mode === 'authenticated' && !isBypassRoute && !splashDone && !devBypass

  // Email 2-step: nothing of the app (welcome, shell, sync, native bootstrap) mounts until this session is cleared by the
  // boot check, and while the gate is open the code screen takes the whole screen. There is no way past it but the code.
  const sessionId = sessionIdOf(session?.access_token)
  const gateOpen = useSecondFactorGate((s) => s.open)
  const gateChecked = useSecondFactorGate((s) => s.checked)
  const secondFactorApplies = configured && !loading && user != null && !portalHost && !devBypass && sessionId != null
  const secondFactorHold = secondFactorApplies && (gateOpen || gateChecked !== sessionId)
  useEffect(() => {
    if (!secondFactorApplies || sessionId == null || gateChecked === sessionId) return
    void runSecondFactorBootCheck(sessionId)
  }, [secondFactorApplies, sessionId, gateChecked])
  // Signing out ("Use a different email") leaves the gate closed for whoever signs in next; their own check decides.
  useEffect(() => {
    if (user == null) useSecondFactorGate.setState({ open: false })
  }, [user])

  // Minimum 1.5 s display so the welcome screen doesn't flash on fast connections.
  // setState lives inside the timeout callback (react-compiler rule).
  useEffect(() => {
    if (!showWelcomeScreen || gateUserId == null) return
    if (minTimerRef.current) clearTimeout(minTimerRef.current)
    minTimerRef.current = setTimeout(() => {
      minTimerRef.current = null
      setMinElapsedFor(gateUserId)
    }, 1500)
    return () => {
      if (minTimerRef.current) { clearTimeout(minTimerRef.current); minTimerRef.current = null }
    }
  }, [showWelcomeScreen, gateUserId])

  // Latch once the initial pull landed (or hit the 8 s ceiling) and the minimum
  // display elapsed. Deferred a tick so the splash frame is never skipped.
  useEffect(() => {
    if (!showWelcomeScreen || gateUserId == null) return
    if (!(dataReady || dataPullTimedOut)) return
    if (minElapsedFor !== gateUserId) return
    const id = setTimeout(() => { setSplashDoneFor(gateUserId); writeSplashDone(gateUserId) }, 0)
    return () => clearTimeout(id)
  }, [showWelcomeScreen, gateUserId, dataReady, dataPullTimedOut, minElapsedFor])

  // 8 s hard ceiling — arms only while the pre-latch splash is waiting on data,
  // so it can never fire (or re-splash) after the latch is set.
  useEffect(() => {
    if (!showWelcomeScreen || dataReady) {
      if (dataPullTimerRef.current) { clearTimeout(dataPullTimerRef.current); dataPullTimerRef.current = null }
      return
    }
    if (dataPullTimerRef.current) return
    dataPullTimerRef.current = setTimeout(() => {
      dataPullTimerRef.current = null
      setDataPullTimedOut(true)
    }, 8000)
  }, [showWelcomeScreen, dataReady])
  useEffect(() => () => {
    if (dataPullTimerRef.current) clearTimeout(dataPullTimerRef.current)
  }, [])

  return (
    <AuthContext.Provider value={value}>
      <DialogProvider>
        <ConfirmBridge intoRef={confirmRef} />
        <Suspense fallback={null}>
          <AuthNextQuerySync configured={configured} />
        </Suspense>
        <PasswordUpdatedCookieSync />
        <Suspense fallback={null}>
          <RequestResetQuerySync />
        </Suspense>
        <Suspense fallback={null}>
          <AuthErrorQuerySync />
        </Suspense>
        {showLoadingSplash ? (
          <AuthLoadingSplash />
        ) : locked ? (
          <LockScreen />
        ) : secondFactorHold ? (
          gateOpen ? <SecondFactorGate /> : <AuthLoadingSplash />
        ) : showWelcomeScreen ? (
          <WelcomeScreen />
        ) : showLandingGate ? (
          <Suspense fallback={null}>
            <LandingGate />
          </Suspense>
        ) : (
          children
        )}
        {devBypass ? <DevAuthBypassSeed /> : null}
        {configured && !loading && user && !portalHost && !secondFactorHold ? (
          <>
            <SupabaseFinanceSync userId={user.id} />
            <AnalyticsHeartbeat userId={user.id} />
            <DeviceTimeZoneSync />
            <NativeBootstrap session={session} />
          </>
        ) : null}
        {showAuthModal ? (
          <Suspense fallback={null}>
            <AuthModal />
          </Suspense>
        ) : null}
      </DialogProvider>
    </AuthContext.Provider>
  )
}

export { useAuth, useOptionalAuth } from '@/components/auth/auth-context'

function ConfirmBridge({ intoRef }: { intoRef: React.MutableRefObject<((o: ConfirmOptions) => Promise<boolean>) | null> }) {
  const confirm = useConfirm()
  useEffect(() => {
    intoRef.current = confirm
    return () => { intoRef.current = null }
  }, [confirm, intoRef])
  return null
}
