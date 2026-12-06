import { SIGNS, signPicture } from '../../../components/pageWords'
import { DEFAULT_ACCENT } from '../../../config/constants'
import type { Design } from '../../../shared/design'
import {
  EXTRA_GESTURES,
  SITE_SCRIPT_GESTURES,
  TWO_HAND_GESTURES,
  type ExtraGesture,
} from '../../../shared/gestures'
import { ColourChoice, Segment } from './Choices'
import styles from './Studio.module.css'

interface ArPanelProps {
  design: Design
  onChange: (changes: Design) => void
}

/** The camera view: its badge, the website window, the hand and the pointer. */
export function ArPanel({ design, onChange }: ArPanelProps) {
  const theirs = design.arBadge === 'client'
  const on = design.extraGestures ?? []
  const turn = (sign: ExtraGesture, wanted: boolean) =>
    onChange({
      extraGestures: EXTRA_GESTURES.filter((other) => (other === sign ? wanted : on.includes(other))),
    })
  const signs = (two: boolean) =>
    EXTRA_GESTURES.filter((sign) => TWO_HAND_GESTURES.has(sign) === two).map((sign) => (
      <label key={sign} className={styles.sign}>
        <img src={signPicture(sign)} alt="" width="44" height="44" />
        <span>
          {SIGNS[sign].name}
          <small>{SIGNS[sign].does}</small>
          {SITE_SCRIPT_GESTURES.has(sign) && (
            <small>Only on websites that include the hand control script.</small>
          )}
        </span>
        <input
          type="checkbox"
          checked={on.includes(sign)}
          onChange={(event) => turn(sign, event.target.checked)}
        />
      </label>
    ))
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
      <fieldset className={styles.field} data-field="extraGestures">
        <legend>Extra hand signs</legend>
        <small>
          Off unless you turn them on. Pointing, pinching and scrolling always work. Most
          signs are held for about a second; the swipe, and pinch and pull, act as they are
          made.
        </small>
        <h3 className={styles.group_title}>One hand</h3>
        {signs(false)}
        <h3 className={styles.group_title}>Two hands</h3>
        {signs(true)}
        <small>
          Two-hand signs need both hands free, so the phone has to be held by a stand or
          someone else, and following two hands asks more of it.
          {on.includes('pinch-pull') &&
            ' While both hands are in view, pinching resizes the window instead of clicking.'}
        </small>
      </fieldset>

      {on.length > 0 && (
        <fieldset className={styles.field} data-field="effectColours">
          <legend>Effect colours</legend>
          <Segment<Design['effectColours']>
            label="Effect colours"
            choices={[
              [undefined, 'Colourful'],
              ['violet', 'Violet'],
            ]}
            value={design.effectColours}
            onChange={(effectColours) => onChange({ effectColours })}
          />
        </fieldset>
      )}
      <p className={styles.note}>
        This picture is a drawing. Check changes to the AR view, and each sign, on a phone.
        Signs also show on the start screen.
      </p>
    </>
  )
}
