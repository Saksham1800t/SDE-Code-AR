import { useEffect } from 'react'
import { Brand } from '../components/Brand'
import { ContactCard } from '../components/ContactCard'
import { pageLook } from '../components/pageLook'
import styles from '../components/Screen.module.css'
import type { ExperienceDefinition } from '../config/experiences'
import { HandTracker } from '../hand/HandTracker'

// The front page's pictures of the app's own 3D hand.
const GESTURES = [
  ['/home/hand-point.webp', 'Point', 'to highlight'],
  ['/home/hand-pinch.webp', 'Pinch', 'to click'],
  ['/home/hand-scroll.webp', 'Two fingers', 'to scroll'],
]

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
      <button type="button" className={styles.primary} onClick={onStart} data-pick="accent">
        Open in AR
      </button>
      <ul className={styles.gestures}>
        {GESTURES.map(([picture, gesture, result]) => (
          <li key={gesture}>
            {/* The words below say what the picture shows. */}
            <img src={picture} alt="" width="660" height="540" />
            <p>
              <strong>{gesture}</strong> {result}
            </p>
          </li>
        ))}
      </ul>
      <ContactCard />
      <p className={styles.hint}>Your camera video stays on your phone.</p>
    </main>
  )
}
