/** Reads QR codes away from the page, so that the picture on screen does not stutter. */
import { prepareZXingModule } from 'zxing-wasm/reader'
// Served by this app: left alone, the library would fetch it from another website.
import readerAddress from 'zxing-wasm/reader/zxing_reader.wasm?url'
import type { QrRequest, QrResponse } from './qrMessages'
import { readCodes } from './readCodes'

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? readerAddress : prefix + path,
  },
})

const canvas = new OffscreenCanvas(1, 1)
const context = canvas.getContext('2d', { willReadFrequently: true })

const answer = (response: QrResponse) => self.postMessage(response)

self.addEventListener('message', async ({ data: { image } }: MessageEvent<QrRequest>) => {
  try {
    if (!context) throw new Error('No drawing surface')
    canvas.width = image.width
    canvas.height = image.height
    context.drawImage(image, 0, 0)
    const picture = context.getImageData(0, 0, canvas.width, canvas.height)
    answer({ type: 'codes', codes: await readCodes(picture) })
  } catch (error) {
    answer({ type: 'failed', message: error instanceof Error ? error.message : String(error) })
  } finally {
    image.close()
  }
})
