import { MAX_SITE_ADDRESS_LENGTH } from '../config/constants'

export type SiteAddress = { url: string; error?: never } | { url?: never; error: string }

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]']
const INVALID = 'That does not look like a web address. Try something like wikipedia.org'

/**
 * Turns what a person typed into the address of a website that may be shown in the
 * experience. Only secure web addresses are accepted (plain http on this device).
 *
 * @param appOrigin the app's own origin, which must not be shown inside itself.
 */
export function parseSiteAddress(input: string, appOrigin: string): SiteAddress {
  const text = input.trim()
  if (text === '') return { error: 'Enter a website address' }
  if (text.length > MAX_SITE_ADDRESS_LENGTH) return { error: 'That address is too long' }
  if (/\s/.test(text)) return { error: INVALID }

  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return { error: INVALID }
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { error: INVALID }
  // "user@host" addresses are a common way to disguise where a link goes.
  if (url.username || url.password) return { error: INVALID }
  const local = LOOPBACK_HOSTS.includes(url.hostname)
  if (!local && !url.hostname.includes('.')) return { error: INVALID }
  if (url.protocol === 'http:' && !local) url.protocol = 'https:'
  if (url.origin === appOrigin) return { error: 'That is this app. Enter another website.' }
  return { url: url.href }
}
