import type { Detection } from './landmarks'

/**
 * The hand that points: the one nearest where it was, so that a second hand coming
 * into view, or the model listing them in another order, does not move the pointer.
 */
export function pickHand(
  hands: Detection[],
  wrist: { x: number; y: number } | null,
): Detection | null {
  if (!wrist) return hands[0] ?? null
  const away = ({ hand }: Detection) => Math.hypot(hand[0].x - wrist.x, hand[0].y - wrist.y)
  return [...hands].sort((a, b) => away(a) - away(b))[0] ?? null
}
