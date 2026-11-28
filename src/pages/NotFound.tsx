import styles from '../components/Screen.module.css'
import { HOME_EXPERIENCE_ID } from '../config/constants'
import { EXPERIENCES } from '../config/experiences'
import { experiencePath } from '../utils/routes'

/** Shown for unknown experience IDs and addresses. */
export function NotFound() {
  const home = EXPERIENCES.get(HOME_EXPERIENCE_ID)!
  return (
    <main className={`${styles.screen} ${styles.branded}`}>
      <p className={styles.eyebrow}>404</p>
      <h1 className={styles.title}>Experience not found</h1>
      <p className={styles.text}>This link does not match any AR experience.</p>
      <a className={styles.primary} href={`${experiencePath(home.id)}${window.location.search}`}>
        Open {home.title} AR
      </a>
    </main>
  )
}
