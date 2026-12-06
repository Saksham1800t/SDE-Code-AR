import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { SITE_HELLO_INTERVAL_MS, SITE_LOST_AFTER_MS } from '../config/constants'
import type { Channel } from '../utils/channel'
import { pointInFrame, type Corners } from './frameMapping'
import { ScrollController } from './ScrollController'
import { SiteBridge, type BridgeMessage } from './SiteBridge'
import type { PointerState } from './useVirtualPointer'

/** Set on the window while the website inside it answers the hand controls. */
const CONNECTED_ATTRIBUTE = 'data-hands'

/**
 * Lets the hand point at, click and scroll another website inside `surfaceRef`, if that
 * website includes the app's script. Others never answer, and are left alone.
 * @returns a function that asks the website to go back a page.
 */
export function useSiteBridge(
  surfaceRef: RefObject<HTMLElement | null>,
  pointerStates: Channel<PointerState>,
): () => void {
  const goBack = useRef<() => void>(() => {})
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const findFrame = () => surface.querySelector<HTMLIFrameElement>('iframe[data-site]')
    // Zero-size markers at the frame's corners follow however the window is drawn.
    const readCorners = (): Corners | null => {
      const corners = [...surface.querySelectorAll('[data-corner]')].map((marker) => {
        const { x, y } = marker.getBoundingClientRect()
        return { x, y }
      })
      return corners.length === 4 ? (corners as unknown as Corners) : null
    }

    /** The website's address, as given by its own latest answer. */
    let origin: string | null = null
    let heardMs = 0
    const connected = () => origin !== null && performance.now() - heardMs < SITE_LOST_AFTER_MS
    const send = (message: BridgeMessage) => {
      if (connected()) findFrame()?.contentWindow?.postMessage(message, origin!)
    }

    const receive = (event: MessageEvent) => {
      const frame = findFrame()
      if (!frame || event.source !== frame.contentWindow) return
      if (event.data?.source !== 'ar-web-site' || event.data.type !== 'ready') return
      origin = event.origin
      heardMs = performance.now()
      surface.setAttribute(CONNECTED_ATTRIBUTE, '')
    }
    window.addEventListener('message', receive)

    // Asked again and again: each new page of the website has to answer afresh.
    const greet = window.setInterval(() => {
      const hello: BridgeMessage = { source: 'ar-web', type: 'hello' }
      // Nothing private is in it, and the website's address is not yet certain.
      findFrame()?.contentWindow?.postMessage(hello, '*')
      if (!connected()) surface.removeAttribute(CONNECTED_ATTRIBUTE)
    }, SITE_HELLO_INTERVAL_MS)

    const bridge = new SiteBridge({
      locate: (point) => {
        const frame = findFrame()
        // Not if something else, such as a window handle, is on top there.
        if (!frame || !connected() || document.elementFromPoint(point.x, point.y) !== frame) {
          return null
        }
        const corners = readCorners()
        return corners && pointInFrame(corners, point)
      },
      screenHeight: () => {
        const corners = readCorners()
        if (!corners) return 0
        const [topLeft, topRight, bottomRight, bottomLeft] = corners
        return Math.hypot(
          (bottomLeft.x + bottomRight.x - topLeft.x - topRight.x) / 2,
          (bottomLeft.y + bottomRight.y - topLeft.y - topRight.y) / 2,
        )
      },
      send,
    })
    goBack.current = () => bridge.back()
    const scroller = new ScrollController(
      () => null,
      (point) => bridge.scrollableAt(point),
    )
    const unsubscribe = pointerStates.subscribe(
      ({ gesture, position, pinchStarted, drag, scrollY }) => {
        const scrolling = gesture === 'TWO_FINGER'
        bridge.point(scrolling || drag ? null : position, pinchStarted)
        scroller.update(scrolling, position, scrollY)
      },
    )

    return () => {
      goBack.current = () => {}
      unsubscribe()
      scroller.reset()
      bridge.point(null, false)
      window.clearInterval(greet)
      window.removeEventListener('message', receive)
      surface.removeAttribute(CONNECTED_ATTRIBUTE)
    }
  }, [surfaceRef, pointerStates])
  return useCallback(() => goBack.current(), [])
}
