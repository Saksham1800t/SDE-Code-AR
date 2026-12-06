/** Where the website window goes when it stands above a QR code seen by the camera. */
import {
  QR_WINDOW_GAP,
  QR_WINDOW_MAX_SCALE,
  QR_WINDOW_MAX_SCREEN_SHARE,
  QR_WINDOW_MIN_SCALE,
  QR_WINDOW_PER_CODE,
  QR_WINDOW_TOP_PX,
} from '../config/constants'
import { mapVideoToViewport, type Point, type Size } from './CoordinateMapper'
import { clamp } from './windowChange'

/** A code on screen: its middle, and the length of its sides, in viewport pixels. */
export interface Sighting {
  center: Point
  side: number
}

export function sightingOf(corners: Point[], frame: Size, viewport: Size): Sighting {
  const shown = corners.map(({ x, y }) =>
    mapVideoToViewport({ x: x / frame.width, y: y / frame.height }, frame, viewport),
  )
  const sides = shown.map((corner, i) => {
    const next = shown[(i + 1) % shown.length]
    return Math.hypot(next.x - corner.x, next.y - corner.y)
  })
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  return {
    center: { x: mean(shown.map(({ x }) => x)), y: mean(shown.map(({ y }) => y)) },
    // The longest side is the one seen least foreshortened.
    side: Math.max(...sides),
  }
}

/** What the visitor has changed: a move, in code widths, and a size. */
export interface AnchorChange {
  x: number
  y: number
  size: number
}

export interface Placement {
  left: number
  top: number
  /** Of the window's own size. */
  scale: number
}

/**
 * Centred above the code, as large as the code's distance calls for, but kept readable:
 * not wider than the screen, nor off its top. What the visitor changes comes on top.
 */
export function windowAbove(
  code: Sighting,
  size: Size,
  viewport: Size,
  change: AnchorChange,
  startSize: number,
): Placement {
  const wanted = Math.min(
    code.side * QR_WINDOW_PER_CODE * startSize,
    viewport.width * QR_WINDOW_MAX_SCREEN_SHARE,
  )
  const scale = clamp(
    (wanted * change.size) / size.width,
    QR_WINDOW_MIN_SCALE,
    QR_WINDOW_MAX_SCALE,
  )
  const above = code.center.y - code.side * (0.5 + QR_WINDOW_GAP) - size.height * scale
  return {
    left: code.center.x + code.side * change.x - (size.width * scale) / 2,
    top: Math.max(above, QR_WINDOW_TOP_PX) + code.side * change.y,
    scale,
  }
}

/** A sighting \`share\` of the way from one to another, to take out the jitter. */
export function between(from: Sighting, to: Sighting, share: number): Sighting {
  const mix = (a: number, b: number) => a + (b - a) * share
  return {
    center: { x: mix(from.center.x, to.center.x), y: mix(from.center.y, to.center.y) },
    side: mix(from.side, to.side),
  }
}
