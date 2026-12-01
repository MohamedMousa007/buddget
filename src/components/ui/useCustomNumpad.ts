'use client'

import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { useIsNativeClient } from '@/lib/native/useIsNativeClient'

/** Feature flag for the in-app NumberPad on native. No row, loading or a failed load all read as off. */
export const CUSTOM_NUMPAD_FLAG = 'custom_numpad'

/**
 * Whether money fields open the in-app NumberPad: native and the flag on. Otherwise they are a real input, so the
 * phone's own keyboard shows (owner decision 2026-11-30: the pad covered Continue and appended to prefills on iOS).
 */
export function useCustomNumpad(): boolean {
  const native = useIsNativeClient()
  const flag = useFeatureFlag(CUSTOM_NUMPAD_FLAG, native)
  return native && flag === true
}
