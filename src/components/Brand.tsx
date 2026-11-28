import { BRAND_LOGO_URL } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import { BrandMark } from './BrandMark'
import styles from './Screen.module.css'

/** The logo, name and tagline at the top of a screen. */
export function Brand({ experience }: { experience: ExperienceDefinition }) {
  return (
    <header className={styles.brand}>
      <BrandMark experience={experience} size={96} />
      <h1 className={styles.brandName}>{experience.title}</h1>
      <p className={styles.text}>{experience.tagline}</p>
      {/* On a client's link, says whose service it is. */}
      {!experience.logo && (
        <p className={styles.powered}>
          <img src={BRAND_LOGO_URL} alt="" width="18" height="18" />
          {experience.watermark}
        </p>
      )}
    </header>
  )
}
