import { useRef, useState, type ReactNode } from 'react'
import { DEFAULT_ACCENT } from '../../../config/constants'
import { pageColour } from '../../../components/pageLook'
import {
  BACKGROUNDS,
  FONTS,
  LAYOUTS,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_TAGLINE_LENGTH,
  THEMES,
  type Design,
  type ImageKind,
} from '../../../shared/design'
import { contrast } from '../../../utils/colour'
import { prepareImage } from '../../../utils/prepareImage'
import styles from './Studio.module.css'

const SWATCHES = [DEFAULT_ACCENT, '#2457ff', '#14763f', '#c4521c', '#9e2650', '#6b3d24', '#15161a']
/** Below this, a button in the chosen colour barely shows against the page. */
const LEAST_CONTRAST = 1.6

const NAMES: Record<string, string> = {
  dark: 'Dark',
  light: 'Light',
  glow: 'Glow',
  solid: 'Solid',
  picture: 'Picture',
  modern: 'Modern',
  classic: 'Classic',
  technical: 'Technical',
  centred: 'Centred',
  left: 'Left',
  banner: 'Banner',
}

interface ChoiceProps<T extends string> {
  field: string
  label: string
  choices: readonly T[]
  value: T
  onChange: (value: T) => void
  children?: ReactNode
}

function Choice<T extends string>({ field, label, choices, value, onChange, children }: ChoiceProps<T>) {
  return (
    <fieldset className={styles.field} data-field={field}>
      <legend>{label}</legend>
      <div className={styles.segment}>
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={choice === value}
            onClick={() => onChange(choice)}
          >
            {NAMES[choice]}
          </button>
        ))}
      </div>
      {children}
    </fieldset>
  )
}

interface UploadProps {
  kind: ImageKind
  label: string
  /** The picture's address, if there is one. */
  address: string | undefined
  onChange: (picture: string | null) => void
}

function Upload({ kind, label, address, onChange }: UploadProps) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  const choose = async (file: File) => {
    setProblem(null)
    setWorking(true)
    try {
      onChange(await prepareImage(file, kind))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The picture could not be used')
    }
    setWorking(false)
  }

  return (
    <fieldset className={styles.field} data-field={kind}>
      <legend>{label}</legend>
      <div className={styles.upload}>
        {address ? <img src={address} alt="" /> : <span className={styles.none} />}
        <button type="button" disabled={working} onClick={() => input.current?.click()}>
          {working ? 'Working…' : address ? 'Replace' : 'Upload'}
        </button>
        {address && (
          <button type="button" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      <small>PNG, JPEG or WebP. Large pictures are made smaller.</small>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = '' // so that the same file can be chosen again
          if (file) choose(file)
        }}
      />
    </fieldset>
  )
}

interface BrandPanelProps {
  design: Design
  /** What is shown while the name and the line are left empty. */
  usualName: string
  usualTagline: string
  pictures: Partial<Record<ImageKind, string>>
  onChange: (changes: Design) => void
  onPicture: (kind: ImageKind, picture: string | null) => void
}

/** The brand settings: logo, words, colours, background, font and layout. */
export function BrandPanel({
  design,
  usualName,
  usualTagline,
  pictures,
  onChange,
  onPicture,
}: BrandPanelProps) {
  const accent = design.accent ?? DEFAULT_ACCENT
  const theme = design.theme ?? 'dark'
  const background = design.background ?? 'glow'
  const layout = design.layout ?? 'centred'
  const faint = contrast(accent, pageColour(design)) < LEAST_CONTRAST

  return (
    <>
      <Upload
        kind="logo"
        label="Logo"
        address={pictures.logo}
        onChange={(picture) => onPicture('logo', picture)}
      />
      <label className={styles.field} data-field="name">
        Display name
        <input
          type="text"
          value={design.displayName ?? ''}
          placeholder={usualName}
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange({ displayName: event.target.value })}
        />
      </label>
      <div className={styles.field} data-field="tagline">
        <label htmlFor="tagline">Line under the name</label>
        <input
          id="tagline"
          type="text"
          value={design.tagline ?? ''}
          placeholder={usualTagline}
          maxLength={MAX_TAGLINE_LENGTH}
          disabled={design.hideTagline}
          autoComplete="off"
          onChange={(event) => onChange({ tagline: event.target.value })}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideTagline}
            onChange={(event) => onChange({ hideTagline: !event.target.checked })}
          />
          Show this line
        </label>
      </div>
      <fieldset className={styles.field} data-field="accent">
        <legend>Button and highlight colour</legend>
        <div className={styles.swatches}>
          {SWATCHES.map((colour) => (
            <button
              key={colour}
              type="button"
              className={styles.swatch}
              style={{ background: colour }}
              aria-label={`Colour ${colour}`}
              aria-pressed={colour === accent}
              onClick={() => onChange({ accent: colour })}
            />
          ))}
          <input
            type="color"
            className={styles.own}
            aria-label="Any colour"
            value={accent}
            onChange={(event) => onChange({ accent: event.target.value })}
          />
        </div>
        {faint && (
          <p className={styles.problem} role="status">
            This colour is hard to see on the {theme} theme.
          </p>
        )}
      </fieldset>
      <Choice
        field="theme"
        label="Theme"
        choices={THEMES}
        value={theme}
        onChange={(value) => onChange({ theme: value })}
      />
      <Choice
        field="background"
        label="Background"
        choices={BACKGROUNDS}
        value={background}
        onChange={(value) => onChange({ background: value })}
      />
      {(background === 'picture' || layout === 'banner') && (
        <Upload
          kind="picture"
          label={layout === 'banner' ? 'Banner picture' : 'Background picture'}
          address={pictures.picture}
          onChange={(picture) => onPicture('picture', picture)}
        />
      )}
      <Choice
        field="font"
        label="Font"
        choices={FONTS}
        value={design.font ?? 'modern'}
        onChange={(value) => onChange({ font: value })}
      />
      <Choice
        field="layout"
        label="Layout on phones"
        choices={LAYOUTS}
        value={layout}
        onChange={(value) => onChange({ layout: value })}
      />
      <p className={styles.note}>The browser tab uses this name and logo.</p>
    </>
  )
}
