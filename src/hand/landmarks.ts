/** A point normalized to the camera frame: x and y in [0, 1], z relative to the wrist. */
export interface Landmark {
  x: number
  y: number
  z: number
}

/** The 21 points of one hand, in MediaPipe order. */
export type Hand = readonly Landmark[]

/** Which of the person's hands it is. */
export type Side = 'left' | 'right'

/** One tracking result with a hand in it. */
export interface Detection {
  hand: Hand
  side: Side
}

export interface HandFrame {
  /** Smoothed landmarks, or null when no hand is visible. */
  hand: Hand | null
  /** The same landmarks as measured, before smoothing. */
  raw: Hand | null
  side: Side | null
  /** When the camera picture behind them was taken (`performance.now()` time). */
  capturedMs: number
  /** Pixel size of the camera frame, or null for the "cleared" frame sent when tracking stops. */
  frameSize: { width: number; height: number } | null
  /** A second hand, as measured, where two are tracked. */
  other?: Detection | null
}

export const LANDMARK = {
  WRIST: 0,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_TIP: 12,
  RING_PIP: 14,
  RING_TIP: 16,
  LITTLE_MCP: 17,
  LITTLE_PIP: 18,
  LITTLE_TIP: 20,
} as const

/** Landmark index pairs that form the bones of the hand. */
export const HAND_BONES: ReadonlyArray<readonly [number, number]> = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle
  [9, 10], [10, 11], [11, 12],
  // Ring
  [13, 14], [14, 15], [15, 16],
  // Little
  [0, 17], [17, 18], [18, 19], [19, 20],
  // Palm
  [5, 9], [9, 13], [13, 17],
]
