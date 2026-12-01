/**
 * How a client's pages look, as far as it has been changed from the usual look. Used by
 * the app and the server, so it must not depend on anything that exists on only one side.
 * Only these fields are ever kept: no markup, styles or scripts can be stored.
 */
import {
  CONTACT_KINDS,
  LINK_KINDS,
  LINK_TYPES,
  MAX_LINKS,
  readLink,
  type PageLink,
} from './links'
import { EFFECT_COLOURS, EXTRA_GESTURES, type ExtraGesture } from './gestures'
import { line, oneOf } from './text'

export const THEMES = ['dark', 'light'] as const
export const BACKGROUNDS = ['glow', 'solid', 'picture'] as const
/** Fonts that are already on the visitor's device. */
export const FONTS = ['modern', 'classic', 'technical'] as const
export const LAYOUTS = ['centred', 'left', 'banner'] as const

export type Theme = (typeof THEMES)[number]
export type Background = (typeof BACKGROUNDS)[number]
export type Font = (typeof FONTS)[number]
export type Layout = (typeof LAYOUTS)[number]

/** What the AR view can be set to, beyond the usual: our badge, a medium window, a glass hand. */
export const AR_BADGES = ['client'] as const
export const WINDOW_SIZES = ['small', 'large'] as const
export const HAND_CHOICES = ['cutout', 'off'] as const

/** The gestures shown on the start screen. */
export const GESTURE_IDS = ['point', 'pinch', 'scroll'] as const
export type GestureId = (typeof GESTURE_IDS)[number]

export const MAX_DISPLAY_NAME_LENGTH = 60
export const MAX_TAGLINE_LENGTH = 80
export const MAX_WELCOME_LENGTH = 160
export const MAX_BUTTON_LENGTH = 30
export const MAX_CAPTION_LENGTH = 24
export const MAX_CONTACT_TEXT_LENGTH = 80
export const MAX_CONTACT_BUTTON_LENGTH = 24
export const MAX_HEADING_LENGTH = 60
export const MAX_INSTRUCTION_LENGTH = 160
export const MAX_VISIT_LENGTH = 24
export const MAX_SHARE_TITLE_LENGTH = 60

/** Anything not given keeps the usual look. */
export interface Design {
  displayName?: string
  /** Shown under the name instead of the website's address. */
  tagline?: string
  hideTagline?: boolean
  /** Buttons and highlights, as `#rrggbb`. */
  accent?: string
  theme?: Theme
  background?: Background
  font?: Font
  layout?: Layout
  /** A few words for visitors, under the name. */
  welcome?: string
  /** The words on the button that starts AR. */
  buttonText?: string
  /** Extra buttons under it. */
  links?: PageLink[]
  hideGestures?: boolean
  /** The words under the gesture pictures. */
  captions?: Partial<Record<GestureId, string>>
  hideContact?: boolean
  contactText?: string
  contactButton?: string
  /** Who the contact card reaches, if not us. */
  contactTo?: PageLink
  /** Hides "Powered by SDE View" on the client's pages. */
  hideBadge?: boolean
  /** The computer screen's heading and instruction. */
  computerHeading?: string
  computerText?: string
  /** The computer screen's button to the website. */
  hideVisit?: boolean
  visitText?: string
  /** The QR code's colour, black if not said: the accent colour, or one of its own. */
  qrColour?: string
  /** Puts the logo in the middle of the QR code. */
  qrLogo?: boolean
  /** Hides the address written under the QR code. */
  hideLink?: boolean
  /** The badge in the AR view: the client's logo and name instead of ours. */
  arBadge?: (typeof AR_BADGES)[number]
  /** The website window's size when it first appears; medium if not said. */
  windowSize?: (typeof WINDOW_SIZES)[number]
  /** What shows the hand over the website; a glass model if not said. */
  handDisplay?: (typeof HAND_CHOICES)[number]
  /** The hand pointer's colour: the accent colour, or one of its own. */
  cursorColour?: string
  /** The words of the page a paused link shows. */
  pausedTitle?: string
  pausedText?: string
  /** The words for phones without AR, such as an iPhone. */
  otherPhoneTitle?: string
  otherPhoneText?: string
  /** The words shown when the link is shared. */
  shareTitle?: string
  shareText?: string
  /** Hand signs turned on besides pointing, pinching and scrolling. */
  extraGestures?: ExtraGesture[]
  /** The colours of their effects; colourful if not said. */
  effectColours?: (typeof EFFECT_COLOURS)[number]
}

