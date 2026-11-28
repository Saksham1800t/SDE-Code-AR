import { qrLook } from '../../../components/pageLook'
import {
  COMPUTER_HEADING,
  COMPUTER_TEXT,
  VISIT_BUTTON,
} from '../../../components/pageWords'
import { DEFAULT_ACCENT, QR_LEAST_CONTRAST } from '../../../config/constants'
import {
  MAX_HEADING_LENGTH,
  MAX_INSTRUCTION_LENGTH,
  MAX_VISIT_LENGTH,
  type Design,
} from '../../../shared/design'
import { contrast } from '../../../utils/colour'
import styles from './Studio.module.css'

interface ComputerPanelProps {
  design: Design
  /** Whether there is a logo that could go in the QR code. */
  hasLogo: boolean
  onChange: (changes: Design) => void
}

/** The screen a computer gets: its words, its button and its QR code. */
export function ComputerPanel({ design, hasLogo, onChange }: ComputerPanelProps) {
  const colour = design.qrColour
  const own = colour !== undefined && colour !== 'brand'
  const ink = qrLook(design, undefined).colour
  const pale = !!ink && contrast(ink, '#ffffff') < QR_LEAST_CONTRAST
  const colours = [
    { name: 'Black', chosen: !colour, value: undefined },
    { name: 'Brand colour', chosen: colour === 'brand', value: 'brand' },
    { name: 'Other', chosen: own, value: own ? colour : (design.accent ?? DEFAULT_ACCENT) },
  ]

  return (
    <>
      <label className={styles.field} data-field="computerHeading">
        Heading
        <input
          type="text"
          value={design.computerHeading ?? ''}
          placeholder={COMPUTER_HEADING.join(' ')}
          maxLength={MAX_HEADING_LENGTH}
          autoComplete="off"
          onChange={(event) => onChange({ computerHeading: event.target.value })}
        />
      </label>
      <label className={styles.field} data-field="computerText">
        Instruction under it
        <textarea
          rows={2}
          value={design.computerText ?? ''}
          placeholder={COMPUTER_TEXT}
          maxLength={MAX_INSTRUCTION_LENGTH}
          onChange={(event) => onChange({ computerText: event.target.value })}
        />
      </label>

      <fieldset className={styles.field} data-field="visit">
        <legend>Website button</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideVisit}
            onChange={(event) => onChange({ hideVisit: !event.target.checked })}
          />
          Show it
        </label>
        {!design.hideVisit && (
          <input
            type="text"
            aria-label="Website button: words"
            placeholder={`Words: ${VISIT_BUTTON}`}
            value={design.visitText ?? ''}
            maxLength={MAX_VISIT_LENGTH}
            autoComplete="off"
            onChange={(event) => onChange({ visitText: event.target.value })}
          />
        )}
      </fieldset>

      <fieldset className={styles.field} data-field="qr">
        <legend>QR code</legend>
        <div className={styles.segment} role="group" aria-label="Code colour">
          {colours.map(({ name, chosen, value }) => (
            <button
              key={name}
              type="button"
              aria-pressed={chosen}
              onClick={() => onChange({ qrColour: value })}
            >
              {name}
            </button>
          ))}
        </div>
        {own && (
          <div className={styles.swatches}>
            <input
              type="color"
              className={styles.own}
              aria-label="Code colour"
              value={colour}
              onChange={(event) => onChange({ qrColour: event.target.value })}
            />
          </div>
        )}
        {pale && (
          <p className={styles.problem} role="status">
            This colour is pale, so the code uses a darker shade that cameras can read.
          </p>
        )}
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={hasLogo && !!design.qrLogo}
            disabled={!hasLogo}
            onChange={(event) => onChange({ qrLogo: event.target.checked })}
          />
          Logo in the middle
        </label>
        {!hasLogo && <small>Add a logo under Brand to use this.</small>}
        <small>
          PNG and SVG downloads look the same once saved. Scan the code with a phone before
          printing it.
        </small>
      </fieldset>

      <fieldset className={styles.field} data-field="link">
        <legend>Link under the code</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!design.hideLink}
            onChange={(event) => onChange({ hideLink: !event.target.checked })}
          />
          Show the address
        </label>
      </fieldset>
      <p className={styles.note}>
        The name, logo and colours come from Brand. The contact button follows the contact card
        under Text.
      </p>
    </>
  )
}
