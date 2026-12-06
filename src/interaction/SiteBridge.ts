/**
 * The app's side of the hand controls for another website. Its page cannot be reached
 * from here, so the pointer is sent to it as messages, and the script that website
 * includes (public/ar-bridge.js) acts on them.
 */
import type { Point } from '../ar/CoordinateMapper'
import type { FramePoint } from './frameMapping'
import type { Scrollable } from './ScrollController'

export type BridgeMessage = { source: 'ar-web' } & (
  | { type: 'hello' }
  | { type: 'leave' }
  /** Back one page of the website, if it has one. */
  | { type: 'back' }
  | ({ type: 'point'; click: boolean } & FramePoint)
  /** `dy` is a share of the frame's height. */
  | ({ type: 'scroll'; dy: number } & FramePoint)
)

/** The website in its frame, as the hand reaches it. */
export interface SiteFrame {
  /** Where a screen point falls on the website, or null if it is not on it. */
  locate(point: Point): FramePoint | null
  /** The website's height on screen, in pixels. */
  screenHeight(): number
  send(message: BridgeMessage): void
}

export class SiteBridge {
  private readonly frame: SiteFrame
  private pointing = false

  constructor(frame: SiteFrame) {
    this.frame = frame
  }

  /** @param position the pointer, or null while it should not hover or click. */
  point(position: Point | null, pinchStarted: boolean): void {
    const at = position && this.frame.locate(position)
    if (at) {
      this.pointing = true
      this.frame.send({ source: 'ar-web', type: 'point', ...at, click: pinchStarted })
    } else if (this.pointing) {
      this.pointing = false
      this.frame.send({ source: 'ar-web', type: 'leave' })
    }
  }

  /** Asks the website to go back a page. */
  back(): void {
    this.frame.send({ source: 'ar-web', type: 'back' })
  }

  /** Something the scroll controller can scroll: the website under `position`. */
  scrollableAt(position: Point): Scrollable | null {
    const at = this.frame.locate(position)
    if (!at) return null
    let scrollTop = 0
    return {
      // Always moves: only the website knows where its ends are.
      get scrollTop() {
        return scrollTop
      },
      scrollBy: ({ top = 0 }: ScrollToOptions) => {
        scrollTop += top
        const height = this.frame.screenHeight()
        if (height > 0) {
          this.frame.send({ source: 'ar-web', type: 'scroll', ...at, dy: top / height })
        }
      },
    }
  }
}
