import {
  WINDOW_BAR_MARGIN_BOTTOM_PX,
  WINDOW_BAR_MARGIN_TOP_PX,
  WINDOW_BAR_MARGIN_X_PX,
  WINDOW_BAR_OFFSET_PX,
  WINDOW_HOME_MS,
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
  /** The animation frame of a glide back, while there is one. */
  private homing: number | null = null

  async initialize(): Promise<boolean> {
    return true
  }

  async start(): Promise<void> {
    this.update()
  }

  async stop(): Promise<void> {
    this.stopHoming()
  }

  placeSurface(): boolean {
    return true
  }

  setStartSize(share: number): void {
    this.startSize = share
  }

  /** Back to the starting size and place. */
  resetPlacement(): void {
    this.stopHoming()
    this.window = { ...START, size: this.startSize }
    this.adjusting = null
    this.update()
  }

  putBack(): void {
    this.stopHoming()
    this.adjusting = null
    const from = this.window
    const to: Window = { ...START, size: this.startSize }
    if (typeof requestAnimationFrame !== 'function') {
      this.window = to
      this.update()
      return
    }
    const began = performance.now()
    const step = (now: number) => {
      const progress = clamp((now - began) / WINDOW_HOME_MS, 0, 1)
      const eased = 1 - (1 - progress) ** 3
      const part = (a: number, b: number) => a + (b - a) * eased
      this.window = {
        x: part(from.x, to.x),
        y: part(from.y, to.y),
        size: part(from.size, to.size),
        distance: part(from.distance, to.distance),
      }
      this.update()
      this.homing = progress < 1 ? requestAnimationFrame(step) : null
    }
    this.homing = requestAnimationFrame(step)
  }

  private stopHoming(): void {
    if (this.homing !== null) cancelAnimationFrame(this.homing)
    this.homing = null
  }

  beginAdjust(box: WindowBox): void {
    this.stopHoming()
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
