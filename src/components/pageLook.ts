/** Turns a client's design into what its pages need: colours, font and picture. */
import type { CSSProperties } from 'react'
import { DEFAULT_ACCENT, PAGE_COLOURS } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import type { Design, Font } from '../shared/design'
import { readableOn, textOn } from '../utils/colour'
import type { QrLook } from '../utils/qrPath'

const FONT_STACKS: Record<Font, string> = {
  modern: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  classic: "Georgia, 'Noto Serif', 'Times New Roman', serif",
  technical: "ui-monospace, 'Roboto Mono', 'Droid Sans Mono', monospace",
}

/** The light theme's colours, replacing the dark ones of `index.css`. */
const LIGHT = {
  '--color-bg': PAGE_COLOURS.light,
  '--color-surface': '#ffffff',
  '--color-border': 'rgb(0 0 0 / 14%)',
  '--color-text': '#15161a',
  '--color-muted': '#55575f',
  colorScheme: 'light',
}

export const pageColour = (design: Design) => PAGE_COLOURS[design.theme ?? 'dark']

/** How a client's QR code is drawn, given where its logo is. */
export const qrLook = (design: Design | undefined, logo: string | undefined): QrLook => ({
  colour: design?.qrColour === 'brand' ? (design.accent ?? DEFAULT_ACCENT) : design?.qrColour,
  logo: design?.qrLogo ? logo : undefined,
})

/**
 * Attributes for a page's outermost element. Only what the client changed is set, so a
 * client without a design looks as the app always has.
 */
export function pageLook({ design, picture }: ExperienceDefinition) {
  if (!design) return {}
  const page = pageColour(design)
  const light = design.theme === 'light'
  const style: Record<string, string> = light ? { ...LIGHT } : {}

  if (design.accent || light) {
    const accent = design.accent ?? DEFAULT_ACCENT
    style['--color-accent'] = accent
    style['--color-accent-deep'] = accent
    style['--color-accent-light'] = readableOn(accent, page)
    style['--color-on-accent'] = textOn(accent)
    style['--color-glow'] = `${accent}${light ? '38' : '5c'}` // see-through
  }
  if (design.font) style.fontFamily = FONT_STACKS[design.font]
  if (picture) style['--page-picture'] = `url("${picture}")`

  const background = design.background === 'picture' && !picture ? 'glow' : design.background
  return {
    style: style as CSSProperties,
    'data-theme': design.theme ?? 'dark',
    'data-background': background ?? 'glow',
  }
}

/** The browser's tab and address bar, in the client's name. */
export function brandBrowserTab({ title, logo, design, ours }: ExperienceDefinition): void {
  document.title = title
  if (!design || ours) return
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pageColour(design))
  if (!logo) return
  for (const link of document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')) {
    link.removeAttribute('type') // the client's picture may be another kind
    link.removeAttribute('sizes')
    link.setAttribute('href', logo)
  }
}
