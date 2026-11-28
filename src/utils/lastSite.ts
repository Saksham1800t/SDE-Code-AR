import { LAST_SITE_STORAGE_KEY } from '../config/constants'

// A convenience only: storage can be unavailable (private windows, blocked data).

export function readLastSite(): string {
  try {
    return window.localStorage.getItem(LAST_SITE_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function rememberSite(url: string): void {
  try {
    window.localStorage.setItem(LAST_SITE_STORAGE_KEY, url)
  } catch {
    // The field just starts empty next time.
  }
}
