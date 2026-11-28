import { qrPath } from '../utils/qrPath'

export function QrCode({ text, className }: { text: string; className?: string }) {
  const { size, path } = qrPath(text)
  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR code for ${text}`}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
