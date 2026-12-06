/**
 * The extra hand signs a client's AR view can have, beyond pointing, pinching and
 * two-finger scrolling, which everyone has. None is on unless the administrator turns
 * it on. Used by the app and the server.
 */
export const EXTRA_GESTURES = [
  'thumbs-up',
  'open-palm',
  'love-you',
  'shaka',
  'half-heart',
  'double-thumbs-up',
  'two-palms',
  'pinch-pull',
  'hand-heart',
  'palms-together',
  'fist',
  'swipe-back',
] as const

export type ExtraGesture = (typeof EXTRA_GESTURES)[number]

/** Signs that need the website to include the hand control script, to do anything. */
export const SITE_SCRIPT_GESTURES: ReadonlySet<ExtraGesture> = new Set(['swipe-back'])

/** Signs that need both hands in view. */
export const TWO_HAND_GESTURES: ReadonlySet<ExtraGesture> = new Set([
  'double-thumbs-up',
  'two-palms',
  'pinch-pull',
  'hand-heart',
  'palms-together',
])

/** Effects are colourful unless one of these is chosen. */
export const EFFECT_COLOURS = ['violet'] as const

export const needsTwoHands = (signs: readonly ExtraGesture[] = []) =>
  signs.some((sign) => TWO_HAND_GESTURES.has(sign))
