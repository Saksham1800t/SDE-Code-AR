/** Turns a client's design into what its pages need: colours, font and picture. */
import type { CSSProperties } from 'react'
import {
  AR_CONTROL_BACKGROUND,
  DEFAULT_ACCENT,
  HAND_DISPLAY,
  PAGE_COLOURS,
  WINDOW_START_SIZES,
} from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import type { Design, Font } from '../shared/design'
import { readableOn, textOn } from '../utils/colour'
import type { QrLook } from '../utils/qrPath'

const FONT_STACKS: Record<Font, string> = {
  modern: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  classic: "Georgia, 'Noto Serif', 'Times New Roman', serif",
  technical: "ui-monospace, 'Roboto Mono', 'Droid Sans Mono', monospace",
}

export const fontStack = (font: Font | undefined) => FONT_STACKS[font ?? 'modern']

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

/** What a client's pages are drawn from. */
export type ClientLook = Pick<ExperienceDefinition, 'title' | 'logo' | 'picture' | 'design'>

/** A colour of its own, or the accent colour where `brand` is chosen. */
const chosenColour = (design: Design | undefined, choice: string | undefined) =>
  choice === 'brand' ? (design?.accent ?? DEFAULT_ACCENT) : choice

/** How a client has set up the AR and camera views. */
export function arLook({ design }: Pick<ExperienceDefinition, 'design'>) {
  const colours = (accent: string) => ({
    '--color-accent': accent,
    '--color-accent-light': readableOn(accent, AR_CONTROL_BACKGROUND),
  })
  const pointer = chosenColour(design, design?.cursorColour)
  // With the client's badge, the buttons take the client's colour too.
  const accent = design?.arBadge === 'client' ? design.accent : undefined
  return {
    /** For the screen's outermost element. */
    stage: (accent
      ? { ...colours(accent), '--color-accent-deep': accent, '--color-on-accent': textOn(accent) }
      : {}) as CSSProperties,
    /** For the hand pointer. */
    pointer: (pointer ? colours(pointer) : {}) as CSSProperties,
    hand: design?.handDisplay ?? HAND_DISPLAY,
    windowSize: WINDOW_START_SIZES[design?.windowSize ?? 'medium'],
  }
}

/** How a client's QR code is drawn, given where its logo is. */
export const qrLook = (design: Design | undefined, logo: string | undefined): QrLook => ({
  colour: chosenColour(design, design?.qrColour),
  logo: design?.qrLogo ? logo : undefined,
})

/**
 * Attributes for a page's outermost element. Only what the client changed is set, so a
 * client without a design looks as the app always has.
 */
export function pageLook({ design, picture }: Pick<ClientLook, 'design' | 'picture'>) {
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
export function brandBrowserTab({
  title,
  logo,
  design,
  ours,
}: ClientLook & Pick<ExperienceDefinition, 'ours'>): void {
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
