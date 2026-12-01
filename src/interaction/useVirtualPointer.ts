import { useEffect, type RefObject } from 'react'
import { mapVideoToViewport, type Point } from '../ar/CoordinateMapper'
import { apparentHandSize, GestureRecognizer, type GestureReading } from '../hand/GestureRecognizer'
import { LANDMARK, type HandFrame } from '../hand/landmarks'
import type { Channel } from '../utils/channel'
import { dragHandleAt, type DragKind } from './dragHandle'
import { PinchAim } from './PinchAim'
import { VirtualPointer } from './VirtualPointer'

export interface PointerState extends GestureReading {
  /** Where the pointer is aimed, in viewport pixels (held while pinching), or null. */
  position: Point | null
  /** Where the hand's cursor is right now, even while pinching. */
  livePosition: Point | null
  /** The window handle a current pinch started on, if it did. */
  drag: DragKind | null
  /** How large the hand appears, in camera pixels, or null without a hand. */
  handSize: number | null
  /** Height of the two raised fingers' knuckles in viewport pixels, while scrolling. */
  scrollY: number | null
}

const HIDDEN_READING: GestureReading = {
  gesture: 'NONE',
  pinchStarted: false,
  pinchDistance: null,
  scrolling: false,
}

const HIDDEN: PointerState = {
  position: null,
  livePosition: null,
  drag: null,
  handSize: null,
  scrollY: null,
  ...HIDDEN_READING,
}

/**
 * Turns each hand frame into a cursor position and gesture for the UI layers.
 * The camera image must fill the element in `viewportRef` like `object-fit: cover`.
 */
export function useVirtualPointer(
  viewportRef: RefObject<HTMLElement | null>,
  handFrames: Channel<HandFrame>,
  pointerStates: Channel<PointerState>,
  /** While a second hand is in view, pinches resize the window instead of clicking. */
  twoHandsPinch = false,
) {
  useEffect(() => {
    const pointer = new VirtualPointer()
    const gestures = new GestureRecognizer()
    const aim = new PinchAim()
    // Decided when a pinch starts: the handle then moves away from where it began.
    let drag: DragKind | null = null

    return handFrames.subscribe(({ hand, frameSize: frame, other }) => {
      // Tracking stopped: hide at once, with no grace period.
      if (!frame) {
        pointer.reset()
        gestures.reset()
        aim.reset()
        drag = null
        pointerStates.publish(HIDDEN)
        return
      }

      const element = viewportRef.current
      if (!element) return
      const viewport = { width: element.clientWidth, height: element.clientHeight }
      const nowMs = performance.now()

      const target = hand
        ? mapVideoToViewport(hand[LANDMARK.INDEX_TIP], frame, viewport)
        : null
      const resizing = twoHandsPinch && !!hand && !!other
      // Forgetting the hand also means it must open again before it can click.
      if (resizing) gestures.reset()
      const reading = resizing ? { ...HIDDEN_READING } : gestures.update(hand, frame, nowMs)
      const pinching = reading.gesture === 'PINCH' || reading.gesture === 'PINCH_HOLD'
      const livePosition = pointer.update(target, viewport, nowMs)
      const position = aim.update(livePosition, pinching, reading.pinchDistance, nowMs)

      if (!pinching) drag = null
      else if (reading.pinchStarted && position) drag = dragHandleAt(position)

      // Scrolling follows the knuckles: unlike fingertips, they stay put when the
      // fingers bend to end the gesture, so the page does not slide back.
      let scrollY: number | null = null
      if (hand && reading.scrolling) {
        const index = hand[LANDMARK.INDEX_MCP]
        const middle = hand[LANDMARK.MIDDLE_MCP]
        const between = { x: (index.x + middle.x) / 2, y: (index.y + middle.y) / 2 }
        scrollY = mapVideoToViewport(between, frame, viewport).y
      }

      pointerStates.publish({
        ...reading,
        position,
        livePosition,
        drag,
        handSize: hand ? apparentHandSize(hand, frame) : null,
        scrollY,
      })
    })
  }, [viewportRef, handFrames, pointerStates, twoHandsPinch])
}
