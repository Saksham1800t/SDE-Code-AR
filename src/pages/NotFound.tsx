import { useEffect } from 'react'
import styles from '../components/Screen.module.css'
import { BRAND_NAME } from '../config/constants'

/** Shown for unknown experience IDs and addresses. */
export function NotFound() {
  // The server answers every address with the app, so say here that this is no page.
  useEffect(() => {
    document.title = 'Experience not found'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.append(robots)
    return () => robots.remove()
  }, [])

  return (
    <main className={`${styles.screen} ${styles.branded}`}>
      <p className={styles.eyebrow}>404</p>
      <h1 className={styles.title}>Experience not found</h1>
      <p className={styles.text}>This link does not match any AR experience.</p>
      <a className={styles.primary} href={`/${window.location.search}`}>
        Go to {BRAND_NAME}
      </a>
    </main>
  )
}
