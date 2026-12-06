import { useEffect, type RefObject } from 'react'
import { mapVideoToViewport, type Point } from '../ar/CoordinateMapper'
import type { SignEvent } from '../effects/events'
import { measurePinch } from '../hand/GestureRecognizer'
import { SIGN_REST_AFTER_PULL_MS, SWIPE_COOLDOWN_MS } from '../config/constants'
import { LANDMARK, type Hand, type HandFrame } from '../hand/landmarks'
import { isFlatHand, readSign } from '../hand/signs'
import type { ExtraGesture } from '../shared/gestures'
import type { Channel } from '../utils/channel'
import { PinchPull } from './PinchPull'
import { SignHold } from './SignHold'
import { SwipeWatch } from './SwipeWatch'
import type { Adjustable } from './WindowDragController'

const mean = (points: Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
})

interface HandSigns {
  /** Element the camera picture fills like `object-fit: cover`. */
  viewportRef: RefObject<HTMLElement | null>
  /** The website window, which pinch and pull resizes. */
  surfaceRef: RefObject<HTMLElement | null>
  handFrames: Channel<HandFrame>
  target: Adjustable
  /** The signs turned on for this experience. Must be referentially stable. */
  signs: readonly ExtraGesture[]
  events: Channel<SignEvent>
  /** What the fist and the swipe do. Must be referentially stable. */
  actions: {
    /** Brings the window back to where it began. */
    putBack(): void
    /** Goes back a page of the website. */
    back(): void
  }
}

/** Watches the tracked hands for the extra signs, and acts on them. */
export function useHandSigns({
  viewportRef,
  surfaceRef,
  handFrames,
  target,
  signs,
  events,
  actions,
}: HandSigns) {
  useEffect(() => {
    if (!signs.length) return
    const enabled = new Set(signs)
    const hold = new SignHold()
    const pull = new PinchPull()
    const swipe = new SwipeWatch()
    let pulling = false
    let ring = { center: { x: 0, y: 0 }, radius: 0 }

    const box = () => {
      const rect = surfaceRef.current!.getBoundingClientRect()
      return {
        centerX: rect.x + rect.width / 2,
        centerY: rect.y + rect.height / 2,
        width: rect.width,
        height: rect.height,
        viewport: { width: window.innerWidth, height: window.innerHeight },
      }
    }
    const endPull = () => {
      if (!pulling) return
      pulling = false
      hold.restUntil(performance.now() + SIGN_REST_AFTER_PULL_MS)
      target.endAdjust()
      events.publish({ type: 'pull', ends: null })
    }

    const unsubscribe = handFrames.subscribe(({ raw, frameSize: frame, other }) => {
      const element = viewportRef.current
      if (!element) return
      const viewport = { width: element.clientWidth, height: element.clientHeight }
      const hands: Hand[] = frame && raw ? [raw, ...(other ? [other.hand] : [])] : []
      const onScreen = (hand: Hand) =>
        hand.map((point) => mapVideoToViewport(point, frame!, viewport))

      if (enabled.has('pinch-pull') && surfaceRef.current) {
        const pinches = hands.map((hand) => {
          const [thumb, index] = onScreen([hand[LANDMARK.THUMB_TIP], hand[LANDMARK.INDEX_TIP]])
          return { distance: measurePinch(hand, frame!), at: mean([thumb, index]) }
        })
        const size = pull.update(pinches)
        if (size !== null) {
          if (!pulling) {
            pulling = true
            target.beginAdjust(box())
          }
          target.adjust({ moveX: 0, moveY: 0, size, distance: 1 })
          // Resizing is not holding a sign.
          hold.reset()
          events.publish({ type: 'ring', progress: null, ...ring })
          events.publish({ type: 'pull', ends: [pinches[0].at, pinches[1].at] })
          swipe.reset()
          return
        }
        endPull()
      }

      const now = performance.now()
      if (enabled.has('swipe-back')) {
        // The hand that points, flat, its middle taken as the wrist and middle knuckle.
        const flat = frame && hands[0] && isFlatHand(hands[0], frame) ? hands[0] : null
        const palm = flat && mean(onScreen([flat[LANDMARK.WRIST], flat[LANDMARK.MIDDLE_MCP]]))
        const swiped = swipe.update(palm, now, viewport.width)
        if (swiped) {
          // Passing through an open hand is not holding one.
          hold.reset()
          hold.restUntil(now + SWIPE_COOLDOWN_MS)
          events.publish({ type: 'ring', progress: null, ...ring })
          events.publish({ type: 'swipe', ...swiped })
          actions.back()
          return
        }
      }

      const seen = frame ? readSign(hands, frame, enabled) : null
      const { progress, fired } = hold.update(seen, now)
      if (seen) {
        const points = seen.hands.flatMap(onScreen)
        const center = mean(points)
        const radius = Math.max(...points.map(({ x, y }) => Math.hypot(x - center.x, y - center.y)))
        ring = { center, radius }
      }
      events.publish({ type: 'ring', progress, ...ring })
      if (fired) {
        const shown = fired.hands.map(onScreen)
        events.publish({ type: 'fire', sign: fired.sign, center: mean(shown.flat()), hands: shown })
        if (fired.sign === 'fist') actions.putBack()
      }
    })

    return () => {
      unsubscribe()
      endPull()
    }
  }, [viewportRef, surfaceRef, handFrames, target, signs, events, actions])
}
