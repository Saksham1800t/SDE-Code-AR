import { QR_SCAN_INTERVAL_MS } from '../config/constants'
import type { FrameSource } from '../hand/frameSource'
import type { Size } from '../ar/CoordinateMapper'
import type { QrResponse } from './qrMessages'
import type { FoundCode } from './readCodes'

/**
 * Looks for codes in camera frames, one frame at a time, until the returned function
 * is called. `onFailure` is told once if codes cannot be read at all.
 */
export function watchCodes(
  source: FrameSource,
  onCodes: (codes: FoundCode[], frame: Size) => void,
  onFailure: (error: Error) => void,
): () => void {
  let worker: Worker
  try {
    worker = new Worker(new URL('./qrWorker.ts', import.meta.url), { type: 'module' })
  } catch (error) {
    // Told a moment later, as every other failure is: the experience carries on.
    const failure = error instanceof Error ? error : new Error(String(error))
    const telling = setTimeout(() => onFailure(failure))
    return () => clearTimeout(telling)
  }
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The size of the frame the worker holds. */
  let frame: Size = { width: 0, height: 0 }

  const stop = () => {
    stopped = true
    clearTimeout(timer)
    worker.terminate()
  }
  const fail = (message: string) => {
    if (stopped) return
    stop()
    onFailure(new Error(message))
  }
  const later = () => {
    timer = setTimeout(look, QR_SCAN_INTERVAL_MS)
  }
  const look = async () => {
    try {
      const next = await source.capture()
      if (stopped) return next?.image.close()
      if (!next) return later() // no new picture yet
      frame = { width: next.width, height: next.height }
      worker.postMessage({ image: next.image }, [next.image])
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error))
    }
  }

  worker.addEventListener('message', ({ data }: MessageEvent<QrResponse>) => {
    if (stopped) return
    if (data.type === 'failed') return fail(data.message)
    onCodes(data.codes, frame)
    later()
  })
  worker.addEventListener('error', (event) => fail(event.message || 'The code reader stopped'))
  void look()
  return stop
}
