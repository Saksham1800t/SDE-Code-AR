import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import styles from './Studio.module.css'

/** Outlines, in the preview only, showing what can be clicked and what is chosen. */
const MARKS = `
  [data-pick]:not([data-pick='background']) { cursor: pointer; pointer-events: auto !important }
  [data-pick]:not([data-pick='background']):hover { outline: 2px dashed #2457ff; outline-offset: 3px }
  [data-picked]:not([data-pick='background']) { outline: 2px solid #2457ff; outline-offset: 3px }
`

interface PreviewFrameProps {
  title: string
  /** The size of the screen being shown. */
  width: number
  height: number
  /** How much smaller it is drawn, to fit. */
  scale: number
  /** The part last clicked. */
  picked: string | null
  onPick: (part: string) => void
  children: ReactNode
}

/**
 * Shows the real pages at the size of a real screen, in a frame of their own so that
 * neither the admin panel's styles nor its size reach them. Clicks choose what to edit
 * and do nothing else.
 */
export function PreviewFrame({ title, width, height, scale, picked, onPick, children }: PreviewFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)
  const pick = useRef(onPick)
  useEffect(() => {
    pick.current = onPick
  })

  // The frame is empty to begin with: it gets this page's styles, and listens for clicks.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const document_ = loaded ? frame.current?.contentDocument : null
    if (!document_) return
    const copyStyles = () => {
      for (const node of document_.head.querySelectorAll('[data-copied]')) node.remove()
      for (const node of document.querySelectorAll('style, link[rel="stylesheet"]')) {
        const copy = node.cloneNode(true) as Element
        copy.setAttribute('data-copied', '')
        document_.head.append(copy)
      }
      const marks = document_.createElement('style')
      marks.setAttribute('data-copied', '')
      marks.textContent = MARKS
      document_.head.append(marks)
    }
    copyStyles()
    // Styles can still arrive, as files load or are changed during development.
    const watcher = new MutationObserver(copyStyles)
    watcher.observe(document.head, { childList: true })
    const click = (event: Event) => {
      event.preventDefault()
      event.stopPropagation()
      const part = (event.target as Element).closest('[data-pick]')?.getAttribute('data-pick')
      if (part) pick.current(part)
    }
    document_.addEventListener('click', click, true)
    setBody(document_.body)
    return () => {
      watcher.disconnect()
      document_.removeEventListener('click', click, true)
    }
  }, [loaded])

  useEffect(() => {
    if (!body) return
    for (const part of body.querySelectorAll('[data-pick]')) {
      part.toggleAttribute('data-picked', part.getAttribute('data-pick') === picked)
    }
  })

  return (
    <div className={styles.fit} style={{ width: width * scale, height: height * scale }}>
      <iframe
        ref={frame}
        title={title}
        className={styles.frame}
        style={{ width, height, transform: `scale(${scale})` }}
        srcDoc="<!doctype html><html lang='en'><head><meta charset='utf-8'></head><body></body></html>"
        onLoad={() => setLoaded(true)}
      />
      {body && createPortal(children, body)}
    </div>
  )
}
