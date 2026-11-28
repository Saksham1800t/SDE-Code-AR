import type { Point } from '../ar/CoordinateMapper'
import {
  HAND_SMOOTHING_ALPHA,
  OCCLUSION_MAX_PREDICTION_MS,
  OCCLUSION_MAX_SHIFT_PALMS,
  OCCLUSION_MOVING_SPEED,
  OCCLUSION_PREDICTION,
  OCCLUSION_STALE_MS,
  OCCLUSION_STILL_SPEED,
  OCCLUSION_VELOCITY_WEIGHT,
} from '../config/constants'
import { LANDMARK, type Landmark } from './landmarks'

// Wrist and the four finger knuckles: they move together, whatever the fingers do.
const PALM_POINTS = [0, 5, 9, 13, 17]
const STOPPED: Point = { x: 0, y: 0 }

function palmCenter(points: readonly Point[]): Point {
  let x = 0
  let y = 0
  for (const index of PALM_POINTS) {
    x += points[index].x
    y += points[index].y
  }
  return { x: x / PALM_POINTS.length, y: y / PALM_POINTS.length }
}

const blend = (from: Point, to: Point, weight: number): Point => ({
  x: from.x + (to.x - from.x) * weight,
  y: from.y + (to.y - from.y) * weight,
})

const blendLandmark = (from: Landmark, to: Landmark, weight: number): Landmark => ({
  ...blend(from, to, weight),
  z: from.z + (to.z - from.z) * weight,
})

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

interface State {
  /** Landmarks to show: smoothed while still, as measured while moving. */
  points: Landmark[]
  center: Point
  capturedMs: number
  palmLength: number
  /** 0 for a still hand, 1 for a clearly moving one. */
  motion: number
}

/**
 * Estimates where the hand is now from tracking results that are already old. The
 * whole hand is carried forward at the palm's recent velocity; its shape is the
 * newest one measured. Works in any one unit, here screen pixels.
 */
export class HandPredictor {
  private state: State | null = null
  private velocity = STOPPED // units per millisecond

  /** @param capturedMs when the camera picture behind this result was taken. */
  add(raw: readonly Landmark[], capturedMs: number): void {
    const previous = this.state
    const center = palmCenter(raw)
    const wrist = raw[LANDMARK.WRIST]
    const knuckle = raw[LANDMARK.MIDDLE_MCP]
    const palmLength = Math.max(Math.hypot(knuckle.x - wrist.x, knuckle.y - wrist.y), 1)

    const elapsed = previous ? capturedMs - previous.capturedMs : 0
    const continuous = previous !== null && elapsed > 0 && elapsed <= OCCLUSION_STALE_MS
    if (continuous) {
      const measured = {
        x: (center.x - previous.center.x) / elapsed,
        y: (center.y - previous.center.y) / elapsed,
      }
      // Slowing down is believed at once, so a stopping hand is not overshot.
      const slowing =
        Math.hypot(measured.x, measured.y) < Math.hypot(this.velocity.x, this.velocity.y)
      this.velocity = slowing
        ? measured
        : blend(this.velocity, measured, OCCLUSION_VELOCITY_WEIGHT)
    } else {
      this.velocity = STOPPED
    }

    const speed = (Math.hypot(this.velocity.x, this.velocity.y) * 1000) / palmLength
    const motion = clamp(
      (speed - OCCLUSION_STILL_SPEED) / (OCCLUSION_MOVING_SPEED - OCCLUSION_STILL_SPEED),
      0,
      1,
    )
    const weight = HAND_SMOOTHING_ALPHA + (1 - HAND_SMOOTHING_ALPHA) * motion
    const points = raw.map((point, index) =>
      continuous ? blendLandmark(previous.points[index], point, weight) : { ...point },
    )
    this.state = { points, center, capturedMs, palmLength, motion }
  }

  /** The expected landmarks at `atMs`, or null before the first result. */
  predict(atMs: number): Landmark[] | null {
    const state = this.state
    if (!state) return null

    const aheadMs = clamp(atMs - state.capturedMs, 0, OCCLUSION_MAX_PREDICTION_MS)
    const gain = aheadMs * state.motion * OCCLUSION_PREDICTION
    let x = this.velocity.x * gain
    let y = this.velocity.y * gain
    const distance = Math.hypot(x, y)
    const limit = state.palmLength * OCCLUSION_MAX_SHIFT_PALMS
    if (distance > limit) {
      x *= limit / distance
      y *= limit / distance
    }
    // Depth is not predicted: it is too noisy to extrapolate.
    return state.points.map((point) => ({ x: point.x + x, y: point.y + y, z: point.z }))
  }

  reset(): void {
    this.state = null
    this.velocity = STOPPED
  }
}
