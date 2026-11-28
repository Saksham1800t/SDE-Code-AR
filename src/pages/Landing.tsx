import { useEffect, useState, type FormEvent } from 'react'
import styles from '../components/Screen.module.css'
import { HandTracker } from '../hand/HandTracker'
import { readLastSite } from '../utils/lastSite'
import { parseSiteAddress } from '../utils/siteAddress'

const GESTURES = [
  ['☝️', 'Point with your index finger'],
  ['🤏', 'Pinch to click'],
  ['✌️', 'Raise two fingers and move your hand to scroll'],
]

interface LandingProps {
  title: string
  /** A website named in the link that opened this page, if any. */
  sharedSite: string | null
  /** Start with the demo shop. Called straight from a tap. */
  onStart: () => void
  /** Start with another website. Called straight from a tap. */
  onOpenSite: (url: string) => void
  /** @param url the website the QR code should open, or null for the demo shop. */
  onShowQr: (url: string | null) => void
}

export function Landing({ title, sharedSite, onStart, onOpenSite, onShowQr }: LandingProps) {
  const [address, setAddress] = useState(() => sharedSite ?? readLastSite())
  const [error, setError] = useState<string | null>(null)

  // Download the hand model while the visitor reads, so tracking starts sooner.
  useEffect(() => {
    HandTracker.load().catch(() => {
      // Retried, and reported, when the experience starts.
    })
  }, [])

  const openSite = (event: FormEvent) => {
    event.preventDefault()
    const site = parseSiteAddress(address, window.location.origin)
    if (site.url === undefined) setError(site.error)
    else onOpenSite(site.url)
  }

  const showQr = () => onShowQr(parseSiteAddress(address, window.location.origin).url ?? null)

  // Whichever the visitor came for is the prominent button.
  const siteFirst = sharedSite !== null

  return (
    <main className={styles.screen}>
      <p className={styles.eyebrow}>AR Web</p>
      <h1 className={styles.title}>{title}</h1>
      <ul className={styles.gestures}>
        {GESTURES.map(([icon, text]) => (
          <li key={text}>
            <span aria-hidden="true">{icon}</span>
            {text}
          </li>
        ))}
      </ul>
      <p className={styles.text}>
        Uses your rear camera. Video is processed on your phone and never uploaded.
      </p>
      <button
        type="button"
        className={siteFirst ? styles.secondary : styles.primary}
        onClick={onStart}
      >
        {siteFirst ? 'Open the demo shop instead' : 'Start AR Experience'}
      </button>

      <form className={styles.siteForm} onSubmit={openSite} noValidate>
        <label htmlFor="site-address">Or open any website</label>
        <input
          id="site-address"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="url"
          autoCorrect="off"
          spellCheck={false}
          placeholder="wikipedia.org"
          value={address}
          aria-invalid={error !== null}
          onChange={(event) => {
            setAddress(event.target.value)
            setError(null)
          }}
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <button type="submit" className={siteFirst ? styles.primary : styles.secondary}>
          Open website in AR
        </button>
        <p className={styles.hint}>
          Some sites, including Google, YouTube and Amazon, refuse to open here. Hand
          gestures work in the demo shop and on websites that add our script; others are
          used by touch, outside AR.
        </p>
      </form>

      <button type="button" className={styles.link} onClick={showQr}>
        Show QR code for another phone
      </button>
    </main>
  )
}
