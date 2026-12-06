import { experiencePath } from '../utils/routes'

/** Whether a code's text is the link of this experience, wherever the app is hosted. */
export function isCodeFor(id: string, text: string): boolean {
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return false
  }
  const web = url.protocol === 'https:' || url.protocol === 'http:'
  return web && url.pathname.replace(/\/+$/, '') === experiencePath(id)
}