/** The pictures an administrator chooses. */
export const UPLOAD_KINDS = ['logo', 'picture'] as const
/** Those, and the one the page editor draws for shared links. */
export const IMAGE_KINDS = [...UPLOAD_KINDS, 'share'] as const
export type ImageKind = (typeof IMAGE_KINDS)[number]
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]

/** The largest picture the server keeps, in bytes, and the longest side it is made. */
export const IMAGE_LIMITS: Record<ImageKind, { bytes: number; side: number }> = {
  logo: { bytes: 200_000, side: 512 },
  picture: { bytes: 450_000, side: 1440 },
  share: { bytes: 300_000, side: 1200 },
}

/** Which pictures a client has: each one's version, which changes with its contents. */
export type ImageVersions = Partial<Record<ImageKind, string>>

const COLOUR = /^#[0-9a-f]{6}$/

const shown = (value: unknown) => (value === true ? true : undefined)

const readColour = (value: unknown): string | undefined =>
  typeof value === 'string' && COLOUR.test(value.toLowerCase()) ? value.toLowerCase() : undefined

/** A colour of its own, or `brand` for the accent colour. */
const readChoice = (value: unknown) => (value === 'brand' ? value : readColour(value))

function readLinks(value: unknown): PageLink[] | undefined {
  if (!Array.isArray(value)) return undefined
  const links = value.map((link) => readLink(link)).filter((link) => link !== undefined)
  return links.length ? links.slice(0, MAX_LINKS) : undefined
}

function readCaptions(value: unknown): Design['captions'] {
  const given = (value ?? {}) as Record<string, unknown>
  const captions: Design['captions'] = {}
  for (const id of GESTURE_IDS) {
    const caption = line(given[id], MAX_CAPTION_LENGTH)
    if (caption) captions[id] = caption
  }
  return Object.keys(captions).length ? captions : undefined
}

/** Known signs, each once, always in the same order. */
function readGestures(value: unknown): ExtraGesture[] | undefined {
  if (!Array.isArray(value)) return undefined
  const signs = EXTRA_GESTURES.filter((sign) => value.includes(sign))
  return signs.length ? signs : undefined
}

/** The usable parts of a design from the database or the network. */
export function readDesign(value: unknown): Design {
  if (typeof value !== 'object' || value === null) return {}
  const given = value as Record<string, unknown>
  const design: Design = {
    displayName: line(given.displayName, MAX_DISPLAY_NAME_LENGTH),
    tagline: line(given.tagline, MAX_TAGLINE_LENGTH),
    hideTagline: shown(given.hideTagline),
    accent: readColour(given.accent),
    theme: oneOf(THEMES, given.theme),
    background: oneOf(BACKGROUNDS, given.background),
    font: oneOf(FONTS, given.font),
    layout: oneOf(LAYOUTS, given.layout),
    welcome: line(given.welcome, MAX_WELCOME_LENGTH),
    buttonText: line(given.buttonText, MAX_BUTTON_LENGTH),
    links: readLinks(given.links),
    hideGestures: shown(given.hideGestures),
    captions: readCaptions(given.captions),
    hideContact: shown(given.hideContact),
    contactText: line(given.contactText, MAX_CONTACT_TEXT_LENGTH),
    contactButton: line(given.contactButton, MAX_CONTACT_BUTTON_LENGTH),
    contactTo: readLink(given.contactTo, CONTACT_KINDS),
    hideBadge: shown(given.hideBadge),
    computerHeading: line(given.computerHeading, MAX_HEADING_LENGTH),
    computerText: line(given.computerText, MAX_INSTRUCTION_LENGTH),
    hideVisit: shown(given.hideVisit),
    visitText: line(given.visitText, MAX_VISIT_LENGTH),
    qrColour: readChoice(given.qrColour),
    qrLogo: shown(given.qrLogo),
    hideLink: shown(given.hideLink),
    arBadge: oneOf(AR_BADGES, given.arBadge),
    windowSize: oneOf(WINDOW_SIZES, given.windowSize),
    handDisplay: oneOf(HAND_CHOICES, given.handDisplay),
    cursorColour: readChoice(given.cursorColour),
    pausedTitle: line(given.pausedTitle, MAX_HEADING_LENGTH),
    pausedText: line(given.pausedText, MAX_INSTRUCTION_LENGTH),
    otherPhoneTitle: line(given.otherPhoneTitle, MAX_HEADING_LENGTH),
    otherPhoneText: line(given.otherPhoneText, MAX_INSTRUCTION_LENGTH),
    shareTitle: line(given.shareTitle, MAX_SHARE_TITLE_LENGTH),
    shareText: line(given.shareText, MAX_INSTRUCTION_LENGTH),
    extraGestures: readGestures(given.extraGestures),
    effectColours: oneOf(EFFECT_COLOURS, given.effectColours),
  }
  return Object.fromEntries(Object.entries(design).filter(([, part]) => part !== undefined))
}

