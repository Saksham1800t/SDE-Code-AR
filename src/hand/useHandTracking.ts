import { useCallback, useEffect, useState } from 'react'
import { HAND_SIDE_SWITCH_RESULTS, HAND_SMOOTHING_ALPHA } from '../config/constants'
import type { Channel } from '../utils/channel'
import type { FrameSource } from './frameSource'
import { HandSmoothing } from './HandSmoothing'
import { HandTracker } from './HandTracker'
import type { HandFrame } from './landmarks'
import { SideFilter } from './SideFilter'

export type HandTrackingStatus = 'loading' | 'ready' | 'error'

const CLEARED: HandFrame = { hand: null, raw: null, side: null, capturedMs: 0, frameSize: null }

/**
 * Connects a camera frame source to the tracker and smoothing, publishing results
 * to `frames`. Tracking runs only while there is a source.
 */
export function useHandTracking(source: FrameSource | null, frames: Channel<HandFrame>) {
  const [status, setStatus] = useState<HandTrackingStatus>('loading')
  const [attempt, setAttempt] = useState(0)

  // Load the model while the camera permission prompt is still open.
  useEffect(() => {
    HandTracker.load().catch(() => {
      // Reported by the effect below, which retries once there is a source.
    })
  }, [])

  useEffect(() => {
    if (!source) return

    let cancelled = false
    let tracker: HandTracker | null = null
    let reportedReady = false
    const smoothing = new HandSmoothing(HAND_SMOOTHING_ALPHA)
    const sides = new SideFilter(HAND_SIDE_SWITCH_RESULTS)

    const fail = (error: unknown) => {
      if (cancelled) return
      console.error('Hand tracking failed', error)
      frames.publish(CLEARED)
      setStatus('error')
    }

    HandTracker.load().then((loaded) => {
      if (cancelled) return
      tracker = loaded
      loaded.start(source, {
        onResult: (detection, frameSize, capturedMs) => {
          // Ready only after a first result: the first inference can take seconds.
          // Set once, so tracking results never re-render React.
          if (!reportedReady) {
            reportedReady = true
            setStatus('ready')
          }
          const raw = detection?.hand ?? null
          const side = sides.apply(detection?.side ?? null)
          frames.publish({ hand: smoothing.apply(raw), raw, side, capturedMs, frameSize })
        },
        onFailure: fail,
      })
    }, fail)

    return () => {
      cancelled = true
      tracker?.stop()
      frames.publish(CLEARED)
    }
  }, [source, frames, attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((value) => value + 1)
  }, [])

  return { status, retry }
}
