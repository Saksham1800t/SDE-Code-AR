import {
  PINCH_PULL_MIN_APART_PX,
  PINCH_PULL_SMOOTHING,
  PINCH_RELEASE_THRESHOLD_NORM,
  PINCH_THRESHOLD_NORM,
} from '../config/constants'
import type { Point } from '../ar/CoordinateMapper'

/** A hand's pinch: how closed it is, and where on screen. */
export interface Pinch {
  distance: number | null
  at: Point
}

/**
 * Both hands pinching, then moved apart or together, to resize the window. Reports the
 * size as a share of what it was when the second hand closed.
 */
export class PinchPull {
  private startApart = 0
  private factor = 1

  get active(): boolean {
    return this.startApart > 0
  }

  /** @returns the size to make the window, or null while not pulling. */
  update(pinches: Pinch[]): number | null {
    const limit = this.active ? PINCH_RELEASE_THRESHOLD_NORM : PINCH_THRESHOLD_NORM
    const closed =
      pinches.length === 2 &&
      pinches.every(({ distance }) => distance !== null && distance < limit)
    if (!closed) {
      this.reset()
      return null
    }
    const [a, b] = pinches
    const apart = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y)
    if (!this.active) {
      // Hands on top of each other give no distance to measure from.
      if (apart < PINCH_PULL_MIN_APART_PX) return null
      this.startApart = apart
      this.factor = 1
    }
    this.factor += (apart / this.startApart - this.factor) * PINCH_PULL_SMOOTHING
    return this.factor
  }

  reset(): void {
    this.startApart = 0
    this.factor = 1
  }
}
