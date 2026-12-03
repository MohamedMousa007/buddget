import { registerPushNotifications } from '@/lib/native/pushNotifications'
import { createClient } from '@/lib/supabase/client'
import type { OnboardingRecord } from '@/lib/store/types'

/** Asks the OS for notifications for the signed-in account. False with no session, on the web, or on a denial. */
export async function requestPush(locale: string, notify?: boolean): Promise<boolean> {
  const { data } = await createClient().auth.getSession()
  const session = data.session
  if (!session) return false
  return registerPushNotifications({ accessToken: session.access_token, userId: session.user.id, locale, notify })
}

/** What the onboarding record keeps for an answer: "later" is asked again only after a month (`pushPolicy`). */
export function pushAnswer(granted: boolean): Pick<OnboardingRecord, 'push' | 'pushLaterAt'> {
  return granted ? { push: 'allowed' } : { push: 'later', pushLaterAt: new Date().toISOString() }
}
