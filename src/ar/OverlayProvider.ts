import {
  WINDOW_BAR_MARGIN_BOTTOM_PX,
  WINDOW_BAR_MARGIN_TOP_PX,
  WINDOW_BAR_MARGIN_X_PX,
  WINDOW_BAR_OFFSET_PX,
  WINDOW_MAX_DISTANCE,
  WINDOW_MAX_SIZE,
  WINDOW_MIN_DISTANCE,
  WINDOW_MIN_SIZE,
} from '../config/constants'
import { Channel } from '../utils/channel'
import type { ARProvider, PlacementState, SurfaceLayout } from './ARProvider'
import { clamp, type WindowBox, type WindowChange } from './windowChange'

interface Window {
  /** Offset of the center from its starting place, in viewport pixels. */
  x: number
  y: number
  size: number
  distance: number
}

const START: Window = { x: 0, y: 0, size: 1, distance: 1 }
const scaleOf = ({ size, distance }: Window) => size / distance

/** Keeps the grab bar below the window on screen, however far the window is moved. */
function keepReachable(next: Window, from: Window, box: WindowBox): Window {
  // Where the window's starting center is, and how tall it is about to be.
  const homeX = box.centerX - from.x
  const homeY = box.centerY - from.y
  const barBelowCenter = (box.height * (scaleOf(next) / scaleOf(from))) / 2 + WINDOW_BAR_OFFSET_PX
  const { width, height } = box.viewport
  return {
    ...next,
    x: clamp(next.x, WINDOW_BAR_MARGIN_X_PX - homeX, width - WINDOW_BAR_MARGIN_X_PX - homeX),
    y: clamp(
      next.y,
      WINDOW_BAR_MARGIN_TOP_PX - homeY - barBelowCenter,
      height - WINDOW_BAR_MARGIN_BOTTOM_PX - homeY - barBelowCenter,
    ),
  }
}

/** Screen-space fallback: the website floats over the camera video. */
export class OverlayProvider implements ARProvider {
  readonly mode = 'FALLBACK'
  readonly layouts = new Channel<SurfaceLayout>()
  readonly placement = new Channel<PlacementState>()
  readonly placementState = 'placed'
  readonly renderedFrames = new Channel<void>()
  readonly camera = null
  readonly ended = new Channel<void>()
  private window = START
  private startSize = START.size
  private adjusting: { from: Window; box: WindowBox } | null = null

  async initialize(): Promise<boolean> {
    return true
  }

  async start(): Promise<void> {
    this.update()
  }

  async stop(): Promise<void> {}

  placeSurface(): boolean {
    return true
  }

  setStartSize(share: number): void {
    this.startSize = share
  }

  /** Back to the starting size and place. */
  resetPlacement(): void {
    this.window = { ...START, size: this.startSize }
    this.adjusting = null
    this.update()
  }

  beginAdjust(box: WindowBox): void {
    this.adjusting = { from: this.window, box }
  }

  adjust(change: WindowChange): void {
    if (!this.adjusting) return
    const { from, box } = this.adjusting
    const next: Window = {
      x: from.x + change.moveX,
      y: from.y + change.moveY,
      size: clamp(from.size * change.size, WINDOW_MIN_SIZE, WINDOW_MAX_SIZE),
      distance: clamp(from.distance * change.distance, WINDOW_MIN_DISTANCE, WINDOW_MAX_DISTANCE),
    }
    this.window = keepReachable(next, from, box)
    this.update()
  }

  endAdjust(): void {
    this.adjusting = null
  }

  update(): void {
    const { x, y } = this.window
    this.layouts.publish({
      visible: true,
      transform: null,
      screen: { x, y, scale: scaleOf(this.window) },
    })
  }
}
