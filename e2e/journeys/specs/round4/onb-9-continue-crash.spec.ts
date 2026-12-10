// Wave 1 re-run (2026-12-10, dev 6035316): About -> Continue shows "buddget hit a problem".
// `useEffect(() => window.scrollTo(0, 0), [key])` (OnboardingJourney.tsx:38, also TourStart.tsx:52) returns what
// scrollTo returns; in Chromium 158 that is a Promise, React calls it as the effect cleanup: "TypeError: i is not a function".
// test.fail while the bug is open; remove the marker once the effects use a block body.
import { expect, test } from '../../lib/fixtures'
import { cont, fillAbout, startJourney } from './onb-helpers'

test.use({ onboarding: true })

test('ONB-9 About -> Continue reaches the next step without the crash screen', async ({ page, user }) => {
  test.fail(true, 'open: scrollTo effect returns a Promise as cleanup (wave 1 re-run P1)')
  const errs: string[] = []
  page.on('pageerror', (e) => errs.push(e.message))
  await startJourney(page, user.id)
  await fillAbout(page, { name: 'Qa' })
  await cont(page).click()
  await page.waitForTimeout(5000)
  test.info().annotations.push({ type: 'evidence', description: `page errors: ${errs.join(' | ').slice(0, 400) || 'none'}` })
  await expect(page.getByText('buddget hit a problem')).toHaveCount(0)
  expect(errs.filter((m) => /is not a function/.test(m))).toHaveLength(0)
})
