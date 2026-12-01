import { useEffect, useState } from 'react'
import { Channel } from '../utils/channel'
import type { HandFrame } from './landmarks'

/**
 * The second hand's frames, in the shape of the first's, for what draws a hand: the
 * 3D hand shows both while two are tracked.
 */
export function useSecondHand(frames: Channel<HandFrame>): Channel<HandFrame> {
  const [second] = useState(() => new Channel<HandFrame>())
  useEffect(
    () =>
      frames.subscribe(({ other, capturedMs, frameSize }) => {
        const raw = other?.hand ?? null
        second.publish({ hand: raw, raw, side: other?.side ?? null, capturedMs, frameSize })
      }),
    [frames, second],
  )
  return second
}
