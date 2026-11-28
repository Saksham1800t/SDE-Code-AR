import { QUERY_FLAG_DEBUG } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import { isHandheld, type SupportIssue } from '../utils/deviceSupport'
import { hasQueryFlag } from '../utils/queryFlags'
import { experiencePath } from '../utils/routes'
import { buildShareUrl } from '../utils/shareUrl'
import { Brand } from './Brand'
import { BrandMark } from './BrandMark'
import { ContactCard } from './ContactCard'
import { LinkButtons } from './LinkButtons'
import { pageLook, qrLook } from './pageLook'
import {
  COMPUTER_HEADING,
  COMPUTER_TEXT,
  opensBeside,
  OTHER_PHONE_TEXT,
  OTHER_PHONE_TITLE,
  pageContact,
  VISIT_BUTTON,
} from './pageWords'
import { QrCode } from './QrCode'
import styles from './Screen.module.css'

const ISSUE_COPY: Record<Exclude<SupportIssue, 'not-android'>, { title: string; text: string }> = {
  'not-chrome': {
    title: 'Open this in Google Chrome',
    text: 'AR does not work in this browser. Open the page in Chrome, or copy the link below and paste it there.',
  },
  'insecure-context': {
    title: 'A secure connection is required',
    text: 'The camera only works over HTTPS (or on localhost). Open the https:// version of this link.',
  },
  'no-camera-api': {
    title: 'Camera not available',
    text: 'This browser does not give web pages access to the camera. Update Google Chrome and try again.',
  },
}

/** An Android link that hands the current page to Google Chrome. */
function chromeIntentUrl({ protocol, host, pathname, search }: Location): string {
  const scheme = protocol.replace(':', '')
  return `intent://${host}${pathname}${search}#Intent;scheme=${scheme};package=com.android.chrome;end`
}

interface UnsupportedBrowserProps {
  issue: SupportIssue
  experience: ExperienceDefinition
  /** The website itself, which every device can visit. */
  websiteUrl: string
}

/** On a computer: a code that continues on a phone. */
export function ComputerScreen({
  experience,
  websiteUrl,
}: Omit<UnsupportedBrowserProps, 'issue'>) {
  const share = buildShareUrl(
    window.location.origin,
    experiencePath(experience.id),
    hasQueryFlag(QUERY_FLAG_DEBUG),
  )
  const contact = pageContact(experience)
  const design = experience.design
  return (
    <main
      className={`${styles.screen} ${styles.branded}`}
      {...pageLook(experience)}
      data-pick="background"
    >
      <div className={styles.columns}>
        <div className={styles.column}>
          <p className={styles.lockup}>
            <BrandMark experience={experience} size={40} />
            <span data-pick="name">{experience.title}</span>
          </p>
          <h1 className={styles.headline} data-pick="computerHeading">
            {design?.computerHeading ?? (
              <>
                {COMPUTER_HEADING[0]} <em>{COMPUTER_HEADING[1]}</em>
              </>
            )}
          </h1>
          <p className={styles.text} data-pick="computerText">
            {design?.computerText ?? COMPUTER_TEXT}
          </p>
          <div className={styles.row}>
            {!design?.hideVisit && (
              <a className={styles.primary} href={websiteUrl} data-pick="visit">
                {design?.visitText ?? VISIT_BUTTON}
              </a>
            )}
            {contact && (
              <a
                className={styles.secondary}
                href={contact.href}
                {...opensBeside(contact.href)}
                data-pick="contact"
              >
                {contact.button}
              </a>
            )}
          </div>
          <p className={styles.hint}>
            Already on Android? Turn off “Desktop site” in the Chrome menu.
          </p>
        </div>
        {share && (
          <figure className={styles.scan}>
            <div data-pick="qr">
              <QrCode
                text={share.url}
                className={styles.code}
                look={qrLook(design, experience.logo)}
              />
            </div>
            {!design?.hideLink && (
              <figcaption className={styles.url} data-pick="link">
                {share.url}
              </figcaption>
            )}
            {share.warning && <p className={styles.warning}>{share.warning}</p>}
          </figure>
        )}
      </div>
    </main>
  )
}

/** Another phone, such as an iPhone, or an Android phone that needs a change. */
export function PhoneScreen({ issue, experience, websiteUrl }: UnsupportedBrowserProps) {
  const other = issue === 'not-android'
  const { title, text } = other
    ? {
        title: experience.design?.otherPhoneTitle ?? OTHER_PHONE_TITLE,
        text: experience.design?.otherPhoneText ?? OTHER_PHONE_TEXT,
      }
    : ISSUE_COPY[issue]
  const openInChrome = issue === 'not-chrome' && /Android/i.test(navigator.userAgent)

  return (
    <main
      className={`${styles.screen} ${styles.branded}`}
      {...pageLook(experience)}
      data-layout={experience.design?.layout}
      data-pick="background"
    >
      <Brand experience={experience} />
      <h2 className={styles.title} data-pick={other ? 'otherPhoneTitle' : undefined}>
        {title}
      </h2>
      <p className={styles.text} data-pick={other ? 'otherPhoneText' : undefined}>
        {text}
      </p>
      {openInChrome && (
        <a className={styles.primary} href={chromeIntentUrl(window.location)}>
          Open in Chrome
        </a>
      )}
      <a className={openInChrome ? styles.secondary : styles.primary} href={websiteUrl}>
        Visit website
      </a>
      {issue !== 'not-android' && <p className={styles.url}>{window.location.href}</p>}
      <LinkButtons links={experience.design?.links} />
      <ContactCard experience={experience} />
    </main>
  )
}

/** Shown when the device or browser cannot run the experience. */
export function UnsupportedBrowser(props: UnsupportedBrowserProps) {
  const computer = props.issue === 'not-android' && !isHandheld(navigator.userAgent)
  return computer ? <ComputerScreen {...props} /> : <PhoneScreen {...props} />
}
