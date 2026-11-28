/** How the website window has been changed since an adjustment began. */
export interface WindowChange {
  /** Movement across the screen, in viewport pixels. */
  moveX: number
  moveY: number
  /** Multiplies the window's size. */
  size: number
  /** Multiplies its distance from the viewer: above 1 is farther away. */
  distance: number
}

/** The window as drawn when an adjustment begins, in viewport pixels. */
export interface WindowBox {
  centerX: number
  centerY: number
  width: number
  height: number
  viewport: { width: number; height: number }
}

export const clamp =(value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)
