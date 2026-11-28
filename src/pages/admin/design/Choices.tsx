import styles from './Studio.module.css'

interface SegmentProps<T> {
  label: string
  /** Each choice and its name; `undefined` is the usual one. */
  choices: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
}

/** A few choices side by side, one of them chosen. */
export function Segment<T>({ label, choices, value, onChange }: SegmentProps<T>) {
  return (
    <div className={styles.segment} role="group" aria-label={label}>
      {choices.map(([choice, name]) => (
        <button
          key={name}
          type="button"
          aria-pressed={choice === value}
          onClick={() => onChange(choice)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

interface ColourChoiceProps {
  label: string
  /** What the colour is called when none is chosen. */
  usual: string
  /** Nothing, `brand`, or `#rrggbb`. */
  value: string | undefined
  /** Where a colour of its own starts. */
  start: string
  onChange: (value: string | undefined) => void
}

/** The usual colour, the client's, or any other. */
export function ColourChoice({ label, usual, value, start, onChange }: ColourChoiceProps) {
  const own = value !== undefined && value !== 'brand'
  return (
    <>
      <Segment
        label={label}
        choices={[
          [undefined, usual],
          ['brand', 'Brand colour'],
          [own ? value : start, 'Other'],
        ]}
        value={value}
        onChange={onChange}
      />
      {own && (
        <div className={styles.swatches}>
          <input
            type="color"
            className={styles.own}
            aria-label={label}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
    </>
  )
}
