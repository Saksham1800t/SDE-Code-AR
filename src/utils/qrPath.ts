import { encode } from 'uqr'
import { QR_LEAST_CONTRAST, QR_LOGO_SHARE, QR_QUIET_ZONE_MODULES } from '../config/constants'
import { readableOn } from './colour'

/** How a code is drawn, if not plain black. */
export interface QrLook {
  /** `#rrggbb`; a pale one is darkened until cameras can read it. */
  colour?: string
  /** A picture for the middle, as an address. */
  logo?: string
}

export interface QrDrawing {
  /** The grid's width and height in modules, margin included. */
  size: number
  /** The dark modules, as one SVG path. */
  path: string
  ink: string
  /** Where the logo goes, in modules, inside the white square left for it. */
  logo?: { address: string; at: number; side: number }
}

export function qrDrawing(text: string, { colour, logo }: QrLook = {}): QrDrawing {
  // With a logo over its middle, the code carries enough spare to be read without it.
  const { data, size } = encode(text, { ecc: logo ? 'H' : 'M', border: QR_QUIET_ZONE_MODULES })
  let hole = 0
  if (logo) {
    hole = Math.round((size - 2 * QR_QUIET_ZONE_MODULES) * QR_LOGO_SHARE)
    if ((size - hole) % 2) hole += 1 // so that it sits exactly in the middle
  }
  const from = (size - hole) / 2
  const covered = (at: number) => at >= from && at < from + hole
  // One 1×1 square per dark module.
  const path = data
    .flatMap((row, y) =>
      row.map((dark, x) => (dark && !(covered(x) && covered(y)) ? `M${x} ${y}h1v1h-1z` : '')),
    )
    .join('')
  return {
    size,
    path,
    ink: colour ? readableOn(colour, '#ffffff', QR_LEAST_CONTRAST) : '#000000',
    // A module of white is left around the picture.
    logo: logo ? { address: logo, at: from + 1, side: hole - 2 } : undefined,
  }
}

/**
 * The code as a picture file's contents, `side` pixels wide and high. A logo must be
 * given as a `data:` address, so that the file holds it.
 */
export function qrSvgFile(text: string, side: number, look?: QrLook): string {
  const { size, path, ink, logo } = qrDrawing(text, look)
  // `xlink:href`, which design programs understand as well as browsers.
  const picture = logo
    ? `<image x="${logo.at}" y="${logo.at}" width="${logo.side}" height="${logo.side}" xlink:href="${logo.address}"/>`
    : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${side}" height="${side}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" fill="#fff"/>` +
    `<path fill="${ink}" shape-rendering="crispEdges" d="${path}"/>${picture}</svg>`
  )
}
