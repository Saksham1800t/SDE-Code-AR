import type { ExperienceDefinition } from '../config/experiences'
import styles from './Screen.module.css'

/** The experience's logo, or the initial of a client without one. */
export function BrandMark({ experience, size }: { experience: ExperienceDefinition; size: number }) {
  if (experience.logo) {
    return (
      <img
        className={styles.logo}
        src={experience.logo}
        alt=""
        width={size}
        height={size}
        data-pick="logo"
      />
    )
  }
  return (
    <span
      className={styles.initial}
      style={{ width: size, height: size, fontSize: size / 2 }}
      aria-hidden="true"
      data-pick="logo"
    >
      {[...experience.title.trim()][0]?.toUpperCase()}
    </span>
  )
}
