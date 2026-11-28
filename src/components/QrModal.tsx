import { useState } from 'react'
import { encode } from 'uqr'
import { QR_QUIET_ZONE_MODULES, QUERY_FLAG_DEBUG } from '../config/constants'
import { hasQueryFlag } from '../utils/queryFlags'
import { buildShareUrl } from '../utils/shareUrl'
import styles from './QrModal.module.css'

function QrCode({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: 'M', border: QR_QUIET_ZONE_MODULES })
  // One 1×1 square per dark module.
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return (
    <svg
      className={styles.code}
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

interface QrModalProps {
  title: string
  /** Route the phone should open. */
  path: string
  onClose: () => void
}

/** Shows a QR code on a computer screen, to open the experience on a phone. */
export function QrModal({ title, path, onClose }: QrModalProps) {
  const [base, setBase] = useState(window.location.origin)
  const share = buildShareUrl(base, path, hasQueryFlag(QUERY_FLAG_DEBUG))

  return (
    <div className={styles.backdrop}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <h2 id="qr-title" className={styles.title}>
          Scan to open {title}
        </h2>
        {share ? <QrCode text={share.url} /> : <p>Enter a web address below.</p>}
        {share && <p className={styles.url}>{share.url}</p>}
        <label className={styles.field}>
          Server address the phone can reach
          <input
            type="url"
            inputMode="url"
            spellCheck={false}
            value={base}
            onChange={(event) => setBase(event.target.value)}
          />
        </label>
        {share?.warning && <p className={styles.warning}>{share.warning}</p>}
        <p className={styles.hint}>Open it in Google Chrome on Android.</p>
        <button type="button" className={styles.close} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
