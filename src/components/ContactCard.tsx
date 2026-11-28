import { contactLink } from '../utils/contactLink'
import styles from './Screen.module.css'

/** The offer to set this up for a visitor's own website. Sits at the bottom. */
export function ContactCard() {
  return (
    <aside className={styles.card}>
      <p>Want your website to work like this?</p>
      <a className={styles.secondary} href={contactLink()}>
        Contact us
      </a>
    </aside>
  )
}
