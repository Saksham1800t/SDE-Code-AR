import { useEffect } from 'react'
import { Brand } from '../components/Brand'
import { ContactCard } from '../components/ContactCard'
import { LinkButtons } from '../components/LinkButtons'
import { pageLook } from '../components/pageLook'
import { GESTURES, SIGNS, signPicture, START_BUTTON } from '../components/pageWords'
import styles from '../components/Screen.module.css'
import type { ExperienceDefinition } from '../config/experiences'
import { HandTracker } from '../hand/HandTracker'

interface LandingProps {
  experience: ExperienceDefinition
  /** Called straight from a tap, which opening AR needs. */
  onStart: () => void
  /** Only being looked at, in the admin panel: nothing is prepared. */
  preview?: boolean
}

/** The start screen, on a phone that can run the experience. */
export function Landing({ experience, onStart, preview }: LandingProps) {
  // Download the hand model while the visitor reads, so tracking starts sooner.
  useEffect(() => {
    if (preview) return
    HandTracker.load().catch(() => {
      // Retried, and reported, when the experience starts.
    })
  }, [preview])

  return (
    <main
      className={`${styles.screen} ${styles.branded}`}
      {...pageLook(experience)}
      data-layout={experience.design?.layout}
      data-pick="background"
    >
      <Brand experience={experience} />
      <button type="button" className={styles.primary} onClick={onStart} data-pick="button">
        {experience.design?.buttonText ?? START_BUTTON}
      </button>
      <LinkButtons links={experience.design?.links} />
      {!experience.design?.hideGestures && (
        <ul className={styles.gestures} data-pick="gestures">
          {GESTURES.map(({ id, picture, title, caption }) => (
            <li key={id}>
              {/* The words below say what the picture shows. */}
              <img src={picture} alt="" width="660" height="540" />
              <p>
                <strong>{title}</strong> {experience.design?.captions?.[id] ?? caption}
              </p>
            </li>
          ))}
        </ul>
      )}
      {!experience.design?.hideGestures && experience.design?.extraGestures && (
        <ul className={styles.signs} aria-label="More hand signs" data-pick="extraGestures">
          {experience.design.extraGestures.map((sign) => (
            <li key={sign}>
              <img src={signPicture(sign)} alt="" width="320" height="320" />
              <p>
                <strong>{SIGNS[sign].name}</strong> {SIGNS[sign].does}
              </p>
            </li>
          ))}
        </ul>
      )}
      <ContactCard experience={experience} />
      <p className={styles.hint}>Your camera video stays on your phone.</p>
    </main>
  )
}
