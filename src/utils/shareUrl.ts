import { QUERY_FLAG_DEBUG } from '../config/constants'

export interface ShareUrl {
  url: string
  /** Why a phone might not be able to use this address, if there is a reason. */
  warning: string | null
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/**
 * The address a phone should open for `path` on the server at `base`, or null if
 * `base` is not a web address.
 */
export function buildShareUrl(base: string, path: string, debug: boolean): ShareUrl | null {
  const text = base.trim()
  let url: URL
  try {
    url = new URL(path, /^[a-z]+:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  if (text === '' || (url.protocol !== 'https:' && url.protocol !== 'http:')) return null
  if (debug) url.searchParams.set(QUERY_FLAG_DEBUG, '1')

  let warning: string | null = null
  if (LOCAL_HOSTS.includes(url.hostname)) {
    warning =
      '"localhost" only works on a phone with USB port forwarding. Otherwise enter a public or network address.'
  } else if (url.protocol === 'http:') {
    warning = 'The camera needs a secure address. Use https://.'
  }
  return { url: url.href, warning }
}
