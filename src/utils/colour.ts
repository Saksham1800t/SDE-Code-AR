/** Colour sums for a client's chosen colour. All colours are `#rrggbb`. */

export const DARK_TEXT = '#15161a'
export const LIGHT_TEXT = '#ffffff'

const channels = (colour: string) =>
  [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16))

/** How bright a colour looks, from 0 to 1 (the WCAG definition). */
function luminance(colour: string): number {
  const [r, g, b] = channels(colour).map((channel) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** How well two colours stand apart: from 1 (not at all) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** The colour of words written on `background`: whichever of white and ink reads better. */
export const textOn = (background: string) =>
  contrast(background, LIGHT_TEXT) >= contrast(background, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT

/** `from` with `share` of it replaced by `to`. */
export const mix = (from: string, to: string, share: number) => {
  const target = channels(to)
  return `#${channels(from)
    .map((channel, i) => Math.round(channel + (target[i] - channel) * share))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** `colour`, lightened or darkened just enough for words of it to be read on `background`. */
export function readableOn(colour: string, background: string, least = 4.5): string {
  const towards = textOn(background)
  for (let share = 0; share < 1; share += 0.05) {
    const candidate = mix(colour, towards, share)
    if (contrast(candidate, background) >= least) return candidate
  }
  return towards
}
