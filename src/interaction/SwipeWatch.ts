import type { Point } from '../ar/CoordinateMapper'
import {
  SWIPE_CALM_SHARE,
  SWIPE_COOLDOWN_MS,
  SWIPE_DISTANCE_SHARE,
  SWIPE_FAST_MS,
  SWIPE_FAST_SHARE,
  SWIPE_MAX_MS,
  SWIPE_REST_MS,
  SWIPE_SIDEWAYS,
} from '../config/constants'

interface Sample extends Point {
  t: number
}

export interface Swipe {
  from: Point
  to: Point
}

/**
 * A swipe to the right: a flat hand that has rested for a moment is thrown sideways,
 * quickly. Resting first keeps a hand that is merely coming into view, or being moved
 * about to aim, from counting. Works in pixels of the screen it is told the width of.
 */
export class SwipeWatch {
  private samples: Sample[] = []
  /** Where and when the hand last rested: the swipe starts from here. */
  private rest: Sample | null = null
  private restUntilMs = 0

  /**
   * @param palm the middle of the flat hand on screen, or null if it is not flat or not seen
   * @returns the swipe, once, as it counts
   */
  update(palm: Point | null, nowMs: number, width: number): Swipe | null {
    if (!palm) {
      this.reset()
      return null
    }
    if (nowMs < this.restUntilMs) return null
    this.samples.push({ ...palm, t: nowMs })
    while (this.samples.length && nowMs - this.samples[0].t > SWIPE_REST_MS + SWIPE_MAX_MS) {
      this.samples.shift()
    }

    // Calm: seen at least this long, and hardly moving in that time.
    const lately = this.samples.filter(({ t }) => nowMs - t <= SWIPE_REST_MS)
    const seenLongEnough = this.samples.some(({ t }) => nowMs - t >= SWIPE_REST_MS)
    const spread = (axis: 'x' | 'y') =>
      Math.max(...lately.map((sample) => sample[axis])) - Math.min(...lately.map((sample) => sample[axis]))
    if (seenLongEnough && Math.max(spread('x'), spread('y')) < SWIPE_CALM_SHARE * width) {
      this.rest = { ...palm, t: nowMs }
      return null
    }
    if (!this.rest) return null

    const across = palm.x - this.rest.x
    const down = palm.y - this.rest.y
    const calm = SWIPE_CALM_SHARE * width
    // Too slow, or started leftwards, or mostly up or down: not a swipe, and the hand
    // has to rest again before the next one.
    if (
      nowMs - this.rest.t > SWIPE_MAX_MS ||
      across < -calm ||
      (Math.abs(down) > calm && Math.abs(down) > SWIPE_SIDEWAYS * Math.abs(across))
    ) {
      this.rest = null
      return null
    }
    if (across < SWIPE_DISTANCE_SHARE * width || Math.abs(down) > SWIPE_SIDEWAYS * across) return null

    // Still moving fast, not just having arrived.
    const before = [...this.samples].reverse().find(({ t }) => nowMs - t >= SWIPE_FAST_MS)
    if (!before || palm.x - before.x < SWIPE_FAST_SHARE * width) return null

    const swipe = { from: { x: this.rest.x, y: this.rest.y }, to: { x: palm.x, y: palm.y } }
    this.reset()
    this.restUntilMs = nowMs + SWIPE_COOLDOWN_MS
    return swipe
  }

  reset(): void {
    this.samples = []
    this.rest = null
  }
}
