import { qrDrawing, type QrLook } from '../utils/qrPath'

interface QrCodeProps {
  text: string
  className?: string
  look?: QrLook
}

export function QrCode({ text, className, look }: QrCodeProps) {
  const { size, path, ink, logo } = qrDrawing(text, look)
  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`QR code for ${text}`}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill={ink} shapeRendering="crispEdges" />
      {logo && (
        <image href={logo.address} x={logo.at} y={logo.at} width={logo.side} height={logo.side} />
      )}
    </svg>
  )
}
