import { useEffect, useRef } from 'react'
import { CURSOR_GLIDE_MS } from '../config/constants'
import type { PointerState } from '../interaction/useVirtualPointer'
import type { Channel } from '../utils/channel'
import styles from './HandCursor.module.css'

function cursorMode(gesture: PointerState['gesture']): 'point' | 'pinch' | 'scroll' {
  if (gesture === 'TWO_FINGER') return 'scroll'
  return gesture === 'PINCH' || gesture === 'PINCH_HOLD' ? 'pinch' : 'point'
}

/**
 * Floating ring that follows the virtual pointer: it contracts while pinching and
 * stretches into arrows while scrolling. Updated through a ref, so cursor motion
 * never re-renders React.
 */
export function HandCursor({ pointerStates }: { pointerStates: Channel<PointerState> }) {
  const cursorRef = useRef<HTMLDivElement>(null)

  useEffect(
    () =>
      pointerStates.subscribe((state) => {
        const cursor = cursorRef.current
        if (!cursor) return
        const { gesture } = state
        // While dragging the window, the cursor follows the hand instead of holding.
        const position = state.drag ? state.livePosition : state.position
        if (!position) {
          cursor.dataset.visible = 'false'
          return
        }
        // Jump straight there when appearing, instead of gliding from the old spot.
        const appearing = cursor.dataset.visible !== 'true'
        cursor.style.transitionDuration = `${appearing ? 0 : CURSOR_GLIDE_MS}ms`
        cursor.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`
        cursor.dataset.visible = 'true'
        cursor.dataset.mode = cursorMode(gesture)
      }),
    [pointerStates],
  )

  return (
    <div ref={cursorRef} className={styles.cursor} data-visible="false" aria-hidden="true">
      <span className={styles.ring} />
      <span className={styles.dot} />
    </div>
  )
}
