import { useEffect, type RefObject } from 'react'
import type { Channel } from '../utils/channel'
import { ScrollController } from './ScrollController'
import type { PointerState } from './useVirtualPointer'

/** Lets two raised fingers scroll the page inside `surfaceRef`. */
export function useScrollController(
  surfaceRef: RefObject<Element | null>,
  pointerStates: Channel<PointerState>,
) {
  useEffect(() => {
    const controller = new ScrollController(() => surfaceRef.current)
    const unsubscribe = pointerStates.subscribe(({ gesture, position, scrollY }) =>
      controller.update(gesture === 'TWO_FINGER', position, scrollY),
    )
    return () => {
      unsubscribe()
      controller.reset()
    }
  }, [surfaceRef, pointerStates])
}
