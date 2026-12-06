import type { Point } from '../ar/CoordinateMapper'
import type { HeldSign } from '../hand/signs'

/** What the effects layer is told, in viewport pixels. */
export type SignEvent =
  /** A sign is being held: how full its ring is (null: no ring), and where. */
  | { type: 'ring'; progress: number | null; center: Point; radius: number }
  /** A sign was held long enough. `hands` are the landmarks of the hands making it. */
  | { type: 'fire'; sign: HeldSign; center: Point; hands: Point[][] }
  /** Pinch and pull: the two pinches, or null once it ends. */
  | { type: 'pull'; ends: [Point, Point] | null }
  /** A swipe to the right counted: where the hand rested, and where it has got to. */
  | { type: 'swipe'; from: Point; to: Point }
