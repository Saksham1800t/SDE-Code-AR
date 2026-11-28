import type { Size } from '../ar/CoordinateMapper'
import {
  FINGER_EXTENDED_RATIO,
  HAND_LOST_GRACE_MS,
  PINCH_DEBOUNCE_MS,
  PINCH_DEPTH_WEIGHT,
  PINCH_HOLD_AFTER_MS,
  PINCH_REFERENCE_PALM_SIZE,
  PINCH_RELEASE_THRESHOLD_NORM,
  PINCH_THRESHOLD_NORM,
  TWO_FINGER_ENGAGE_MS,
  TWO_FINGER_RELEASE_MS,
} from '../config/constants'
import { LANDMARK, type Hand } from './landmarks'

export type Gesture = 'NONE' | 'POINT' | 'PINCH' | 'PINCH_HOLD' | 'TWO_FINGER'

export interface GestureReading {
  gesture: Gesture
  /** True on exactly one reading per pinch: the one that should click. */
  pinchStarted: boolean
  /** Normalized thumb-to-index distance, or null without a hand. */
  pinchDistance: number | null
  /** True while TWO_FINGER and the pose is visible, so finger movement should scroll. */
  scrolling: boolean
}

/** Distance between two landmarks in frame pixels, so x and y share one scale. */
function distanceBetween(hand: Hand, from: number, to: number, frame: Size): number {
  const a = hand[from]
  const b = hand[to]
  return Math.hypot(
    (a.x - b.x) * frame.width,
    (a.y - b.y) * frame.height,
    // MediaPipe expresses depth on the same scale as x.
    (a.z - b.z) * frame.width * PINCH_DEPTH_WEIGHT,
  )
}

// The palm is about this much longer than it is wide.
const PALM_LENGTH_PER_WIDTH = 1.25

/**
 * How large the hand appears, in frame pixels: grows as it nears the camera. Uses the
 * palm's length or width, whichever is larger, so turning the hand matters less.
 */
export function apparentHandSize(hand: Hand, frame: Size): number {
  return Math.max(
    distanceBetween(hand, LANDMARK.WRIST, LANDMARK.MIDDLE_MCP, frame),
    distanceBetween(hand, LANDMARK.INDEX_MCP, LANDMARK.LITTLE_MCP, frame) * PALM_LENGTH_PER_WIDTH,
  )
}

/** Thumb-to-index distance relative to palm size, on the thresholds' scale. */
export function measurePinch(hand: Hand, frame: Size): number | null {
  const palm = distanceBetween(hand, LANDMARK.WRIST, LANDMARK.MIDDLE_MCP, frame)
  if (palm === 0) return null
  const gap = distanceBetween(hand, LANDMARK.THUMB_TIP, LANDMARK.INDEX_TIP, frame)
  return (gap / palm) * PINCH_REFERENCE_PALM_SIZE
}

function isExtended(hand: Hand, tip: number, middleJoint: number, frame: Size): boolean {
  return (
    distanceBetween(hand, LANDMARK.WRIST, tip, frame) >
    distanceBetween(hand, LANDMARK.WRIST, middleJoint, frame) * FINGER_EXTENDED_RATIO
  )
}

/** Index and middle fingers up, ring and little fingers curled. */
function isTwoFingerPose(hand: Hand, frame: Size): boolean {
  return (
    isExtended(hand, LANDMARK.INDEX_TIP, LANDMARK.INDEX_PIP, frame) &&
    isExtended(hand, LANDMARK.MIDDLE_TIP, LANDMARK.MIDDLE_PIP, frame) &&
    !isExtended(hand, LANDMARK.RING_TIP, LANDMARK.RING_PIP, frame) &&
    !isExtended(hand, LANDMARK.LITTLE_TIP, LANDMARK.LITTLE_PIP, frame)
  )
}

/**
 * State machine that turns hand landmarks into gestures. Knows nothing about the UI.
 * An active pinch blocks two-finger scrolling, and scrolling blocks new pinches.
 */
export class GestureRecognizer {
  private pinchStartedMs: number | null = null
  private lastPinchMs = Number.NEGATIVE_INFINITY
  // A pinch only counts after the fingers have been seen apart, so a hand that
  // arrives pinched, or returns mid-pinch, cannot click.
  private armed = false
  private twoFingerSinceMs: number | null = null
  private lastTwoFingerMs = 0
  private twoFingerActive = false
  private lastSeenMs = 0
  private gesture: Gesture = 'NONE'

  update(hand: Hand | null, frame: Size, nowMs: number): GestureReading {
    if (!hand) {
      if (nowMs - this.lastSeenMs > HAND_LOST_GRACE_MS) this.reset()
      return { gesture: this.gesture, pinchStarted: false, pinchDistance: null, scrolling: false }
    }

    this.lastSeenMs = nowMs
    const distance = measurePinch(hand, frame)
    const pose =
      this.pinchStartedMs === null &&
      (distance === null || distance > PINCH_RELEASE_THRESHOLD_NORM) &&
      isTwoFingerPose(hand, frame)
    this.advanceTwoFinger(pose, nowMs)

    if (this.twoFingerActive) {
      // The fingers must be seen apart again after scrolling before they can click.
      this.armed = false
      this.gesture = 'TWO_FINGER'
      return { gesture: this.gesture, pinchStarted: false, pinchDistance: distance, scrolling: pose }
    }

    const pinchStarted = distance !== null && this.advancePinch(distance, nowMs)
    if (this.pinchStartedMs !== null) {
      this.gesture = nowMs - this.pinchStartedMs >= PINCH_HOLD_AFTER_MS ? 'PINCH_HOLD' : 'PINCH'
    } else {
      const pointing = isExtended(hand, LANDMARK.INDEX_TIP, LANDMARK.INDEX_PIP, frame)
      this.gesture = pointing ? 'POINT' : 'NONE'
    }
    return { gesture: this.gesture, pinchStarted, pinchDistance: distance, scrolling: false }
  }

  /** Forgets the current hand. The debounce timer is kept. */
  reset(): void {
    this.pinchStartedMs = null
    this.armed = false
    this.twoFingerSinceMs = null
    this.twoFingerActive = false
    this.gesture = 'NONE'
  }

  private advanceTwoFinger(pose: boolean, nowMs: number): void {
    if (pose) {
      this.twoFingerSinceMs ??= nowMs
      this.lastTwoFingerMs = nowMs
      if (nowMs - this.twoFingerSinceMs >= TWO_FINGER_ENGAGE_MS) this.twoFingerActive = true
      return
    }
    this.twoFingerSinceMs = null
    if (nowMs - this.lastTwoFingerMs >= TWO_FINGER_RELEASE_MS) this.twoFingerActive = false
  }

  /** Applies hysteresis and debounce. Returns true when a new pinch starts. */
  private advancePinch(distance: number, nowMs: number): boolean {
    if (distance > PINCH_RELEASE_THRESHOLD_NORM) {
      this.pinchStartedMs = null
      this.armed = true
      return false
    }
    if (!this.armed || distance >= PINCH_THRESHOLD_NORM) return false

    // Used up even if debounced, so a too-quick pinch does not click late.
    this.armed = false
    if (nowMs - this.lastPinchMs < PINCH_DEBOUNCE_MS) return false
    this.lastPinchMs = nowMs
    this.pinchStartedMs = nowMs
    return true
  }
}
