import type { Point } from '../ar/CoordinateMapper'
import { SCROLL_DEADZONE_PX, SCROLL_SENSITIVITY, SCROLL_SMOOTHING_MS } from '../config/constants'
import { nextFrame } from '../utils/nextFrame'

function isScrollable(element: Element): boolean {
  return (
    element.scrollHeight > element.clientHeight &&
    /auto|scroll/.test(getComputedStyle(element).overflowY)
  )
}

/** An element, or anything else that can be scrolled like one. */
export interface Scrollable {
  readonly scrollTop: number
  scrollBy(options: ScrollToOptions): void
}

/**
 * Scrolls the container under the pointer as a hand with two raised fingers moves
 * up or down. Content follows the hand, as with touch: moving up reveals what is below.
 */
export class ScrollController {
  private readonly getRoot: () => Element | null
  private readonly find: (position: Point) => Scrollable | null
  // Chosen when a gesture starts, and kept until it ends.
  private target: Scrollable | null = null
  private anchorY: number | null = null
  private pendingPx = 0
  private animatingTarget: Scrollable | null = null
  private cancelFrame: (() => void) | null = null
  private lastFrameMs = 0

  /** @param find chooses what to scroll; by default an element inside the root. */
  constructor(
    getRoot: () => Element | null,
    find: (position: Point) => Scrollable | null = (position) => this.findScrollable(position),
  ) {
    this.getRoot = getRoot
    this.find = find
  }

  /**
   * @param active whether the two-finger gesture is on.
   * @param position pointer position, used to choose the container.
   * @param handY height of the hand, or null while it should not scroll.
   */
  update(active: boolean, position: Point | null, handY: number | null): void {
    if (!active) {
      this.target = null
      this.anchorY = null
      return
    }
    // Start measuring afresh after any gap, so a hand that moved meanwhile does not jump.
    if (handY === null) {
      this.anchorY = null
      return
    }

    this.target ??= position ? this.find(position) : null
    if (!this.target) return
    if (this.anchorY === null) {
      this.anchorY = handY
      return
    }

    const offset = handY - this.anchorY
    if (Math.abs(offset) <= SCROLL_DEADZONE_PX) return
    const movement = offset - Math.sign(offset) * SCROLL_DEADZONE_PX
    this.anchorY += movement
    this.scrollSmoothly(this.target, -movement * SCROLL_SENSITIVITY)
  }

  reset(): void {
    this.target = null
    this.anchorY = null
    this.stopAnimation()
  }

  private findScrollable({ x, y }: Point): Element | null {
    const root = this.getRoot()
    let element = document.elementFromPoint(x, y)
    while (element && root?.contains(element)) {
      if (isScrollable(element)) return element
      element = element.parentElement
    }
    return null
  }

  private scrollSmoothly(target: Scrollable, distancePx: number): void {
    if (target !== this.animatingTarget) this.pendingPx = 0
    this.animatingTarget = target
    this.pendingPx += distancePx
    if (this.cancelFrame === null) {
      this.lastFrameMs = performance.now()
      this.cancelFrame = nextFrame(this.step)
    }
  }

  private readonly step = (nowMs: number): void => {
    const target = this.animatingTarget
    if (!target) return

    // Frame-rate independent easing toward the requested distance.
    const elapsedMs = Math.max(nowMs - this.lastFrameMs, 0)
    this.lastFrameMs = nowMs
    const share = SCROLL_SMOOTHING_MS > 0 ? 1 - Math.exp(-elapsedMs / SCROLL_SMOOTHING_MS) : 1
    let distance = this.pendingPx * share
    // Finish the last pixel in one go: tiny steps can be rounded away to nothing.
    if (Math.abs(distance) < 1) {
      distance = Math.sign(this.pendingPx) * Math.min(Math.abs(this.pendingPx), 1)
    }

    const before = target.scrollTop
    target.scrollBy({ top: distance, behavior: 'instant' })
    this.pendingPx -= distance

    // Drop the backlog at either end, so reversing responds at once.
    const stuck = Math.abs(distance) >= 1 && target.scrollTop === before
    if (stuck || Math.abs(this.pendingPx) < 0.5) {
      this.stopAnimation()
    } else {
      this.cancelFrame = nextFrame(this.step)
    }
  }

  private stopAnimation(): void {
    this.cancelFrame?.()
    this.cancelFrame = null
    this.animatingTarget = null
    this.pendingPx = 0
  }
}
