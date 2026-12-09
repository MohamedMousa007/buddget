'use client'

import { useEffect, useState } from 'react'
import { useOptionalAuth } from '@/components/auth/auth-context'
import { apiFetchAuth } from '@/lib/apiBase'
import { getPlatform } from '@/lib/native/isNative'

type Flags = Record<string, boolean>

let cached: { uid: string; flags: Flags } | null = null
let inflight: { uid: string; promise: Promise<Flags> } | null = null

/**
 * This account's flags. Only a successful answer is kept, and only for the account it was asked for, so a failed or
 * signed-out load can never stand in for the signed-in user's flags. A failure reads as all off and is asked again (see `settleFlags`).
 */
export function loadFlags(uid: string): Promise<Flags> {
  if (cached?.uid === uid) return Promise.resolve(cached.flags)
  if (inflight?.uid === uid) return inflight.promise
  const entry: { uid: string; promise: Promise<Flags> } = { uid, promise: Promise.resolve({}) }
  entry.promise = apiFetchAuth(`/api/flags?platform=${getPlatform()}`)
    .then((res) => (res.ok ? (res.json() as Promise<{ flags: Flags }>).then((b) => b.flags) : null))
    .catch(() => null)
    .then((flags) => {
      if (inflight === entry) {
        inflight = null
        if (flags) cached = { uid, flags }
      }
      return flags ?? {}
    })
  inflight = entry
  return entry.promise
}

/** The kept answer for this account, or null when there is none yet. */
export function cachedFlag(key: string, uid: string): boolean | null {
  return cached?.uid === uid ? (cached.flags[key] ?? false) : null
}

/** Waits before asking again after a failed or refused load. */
const RETRY_MS = [1000, 3000, 8000]

/**
 * This account's flags, asking again after a failure, so one failed or refused load right after sign-in does not settle
 * the flags as off until the next launch. Resolves `null` when every try failed, so the caller can read it as off.
 */
export async function settleFlags(uid: string, wanted: () => boolean = () => true, delays: readonly number[] = RETRY_MS): Promise<Flags | null> {
  let flags = await loadFlags(uid)
  for (const ms of delays) {
    if (cached?.uid === uid || !wanted()) break
    await new Promise((r) => setTimeout(r, ms))
    if (!wanted()) break
    flags = await loadFlags(uid)
  }
  return cached?.uid === uid ? flags : null
}

/** Forget what was loaded, for a different account or after sign-out. */
export function resetFeatureFlags(): void {
  cached = null
  inflight = null
}

/** The flag for the signed-in user: null while signed out or loading (retries included), then true or false. A load that keeps failing reads as off. */
export function useFeatureFlag(key: string, enabled = true): boolean | null {
  const uid = useOptionalAuth()?.user?.id ?? null
  const [loaded, setLoaded] = useState<{ uid: string; value: boolean } | null>(null)
  useEffect(() => {
    if (!enabled || !uid) return
    let live = true
    void settleFlags(uid, () => live).then((f) => live && setLoaded({ uid, value: f?.[key] ?? false }))
    return () => {
      live = false
    }
  }, [key, enabled, uid])
  if (!enabled || !uid) return null
  return loaded?.uid === uid ? loaded.value : cachedFlag(key, uid)
}
