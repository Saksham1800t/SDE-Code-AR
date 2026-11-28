import type { Point } from '../ar/CoordinateMapper'
import { clamp, type WindowBox, type WindowChange } from '../ar/windowChange'
import {
  WINDOW_DEPTH_DEADZONE,
  WINDOW_DEPTH_SENSITIVITY,
  WINDOW_DEPTH_SMOOTHING,
} from '../config/constants'
import type { DragKind } from './dragHandle'

/** Whatever can have its window adjusted: an AR provider. */
export interface Adjustable {
  beginAdjust(box: WindowBox): void
  adjust(change: WindowChange): void
  endAdjust(): void
}

interface Drag {
  kind: DragKind
  from: Point
  /** The window when the drag began: resizing is measured from its center. */
  box: WindowBox
  /** Hand size when the drag began; null for a touch drag. */
  handSize: number | null
  smoothedSize: number | null
}

// A pinch on the very center would make any movement an enormous resize.
const MIN_RESIZE_REACH_PX = 40

/** Turns movement of a held handle into window changes. */
export class WindowDragController {
  private readonly target: Adjustable
  private readonly windowBox: () => WindowBox | null
  private drag: Drag | null = null

  constructor(target: Adjustable, windowBox: () => WindowBox | null) {
    this.target = target
    this.windowBox = windowBox
  }

  get active(): boolean {
    return this.drag !== null
  }

  begin(kind: DragKind, at: Point, handSize: number | null = null): void {
    const box = this.windowBox()
    if (!box) return
    this.drag = { kind, from: at, box, handSize, smoothedSize: handSize }
    this.target.beginAdjust(box)
  }

  move(at: Point, handSize: number | null = null): void {
    const drag = this.drag
    if (!drag) return
    const change: WindowChange = { moveX: 0, moveY: 0, size: 1, distance: 1 }

    if (drag.kind === 'resize') {
      const { centerX, centerY } = drag.box
      const reach = (point: Point) =>
        Math.max(Math.hypot(point.x - centerX, point.y - centerY), MIN_RESIZE_REACH_PX)
      change.size = reach(at) / reach(drag.from)
    } else {
      change.moveX = at.x - drag.from.x
      change.moveY = at.y - drag.from.y
      change.distance = this.depthChange(drag, handSize)
    }
    this.target.adjust(change)
  }

  end(): void {
    if (!this.drag) return
    this.drag = null
    this.target.endAdjust()
  }

  /** A hand moving away looks smaller, and takes the window with it. */
  private depthChange(drag: Drag, handSize: number | null): number {
    if (drag.handSize === null || drag.smoothedSize === null) return 1
    if (handSize !== null) {
      drag.smoothedSize += (handSize - drag.smoothedSize) * WINDOW_DEPTH_SMOOTHING
    }
    const ratio = drag.smoothedSize / drag.handSize
    // Small changes are ignored, without a jump once they grow past the deadzone.
    const beyond =
      1 + Math.sign(ratio - 1) * Math.max(Math.abs(ratio - 1) - WINDOW_DEPTH_DEADZONE, 0)
    return Math.pow(1 / clamp(beyond, 0.1, 10), WINDOW_DEPTH_SENSITIVITY)
  }
}
