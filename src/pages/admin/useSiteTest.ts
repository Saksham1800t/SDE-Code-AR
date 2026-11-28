import { useRef, useState } from 'react'
import { readWebsite, type FrameCheck } from '../../shared/admin'
import { checkWebsite } from '../../utils/adminApi'
import { testHandControls } from '../../utils/testHandControls'

export type SiteTest =
  | { phase: 'running' }
  /** The test itself could not be made. */
  | { phase: 'failed'; message: string }
  /** `hands` is null when it was pointless to ask. */
  | { phase: 'done'; frame: FrameCheck; hands: boolean | null }

/** Whether a finished test found nothing that stops the website working. */
export const testPassed = (test: SiteTest) =>
  test.phase === 'done' && test.frame.frame !== 'refused' && test.hands === true

/** Tests whether a website can be shown in the app and controlled by hand. */
export function useSiteTest() {
  const [test, setTest] = useState<SiteTest | null>(null)
  // Only the latest test may report: the address may have been changed since.
  const latest = useRef(0)

  const clear = () => {
    latest.current += 1
    setTest(null)
  }

  const run = async (siteUrl: string) => {
    const mine = (latest.current += 1)
    const report = (next: SiteTest) => {
      if (mine === latest.current) setTest(next)
    }
    // Completes an address such as "acme.com" before it is used.
    const site = readWebsite(siteUrl, window.location.origin)
    if ('error' in site) {
      report({ phase: 'failed', message: site.error })
      return
    }
    report({ phase: 'running' })
    const checked = await checkWebsite(site.url)
    if (!checked.ok) {
      const message =
        checked.error === 'signed-out'
          ? 'Your sign-in has ended. Reload the page to sign in again.'
          : (checked.problems?.siteUrl ?? 'The website could not be tested. Try again.')
      report({ phase: 'failed', message })
      return
    }
    const frame = checked.value
    const hands = frame.frame === 'refused' ? null : await testHandControls(site.url)
    report({ phase: 'done', frame, hands })
  }

  return { test, run, clear }
}
