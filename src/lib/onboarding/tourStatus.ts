import type { UserProfile, TourRecord, TourStopId, TourStopStatus } from '@/lib/store/types'

export const withStatus = (t: TourRecord, stop: TourStopId, status: TourStopStatus | undefined): TourRecord => {
  const next = { ...t.status, [stop]: status }
  if (status === undefined) delete next[stop]
  return { ...t, status: next }
}

/** The profile with one tour stop's status set; the same profile when there is no tour, so nothing is created for it. */
export function profileWithTourStatus(profile: UserProfile, stop: TourStopId, status: TourStopStatus | undefined): UserProfile {
  const onboarding = profile.financialProfile?.onboarding
  if (!onboarding?.tour) return profile
  return { ...profile, financialProfile: { ...profile.financialProfile, onboarding: { ...onboarding, tour: withStatus(onboarding.tour, stop, status) } } }
}
