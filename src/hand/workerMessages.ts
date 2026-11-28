import type { Detection } from './landmarks'

export type WorkerRequest = { type: 'detect'; image: ImageBitmap; timestampMs: number }

export type WorkerResponse =
  | { type: 'ready'; delegate: string }
  | { type: 'failed'; message: string }
  | { type: 'result'; detection: Detection | null }
  | { type: 'error'; message: string }
