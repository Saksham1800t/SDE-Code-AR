import { QR_DOWNLOAD_SIDE_PX } from '../config/constants'
import { qrDrawing, qrSvgFile, type QrLook } from './qrPath'

function save(file: Blob, name: string): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  // Given a moment to start before the address is released.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/**
 * The logo as a square PNG, ready to draw. Stored logos may be WebP, which some
 * design and printing programs cannot read inside a file.
 */
async function squareLogo(address: string): Promise<HTMLCanvasElement> {
  const picture = new Image()
  picture.src = address
  await picture.decode()
  const canvas = document.createElement('canvas')
  const side = Math.max(picture.naturalWidth, picture.naturalHeight)
  canvas.width = canvas.height = side
  canvas
    .getContext('2d')!
    .drawImage(
      picture,
      (side - picture.naturalWidth) / 2,
      (side - picture.naturalHeight) / 2,
    )
  return canvas
}

export async function downloadQrSvg(text: string, name: string, look: QrLook = {}) {
  const logo = look.logo && (await squareLogo(look.logo)).toDataURL('image/png')
  const contents = qrSvgFile(text, QR_DOWNLOAD_SIDE_PX, { ...look, logo })
  save(new Blob([contents], { type: 'image/svg+xml' }), `${name}.svg`)
}

export async function downloadQrPng(text: string, name: string, look: QrLook = {}) {
  const { size, path, ink, logo } = qrDrawing(text, look)
  const picture = logo && (await squareLogo(logo.address))
  // Whole pixels per module keep the edges sharp.
  const scale = Math.floor(QR_DOWNLOAD_SIDE_PX / size)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * scale
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.scale(scale, scale)
  context.fillStyle = ink
  context.fill(new Path2D(path))
  if (logo && picture) context.drawImage(picture, logo.at, logo.at, logo.side, logo.side)
  canvas.toBlob((file) => file && save(file, `${name}.png`), 'image/png')
}
