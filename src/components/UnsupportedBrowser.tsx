import type { SupportIssue } from '../utils/deviceSupport'
import styles from './Screen.module.css'

const ISSUE_COPY: Record<SupportIssue, { title: string; text: string }> = {
  'not-android': {
    title: 'Open this on an Android phone',
    text: 'This AR experience runs in Google Chrome on Android. If you are on Android, turn off "Desktop site" in the Chrome menu.',
  },
  'not-chrome': {
    title: 'Open this in Google Chrome',
    text: 'Your current browser is not supported. Open the page in Chrome, or copy the link below and paste it there.',
  },
  'insecure-context': {
    title: 'A secure connection is required',
    text: 'The camera only works over HTTPS (or on localhost). Open the https:// version of this link.',
  },
  'no-camera-api': {
    title: 'Camera not available',
    text: 'This browser does not give web pages access to the camera. Update Google Chrome and try again.',
  },
}

/** An Android link that hands the current page to Google Chrome. */
function chromeIntentUrl({ protocol, host, pathname, search }: Location): string {
  const scheme = protocol.replace(':', '')
  return `intent://${host}${pathname}${search}#Intent;scheme=${scheme};package=com.android.chrome;end`
}

interface UnsupportedBrowserProps {
  issue: SupportIssue
  onShowQr: () => void
}

/** Gate screen shown when the device or browser cannot run the experience. */
export function UnsupportedBrowser({ issue, onShowQr }: UnsupportedBrowserProps) {
  const { title, text } = ISSUE_COPY[issue]
  const onAndroid = /Android/i.test(navigator.userAgent)
  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{text}</p>
      {issue === 'not-chrome' && onAndroid && (
        <a className={styles.primary} href={chromeIntentUrl(window.location)}>
          Open in Chrome
        </a>
      )}
      {issue === 'not-android' && (
        <button type="button" className={styles.primary} onClick={onShowQr}>
          Show QR code
        </button>
      )}
      <p className={styles.url}>{window.location.href}</p>
    </main>
  )
}
