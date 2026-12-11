import type { AppSettings } from '@/lib/store/types'
import type { Snapshot } from './snapshot'

/** The `user_settings` column defaults, in the shape the mapper returns: what the sign-up trigger leaves when the user has changed nothing. */
const UNTOUCHED_SETTINGS: Partial<AppSettings> = {
  theme: 'light', language: 'en', enableAI: true, aiProvider: 'gemini', monthStartDay: 1, budgetEntryMode: 'amount', showSecondaryCurrency: false,
  showCentsInDashboard: true, showAllCurrenciesInForms: true, noIncomeDeclared: false, dashboardLayout: 'standard', smsTrackingEnabled: false,
  subDueReminders: true, subPriceAlerts: true, goalProgressAlerts: true, goalAlerts: true, tutorialCurrentStep: null,
}

/** True when the server's settings row is still exactly what sign-up created, so nothing on it is a choice the user made. */
function isUntouchedServerSettings(s: AppSettings): boolean {
  return Object.entries(UNTOUCHED_SETTINGS).every(([k, v]) => (s as unknown as Record<string, unknown>)[k] === v)
    && s.tutorialsCompleted.length === 0 && !s.privacy && !s.promptState && (s.wealthGoldStrip ?? 'collapsed') === 'collapsed'
}

/**
 * The language picked on the sign-in screen, before the account's first pull. A brand-new account's server row is the
 * untouched default ('en'), so it must not overwrite the pick; any server row the user has touched, or that holds another
 * language, wins as before. Only a first pull on a store with no account yet qualifies, never a returning device.
 * Returns the language to keep, or null.
 */
export function preAuthLanguageToKeep(local: Pick<Snapshot, 'profile' | 'settings'>, serverSettings: AppSettings | null, delivered?: Snapshot | null): AppSettings['language'] | null {
  if (delivered || !serverSettings || local.profile.id !== 'local') return null
  if (local.settings.language === serverSettings.language || !isUntouchedServerSettings(serverSettings)) return null
  return local.settings.language
}
