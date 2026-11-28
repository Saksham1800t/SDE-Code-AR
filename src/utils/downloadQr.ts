import { QR_DOWNLOAD_SIDE_PX } from '../config/constants'
import { qrPath, qrSvgFile } from './qrPath'

function save(file: Blob, name: string): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  // Given a moment to start before the address is released.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export function downloadQrSvg(text: string, name: string): void {
  const file = new Blob([qrSvgFile(text, QR_DOWNLOAD_SIDE_PX)], { type: 'image/svg+xml' })
  save(file, `${name}.svg`)
}

export function downloadQrPng(text: string, name: string): void {
  const { size, path } = qrPath(text)
  // Whole pixels per module keep the edges sharp.
  const scale = Math.floor(QR_DOWNLOAD_SIDE_PX / size)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * scale
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.scale(scale, scale)
  context.fillStyle = '#000'
  context.fill(new Path2D(path))
  canvas.toBlob((file) => file && save(file, `${name}.png`), 'image/png')
}
