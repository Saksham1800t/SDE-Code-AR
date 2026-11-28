export type SupportIssue = 'not-android' | 'not-chrome' | 'insecure-context' | 'no-camera-api'

export interface BrowserEnvironment {
  userAgent: string
  /** `navigator.userAgentData` — Chromium only, and only in secure contexts. */
  userAgentData?: {
    platform: string
    brands: ReadonlyArray<{ brand: string }>
  }
  isSecureContext: boolean
  hasGetUserMedia: boolean
}

/** Chromium-based and in-app browsers that also put "Chrome/x" in their user agent. */
const NON_CHROME_UA =
  /EdgA|EdgiOS|OPR\/|SamsungBrowser|UCBrowser|YaBrowser|MiuiBrowser|HuaweiBrowser|Silk\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|; wv\)/

function detectPlatform(env: BrowserEnvironment): { isAndroid: boolean; isChrome: boolean } {
  const uaData = env.userAgentData
  if (uaData && uaData.brands.length > 0) {
    return {
      isAndroid: uaData.platform === 'Android',
      isChrome: uaData.brands.some(({ brand }) => brand === 'Google Chrome'),
    }
  }
  return {
    isAndroid: /Android/i.test(env.userAgent),
    isChrome: /Chrome\/\d+/.test(env.userAgent) && !NON_CHROME_UA.test(env.userAgent),
  }
}

/** A phone or tablet, as opposed to a computer that could show a code to scan. */
export function isHandheld(userAgent: string): boolean {
  return /iPhone|iPad|iPod|Mobile/i.test(userAgent)
}

/** Returns the first reason this environment cannot run the experience, or null. */
export function findSupportIssue(
  env: BrowserEnvironment,
  bypassDeviceCheck: boolean,
): SupportIssue | null {
  if (!bypassDeviceCheck) {
    const { isAndroid, isChrome } = detectPlatform(env)
    if (!isAndroid) return 'not-android'
    if (!isChrome) return 'not-chrome'
  }
  // Checked before getUserMedia: browsers hide `mediaDevices` on insecure origins.
  if (!env.isSecureContext) return 'insecure-context'
  if (!env.hasGetUserMedia) return 'no-camera-api'
  return null
}

export function readBrowserEnvironment(): BrowserEnvironment {
  const nav = navigator as Navigator & Pick<BrowserEnvironment, 'userAgentData'>
  return {
    userAgent: nav.userAgent,
    userAgentData: nav.userAgentData,
    isSecureContext: window.isSecureContext,
    hasGetUserMedia: typeof nav.mediaDevices?.getUserMedia === 'function',
  }
}
