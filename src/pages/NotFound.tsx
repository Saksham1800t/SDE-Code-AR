import styles from '../components/Screen.module.css'
import { BRAND_NAME } from '../config/constants'

/** Shown for unknown experience IDs and addresses. */
export function NotFound() {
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
