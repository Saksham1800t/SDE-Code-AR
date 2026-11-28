import { encode } from 'uqr'
import { QR_QUIET_ZONE_MODULES } from '../config/constants'

/** A QR code as one SVG path on a square grid of `size` modules, margin included. */
export function qrPath(text: string): { size: number; path: string } {
  const { data, size } = encode(text, { ecc: 'M', border: QR_QUIET_ZONE_MODULES })
  // One 1×1 square per dark module.
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return { size, path }
}

/** The code as a picture file's contents, `side` pixels wide and high. */
export function qrSvgFile(text: string, side: number): string {
  const { size, path } = qrPath(text)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" ` +
    `viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path fill="#000" d="${path}"/></svg>`
  )
}
