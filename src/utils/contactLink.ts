import { CONTACT_EMAIL, CONTACT_SUBJECT } from '../config/constants'

/** Opens the visitor's email app with a message to us already started. */
export function contactLink(email: string = CONTACT_EMAIL): string {
  return `mailto:${email}?subject=${encodeURIComponent(CONTACT_SUBJECT)}`
}
