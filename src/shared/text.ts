/** Reading values that came from a person, the database or the network. */

export const oneOf = <T extends string>(choices: readonly T[], value: unknown): T | undefined =>
  choices.find((choice) => choice === value)

/** One line of ordinary text, tidied, if it is not empty and not too long. */
export const line = (value: unknown, length: number): string | undefined => {
  if (typeof value !== 'string') return undefined
  // No line breaks or other control characters.
  const tidy = value.replace(/\p{Cc}+/gu, ' ').trim()
  return tidy && tidy.length <= length ? tidy : undefined
}
