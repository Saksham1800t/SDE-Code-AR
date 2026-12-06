import {
  SIGN_COOLDOWN_MS,
  SIGN_FIST_HOLD_MS,
  SIGN_GRACE_MS,
  SIGN_HOLD_MS,
  SIGN_RING_AFTER_MS,
} from '../config/constants'
import type { HeldSign, SignSeen } from '../hand/signs'

export interface Held {
  /** How full the ring is, 0 to 1, or null when there is none to show. */
  progress: number | null
  /** The sign that has just been held long enough: given once for each hold. */
  fired: SignSeen | null
}

/**
 * A sign counts only when held for a moment, so that hands passing through its shape
 * do nothing. It counts once; the hand must leave the shape before it counts again,
 * and the effect before it gets time to play.
 */
export class SignHold {
  private sign: HeldSign | null = null
  private sinceMs = 0
  private lastMs = 0
  private done = false
  private restUntilMs = 0

  update(seen: SignSeen | null, nowMs: number): Held {
    if (seen && seen.sign !== this.sign) {
      this.sign = seen.sign
      this.sinceMs = nowMs
      this.done = false
    }
    if (seen) this.lastMs = nowMs
    else if (nowMs - this.lastMs > SIGN_GRACE_MS) this.sign = null

    if (!this.sign || this.done) return { progress: null, fired: null }
    // While an effect plays, the next hold has not begun.
    if (nowMs < this.restUntilMs) {
      this.sinceMs = nowMs
      return { progress: null, fired: null }
    }
    const heldMs = nowMs - this.sinceMs
    const holdMs = this.sign === 'fist' ? SIGN_FIST_HOLD_MS : SIGN_HOLD_MS
    if (seen && heldMs >= holdMs) {
      this.done = true
      this.restUntilMs = nowMs + SIGN_COOLDOWN_MS
      return { progress: null, fired: seen }
    }
    const share = (heldMs - SIGN_RING_AFTER_MS) / (holdMs - SIGN_RING_AFTER_MS)
    return { progress: share > 0 ? Math.min(share, 1) : null, fired: null }
  }

  reset(): void {
    this.sign = null
    this.done = false
  }

  /** No hold begins before this time. */
  restUntil(timeMs: number): void {
    this.restUntilMs = Math.max(this.restUntilMs, timeMs)
  }
}
