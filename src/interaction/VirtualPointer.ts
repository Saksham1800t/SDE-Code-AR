import type { Point, Size } from '../ar/CoordinateMapper'
import { CURSOR_DEADZONE_PX, CURSOR_SENSITIVITY, HAND_LOST_GRACE_MS } from '../config/constants'

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max)
}

/** Turns fingertip positions into a steady cursor that stays on screen. */
export class VirtualPointer {
  // Filtered position before clamping, so the deadzone never keeps it off an edge.
  private anchor: Point | null = null
  private lastSeenMs = 0

  /**
   * @param target fingertip in viewport pixels, or null when no hand is visible.
   * @returns the cursor position in viewport pixels, or null to hide it.
   */
  update(target: Point | null, viewport: Size, nowMs: number): Point | null {
    if (target) {
      this.lastSeenMs = nowMs
      this.anchor = this.follow(this.amplify(target, viewport))
    } else if (nowMs - this.lastSeenMs > HAND_LOST_GRACE_MS) {
      this.reset()
    }

    if (!this.anchor) return null
    return {
      x: clamp(this.anchor.x, viewport.width - 1),
      y: clamp(this.anchor.y, viewport.height - 1),
    }
  }

  reset(): void {
    this.anchor = null
  }

  private amplify(point: Point, viewport: Size): Point {
    const centerX = viewport.width / 2
    const centerY = viewport.height / 2
    return {
      x: centerX + (point.x - centerX) * CURSOR_SENSITIVITY,
      y: centerY + (point.y - centerY) * CURSOR_SENSITIVITY,
    }
  }

  /**
   * Trails the target by the deadzone radius: jitter inside the radius is ignored,
   * and larger movement stays continuous instead of jumping in steps.
   */
  private follow(target: Point): Point {
    const from = this.anchor
    if (!from) return target

    const dx = target.x - from.x
    const dy = target.y - from.y
    const distance = Math.hypot(dx, dy)
    if (distance <= CURSOR_DEADZONE_PX) return from

    const fraction = (distance - CURSOR_DEADZONE_PX) / distance
    return { x: from.x + dx * fraction, y: from.y + dy * fraction }
  }
}
