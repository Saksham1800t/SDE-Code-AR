import { HAND_DETECTOR_START_TIMEOUT_MS } from '../config/constants'
import { createLandmarker, firstHand } from './createLandmarker'
import type { Detection } from './landmarks'
import type { WorkerRequest, WorkerResponse } from './workerMessages'

export interface HandDetector {
  /** Finds a hand in the image. Takes ownership of the image and closes it. */
  detect(image: ImageBitmap, timestampMs: number): Promise<Detection | null>
  close(): void
}

/** Runs the model in a worker. Handles one image at a time. */
function createWorkerDetector(): Promise<HandDetector> {
  const worker = new Worker(new URL('./handWorker.ts', import.meta.url), { type: 'module' })
  let pending: {
    resolve: (detection: Detection | null) => void
    reject: (error: Error) => void
  } | null = null

  const fail = (message: string) => {
    pending?.reject(new Error(message))
    pending = null
  }

  const detector: HandDetector = {
    detect: (image, timestampMs) =>
      new Promise((resolve, reject) => {
        pending = { resolve, reject }
        const request: WorkerRequest = { type: 'detect', image, timestampMs }
        worker.postMessage(request, [image])
      }),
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
      } else if (data.type === 'result') {
        pending?.resolve(data.detection)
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
        return firstHand(model.detectForVideo(image, timestampMs))
      } finally {
        image.close()
      }
    },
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
