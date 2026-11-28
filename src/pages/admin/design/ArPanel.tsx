import { DEFAULT_ACCENT } from '../../../config/constants'
import type { Design } from '../../../shared/design'
import { ColourChoice, Segment } from './Choices'
import styles from './Studio.module.css'

interface ArPanelProps {
  design: Design
  onChange: (changes: Design) => void
}

/** The camera view: its badge, the website window, the hand and the pointer. */
export function ArPanel({ design, onChange }: ArPanelProps) {
  const theirs = design.arBadge === 'client'
  return (
    <>
      <fieldset className={styles.field} data-field="arBadge">
        <legend>Badge in the corner</legend>
        <Segment<Design['arBadge']>
          label="Whose badge"
          choices={[
            [undefined, 'SDE View'],
            ['client', 'This client'],
          ]}
          value={design.arBadge}
          onChange={(arBadge) => onChange({ arBadge })}
        />
        <small>
          {theirs
            ? 'Their logo and name, with the buttons in their colour. The credit under it follows the SDE View badge under Text.'
            : design.hideBadge
              ? 'Not shown, because the SDE View badge is turned off under Text.'
              : 'Shows “Powered by SDE View”.'}
        </small>
      </fieldset>

      <fieldset className={styles.field} data-field="arWindow">
        <legend>Website window at the start</legend>
        <Segment<Design['windowSize']>
          label="Window size"
          choices={[
            ['small', 'Small'],
            [undefined, 'Medium'],
            ['large', 'Large'],
          ]}
          value={design.windowSize}
          onChange={(windowSize) => onChange({ windowSize })}
        />
        <small>Visitors can still resize it.</small>
      </fieldset>

      <fieldset className={styles.field} data-field="arHand">
        <legend>Hand over the website</legend>
        <Segment<Design['handDisplay']>
          label="Hand"
          choices={[
            [undefined, 'Glass'],
            ['cutout', 'Real'],
            ['off', 'Off'],
          ]}
          value={design.handDisplay}
          onChange={(handDisplay) => onChange({ handDisplay })}
        />
        <small>
          Glass draws a see-through hand, Real lets the visitor’s own hand show through, and Off
          leaves only the pointer. Gestures work with all three.
        </small>
      </fieldset>

      <fieldset className={styles.field} data-field="arCursor">
        <legend>Pointer colour</legend>
        <ColourChoice
          label="Pointer colour"
          usual="Usual"
          value={design.cursorColour}
          start={design.accent ?? DEFAULT_ACCENT}
          onChange={(cursorColour) => onChange({ cursorColour })}
        />
      </fieldset>
      <p className={styles.note}>
        This picture is a drawing. Check changes to the AR view on a phone.
      </p>
    </>
  )
}
