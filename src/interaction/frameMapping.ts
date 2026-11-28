import type { Point } from '../ar/CoordinateMapper'

/** A place on a rectangle, as shares of its width and height. */
export interface FramePoint {
  u: number
  v: number
}

/** A rectangle's corners as drawn on screen: top left, top right, bottom right, bottom left. */
export type Corners = readonly [Point, Point, Point, Point]

// Allows for rounding at the very edges.
const EDGE_TOLERANCE = 0.001

/**
 * Where a screen point falls on a rectangle seen at an angle, as a window placed in AR
 * is. Null when it is outside the rectangle, or the corners do not describe one.
 */
export function pointInFrame([p0, p1, p2, p3]: Corners, { x, y }: Point): FramePoint | null {
  // The perspective mapping from the unit square onto the corners…
  const dx1 = p1.x - p2.x
  const dy1 = p1.y - p2.y
  const dx2 = p3.x - p2.x
  const dy2 = p3.y - p2.y
  const dx3 = p0.x - p1.x + p2.x - p3.x
  const dy3 = p0.y - p1.y + p2.y - p3.y
  const area = dx1 * dy2 - dx2 * dy1
  if (area === 0) return null
  const g = (dx3 * dy2 - dx2 * dy3) / area
  const h = (dx1 * dy3 - dx3 * dy1) / area
  const a = p1.x - p0.x + g * p1.x
  const b = p3.x - p0.x + h * p3.x
  const c = p0.x
  const d = p1.y - p0.y + g * p1.y
  const e = p3.y - p0.y + h * p3.y
  const f = p0.y

  // …and its inverse, by the adjugate matrix.
  const w = (d * h - e * g) * x + (b * g - a * h) * y + (a * e - b * d)
  if (w === 0) return null
  const u = ((e - f * h) * x + (c * h - b) * y + (b * f - c * e)) / w
  const v = ((f * g - d) * x + (a - c * g) * y + (c * d - a * f)) / w

  const inside = (value: number) => value >= -EDGE_TOLERANCE && value <= 1 + EDGE_TOLERANCE
  if (!inside(u) || !inside(v)) return null
  const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
  return { u: clamp(u), v: clamp(v) }
}
