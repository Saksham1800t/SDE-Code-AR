import { useEffect } from 'react'
import { BRAND_LOGO_URL, BRAND_NAME, EXAMPLE_CODE } from '../config/constants'
import { contactLink } from '../utils/contactLink'
import { experiencePath } from '../utils/routes'
import styles from './Home.module.css'

const STEPS = [
  ['We add your website', 'Send us its address. We set it up.'],
  ['You get a link and QR code', 'Print it or share it anywhere.'],
  ['Visitors scan and explore', 'It opens over their camera view.'],
]

/** A drawing of a website standing in a room, with the app's move bar and resize arc. */
function Picture() {
  return (
    <div className={styles.scene}>
      <div className={styles.floor} />
      <div className={styles.shadow} />
      <div className={styles.window}>
        <div className={styles.bar}>
          <i />
          <i />
          <i />
          <span>yourwebsite.com</span>
        </div>
        <div className={styles.content}>
          <div className={styles.banner} />
          <div className={styles.line} />
          <div className={styles.line} />
          <div className={styles.tiles}>
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className={styles.arc} />
        <div className={styles.cursor} />
      </div>
      <div className={styles.handle} />
    </div>
  )
}

/** `/`: what SDE View is, with a live example and a way to reach us. */
export function Home() {
  useEffect(() => {
    document.title = BRAND_NAME
    // The phone's address bar takes the colour of this page, which is light.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f7f6f2')
  }, [])

  // The query flags, such as `?debug=1`, stay with the visitor.
  const example = `${experiencePath(EXAMPLE_CODE)}${window.location.search}`
  const contact = contactLink()

  return (
    <div className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.top}>
          <p className={styles.brand}>
            <img src={BRAND_LOGO_URL} alt="" width="26" height="26" />
            {BRAND_NAME}
          </p>
          <a className={`${styles.button} ${styles.outline} ${styles.wideOnly}`} href={contact}>
            Contact us
          </a>
        </header>

        <main className={styles.main}>
          <section className={styles.intro}>
            <h1>Your website, floating in the room.</h1>
            <p>
              {BRAND_NAME} shows your website in augmented reality. Visitors scan a code and
              move it with their bare hand.
            </p>
            <div className={styles.buttons}>
              <a className={`${styles.button} ${styles.solid}`} href={example}>
                Try it
              </a>
              <a className={`${styles.button} ${styles.outline} ${styles.wideOnly}`} href={contact}>
                Contact us
              </a>
            </div>
          </section>

          <div className={styles.stage} aria-hidden="true">
            <Picture />
          </div>

          <ol className={styles.steps}>
            {STEPS.map(([title, text], index) => (
              <li key={title}>
                <b aria-hidden="true">{index + 1}</b>
                <div>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              </li>
            ))}
          </ol>

          <div className={styles.end}>
            <a className={`${styles.button} ${styles.outline}`} href={contact}>
              Contact us
            </a>
            <small>Needs an Android phone with Chrome.</small>
          </div>
        </main>
      </div>
    </div>
  )
}
