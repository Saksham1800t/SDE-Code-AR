/**
 * How a client's pages look, as far as it has been changed from the usual look. Used by
 * the app and the server, so it must not depend on anything that exists on only one side.
 * Only these fields are ever kept: no markup, styles or scripts can be stored.
 */

export const THEMES = ['dark', 'light'] as const
export const BACKGROUNDS = ['glow', 'solid', 'picture'] as const
/** Fonts that are already on the visitor's device. */
export const FONTS = ['modern', 'classic', 'technical'] as const
export const LAYOUTS = ['centred', 'left', 'banner'] as const

export type Theme = (typeof THEMES)[number]
export type Background = (typeof BACKGROUNDS)[number]
export type Font = (typeof FONTS)[number]
export type Layout = (typeof LAYOUTS)[number]

export const MAX_DISPLAY_NAME_LENGTH = 60
export const MAX_TAGLINE_LENGTH = 80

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
}

export const IMAGE_KINDS = ['logo', 'picture'] as const
export type ImageKind = (typeof IMAGE_KINDS)[number]
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]

/** The largest picture the server keeps, in bytes, and the longest side it is made. */
export const IMAGE_LIMITS: Record<ImageKind, { bytes: number; side: number }> = {
  logo: { bytes: 200_000, side: 512 },
  picture: { bytes: 450_000, side: 1440 },
}

/** Which pictures a client has: each one's version, which changes with its contents. */
export type ImageVersions = Partial<Record<ImageKind, string>>

const COLOUR = /^#[0-9a-f]{6}$/

const oneOf = <T extends string>(choices: readonly T[], value: unknown): T | undefined =>
  choices.find((choice) => choice === value)

const line = (value: unknown, length: number): string | undefined => {
  if (typeof value !== 'string') return undefined
  // One line of ordinary text: no line breaks or other control characters.
  const tidy = value.replace(/\p{Cc}+/gu, ' ').trim()
  return tidy && tidy.length <= length ? tidy : undefined
}

/** The usable parts of a design from the database or the network. */
export function readDesign(value: unknown): Design {
  if (typeof value !== 'object' || value === null) return {}
  const given = value as Record<string, unknown>
  const design: Design = {
    displayName: line(given.displayName, MAX_DISPLAY_NAME_LENGTH),
    tagline: line(given.tagline, MAX_TAGLINE_LENGTH),
    hideTagline: given.hideTagline === true ? true : undefined,
    accent:
      typeof given.accent === 'string' && COLOUR.test(given.accent.toLowerCase())
        ? given.accent.toLowerCase()
        : undefined,
    theme: oneOf(THEMES, given.theme),
    background: oneOf(BACKGROUNDS, given.background),
    font: oneOf(FONTS, given.font),
    layout: oneOf(LAYOUTS, given.layout),
  }
  return Object.fromEntries(Object.entries(design).filter(([, part]) => part !== undefined))
}

/** A design to be saved, or what is wrong with it: nothing is quietly dropped. */
export function checkDesign(value: unknown): { design: Design } | { problem: string } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { problem: 'The design could not be read' }
  }
  const design = readDesign(value)
  for (const [key, part] of Object.entries(value)) {
    // Empty text and "off" simply mean the usual look.
    if (part === '' || part === false || part === undefined || part === null) continue
    if (!(key in design)) return { problem: `This setting is not valid: ${key}` }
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
