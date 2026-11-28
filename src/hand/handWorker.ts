// Runs MediaPipe off the page's main thread, so inference never stalls rendering.
import { createLandmarker, firstHand, type Landmarker } from './createLandmarker'
import type { WorkerRequest, WorkerResponse } from './workerMessages'

// The page's Content-Security-Policy does not reach workers, so the rule is repeated
// here: same-origin requests only. This blocks MediaPipe's usage metrics.
const sameOriginFetch = self.fetch.bind(self)
self.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input, self.location.href)
  if (url.origin !== self.location.origin) {
    console.info(`Blocked request to ${url.origin}`)
    return Promise.reject(new TypeError(`Blocked request to ${url.origin}`))
  }
  return sameOriginFetch(input, init)
}

// MediaPipe loads its runtime with this hook. Built from a string so that the
// bundler leaves the import alone: the file is served as-is from public/.
Object.assign(self, { import: new Function('url', 'return import(url)') })

const reply = (message: WorkerResponse) => self.postMessage(message)
const describe = (error: unknown) => (error instanceof Error ? error.message : String(error))

let landmarker: Landmarker | null = null

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const { image, timestampMs } = event.data
  try {
    const detection = firstHand(landmarker!.model.detectForVideo(image, timestampMs))
    reply({ type: 'result', detection })
  } catch (error) {
    reply({ type: 'error', message: describe(error) })
  } finally {
    image.close()
  }
})

createLandmarker({ useModule: true, canvas: new OffscreenCanvas(1, 1) }).then(
  (created) => {
    landmarker = created
    reply({ type: 'ready', delegate: created.delegate })
  },
  (error: unknown) => reply({ type: 'failed', message: describe(error) }),
)
