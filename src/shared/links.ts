/**
 * The buttons a client can add to its pages: calling, messaging and web addresses.
 * Used by the app and the server. Only these kinds of address can ever be linked to.
 */
import { line, oneOf } from './text'

export const LINK_KINDS = [
  'call',
  'whatsapp',
  'email',
  'menu',
  'website',
  'social',
  'directions',
] as const
export type LinkKind = (typeof LINK_KINDS)[number]

/** The kinds that can stand behind the contact card. */
export const CONTACT_KINDS = ['call', 'whatsapp', 'email', 'website'] as const

export const MAX_LINKS = 6
export const MAX_LINK_LABEL_LENGTH = 16
export const MAX_LINK_VALUE_LENGTH = 500

export interface PageLink {
  kind: LinkKind
  /** A phone number, an email address or a web address. */
  value: string
  /** The button's words, instead of the usual ones. */
  label?: string
}

interface LinkType {
  /** What the editor calls it. */
  name: string
  /** The button's usual words. */
  label: string
  input: 'tel' | 'email' | 'url'
  example: string
  /** Said when the value cannot be used. */
  problem: string
}

const PHONE = { input: 'tel', example: '+44 20 7946 0000' } as const
const WEB = { input: 'url', problem: 'Enter a web address that starts with https://' } as const

export const LINK_TYPES: Record<LinkKind, LinkType> = {
  call: { ...PHONE, name: 'Call', label: 'Call', problem: 'Enter a phone number' },
  whatsapp: {
    ...PHONE,
    name: 'WhatsApp',
    label: 'WhatsApp',
    problem: 'Enter the WhatsApp number with its country code',
  },
  email: {
    name: 'Email',
    label: 'Email',
    input: 'email',
    example: 'hello@example.com',
    problem: 'Enter an email address',
  },
  menu: { ...WEB, name: 'Menu', label: 'Menu', example: 'https://example.com/menu' },
  website: { ...WEB, name: 'Website', label: 'Website', example: 'https://example.com' },
  social: {
    ...WEB,
    name: 'Social media',
    label: 'Follow us',
    example: 'https://instagram.com/yourname',
  },
  directions: { ...WEB, name: 'Directions', label: 'Directions', example: 'A map link' },
}

/** The value as it is stored, or null if it cannot be used for this kind of link. */
function tidyValue(kind: LinkKind, text: string): string | null {
  const value = text.trim()
  if (!value || value.length > MAX_LINK_VALUE_LENGTH) return null

  if (LINK_TYPES[kind].input === 'tel') {
    const number = value.replace(/[\s().-]/g, '')
    if (kind === 'call') return /^\+?\d{3,15}$/.test(number) ? number : null
    // WhatsApp wants the country code first, with no plus or leading zeros.
    const full = number.replace(/^(\+|00)/, '')
    return /^[1-9]\d{6,14}$/.test(full) ? full : null
  }
  if (kind === 'email') {
    // Plain addresses only: nothing that could add a subject, a body or more people.
    return /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value) ? value : null
  }

  if (/\s/.test(value)) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value)
  if (hasScheme && !/^https:\/\//i.test(value)) return null
  try {
    const url = new URL(hasScheme ? value : `https://${value}`)
    // "user@host" addresses are a common way to disguise where a link goes.
    if (url.username || url.password || !url.hostname.includes('.')) return null
    return url.href.length <= MAX_LINK_VALUE_LENGTH ? url.href : null
  } catch {
    return null
  }
}

/** A usable link from the database, the network or the editor. */
export function readLink(
  value: unknown,
  kinds: readonly LinkKind[] = LINK_KINDS,
): PageLink | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const given = value as Record<string, unknown>
  const kind = oneOf(kinds, given.kind)
  if (!kind || typeof given.value !== 'string') return undefined
  const tidy = tidyValue(kind, given.value)
  if (!tidy) return undefined
  const label = line(given.label, MAX_LINK_LABEL_LENGTH)
  return label ? { kind, value: tidy, label } : { kind, value: tidy }
}

/** Where a stored link leads. */
export function linkHref({ kind, value }: PageLink): string {
  if (kind === 'call') return `tel:${value}`
  if (kind === 'whatsapp') return `https://wa.me/${value}`
  if (kind === 'email') return `mailto:${value}`
  return value
}
