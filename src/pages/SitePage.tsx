import type { ComponentType } from 'react'
import styles from './SitePage.module.css'

/** A demo website on its own, outside any AR experience. */
export function SitePage({ site: Site }: { site: ComponentType }) {
  return (
    <main className={styles.page}>
      <Site />
    </main>
  )
}
