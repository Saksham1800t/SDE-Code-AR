import {
  QR_ANCHOR_SMOOTHING_MS,
  QR_LOST_AFTER_MS,
  QR_SCAN_INPUT_MAX_SIDE,
  WINDOW_HOME_MS,
  WINDOW_MAX_SIZE,
  WINDOW_MIN_SIZE,
} from '../config/constants'
import { videoFrameSource } from '../hand/frameSource'
import type { watchCodes } from '../qr/watchCodes'
import { Channel } from '../utils/channel'
import { nextFrame } from '../utils/nextFrame'
import type { ARProvider, PlacementState, SurfaceLayout } from './ARProvider'
import { between, sightingOf, windowAbove, type AnchorChange, type Sighting } from './codeAnchor'
import type { Size } from './CoordinateMapper'
import { clamp, type WindowChange } from './windowChange'

const UNCHANGED: AnchorChange = { x: 0, y: 0, size: 1 }
const HIDDEN: SurfaceLayout = { visible: false, transform: null, screen: null }

interface QrAnchorOptions {
  /** The window, once it exists. */
  surface: { readonly current: HTMLElement | null }
  /** Whether a code is the one this experience goes with. */
  matches: (text: string) => boolean
  /** Reads codes from the camera's pictures. */
  watch: typeof watchCodes
}

/**
 * For phones without AR: the website floats over the camera picture, held above the
 * experience's own QR code while the camera can see it, and left where it was when it
 * cannot. It follows the code's place and distance, and always faces the viewer.
 */
export class QrAnchorProvider implements ARProvider {
  readonly mode = 'QR'
  readonly layouts = new Channel<SurfaceLayout>()
  readonly placement = new Channel<PlacementState>()
  readonly renderedFrames = new Channel<void>()
  readonly ended = new Channel<void>()
  readonly camera = null
  placementState: PlacementState = 'searching'
  /** Where the code was last seen, and where the window is drawn for it. */
  private target: Sighting | null = null
  /** The screen the camera's picture fills. */
  private viewport: Size = { width: 0, height: 0 }
  private shown: Sighting | null = null
  private seenMs = 0
  private drawnMs = 0
  private change = UNCHANGED
  private adjusting: AnchorChange | null = null
  /** A glide back to the place above the code, from where the window was moved to. */
  private homing: { startMs: number; from: AnchorChange } | null = null
  private startSize = 1
  private readonly options: QrAnchorOptions

  constructor(options: QrAnchorOptions) {
    this.options = options
  }

  async initialize(): Promise<boolean> {
    return true
  }

  async start(): Promise<void> {}

  async stop(): Promise<void> {}

  /** Looks for the code in the camera's picture until the returned function is called. */
  watch(video: HTMLVideoElement): () => void {
    let cancel: (() => void) | null = null
    const draw = (nowMs: number) => {
      this.update(nowMs)
      cancel = nextFrame(draw)
    }
    cancel = nextFrame(draw)
    const stopReading = this.options.watch(
      videoFrameSource(video, QR_SCAN_INPUT_MAX_SIDE),
      (codes, frame) => {
        const code = codes.find(({ text }) => this.options.matches(text))
        const viewport = { width: video.clientWidth, height: video.clientHeight }
        if (code) this.see(sightingOf(code.corners, frame, viewport), viewport, performance.now())
      },
      (error) => {
        console.error('QR codes cannot be read', error)
        this.setPlacement('unavailable')
      },
    )
    return () => {
      cancel?.()
      stopReading()
      // A new camera picture starts a new search.
      this.target = this.shown = null
      this.setPlacement('searching')
    }
  }

  /** The code has been seen here, on a screen of this size. */
  see(code: Sighting, viewport: Size, nowMs: number): void {
    this.viewport = viewport
    // Found again after being lost, the window goes straight there.
    if (this.placementState !== 'placed') this.shown = code
    this.target = code
    this.seenMs = nowMs
    this.setPlacement('placed')
  }

  placeSurface(): boolean {
    return false // the code decides
  }

  setStartSize(share: number): void {
    this.startSize = share
  }

  resetPlacement(): void {
    this.change = UNCHANGED
    this.adjusting = null
    this.homing = null
  }

  putBack(): void {
    this.adjusting = null
    this.homing = { startMs: performance.now(), from: this.change }
  }

  beginAdjust(): void {
    this.homing = null
    this.adjusting = this.change
  }

  adjust(change: WindowChange): void {
    const from = this.adjusting
    if (!from || !this.shown) return
    this.change = {
      // In code widths, so that the move stays right as the code comes nearer.
      x: from.x + change.moveX / this.shown.side,
      y: from.y + change.moveY / this.shown.side,
      size: clamp((from.size * change.size) / change.distance, WINDOW_MIN_SIZE, WINDOW_MAX_SIZE),
    }
  }

  endAdjust(): void {
    this.adjusting = null
  }

  /** Moves the window a step toward the code, and draws it. */
  update(frame?: XRFrame | number): void {
    const nowMs = typeof frame === 'number' ? frame : performance.now()
    const passed = nowMs - this.drawnMs
    this.drawnMs = nowMs
    if (this.homing) {
      const progress = clamp((nowMs - this.homing.startMs) / WINDOW_HOME_MS, 0, 1)
      const eased = 1 - (1 - progress) ** 3
      const { from } = this.homing
      this.change = {
        x: from.x * (1 - eased),
        y: from.y * (1 - eased),
        size: from.size + (UNCHANGED.size - from.size) * eased,
      }
      if (progress >= 1) this.homing = null
    }
    if (this.placementState === 'placed' && nowMs - this.seenMs > QR_LOST_AFTER_MS) {
      this.setPlacement('searching')
    }
    const element = this.options.surface.current
    if (!this.target || !this.shown || !element) {
      this.layouts.publish(HIDDEN)
      return
    }
    this.shown = between(this.shown, this.target, 1 - Math.exp(-passed / QR_ANCHOR_SMOOTHING_MS))
    // The window's own size, before it is moved or scaled.
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const { left, top, scale } = windowAbove(
      this.shown,
      size,
      this.viewport,
      this.change,
      this.startSize,
    )
    this.layouts.publish({
      visible: true,
      transform: `translate(${left}px, ${top}px) scale(${scale})`,
      screen: null,
    })
  }

  private setPlacement(state: PlacementState): void {
    if (state === this.placementState) return
    this.placementState = state
    this.placement.publish(state)
  }
}
