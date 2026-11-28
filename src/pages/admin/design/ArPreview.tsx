/**
 * A drawing of the AR view for the page editor, which has no camera: a room, a website
 * window and a hand, with the real badge, pointer and buttons.
 */
import type { CSSProperties } from 'react'
import cursor from '../../../components/HandCursor.module.css'
import { arLook } from '../../../components/pageLook'
import { Watermark } from '../../../components/Watermark'
import type { ExperienceDefinition } from '../../../config/experiences'
import screen from '../../Experience.module.css'
import styles from './ArPreview.module.css'

export function ArPreview({ experience }: { experience: ExperienceDefinition }) {
  const look = arLook(experience)
  const desktop = experience.view !== 'mobile'
  return (
    <div className={screen.stage} style={look.stage} data-pick="background">
      <div className={styles.wall} />
      <div className={styles.shelf} />
      <div className={styles.table} />

      <div
        className={styles.window}
        data-view={desktop ? 'desktop' : 'mobile'}
        style={{ '--size': look.windowSize } as CSSProperties}
        data-pick="arWindow"
      >
        <div className={styles.site}>
          <p>{experience.title}</p>
          <div>
            <i />
            <i />
            <span />
          </div>
          <section>
            <b />
            <b />
            <b />
          </section>
        </div>
        <div className={styles.grab} />
      </div>

      {look.hand !== 'off' && (
        <img
          className={styles.hand}
          src="/home/hand-point.webp"
          alt=""
          data-hand={look.hand}
          data-pick="arHand"
        />
      )}
      <div className={`${cursor.cursor} ${styles.pointer}`} style={look.pointer} data-visible="true">
        <span className={cursor.ring} />
        <span className={cursor.dot} />
      </div>
      <div className={styles.target} data-pick="arCursor" />

      <Watermark experience={experience} />
      <button type="button" className={screen.exit}>
        Exit
      </button>
      <div className={screen.dock}>
        <button type="button" className={screen.action}>
          Place again
        </button>
      </div>
    </div>
  )
}
