import { CONTACT_BUTTON, contactText, GESTURES, START_BUTTON } from '../../../components/pageWords'
import {
  MAX_BUTTON_LENGTH,
  MAX_CAPTION_LENGTH,
  MAX_CONTACT_BUTTON_LENGTH,
  MAX_CONTACT_TEXT_LENGTH,
  MAX_WELCOME_LENGTH,
  type Design,
} from '../../../shared/design'
import {
  CONTACT_KINDS,
  LINK_KINDS,
  LINK_TYPES,
  MAX_LINK_LABEL_LENGTH,
  MAX_LINK_VALUE_LENGTH,
  MAX_LINKS,
  readLink,
  type LinkKind,
  type PageLink,
} from '../../../shared/links'
import styles from './Studio.module.css'

interface LinkFieldsProps {
  /** Which button this is, for screen readers. */
  name: string
  link: PageLink
  kinds: readonly LinkKind[]
  onChange: (link: PageLink) => void
}

/** What a button does, and the number or address it leads to. */
function LinkFields({ name, link, kinds, onChange }: LinkFieldsProps) {
  const type = LINK_TYPES[link.kind]
  const wrong = link.value.trim() !== '' && !readLink(link)
  return (
    <>
      <select
        aria-label={`${name}: what it does`}
        value={link.kind}
        onChange={(event) => onChange({ ...link, kind: event.target.value as LinkKind })}
      >
        {kinds.map((kind) => (
          <option key={kind} value={kind}>
            {LINK_TYPES[kind].name}
          </option>
        ))}
      </select>
      <input
        type={type.input}
        aria-label={`${name}: ${type.input === 'tel' ? 'number' : 'address'}`}
        placeholder={type.example}
        value={link.value}
        maxLength={MAX_LINK_VALUE_LENGTH}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange({ ...link, value: event.target.value })}
      />
      {wrong && <p className={styles.problem}>{type.problem}</p>}
    </>
  )
}

interface TextPanelProps {
  design: Design
  /** The name on the client's pages. */
  name: string
  onChange: (changes: Design) => void
}

/** The wording and buttons of the client's pages. */
export function TextPanel({ design, name, onChange }: TextPanelProps) {
  const links = design.links ?? []
  const setLink = (index: number, link: PageLink) =>
    onChange({ links: links.map((other, at) => (at === index ? link : other)) })
  // A new button starts as a kind not yet used.
  const addLink = () => {
    const kind = LINK_KINDS.find((choice) => links.every((link) => link.kind !== choice))
    onChange({ links: [...links, { kind: kind ?? 'website', value: '' }] })
  }
  const to = design.contactTo

  return (
    <>
      <label className={styles.field} data-field="welcome">
        Welcome message
        <textarea
          rows={2}
          value={design.welcome ?? ''}
          placeholder="None"
          maxLength={MAX_WELCOME_LENGTH}
          onChange={(event) => onChange({ welcome: event.target.value })}
        />
      </label>
      <label className={styles.field} data-field="button">
        Main button
        <input
          type="text"
          value={design.buttonText ?? ''}
          placeholder={START_BUTTON}
          maxLength={MAX_BUTTON_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange({ buttonText: event.target.value })}
        />
      </label>

      <fieldset className={styles.field} data-field="links">
        <legend>Extra buttons</legend>
        {links.map((link, index) => (
          <div key={index} className={styles.group}>
            <LinkFields
              name={`Button ${index + 1}`}
              link={link}
              kinds={LINK_KINDS}
              onChange={(next) => setLink(index, next)}
            />
            <input
              type="text"
              aria-label={`Button ${index + 1}: words`}
              placeholder={`Words: ${LINK_TYPES[link.kind].label}`}
              value={link.label ?? ''}
              maxLength={MAX_LINK_LABEL_LENGTH}
              autoComplete="off"
              onChange={(event) => setLink(index, { ...link, label: event.target.value })}
            />
            <button
              type="button"
              onClick={() => onChange({ links: links.filter((_, at) => at !== index) })}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={styles.add}
          disabled={links.length >= MAX_LINKS}
          onClick={addLink}
        >
          + Add a button
        </button>
      </fieldset>

      <fieldset className={styles.field} data-field="gestures">
        <legend>Gesture pictures</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideGestures}
            onChange={(event) => onChange({ hideGestures: !event.target.checked })}
          />
          Show them
        </label>
        {!design.hideGestures &&
          GESTURES.map(({ id, title, caption }) => (
            <label key={id} className={styles.caption}>
              {title}
              <input
                type="text"
                value={design.captions?.[id] ?? ''}
                placeholder={caption}
                maxLength={MAX_CAPTION_LENGTH}
                autoComplete="off"
                onChange={(event) =>
                  onChange({ captions: { ...design.captions, [id]: event.target.value } })
                }
              />
            </label>
          ))}
      </fieldset>

      <fieldset className={styles.field} data-field="contact">
        <legend>Contact card</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideContact}
            onChange={(event) => onChange({ hideContact: !event.target.checked })}
          />
          Show it
        </label>
        {!design.hideContact && (
          <>
            <div className={styles.segment} role="group" aria-label="Who it contacts">
              <button
                type="button"
                aria-pressed={!to}
                onClick={() => onChange({ contactTo: undefined })}
              >
                SDE View
              </button>
              <button
                type="button"
                aria-pressed={!!to}
                onClick={() => onChange({ contactTo: to ?? { kind: 'call', value: '' } })}
              >
                This client
              </button>
            </div>
            {to && (
              <LinkFields
                name="Contact card"
                link={to}
                kinds={CONTACT_KINDS}
                onChange={(next) => onChange({ contactTo: next })}
              />
            )}
            <input
              type="text"
              aria-label="Contact card: message"
              placeholder={contactText(name, !!to)}
              value={design.contactText ?? ''}
              maxLength={MAX_CONTACT_TEXT_LENGTH}
              autoComplete="off"
              onChange={(event) => onChange({ contactText: event.target.value })}
            />
            <input
              type="text"
              aria-label="Contact card: button words"
              placeholder={`Words: ${CONTACT_BUTTON}`}
              value={design.contactButton ?? ''}
              maxLength={MAX_CONTACT_BUTTON_LENGTH}
              autoComplete="off"
              onChange={(event) => onChange({ contactButton: event.target.value })}
            />
          </>
        )}
      </fieldset>

      <fieldset className={styles.field} data-field="badge">
        <legend>SDE View badge</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideBadge}
            onChange={(event) => onChange({ hideBadge: !event.target.checked })}
          />
          Show “Powered by SDE View”
        </label>
        <small>Covers their pages and the credit in the AR view.</small>
      </fieldset>
      <p className={styles.note}>
        These are for the phone pages. The computer screen has its own settings. The contact card
        also shows on it as a button, and on the paused page.
      </p>
    </>
  )
}
