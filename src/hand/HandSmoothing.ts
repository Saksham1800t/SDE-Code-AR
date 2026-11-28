import type { Hand } from './landmarks'

/** Exponential moving average over each landmark coordinate, to remove jitter. */
export class HandSmoothing {
  private readonly alpha: number
  private previous: Hand | null = null

  /** @param alpha weight of the newest sample: 1 disables smoothing. */
  constructor(alpha: number) {
    this.alpha = alpha
  }

  apply(raw: Hand | null): Hand | null {
    // A lost hand resets the filter, so a new one does not glide in from the old position.
    if (!raw) {
      this.previous = null
      return null
    }

    const previous = this.previous
    this.previous = raw.map((point, index) => {
      const last = previous?.[index] ?? point
      return {
        x: this.blend(last.x, point.x),
        y: this.blend(last.y, point.y),
        z: this.blend(last.z, point.z),
      }
    })
    return this.previous
  }

  private blend(last: number, next: number): number {
    return last + this.alpha * (next - last)
  }
}
