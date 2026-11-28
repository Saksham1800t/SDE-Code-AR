import { useEffect, useMemo, useState } from 'react'
import { brandBrowserTab } from '../components/pageLook'
import { PausedScreen } from '../components/PausedScreen'
import styles from '../components/Screen.module.css'
import { clientExperience, pausedLook } from '../config/experiences'
import { loadClient, type ClientResult } from '../utils/loadClient'
import { ExperienceEntry } from './ExperienceEntry'
import { NotFound } from './NotFound'

/** `/e/<code>` for a client: looks the link up, then shows that client's website. */
export function ClientEntry({ code }: { code: string }) {
  /** Null while the server is being asked. */
  const [result, setResult] = useState<ClientResult | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadClient(code, controller.signal).then((next) => {
      if (!controller.signal.aborted) setResult(next)
    })
    return () => controller.abort()
  }, [code, attempt])

  const reply = result?.kind === 'found' ? result.reply : null
  const experience = useMemo(
    () => (reply?.status === 'active' ? clientExperience(code, reply) : null),
    [code, reply],
  )

  const paused = useMemo(
    () => (reply?.status === 'paused' ? pausedLook(code, reply) : null),
    [code, reply],
  )
  useEffect(() => {
    if (paused) brandBrowserTab(paused)
  }, [paused])

  if (experience) return <ExperienceEntry experience={experience} />
  if (result?.kind === 'missing') return <NotFound />

  if (!result) {
    return (
      <main className={`${styles.screen} ${styles.branded}`}>
        <div className={styles.spinner} aria-hidden="true" />
        <h1 className={styles.title}>Opening</h1>
      </main>
    )
  }

  if (paused) return <PausedScreen look={paused} />

  const retry = () => {
    setResult(null)
    setAttempt((value) => value + 1)
  }
  return (
    <main className={`${styles.screen} ${styles.branded}`} role="alert">
      <h1 className={styles.title}>Could not open this link</h1>
      <p className={styles.text}>Check your internet connection, then try again.</p>
      <button type="button" className={styles.primary} onClick={retry}>
        Try again
      </button>
    </main>
  )
}
