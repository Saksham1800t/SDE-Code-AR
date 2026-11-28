import { BRAND_LOGO_URL } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import styles from './Screen.module.css'

/** The logo, name and tagline at the top of a screen. */
export function Brand({ experience }: { experience: ExperienceDefinition }) {
  return (
    <header className={styles.brand}>
      <img className={styles.logo} src={BRAND_LOGO_URL} alt="" width="96" height="96" />
      <h1 className={styles.brandName}>{experience.title}</h1>
      <p className={styles.text}>{experience.tagline}</p>
    </header>
  )
}
