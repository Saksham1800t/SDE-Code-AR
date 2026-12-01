import { HAND_DETECTOR_START_TIMEOUT_MS } from '../config/constants'
import { createLandmarker, readHands } from './createLandmarker'
import type { Detection } from './landmarks'
import type { WorkerRequest, WorkerResponse } from './workerMessages'

export interface HandDetector {
  /** Finds the hands in the image. Takes ownership of the image and closes it. */
  detect(image: ImageBitmap, timestampMs: number): Promise<Detection[]>
  /** How many hands to look for from now on. */
  setHands(count: number): Promise<void>
  close(): void
}

/** Runs the model in a worker. Handles one request at a time. */
function createWorkerDetector(): Promise<HandDetector> {
  const worker = new Worker(new URL('./handWorker.ts', import.meta.url), { type: 'module' })
  let pending: {
    resolve: (hands: Detection[]) => void
    reject: (error: Error) => void
  } | null = null

  const fail = (message: string) => {
    pending?.reject(new Error(message))
    pending = null
  }

  const ask = (request: WorkerRequest, transfer: Transferable[] = []) =>
    new Promise<Detection[]>((resolve, reject) => {
      pending = { resolve, reject }
      worker.postMessage(request, transfer)
    })

  const detector: HandDetector = {
    detect: (image, timestampMs) => ask({ type: 'detect', image, timestampMs }, [image]),
    setHands: async (count) => {
      await ask({ type: 'hands', count })
    },
    close: () => {
      worker.terminate()
      fail('Hand detector closed')
    },
  }

  return new Promise((resolve, reject) => {
    const giveUp = (message: string) => {
      clearTimeout(timeout)
      worker.terminate()
      reject(new Error(message))
    }
    const timeout = setTimeout(() => giveUp('Worker did not start'), HAND_DETECTOR_START_TIMEOUT_MS)

    worker.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === 'ready') {
        clearTimeout(timeout)
        console.info(`Hand tracking ready (worker, ${data.delegate})`)
        resolve(detector)
      } else if (data.type === 'failed') {
        giveUp(data.message)
      } else if (data.type === 'result' || data.type === 'hands-set') {
        pending?.resolve(data.type === 'result' ? data.hands : [])
        pending = null
      } else {
        fail(data.message)
      }
    })
    worker.addEventListener('error', (event) => {
      fail(event.message)
      giveUp(event.message || 'Worker failed')
    })
  })
}

/** Runs the model on the page itself: slower to render, used if the worker cannot. */
async function createPageDetector(): Promise<HandDetector> {
  const { model, delegate } = await createLandmarker({ useModule: false })
  console.info(`Hand tracking ready (page, ${delegate})`)
  return {
    detect: async (image, timestampMs) => {
      try {
        return readHands(model.detectForVideo(image, timestampMs))
      } finally {
        image.close()
      }
    },
    setHands: (count) => model.setOptions({ numHands: count }),
    close: () => model.close(),
  }
}

export async function createHandDetector(): Promise<HandDetector> {
  try {
    return await createWorkerDetector()
  } catch (error) {
    console.warn('Hand tracking worker unavailable, running on the page instead', error)
    return createPageDetector()
  }
}
