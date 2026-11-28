import { useEffect, type RefObject } from 'react'
import type { Channel } from '../utils/channel'
import { DRAG_ATTRIBUTE, type DragKind } from './dragHandle'
import type { PointerState } from './useVirtualPointer'
import { WindowDragController, type Adjustable } from './WindowDragController'

const HELD_ATTRIBUTE = 'data-held'

/**
 * Lets the window's handles be dragged by a pinching hand or by touch. The handles
 * are elements inside `surfaceRef` marked with the drag attribute.
 */
export function useWindowDrag(
  surfaceRef: RefObject<HTMLElement | null>,
  pointerStates: Channel<PointerState>,
  target: Adjustable,
) {
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const box = () => {
      const rect = surface.getBoundingClientRect()
      return {
        centerX: rect.x + rect.width / 2,
        centerY: rect.y + rect.height / 2,
        width: rect.width,
        height: rect.height,
        viewport: { width: window.innerWidth, height: window.innerHeight },
      }
    }

    // By hand.
    const hand = new WindowDragController(target, box)
    // Keeps the held handle highlighted, though it moves away from where it was pinched.
    const mark = (kind: DragKind | null) => {
      surface.querySelectorAll<HTMLElement>(`[${DRAG_ATTRIBUTE}]`).forEach((handle) => {
        handle.toggleAttribute(HELD_ATTRIBUTE, handle.getAttribute(DRAG_ATTRIBUTE) === kind)
      })
    }
    const unsubscribe = pointerStates.subscribe(({ drag, livePosition, handSize }) => {
      if (!drag || !livePosition) {
        if (hand.active) mark(null)
        hand.end()
      } else if (!hand.active) {
        mark(drag)
        hand.begin(drag, livePosition, handSize)
      } else {
        hand.move(livePosition, handSize)
      }
    })

    // By touch. Events made by the hand pointer are not trusted, and are ignored.
    const touch = new WindowDragController(target, box)
    let pointerId: number | null = null
    const down = (event: PointerEvent) => {
      const handle = (event.target as Element).closest(`[${DRAG_ATTRIBUTE}]`)
      if (!event.isTrusted || !handle || pointerId !== null) return
      pointerId = event.pointerId
      handle.setPointerCapture(event.pointerId)
      touch.begin(handle.getAttribute(DRAG_ATTRIBUTE) as DragKind, {
        x: event.clientX,
        y: event.clientY,
      })
    }
    const move = (event: PointerEvent) => {
      if (event.pointerId === pointerId) touch.move({ x: event.clientX, y: event.clientY })
    }
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      pointerId = null
      touch.end()
    }
    surface.addEventListener('pointerdown', down)
    surface.addEventListener('pointermove', move)
    surface.addEventListener('pointerup', up)
    surface.addEventListener('pointercancel', up)

    return () => {
      unsubscribe()
      hand.end()
      touch.end()
      surface.removeEventListener('pointerdown', down)
      surface.removeEventListener('pointermove', move)
      surface.removeEventListener('pointerup', up)
      surface.removeEventListener('pointercancel', up)
    }
  }, [surfaceRef, pointerStates, target])
}
