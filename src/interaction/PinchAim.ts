import type { Point } from '../ar/CoordinateMapper'
import { PINCH_AIM_NOISE_NORM, PINCH_AIM_WINDOW_MS } from '../config/constants'

interface Sample {
  position: Point
  pinchDistance: number
  atMs: number
}

/**
 * Keeps the cursor on what the user aimed at while they pinch: it rewinds to where
 * the cursor was when the fingers started closing, and holds there until release.
 */
export class PinchAim {
  private history: Sample[] = []
  private held: Point | null = null

  update(
    position: Point | null,
    pinching: boolean,
    pinchDistance: number | null,
    nowMs: number,
  ): Point | null {
    if (!position) {
      this.reset()
      return null
    }

    if (!pinching) this.held = null
    if (this.held) return this.held

    if (pinchDistance !== null) {
      this.history.push({ position, pinchDistance, atMs: nowMs })
      while (this.history[0].atMs < nowMs - PINCH_AIM_WINDOW_MS) this.history.shift()
    }
    if (!pinching) return position

    this.held = this.closingStart() ?? position
    this.history = []
    return this.held
  }

  reset(): void {
    this.history = []
    this.held = null
  }

  /** Walks back from the newest sample for as long as the fingers were wider apart. */
  private closingStart(): Point | null {
    let index = this.history.length - 1
    const wider = (earlier: number) =>
      earlier >= 0 &&
      this.history[earlier].pinchDistance >
        this.history[index].pinchDistance + PINCH_AIM_NOISE_NORM

    for (;;) {
      // Looking two samples back steps over a single noisy frame.
      if (wider(index - 1)) index -= 1
      else if (wider(index - 2)) index -= 2
      else break
    }
    return this.history[index]?.position ?? null
  }
}
