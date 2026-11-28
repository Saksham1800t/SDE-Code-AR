import { useEffect, type RefObject } from 'react'
import type { Channel } from '../utils/channel'
import { ClickController } from './ClickController'
import type { PointerState } from './useVirtualPointer'

/** Lets the virtual pointer hover and click the page inside `surfaceRef`. */
export function useClickController(
  surfaceRef: RefObject<Element | null>,
  pointerStates: Channel<PointerState>,
) {
  useEffect(() => {
    const controller = new ClickController(() => surfaceRef.current)
    const unsubscribe = pointerStates.subscribe(({ gesture, position, pinchStarted }) =>
      // Nothing is hovered while scrolling.
      controller.update(gesture === 'TWO_FINGER' ? null : position, pinchStarted),
    )
    return () => {
      unsubscribe()
      controller.reset()
    }
  }, [surfaceRef, pointerStates])
}
