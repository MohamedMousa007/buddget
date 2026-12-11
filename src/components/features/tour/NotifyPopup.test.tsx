import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const write = vi.hoisted(() => vi.fn())

// No DOM here: effects run during the server render so the mount behaviour can be seen.
vi.mock('react', async (actual) => ({ ...(await actual<typeof import('react')>()), useEffect: (fn: () => void) => { fn() } }))
vi.mock('@/components/features/onboarding/useOnboarding', () => ({ writeOnboardingRecord: write }))
vi.mock('@/lib/i18n/tourCopy', () => ({ useTourCopy: () => ({ notify: { title: '', body: '', topics: [], allow: '', notNow: '' } }) }))
vi.mock('@/lib/store/useFinanceStore', () => ({ useFinanceStore: () => 'en' }))
vi.mock('./BrandedPopup', () => ({ BrandedPopup: () => null }))

import { NotifyPopup } from './NotifyPopup'

describe('NotifyPopup', () => {
  it('is remembered as soon as it shows, so closing the app on it does not bring it back', () => {
    renderToStaticMarkup(createElement(NotifyPopup, { onDone: () => {} }))
    expect(write).toHaveBeenCalledWith({ push: 'later', pushLaterAt: expect.any(String) })
  })
})
