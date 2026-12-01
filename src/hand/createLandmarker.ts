import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision'
import {
  HAND_MIN_DETECTION_CONFIDENCE,
  HAND_MIN_PRESENCE_CONFIDENCE,
  HAND_MIN_TRACKING_CONFIDENCE,
  HAND_MODEL_URL,
  HAND_TRACKING_DELEGATES,
  HAND_TRACKING_MAX_HANDS,
  HAND_WASM_BASE_URL,
} from '../config/constants'
import type { Detection } from './landmarks'

/** The hands of a result, as many as the model was asked to find. */
export function readHands(result: HandLandmarkerResult): Detection[] {
  return result.landmarks.map((hand, i) => {
    // The label is the person's own left or right for a camera picture that is not mirrored.
    const label = result.handedness?.[i]?.[0]?.categoryName
    return { hand, side: label === 'Left' ? 'left' : 'right' }
  })
}

export interface Landmarker {
  model: HandLandmarker
  /** The backend that worked, e.g. "GPU". */
  delegate: string
}

interface LandmarkerOptions {
  /** True inside a module worker, which loads the runtime with import(). */
  useModule: boolean
  /** Drawing surface for the GPU backend, needed where there is no DOM. */
  canvas?: OffscreenCanvas
}

export async function createLandmarker({ useModule, canvas }: LandmarkerOptions): Promise<Landmarker> {
  // Loaded on demand so the landing screen does not pay for MediaPipe.
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(HAND_WASM_BASE_URL, useModule)

  let failure: unknown
  for (const delegate of HAND_TRACKING_DELEGATES) {
    try {
      const model = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
        canvas,
        runningMode: 'VIDEO',
        numHands: HAND_TRACKING_MAX_HANDS,
        minHandDetectionConfidence: HAND_MIN_DETECTION_CONFIDENCE,
        minHandPresenceConfidence: HAND_MIN_PRESENCE_CONFIDENCE,
        minTrackingConfidence: HAND_MIN_TRACKING_CONFIDENCE,
      })
      return { model, delegate }
    } catch (error) {
      console.warn(`Hand tracking could not start on ${delegate}`, error)
      failure = error
    }
  }
  throw failure
}
