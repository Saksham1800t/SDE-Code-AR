import { BRAND_LOGO_URL } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import type { ClientLook } from './pageLook'
import styles from './Watermark.module.css'

/**
 * The badge in a corner of the camera view: ours, or the client's logo and name with
 * our credit under it. It never takes input; `data-pick` is for the page editor.
 */
export function Watermark({
  experience,
}: {
  experience: ClientLook & Pick<ExperienceDefinition, 'watermark' | 'ours'>
}) {
  const { title, logo, design, watermark, ours } = experience
  const credit = ours || !design?.hideBadge

  if (design?.arBadge !== 'client') {
    if (!credit) return null
    return (
      <div className={styles.badge} data-pick="arBadge">
        <img src={BRAND_LOGO_URL} alt="" width="22" height="22" />
        {watermark}
      </div>
    )
  }

  return (
    <div className={styles.client} data-pick="arBadge">
      <div className={styles.badge}>
        {logo ? (
          <img src={logo} alt="" width="24" height="24" />
        ) : (
          <span className={styles.initial} aria-hidden="true">
            {[...title.trim()][0]?.toUpperCase()}
          </span>
        )}
        <span className={styles.name}>{title}</span>
      </div>
      {credit && <small className={styles.credit}>{watermark}</small>}
    </div>
  )
}
