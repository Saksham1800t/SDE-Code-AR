import type { ExperienceDefinition } from '../config/experiences'
import { opensBeside, pageContact } from './pageWords'
import styles from './Screen.module.css'

/**
 * Sits at the bottom. Unless a client has changed or hidden it, it offers to set this
 * up for a visitor's own website.
 */
export function ContactCard({ experience }: { experience?: ExperienceDefinition }) {
  const contact = pageContact(experience)
  if (!contact) return null
  return (
    <aside className={styles.card} data-pick="contact">
      <p>{contact.text}</p>
      <a className={styles.secondary} href={contact.href} {...opensBeside(contact.href)}>
        {contact.button}
      </a>
    </aside>
  )
}
