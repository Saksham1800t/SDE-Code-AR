import { useState } from 'react'
import { QrCode } from '../../components/QrCode'
import type { Client } from '../../shared/admin'
import { updateClient, type AdminError } from '../../utils/adminApi'
import { downloadQrPng, downloadQrSvg } from '../../utils/downloadQr'
import { experiencePath } from '../../utils/routes'
import styles from './Admin.module.css'
import { ClientName } from './ClientName'
import { TestResult } from './TestResult'
import { useSiteTest } from './useSiteTest'

interface ClientDetailProps {
  client: Client
  onChanged: (client: Client) => void
  onEdit: () => void
  /** Opens the page editor. */
  onDesign: () => void
  onError: (error: AdminError) => void
}

/** The website's host name, or the whole text if someone stored a broken address. */
function hostOf(address: string): string {
  try {
    return new URL(address).host
  } catch {
    return address
  }
}

/** One client: its QR code and link, a test of its website, and pausing. */
export function ClientDetail({ client, onChanged, onEdit, onDesign, onError }: ClientDetailProps) {
  const link = `${window.location.origin}${experiencePath(client.code)}`
  const file = `ar-qr-${client.code}`
  const { test, run } = useSiteTest()
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  const paused = client.status === 'paused'

  const copy = () => {
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setCopied(false), // the link can still be selected by hand
    )
  }

  const togglePause = async () => {
    const question = `Pause ${client.name}? Its link stops working until you resume it.`
    if (!paused && !window.confirm(question)) return
    setSaving(true)
    const result = await updateClient(client.code, { status: paused ? 'active' : 'paused' })
    setSaving(false)
    if (result.ok) onChanged(result.value.client)
    else onError(result.error)
  }

  return (
    <div className={styles.detail}>
      <div className={styles.heading}>
        <ClientName client={client} second={hostOf(client.siteUrl)} />
        <span className={`${styles.pill} ${paused ? styles.paused : styles.active}`}>
          {paused ? 'Paused' : 'Active'}
        </span>
      </div>

      <div className={styles.qr}>
        <QrCode text={link} className={styles.code} />
        <div className={styles.downloads}>
          <button type="button" onClick={() => downloadQrPng(link, file)}>
            PNG
          </button>
          <button type="button" onClick={() => downloadQrSvg(link, file)}>
            SVG
          </button>
        </div>
      </div>

      <div className={styles.link}>
        <a href={link} target="_blank" rel="noopener noreferrer">
          {link.replace(/^https?:\/\//, '')}
        </a>
        <button type="button" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <TestResult test={test} />

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          disabled={test?.phase === 'running'}
          onClick={() => run(client.siteUrl)}
        >
          {test ? 'Test again' : 'Test website'}
        </button>
        <button type="button" onClick={onDesign}>
          Design page
        </button>
        <button type="button" onClick={onEdit}>
          Edit
        </button>
        <button type="button" disabled={saving} onClick={togglePause}>
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
    </div>
  )
}
