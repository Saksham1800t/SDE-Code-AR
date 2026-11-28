import { SITE_TEST_GREET_MS, SITE_TEST_TIMEOUT_MS } from '../config/constants'

/**
 * Opens a website out of sight and waits for its hand control script to answer, as it
 * would in the app. False if nothing answers: the script is missing, the website
 * refuses to be shown, or it is too slow.
 */
export function testHandControls(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.style.cssText =
      'position:fixed;left:-10px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0'
    frame.src = url

    const finish = (answered: boolean) => {
      window.clearInterval(greet)
      window.clearTimeout(limit)
      window.removeEventListener('message', receive)
      frame.remove()
      resolve(answered)
    }
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return
      if (event.data?.source === 'ar-web-site' && event.data.type === 'ready') finish(true)
    }
    window.addEventListener('message', receive)
    const greet = window.setInterval(() => {
      frame.contentWindow?.postMessage({ source: 'ar-web', type: 'hello' }, '*')
    }, SITE_TEST_GREET_MS)
    const limit = window.setTimeout(() => finish(false), SITE_TEST_TIMEOUT_MS)
    document.body.append(frame)
  })
}
