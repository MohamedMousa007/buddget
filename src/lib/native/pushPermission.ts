import { isNative } from '@/lib/native/isNative'
import type { OsPushPermission } from '@/lib/onboarding/pushPolicy'

/**
 * The OS notification permission, read without asking. Anything unreadable counts as denied so nothing prompts by accident.
 * Android reports `prompt-with-rationale` after the member tapped "Don't allow" once: that is a decline, not "never asked".
 */
export async function checkPushPermission(): Promise<OsPushPermission> {
  if (!isNative()) return 'denied'
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')
    const { receive } = await PushNotifications.checkPermissions()
    return receive === 'granted' ? 'granted' : receive === 'prompt' ? 'prompt' : 'denied'
  } catch {
    return 'denied'
  }
}
