import {
  OTHER_PHONE_TEXT,
  OTHER_PHONE_TITLE,
  PAUSED_TITLE,
  pausedMessage,
} from '../../../components/pageWords'
import {
  MAX_HEADING_LENGTH,
  MAX_INSTRUCTION_LENGTH,
  MAX_SHARE_TITLE_LENGTH,
  type Design,
} from '../../../shared/design'
import { SHARE_TEXT } from '../../../shared/share'
import styles from './Studio.module.css'

type Words =
  | 'pausedTitle'
  | 'pausedText'
  | 'otherPhoneTitle'
  | 'otherPhoneText'
  | 'shareTitle'
  | 'shareText'

interface MorePanelProps {
  design: Design
  /** The name on the client's pages. */
  name: string
  /** Whether a picture for shared links has been saved. */
  hasPicture: boolean
  onChange: (changes: Design) => void
}

/** The paused page, phones without AR, and what a shared link shows. */
export function MorePanel({ design, name, hasPicture, onChange }: MorePanelProps) {
  const heading = (part: Words, label: string, usual: string, length = MAX_HEADING_LENGTH) => (
    <label className={styles.field} data-field={part}>
      {label}
      <input
        type="text"
        value={design[part] ?? ''}
        placeholder={usual}
        maxLength={length}
        autoComplete="off"
        onChange={(event) => onChange({ [part]: event.target.value })}
      />
    </label>
  )
  const message = (part: Words, label: string, usual: string) => (
    <label className={styles.field} data-field={part}>
      {label}
      <textarea
        rows={2}
        value={design[part] ?? ''}
        placeholder={usual}
        maxLength={MAX_INSTRUCTION_LENGTH}
        onChange={(event) => onChange({ [part]: event.target.value })}
      />
    </label>
  )

  return (
    <>
      <h3 className={styles.subhead}>Paused page</h3>
      {heading('pausedTitle', 'Heading', PAUSED_TITLE)}
      {message('pausedText', 'Message', pausedMessage(name))}
      <p className={styles.note}>
        Shown while the client is paused, with their logo, colours and contact card.
      </p>

      <h3 className={styles.subhead}>iPhone and other phones</h3>
      {heading('otherPhoneTitle', 'Heading', OTHER_PHONE_TITLE)}
      {message('otherPhoneText', 'Message', OTHER_PHONE_TEXT)}

      <h3 className={styles.subhead}>Shared link</h3>
      {heading('shareTitle', 'Title', name, MAX_SHARE_TITLE_LENGTH)}
      {message('shareText', 'Line under it', SHARE_TEXT)}
      <p className={styles.note} data-field="sharePicture">
        The picture is drawn from the name, logo, colour and font, and saved with your design.
        Chat apps can keep showing an old preview for a while.
        {!hasPicture && ' None is saved yet: press Save to add it.'}
      </p>
    </>
  )
}
