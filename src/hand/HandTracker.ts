import type { Size } from '../ar/CoordinateMapper'
import {
  HAND_IDLE_AFTER_MS,
  HAND_IDLE_TRACKING_FPS,
  HAND_TRACKING_MAX_CONSECUTIVE_ERRORS,
  HAND_TRACKING_MIN_IDLE_MS,
  HAND_TRACKING_TARGET_FPS,
} from '../config/constants'
import type { CameraFrame, FrameSource } from './frameSource'
import { createHandDetector, type HandDetector } from './HandDetector'
import type { Detection } from './landmarks'

// One detector per page: loading is expensive, and MediaPipe's loader is not safe
// to run twice at the same time.
let sharedDetector: Promise<HandDetector> | null = null
// Detection requests are serialized, even across stop() and start().
let detectionQueue: Promise<unknown> = Promise.resolve()

function loadDetector(): Promise<HandDetector> {
  sharedDetector ??= createHandDetector().catch((error: unknown) => {
    sharedDetector = null // allow a later retry
    throw error
  })
  return sharedDetector
}

function detectInTurn(detector: HandDetector, frame: CameraFrame, timestampMs: number) {
  const result = detectionQueue.then(() => detector.detect(frame.image, timestampMs))
  detectionQueue = result.catch(() => {})
  return result
}

interface HandTrackerCallbacks {
  /** The hands one inference found, with its camera frame's size and time. */
  onResult: (hands: Detection[], frame: Size, capturedMs: number) => void
  /** Tracking keeps failing; the loop has stopped. */
  onFailure: (error: unknown) => void
}

/**
 * Feeds camera frames to MediaPipe in its own loop, one frame at a time and
 * independent of rendering: up to HAND_TRACKING_TARGET_FPS, less with no hand.
 */
export class HandTracker {
  private readonly detector: HandDetector
  private timer: ReturnType<typeof setTimeout> | undefined
  // Bumped by stop(), so work that is mid-flight is ignored and not rescheduled.
  private generation = 0

  private constructor(detector: HandDetector) {
    this.detector = detector
  }

  /** Starts downloading and initializing the model ahead of time. */
  static async load(): Promise<HandTracker> {
    return new HandTracker(await loadDetector())
  }

  /** How many hands to look for. Takes its turn among the detections. */
  setHands(count: number): Promise<void> {
    const done = detectionQueue.then(() => this.detector.setHands(count))
    detectionQueue = done.catch(() => {})
    return done
  }

  start(source: FrameSource, { onResult, onFailure }: HandTrackerCallbacks): void {
    this.stop()
    const generation = this.generation
    let consecutiveErrors = 0
    let lastHandMs = performance.now()
    /** Full rate while there is a hand (or one just left), slower after that. */
    const intervalMs = () =>
      1000 /
      (performance.now() - lastHandMs < HAND_IDLE_AFTER_MS
        ? HAND_TRACKING_TARGET_FPS
        : HAND_IDLE_TRACKING_FPS)

    const schedule = (delayMs: number) => {
      if (generation === this.generation) this.timer = setTimeout(tick, delayMs)
    }

    const tick = async () => {
      const startedAt = performance.now()
      try {
        const frame = await source.capture()
        if (generation !== this.generation) {
          frame?.image.close()
          return
        }
        if (!frame) {
          schedule(HAND_TRACKING_MIN_IDLE_MS)
          return
        }
        const { width, height, capturedMs } = frame
        const hands = await detectInTurn(this.detector, frame, performance.now())
        if (generation !== this.generation) return
        consecutiveErrors = 0
        if (hands.length) lastHandMs = performance.now()
        onResult(hands, { width, height }, capturedMs)
      } catch (error) {
        if (generation !== this.generation) return
        consecutiveErrors += 1
        if (consecutiveErrors >= HAND_TRACKING_MAX_CONSECUTIVE_ERRORS) {
          this.discardDetector()
          onFailure(error)
          return
        }
      }
      const elapsedMs = performance.now() - startedAt
      schedule(Math.max(intervalMs() - elapsedMs, HAND_TRACKING_MIN_IDLE_MS))
    }

    schedule(0)
  }

  stop(): void {
    this.generation += 1
    clearTimeout(this.timer)
  }

  /** Drops a broken detector so the next load() builds a fresh one. */
  private discardDetector(): void {
    this.stop()
    sharedDetector = null
    this.detector.close()
  }
}
