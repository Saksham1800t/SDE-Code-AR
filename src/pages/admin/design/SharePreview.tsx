import { useEffect, useState } from 'react'
import type { ExperienceDefinition } from '../../../config/experiences'
import { shareWords } from '../../../shared/share'
import { experiencePath } from '../../../utils/routes'
import { drawShareCard } from '../../../utils/shareCard'
import styles from './SharePreview.module.css'

interface SharePreviewProps {
  experience: ExperienceDefinition
  /** The client's name in the list, which the title is without a display name. */
  name: string
}

/** The client's link as it might look when sent in a chat. */
export function SharePreview({ experience, name }: SharePreviewProps) {
  const { title, logo, design = {} } = experience
  const { accent, font } = design
  const [picture, setPicture] = useState<string>()

  // Drawn again only when something it shows has changed.
  useEffect(() => {
    let wanted = true
    drawShareCard({ title, logo, design: { accent, font } }).then(
      (drawn) => wanted && setPicture(drawn),
      () => wanted && setPicture(undefined),
    )
    return () => {
      wanted = false
    }
  }, [title, logo, accent, font])

  const words = shareWords(name, design)
  return (
    <main className={styles.chat}>
      <div className={styles.bubble}>
        {picture ? (
          <img src={picture} alt="" data-pick="sharePicture" />
        ) : (
          <span className={styles.waiting} />
        )}
        <div className={styles.words}>
          <b data-pick="shareTitle">{words.title}</b>
          <p data-pick="shareText">{words.description}</p>
          <small>{window.location.host}</small>
        </div>
        <span className={styles.address}>
          {window.location.origin}
          {experiencePath(experience.id)}
        </span>
      </div>
    </main>
  )
}
