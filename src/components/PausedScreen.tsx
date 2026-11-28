import { BRAND_LOGO_URL, CLIENT_WATERMARK_TEXT } from '../config/constants'
import { BrandMark } from './BrandMark'
import { ContactCard } from './ContactCard'
import { pageLook, type ClientLook } from './pageLook'
import { PAUSED_TITLE, pausedMessage } from './pageWords'
import styles from './Screen.module.css'

/** What a paused link shows. The `data-pick` names are for the page editor. */
export function PausedScreen({ look }: { look: ClientLook }) {
  const { title, design } = look
  return (
    <main
      className={`${styles.screen} ${styles.branded} ${styles.paused}`}
      {...pageLook(look)}
      data-pick="background"
    >
      <header className={styles.brand}>
        <BrandMark experience={look} size={96} />
        <h1 className={styles.brandName} data-pick="name">
          {title}
        </h1>
        <h2 className={styles.title} data-pick="pausedTitle">
          {design?.pausedTitle ?? PAUSED_TITLE}
        </h2>
        <p className={styles.text} data-pick="pausedText">
          {design?.pausedText ?? pausedMessage(title)}
        </p>
      </header>
      <ContactCard experience={look} />
      {!design?.hideBadge && (
        <p className={styles.powered} data-pick="badge">
          <img src={BRAND_LOGO_URL} alt="" width="18" height="18" />
          {CLIENT_WATERMARK_TEXT}
        </p>
      )}
    </main>
  )
}
