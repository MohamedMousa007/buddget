'use client'

import { useEffect } from 'react'
import { holdDarkStatusBar } from '@/lib/native/statusBar'

/** For screens that render on the fixed dark canvas regardless of app theme: keeps the native status bar light-content while mounted. */
export function useForcedDarkStatusBar(): void {
  useEffect(() => holdDarkStatusBar(), [])
}
