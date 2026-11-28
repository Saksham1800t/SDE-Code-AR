import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ComputerScreen } from '../../../components/UnsupportedBrowser'
import { presentClient } from '../../../config/experiences'
import type { Client } from '../../../shared/admin'
import {
  clientImagePath,
  IMAGE_KINDS,
  readDesign,
  type Design,
  type ImageKind,
} from '../../../shared/design'
import { saveDesign, type AdminError } from '../../../utils/adminApi'
import { Landing } from '../../Landing'
import admin from '../Admin.module.css'
import { BrandPanel } from './BrandPanel'
import { PreviewFrame } from './PreviewFrame'
import styles from './Studio.module.css'

const SCREENS = {
  phone: { label: 'Phone', width: 360, height: 740 },
  computer: { label: 'Computer', width: 1280, height: 760 },
}
type Screen = keyof typeof SCREENS
/** The width of the rim in `Studio.module.css`, with a little air. */
const RIM_PX = 8

/** The field that edits each part of the preview. */
const FIELDS: Record<string, string> = {
  logo: 'logo',
  name: 'name',
  tagline: 'tagline',
  accent: 'accent',
  background: 'background',
}

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)
const SECTIONS = [
  { name: 'Brand', ready: true, icon: icon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5h.01M8 12h.01M16 12h.01" /></>) },
  { name: 'Text', ready: false, icon: icon(<path d="M5 6h14M5 11h14M5 16h9" />) },
  { name: 'Computer', ready: false, icon: icon(<><rect x="3.5" y="5" width="17" height="11.5" rx="2" /><path d="M9 20h6M12 16.5V20" /></>) },
  { name: 'AR', ready: false, icon: icon(<><path d="M12 3.5 20 8v8l-8 4.5L4 16V8z" /><path d="M4 8l8 4.5L20 8M12 12.5v8" /></>) },
]

/** The same design always written the same way, so that two can be compared. */
const written = (design: Design) => JSON.stringify(Object.entries(readDesign(design)).sort())

/** How large a screen can be drawn in the room there is. */
function useScale(screen: Screen) {
  const room = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize(entry.contentRect))
    watcher.observe(room.current!)
    return () => watcher.disconnect()
  }, [])
  const { width, height } = SCREENS[screen]
  // Leaving room for the screen's rim, which is drawn around it.
  const fits = Math.min(1, (size.width - RIM_PX * 2) / width, (size.height - RIM_PX * 2) / height)
  return { room, scale: Math.max(0, fits) }
}

interface DesignStudioProps {
  client: Client
  onSaved: (client: Client) => void
  onClose: () => void
  onError: (error: AdminError) => void
}

