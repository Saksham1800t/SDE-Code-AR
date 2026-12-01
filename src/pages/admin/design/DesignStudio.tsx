import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PausedScreen } from '../../../components/PausedScreen'
import { ComputerScreen, PhoneScreen } from '../../../components/UnsupportedBrowser'
import { presentClient } from '../../../config/experiences'
import type { Client } from '../../../shared/admin'
import {
  clientImagePath,
  contactProblem,
  IMAGE_KINDS,
  linksProblem,
  pausedDesign,
  readDesign,
  UPLOAD_KINDS,
  type Design,
  type ImageKind,
} from '../../../shared/design'
import { saveDesign, type AdminError } from '../../../utils/adminApi'
import { drawShareCard } from '../../../utils/shareCard'
import { Landing } from '../../Landing'
import admin from '../Admin.module.css'
import { ArPanel } from './ArPanel'
import { ArPreview } from './ArPreview'
import { BrandPanel } from './BrandPanel'
import { ComputerPanel } from './ComputerPanel'
import { MorePanel } from './MorePanel'
import { PreviewFrame } from './PreviewFrame'
import { SharePreview } from './SharePreview'
import styles from './Studio.module.css'
import { TextPanel } from './TextPanel'

const SCREENS = {
  phone: { label: 'Phone', width: 360, height: 740 },
  computer: { label: 'Computer', width: 1280, height: 760 },
  ar: { label: 'AR view', width: 360, height: 740 },
  paused: { label: 'Paused', width: 360, height: 740 },
  iphone: { label: 'iPhone', width: 360, height: 740 },
  link: { label: 'Shared link', width: 360, height: 480 },
}
type Screen = keyof typeof SCREENS
/** The width of the rim in `Studio.module.css`, with a little air. */
const RIM_PX = 8

type Section = 'Brand' | 'Text' | 'Computer' | 'AR' | 'More'

/** The screens a section's settings show on, the usual one first. */
const SCREENS_OF: Record<Section, Screen[]> = {
  Brand: ['phone', 'computer'],
  Text: ['phone'],
  Computer: ['computer'],
  AR: ['ar'],
  More: ['paused', 'iphone', 'link'],
}
/** The screens that can be switched between. */
const GROUPS: Screen[][] = [SCREENS_OF.Brand, SCREENS_OF.AR, SCREENS_OF.More]
/** Settings that only one screen of their section shows. */
const SHOWN_ON: Record<string, Screen> = {
  pausedTitle: 'paused',
  pausedText: 'paused',
  otherPhoneTitle: 'iphone',
  otherPhoneText: 'iphone',
  shareTitle: 'link',
  shareText: 'link',
}

