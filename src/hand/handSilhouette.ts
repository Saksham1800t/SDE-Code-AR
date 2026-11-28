import type { Point } from '../ar/CoordinateMapper'
import {
  OCCLUSION_FINGER_WIDTHS,
  OCCLUSION_FOREARM_LENGTH,
  OCCLUSION_FOREARM_WIDTH,
  OCCLUSION_PALM_EDGE_WIDTH,
} from '../config/constants'
import { LANDMARK } from './landmarks'

/** A thick line with rounded ends and joints; `closed` also fills its inside. */
export interface SilhouettePart {
  points: Point[]
  width: number
  closed: boolean
}

const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
]
const PALM = [0, 1, 2, 5, 9, 13, 17]
const LITTLE_MCP = 17
// The palm is about this much longer than it is wide.
const PALM_LENGTH_PER_WIDTH = 1.25

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Approximates the outline of a hand and forearm from its 21 landmarks, given in
 * screen pixels. Always returns the parts in the same order: palm, fingers, forearm.
 */
export function handSilhouette(points: readonly Point[]): SilhouettePart[] {
  const wrist = points[LANDMARK.WRIST]
  const knuckle = points[LANDMARK.MIDDLE_MCP]
  const length = distance(wrist, knuckle)
  // A hand tilted toward the camera looks short, so the palm width counts as well.
  const palm = Math.max(
    length,
    distance(points[LANDMARK.INDEX_MCP], points[LITTLE_MCP]) * PALM_LENGTH_PER_WIDTH,
  )

  // The forearm continues from the wrist, away from the knuckles (downward if unknown).
  const away =
    length > 0
      ? { x: (wrist.x - knuckle.x) / length, y: (wrist.y - knuckle.y) / length }
      : { x: 0, y: 1 }
  const elbow = {
    x: wrist.x + away.x * palm * OCCLUSION_FOREARM_LENGTH,
    y: wrist.y + away.y * palm * OCCLUSION_FOREARM_LENGTH,
  }

  return [
    {
      points: PALM.map((index) => points[index]),
      width: palm * OCCLUSION_PALM_EDGE_WIDTH,
      closed: true,
    },
    ...FINGERS.map((chain, finger) => ({
      points: chain.map((index) => points[index]),
      width: palm * OCCLUSION_FINGER_WIDTHS[finger],
      closed: false,
    })),
    { points: [wrist, elbow], width: palm * OCCLUSION_FOREARM_WIDTH, closed: false },
  ]
}
