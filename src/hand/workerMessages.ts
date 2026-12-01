import type { Detection } from './landmarks'

export type WorkerRequest =
  | { type: 'detect'; image: ImageBitmap; timestampMs: number }
  /** How many hands to look for from now on. */
  | { type: 'hands'; count: number }

export type WorkerResponse =
  | { type: 'ready'; delegate: string }
  | { type: 'failed'; message: string }
  | { type: 'result'; hands: Detection[] }
  | { type: 'hands-set' }
  | { type: 'error'; message: string }