/** Which section edits each part of the preview. The part's name is its field's. */
const PARTS: Record<string, Section> = {
  logo: 'Brand',
  name: 'Brand',
  tagline: 'Brand',
  accent: 'Brand',
  background: 'Brand',
  welcome: 'Text',
  button: 'Text',
  links: 'Text',
  gestures: 'Text',
  contact: 'Text',
  badge: 'Text',
  computerHeading: 'Computer',
  computerText: 'Computer',
  visit: 'Computer',
  qr: 'Computer',
  link: 'Computer',
  arBadge: 'AR',
  arWindow: 'AR',
  arHand: 'AR',
  arCursor: 'AR',
  extraGestures: 'AR',
  effectColours: 'AR',
  pausedTitle: 'More',
  pausedText: 'More',
  otherPhoneTitle: 'More',
  otherPhoneText: 'More',
  shareTitle: 'More',
  shareText: 'More',
  sharePicture: 'More',
}

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)
const SECTIONS = [
  { name: 'Brand', icon: icon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5h.01M8 12h.01M16 12h.01" /></>) },
  { name: 'Text', icon: icon(<path d="M5 6h14M5 11h14M5 16h9" />) },
  { name: 'Computer', icon: icon(<><rect x="3.5" y="5" width="17" height="11.5" rx="2" /><path d="M9 20h6M12 16.5V20" /></>) },
  { name: 'AR', icon: icon(<><path d="M12 3.5 20 8v8l-8 4.5L4 16V8z" /><path d="M4 8l8 4.5L20 8M12 12.5v8" /></>) },
  { name: 'More', icon: icon(<path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />) },
] satisfies { name: Section; icon: ReactNode }[]

/** A design without what means the usual look, its parts always in the same order. */
function tidy(value: unknown): unknown {
  if (value === '' || value === false) return undefined
  if (typeof value !== 'object' || value === null) return value
  const parts = Object.entries(value)
    .map(([key, part]) => [key, tidy(part)] as const)
    .filter(([, part]) => part !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
  if (!parts.length) return undefined
  return Array.isArray(value) ? parts.map(([, part]) => part) : Object.fromEntries(parts)
}

/** Written so that two designs can be compared. */
const written = (design: Design) => JSON.stringify(tidy(design) ?? {})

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
  const [section, setSection] = useState<Section>('Brand')
  /** The part last clicked in the preview; a new object for every click. */
  const [picked, setPicked] = useState<{ part: string } | null>(null)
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

  const open = (name: Section) => {
    setSection(name)
    const screens = SCREENS_OF[name]
    setScreen((current) => (screens.includes(current) ? current : screens[0]))
  }
  const pick = (part: string) => {
    setPicked({ part })
    if (PARTS[part]) setSection(PARTS[part])
  }

  // Goes to the clicked part's field, once its section is on screen.
  useEffect(() => {
    if (!picked) return
    const field = panel.current?.querySelector<HTMLElement>(`[data-field="${picked.part}"]`)
    field?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    field
      ?.querySelector<HTMLElement>('input:not([hidden]), textarea, select, button')
      ?.focus({ preventScroll: true })
  }, [picked])

  const reset = () => {
    if (!window.confirm('Go back to the usual look? Nothing changes for visitors until you save.')) {
      return
    }
    setDesign({})
    setChanges(
      Object.fromEntries(
        UPLOAD_KINDS.filter((kind) => client.images[kind]).map((kind) => [kind, null]),
      ),
    )
    setMessage(null)
  }

  const save = async () => {
    // A button that cannot work would otherwise be left out without a word.
    const problem = linksProblem(design.links) ?? contactProblem(design.contactTo)
    if (problem) {
      setSection('Text')
      setMessage(problem)
      return
    }
    setSaving(true)
    setMessage(null)
    // The picture for shared links is drawn afresh from what is being saved.
    const share = await drawShareCard(experience).catch((error: unknown) => {
      console.warn('The link picture could not be drawn', error)
      return undefined // what is there stays
    })
    const result = await saveDesign(client.code, readDesign(design), {
      ...changes,
      ...(share && { share }),
    })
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
        <button
          type="button"
          className={admin.primary}
          // Also while there is no picture for shared links, which saving adds.
          disabled={(!unsaved && !!client.images.share) || saving}
          onClick={save}
        >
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
          {SECTIONS.map(({ name, icon: drawing }) => (
            <button
              key={name}
              type="button"
              aria-current={name === section}
              onClick={() => open(name)}
            >
              {drawing}
              <span>{name}</span>
            </button>
          ))}
        </nav>

        <section className={styles.canvas} aria-label="Preview">
          <div className={styles.screens} role="group" aria-label="Preview size">
            {GROUPS.find((group) => group.includes(screen))!.map((name) => (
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
              picked={picked?.part ?? null}
              onPick={pick}
            >
              {screen === 'phone' && (
                <Landing experience={experience} onStart={() => {}} preview />
              )}
              {screen === 'computer' && (
                <ComputerScreen experience={experience} websiteUrl={client.siteUrl} />
              )}
              {screen === 'ar' && <ArPreview experience={experience} />}
              {screen === 'paused' && (
                // With only what a visitor to a paused link is sent.
                <PausedScreen look={{ ...experience, design: pausedDesign(experience.design!) }} />
              )}
              {screen === 'iphone' && (
                <PhoneScreen
                  issue="not-android"
                  experience={experience}
                  websiteUrl={client.siteUrl}
                />
              )}
              {screen === 'link' && <SharePreview experience={experience} name={client.name} />}
            </PreviewFrame>
          </div>
          <p className={styles.hint}>Click part of the page to edit it</p>
        </section>

        <aside
          ref={panel}
          className={styles.panel}
          onFocus={(event) => {
            const part = event.target.closest<HTMLElement>('[data-field]')?.dataset.field
            if (part && SHOWN_ON[part]) setScreen(SHOWN_ON[part])
          }}
        >
          <h2>{section}</h2>
          {section === 'Brand' && (
            <BrandPanel
              design={design}
              usualName={client.name}
              usualTagline={new URL(client.siteUrl).host}
              pictures={pictures}
              onChange={change}
              onPicture={changePicture}
            />
          )}
          {section === 'Text' && (
            <TextPanel design={design} name={experience.title} onChange={change} />
          )}
          {section === 'Computer' && (
            <ComputerPanel design={design} hasLogo={!!pictures.logo} onChange={change} />
          )}
          {section === 'AR' && <ArPanel design={design} onChange={change} />}
          {section === 'More' && (
            <MorePanel
              design={design}
              name={experience.title}
              hasPicture={!!client.images.share}
              onChange={change}
            />
          )}
        </aside>
      </div>
    </div>
  )
}
