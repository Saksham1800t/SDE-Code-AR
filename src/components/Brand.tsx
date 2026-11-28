import { BRAND_LOGO_URL } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import { BrandMark } from './BrandMark'
import styles from './Screen.module.css'

/**
 * The logo, name and tagline at the top of a screen. The `data-pick` names are what the
 * admin panel's page editor opens when that part is clicked in its preview.
 */
export function Brand({ experience }: { experience: ExperienceDefinition }) {
  const size = experience.design?.layout === 'left' ? 72 : 96
  return (
    <header className={styles.brand}>
      <BrandMark experience={experience} size={size} />
      <h1 className={styles.brandName} data-pick="name">
        {experience.title}
      </h1>
      {experience.tagline && (
        <p className={styles.text} data-pick="tagline">
          {experience.tagline}
        </p>
      )}
      {/* On a client's link, says whose service it is. */}
      {!experience.ours && (
        <p className={styles.powered}>
          <img src={BRAND_LOGO_URL} alt="" width="18" height="18" />
          {experience.watermark}
        </p>
      )}
    </header>
  )
}
