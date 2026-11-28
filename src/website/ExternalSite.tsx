import { useEffect, useRef } from 'react'
import { DESKTOP_PAGE_WIDTH_PX } from '../config/constants'
import styles from './ExternalSite.module.css'
import type { ViewMode } from './viewMode'

/**
 * What the embedded site may do. It may run and submit forms, but it cannot navigate
 * this page away, and browsers do not give it the camera.
 */
const SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'

/** The frame's corners, in the order the hand controls expect them. */
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left']

interface ExternalSiteProps {
  /** Must come from `parseSiteAddress`. */
  url: string
  view: ViewMode
}

/** Any other website, shown in a frame. */
export function ExternalSite({ url, view }: ExternalSiteProps) {
  const { host } = new URL(url)
  const boxRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)

  // Desktop view gives the site a computer-sized width, then shrinks it to fit.
  useEffect(() => {
    const box = boxRef.current
    const frame = frameRef.current
    if (!box || !frame) return
    const fit = () => {
      if (view !== 'desktop' || box.clientWidth === 0) {
        frame.style.cssText = ''
        return
      }
      const scale = box.clientWidth / DESKTOP_PAGE_WIDTH_PX
      frame.style.width = `${DESKTOP_PAGE_WIDTH_PX}px`
      frame.style.height = `${box.clientHeight / scale}px`
      frame.style.transform = `scale(${scale})`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [view])

  return (
    <article className={styles.site}>
      <header className={styles.header}>
        {/* Always visible, so it is clear whose page this is. */}
        <span className={styles.host}>{host}</span>
        <a className={styles.tab} href={url} target="_blank" rel="noopener noreferrer">
          Open in tab
        </a>
      </header>
      <div ref={boxRef} className={styles.viewport}>
        <iframe
          ref={frameRef}
          className={styles.frame}
          src={url}
          title={host}
          sandbox={SANDBOX}
          data-site
        />
        {CORNERS.map((corner) => (
          <i key={corner} className={styles.marker} data-corner={corner} />
        ))}
      </div>
      {/* Kept to one line, so the page gets the room. */}
      <p className={styles.note}>
        <span className={styles.touchNote}>
          Touch works outside AR. Blank or “refused”? The site blocks being shown here.
        </span>
        <span className={styles.handNote}>
          Hand controls on: point, pinch to click, two fingers to scroll.
        </span>
      </p>
    </article>
  )
}
