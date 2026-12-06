import type { FoundCode } from './readCodes'

export interface QrRequest {
  /** The worker closes it. */
  image: ImageBitmap
}

export type QrResponse = { type: 'codes'; codes: FoundCode[] } | { type: 'failed'; message: string }
