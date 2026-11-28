import { useEffect, useState } from 'react'
import type { ARProvider } from '../ar/ARProvider'
import {
  FPS_SAMPLE_INTERVAL_MS,
  HT_FPS_SAMPLE_INTERVAL_MS,
  HUD_POINTER_REFRESH_MS,
  QUERY_FLAG_DEBUG,
} from '../config/constants'
import type { HandFrame } from '../hand/landmarks'
import type { PointerState } from '../interaction/useVirtualPointer'
import type { Channel } from '../utils/channel'
import { hasQueryFlag } from '../utils/queryFlags'
import type { CameraState } from './cameraState'
import styles from './DebugHUD.module.css'

/**
 * Measures the render rate while `enabled`: AR frames if `arFrames` is given,
 * otherwise requestAnimationFrame.
 */
function useRenderFps(enabled: boolean, arFrames: Channel<void> | null): number | null {
  const [fps, setFps] = useState<number | null>(null)

  useEffect(() => {
    if (!enabled) return
    let frameId = 0
    let frames = 0
    let windowStart = performance.now()

    // Time spent hidden is not render time: start a fresh sample window.
    const resetWindow = () => {
      frames = 0
      windowStart = performance.now()
    }

    const count = () => {
      frames += 1
      const now = performance.now()
      const elapsed = now - windowStart
      if (elapsed >= FPS_SAMPLE_INTERVAL_MS) {
        setFps(Math.round((frames * 1000) / elapsed))
        frames = 0
        windowStart = now
      }
    }
    const tick = () => {
      count()
      frameId = requestAnimationFrame(tick)
    }

    document.addEventListener('visibilitychange', resetWindow)
    const unsubscribe = arFrames?.subscribe(count)
    if (!arFrames) frameId = requestAnimationFrame(tick)
    return () => {
      document.removeEventListener('visibilitychange', resetWindow)
      unsubscribe?.()
      cancelAnimationFrame(frameId)
      setFps(null)
    }
  }, [enabled, arFrames])

  return fps
}

/** Inference rate and hand count, read from the hand frame stream while `enabled`. */
function useHandStats(frames: Channel<HandFrame>, enabled: boolean) {
  const [fps, setFps] = useState<number | null>(null)
  const [hands, setHands] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let inferences = 0
    let windowStart = performance.now()
    let shownHands = -1

    const unsubscribe = frames.subscribe(({ hand, frameSize }) => {
      if (frameSize) inferences += 1
      const count = hand ? 1 : 0
      // Only on change: this runs for every tracking result.
      if (count !== shownHands) {
        shownHands = count
        setHands(count)
      }
    })
    const timer = setInterval(() => {
      const now = performance.now()
      setFps(Math.round((inferences * 1000) / (now - windowStart)))
      inferences = 0
      windowStart = now
    }, HT_FPS_SAMPLE_INTERVAL_MS)

    return () => {
      unsubscribe()
      clearInterval(timer)
      setFps(null)
      setHands(0)
    }
  }, [frames, enabled])

  return { fps, hands }
}

const NO_POINTER = { gesture: 'NONE', cursor: '–', pinch: '–' }

/** Gesture, cursor and pinch distance, refreshed a few times a second while `enabled`. */
function usePointerReadout(pointerStates: Channel<PointerState>, enabled: boolean) {
  const [readout, setReadout] = useState(NO_POINTER)

  useEffect(() => {
    if (!enabled) return
    let latest: PointerState | null = null
    const unsubscribe = pointerStates.subscribe((state) => {
      latest = state
    })
    const timer = setInterval(() => {
      if (!latest) return
      const { gesture, position, pinchDistance } = latest
      const next = {
        gesture,
        cursor: position ? `${Math.round(position.x)}, ${Math.round(position.y)}` : '–',
        pinch: pinchDistance === null ? '–' : pinchDistance.toFixed(3),
      }
      // Keeping the old object when nothing changed avoids re-rendering.
      setReadout((previous) =>
        previous.gesture === next.gesture &&
        previous.cursor === next.cursor &&
        previous.pinch === next.pinch
          ? previous
          : next,
      )
    }, HUD_POINTER_REFRESH_MS)

    return () => {
      unsubscribe()
      clearInterval(timer)
      setReadout(NO_POINTER)
    }
  }, [pointerStates, enabled])

  return readout
}

interface DebugHUDProps {
  cameraStatus: CameraState['status']
  arProvider: ARProvider
  handFrames: Channel<HandFrame>
  pointerStates: Channel<PointerState>
}

/** Toggleable telemetry pill. Starts expanded with `?debug=1`. */
export function DebugHUD({ cameraStatus, arProvider, handFrames, pointerStates }: DebugHUDProps) {
  const [open, setOpen] = useState(() => hasQueryFlag(QUERY_FLAG_DEBUG))
  const fps = useRenderFps(open, arProvider.mode === 'WEBXR' ? arProvider.renderedFrames : null)
  const handStats = useHandStats(handFrames, open)
  const pointer = usePointerReadout(pointerStates, open)

  return (
    <div className={styles.hud}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Debug {open ? '▾' : '▸'}
      </button>
      {open && (
        <dl className={styles.panel}>
          <dt>FPS</dt>
          <dd>{fps ?? '–'}</dd>
          <dt>HT_FPS</dt>
          <dd>{handStats.fps ?? '–'}</dd>
          <dt>Hands</dt>
          <dd>{handStats.hands}</dd>
          <dt>Gesture</dt>
          <dd>{pointer.gesture}</dd>
          <dt>Pinch</dt>
          <dd>{pointer.pinch}</dd>
          <dt>Cursor</dt>
          <dd>{pointer.cursor}</dd>
          <dt>Camera</dt>
          <dd data-status={cameraStatus}>{cameraStatus.toUpperCase()}</dd>
          <dt>AR</dt>
          <dd>{arProvider.mode}</dd>
        </dl>
      )}
    </div>
  )
}
