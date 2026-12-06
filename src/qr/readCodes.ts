/** Finds QR codes in a picture, with their text and where their corners are. */
import { readBarcodes, type ReaderOptions } from 'zxing-wasm/reader'
import type { Point } from '../ar/CoordinateMapper'

export interface FoundCode {
  text: string
  /** In the picture's pixels, going round: top left, top right, bottom right, bottom left. */
  corners: Point[]
}

const OPTIONS: ReaderOptions = {
  formats: ['QRCode'],
  tryHarder: true,
  // Codes are dark on light: looking for the reverse only costs time.
  tryInvert: false,
  maxNumberOfSymbols: 4,
}

export async function readCodes(picture: ImageData): Promise<FoundCode[]> {
  const results = await readBarcodes(picture, OPTIONS)
  return results.map(({ text, position }) => ({
    text,
    corners: [position.topLeft, position.topRight, position.bottomRight, position.bottomLeft].map(
      ({ x, y }) => ({ x, y }),
    ),
  }))
}
