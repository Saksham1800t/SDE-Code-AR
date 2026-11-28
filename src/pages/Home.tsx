import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BRAND_LOGO_URL, BRAND_NAME, EXAMPLE_CODE, HOME_TITLE } from '../config/constants'
import { FIRST_SAMPLE, GESTURES, NEEDS, QUESTIONS, SAMPLES, USES } from '../home/content'
import { HomeDemo } from '../home/HomeDemo'
import { contactLink } from '../utils/contactLink'
import { experiencePath } from '../utils/routes'
import styles from './Home.module.css'

const unchanging = () => () => {}

/**
 * `/`: what SDE View is, with a demo, examples and a way to reach us. Its text is also
 * built into the page file (see `home/prerender.tsx`), so it must render without a
 * browser.
 */
export function Home() {
  const [sample, setSample] = useState(FIRST_SAMPLE)
  const demo = useRef<{ present: () => void }>(null)
  // The query flags, such as `?debug=1`, stay with the visitor.
  const query = useSyncExternalStore(
    unchanging,
    () => window.location.search,
    () => '',
  )

  useEffect(() => {
    document.title = HOME_TITLE
    // The phone's address bar takes the colour of this page, which is light.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f7f6f2')
  }, [])

  const example = `${experiencePath(EXAMPLE_CODE)}${query}`
  const contact = contactLink()

  const see = (index: number) => {
    setSample(index)
    demo.current?.present()
  }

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
              {BRAND_NAME} shows your website in augmented reality. Visitors scan a QR code
              with their phone and move your website with their bare hand.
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

          <HomeDemo ref={demo} sample={sample} onSample={setSample} />

          {/* All are in the page, so that search engines read each one. */}
          <div aria-live="polite">
            {SAMPLES.map(({ label, flowTitle, steps }, index) => (
              <section key={label} className={styles.flow} hidden={index !== sample}>
                <h2>{flowTitle}</h2>
                <ol className={styles.steps}>
                  {steps.map(([title, text], step) => (
                    <li key={title}>
                      <b aria-hidden="true">{step + 1}</b>
                      <div>
                        <strong>{title}</strong>
                        <span>{text}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>

          <section className={styles.block}>
            <h2>Control your website by hand</h2>
            <p>No headset and no controller: the phone camera follows the visitor’s hand.</p>
            <ul className={styles.gestures}>
              {GESTURES.map(({ picture, title, text }) => (
                <li key={title}>
                  <img
                    src={picture}
                    alt={`A hand making the ${title.toLowerCase()} gesture`}
                    width="660"
                    height="540"
                    loading="lazy"
                  />
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.block}>
            <h2>Where a QR code can take your website</h2>
            <p>Print one code and open an augmented reality view of your site from anywhere.</p>
            <ul className={styles.uses}>
              {USES.map((use) => (
                <li key={use.title}>
                  <img src={use.picture} alt={use.drawing} width="360" height="230" loading="lazy" />
                  <div>
                    <h3>{use.title}</h3>
                    <p>{use.text}</p>
                    <p className={styles.example}>
                      <strong>Example</strong> {use.example}
                    </p>
                    <button type="button" onClick={() => see(use.sample)}>
                      See it in the demo
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.block}>
            <h2>What your website needs</h2>
            <p>Your website stays where it is. Nothing has to be rebuilt.</p>
            <ul className={styles.needs}>
              {NEEDS.map(([title, text]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.block}>
            <h2>Questions</h2>
            {QUESTIONS.map(([question, answer], index) => (
              <details key={question} open={index === 0}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>

          <aside className={styles.offer}>
            <h2>Want your website in {BRAND_NAME}?</h2>
            <p>Send us its address and we will set it up.</p>
            <a className={styles.button} href={contact}>
              Contact us
            </a>
          </aside>
        </main>

        <footer className={styles.foot}>{BRAND_NAME} · Needs an Android phone with Chrome.</footer>
      </div>
    </div>
  )
}