/** The page editor: the client's pages in the middle, their settings beside them. */
export function DesignStudio({ client, onSaved, onClose, onError }: DesignStudioProps) {
  const [design, setDesign] = useState<Design>(client.design)
  /** Pictures chosen but not yet saved: a new one, or `null` to remove it. */
  const [changes, setChanges] = useState<Partial<Record<ImageKind, string | null>>>({})
  /** Pictures saved since the editor opened, kept to show without loading them again. */
  const [kept, setKept] = useState<Partial<Record<ImageKind, string>>>({})
  const [screen, setScreen] = useState<Screen>('phone')
  const [picked, setPicked] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const panel = useRef<HTMLElement>(null)
  const { room, scale } = useScale(screen)

  const unsaved = written(design) !== written(client.design) || Object.keys(changes).length > 0

  const address = (kind: ImageKind): string | undefined => {
    if (kind in changes) return changes[kind] ?? undefined
    const version = client.images[kind]
    return version ? (kept[kind] ?? clientImagePath(client.code, kind, version)) : undefined
  }
  const pictures = { logo: address('logo'), picture: address('picture') }
  const experience = presentClient(
    client.code,
    { ...client, design: readDesign(design) },
    pictures,
  )

  // Closing or reloading the tab would lose what is not saved.
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const change = (part: Design) => {
    setDesign((current) => ({ ...current, ...part }))
    setMessage(null)
  }
  const changePicture = (kind: ImageKind, picture: string | null) => {
    setChanges((current) => {
      const next = { ...current, [kind]: picture }
      // Removing a picture that was never saved leaves nothing to do.
      if (picture === null && !client.images[kind]) delete next[kind]
      return next
    })
    setMessage(null)
  }

  const pick = (part: string) => {
    setPicked(part)
    const field = panel.current?.querySelector<HTMLElement>(`[data-field="${FIELDS[part]}"]`)
    field?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    field?.querySelector<HTMLElement>('input:not([hidden]), button')?.focus({ preventScroll: true })
  }

  const reset = () => {
    if (!window.confirm('Go back to the usual look? Nothing changes for visitors until you save.')) {
      return
    }
    setDesign({})
    setChanges(
      Object.fromEntries(IMAGE_KINDS.filter((kind) => client.images[kind]).map((kind) => [kind, null])),
    )
    setMessage(null)
  }

  const save = async () => {
    setSaving(true)
    setMessage(null)
    const result = await saveDesign(client.code, readDesign(design), changes)
    setSaving(false)
    if (result.ok) {
      setKept((current) => {
        const next = { ...current }
        for (const kind of IMAGE_KINDS) {
          if (kind in changes) next[kind] = changes[kind] ?? undefined
        }
        return next
      })
      setChanges({})
      setDesign(result.value.client.design)
      onSaved(result.value.client)
    } else if (result.problems) {
      setMessage(Object.values(result.problems).join('. '))
    } else if (result.error === 'failed') {
      setMessage('Could not save. Check your internet connection, then try again.')
    } else onError(result.error)
  }

  const close = () => {
    if (!unsaved || window.confirm('Leave without saving your changes?')) onClose()
  }

  return (
    <div className={`${admin.page} ${styles.studio}`}>
      <header className={styles.bar}>
        <button type="button" className={styles.back} onClick={close}>
          ‹ Clients
        </button>
        <div className={styles.title}>
          <h1>{client.name}</h1>
          <p role="status">{saving ? 'Saving…' : unsaved ? 'Not saved yet' : 'Saved'}</p>
        </div>
        <button type="button" className={styles.reset} onClick={reset}>
          Reset<span className={styles.long}> to default</span>
        </button>
        <button type="button" className={admin.primary} disabled={!unsaved || saving} onClick={save}>
          Save
        </button>
      </header>
      {message && (
        <p className={styles.alert} role="alert">
          {message}
        </p>
      )}

      <div className={styles.body}>
        <nav className={styles.rail} aria-label="Sections">
          {SECTIONS.map((section) => (
            <button
              key={section.name}
              type="button"
              aria-current={section.ready}
              disabled={!section.ready}
            >
              {section.icon}
              <span>{section.name}</span>
              {!section.ready && <small>Soon</small>}
            </button>
          ))}
        </nav>

        <section className={styles.canvas} aria-label="Preview">
          <div className={styles.screens} role="group" aria-label="Preview size">
            {(Object.keys(SCREENS) as Screen[]).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === screen}
                onClick={() => setScreen(name)}
              >
                {SCREENS[name].label}
              </button>
            ))}
          </div>
          <div ref={room} className={styles.room}>
            <PreviewFrame
              // A new frame for each size, so that its styles start afresh.
              key={screen}
              title={`${SCREENS[screen].label} preview`}
              width={SCREENS[screen].width}
              height={SCREENS[screen].height}
              scale={scale}
              picked={picked}
              onPick={pick}
            >
              {screen === 'phone' ? (
                <Landing experience={experience} onStart={() => {}} preview />
              ) : (
                <ComputerScreen experience={experience} websiteUrl={client.siteUrl} />
              )}
            </PreviewFrame>
          </div>
          <p className={styles.hint}>Click part of the page to edit it</p>
        </section>

        <aside ref={panel} className={styles.panel}>
          <h2>Brand</h2>
          <BrandPanel
            design={design}
            usualName={client.name}
            usualTagline={new URL(client.siteUrl).host}
            pictures={pictures}
            onChange={change}
            onPicture={changePicture}
          />
        </aside>
      </div>
    </div>
  )
}