/**
 * What the page of a paused link needs: how it looks and how to get in touch. Nothing
 * that could lead to the website, such as the line under the name or the buttons.
 */
const PAUSED_PARTS = [
  'displayName',
  'accent',
  'theme',
  'background',
  'font',
  'hideBadge',
  'hideContact',
  'contactText',
  'contactButton',
  'contactTo',
  'pausedTitle',
  'pausedText',
] as const satisfies readonly (keyof Design)[]

export const pausedDesign = (design: Design): Design =>
  Object.fromEntries(
    PAUSED_PARTS.filter((part) => design[part] !== undefined).map((part) => [part, design[part]]),
  )

/** Empty text, "off" and empty lists simply mean the usual look. */
const nothing = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === false ||
  (typeof value === 'string' && !value.trim()) ||
  (typeof value === 'object' && Object.values(value).every(nothing))

/** What is wrong with the extra buttons, naming the first one that cannot be used. */
export function linksProblem(value: unknown): string | null {
  if (nothing(value)) return null
  if (!Array.isArray(value)) return 'The extra buttons could not be read'
  if (value.length > MAX_LINKS) return `Use at most ${MAX_LINKS} extra buttons`
  const at = value.findIndex((link) => !readLink(link))
  if (at < 0) return null
  const kind = oneOf(LINK_KINDS, (value[at] as Partial<PageLink> | null)?.kind)
  return `Extra button ${at + 1}: ${kind ? LINK_TYPES[kind].problem : 'choose what it does'}`
}

/** What is wrong with who the contact card reaches. */
export function contactProblem(value: unknown): string | null {
  if (value === undefined || value === null || readLink(value, CONTACT_KINDS)) return null
  const kind = oneOf(CONTACT_KINDS, (value as Partial<PageLink>).kind)
  return `Contact card: ${kind ? LINK_TYPES[kind].problem : 'choose how to be contacted'}`
}

/** A design to be saved, or what is wrong with it: nothing is quietly dropped. */
export function checkDesign(value: unknown): { design: Design } | { problem: string } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { problem: 'The design could not be read' }
  }
  const given = value as Record<string, unknown>
  const problem = linksProblem(given.links) ?? contactProblem(given.contactTo)
  if (problem) return { problem }
  const design = readDesign(value)
  for (const [key, part] of Object.entries(value)) {
    if (!nothing(part) && !(key in design)) return { problem: `This setting is not valid: ${key}` }
  }
  for (const [id, caption] of Object.entries((given.captions ?? {}) as object)) {
    if (!nothing(caption) && !design.captions?.[id as GestureId]) {
      return { problem: `This setting is not valid: captions` }
    }
  }
  const signs = Array.isArray(given.extraGestures) ? (given.extraGestures as unknown[]) : []
  if (signs.some((sign) => !design.extraGestures?.includes(sign as ExtraGesture))) {
    return { problem: `This setting is not valid: extraGestures` }
  }
  return { design }
}

export const readImageVersions = (value: unknown): ImageVersions => {
  const given = (value ?? {}) as Record<string, unknown>
  const versions: ImageVersions = {}
  for (const kind of IMAGE_KINDS) {
    const version = given[kind]
    if (typeof version === 'string' && /^[0-9a-f]{1,32}$/.test(version)) versions[kind] = version
  }
  return versions
}

/** The kind of picture these bytes begin as, whatever they claim to be. */
export function imageType(bytes: Uint8Array): ImageType | null {
  const starts = (signature: number[], at = 0) =>
    signature.every((byte, i) => bytes[at + i] === byte)
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg'
  // "RIFF", a length, then "WEBP".
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp'
  return null
}

export const clientImagePath = (code: string, kind: ImageKind, version: string) =>
  `/api/e/${code}/${kind}?v=${version}`
