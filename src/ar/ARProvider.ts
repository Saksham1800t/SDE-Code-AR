import type { FrameSource } from '../hand/frameSource'
import type { Channel } from '../utils/channel'
import type { Size } from './CoordinateMapper'
import type { WindowBox, WindowChange } from './windowChange'

export type ARMode = 'WEBXR' | 'FALLBACK' | 'QR'

/**
 * searching: no surface or code in view. ready: aimed at a spot. placed: locked there.
 * unavailable: what places the window cannot work on this phone.
 */
export type PlacementState = 'searching' | 'ready' | 'placed' | 'unavailable'

/** Where the window sits on screen, relative to its starting place and size. */
export interface ScreenPlacement {
  x: number
  y: number
  scale: number
}

/** How to draw the website surface right now. */
export interface SurfaceLayout {
  visible: boolean
  /** CSS transform from the surface's own pixels to the viewport; null keeps the screen layout. */
  transform: string | null
  /** The screen layout's placement; null in AR, where `transform` decides everything. */
  screen: ScreenPlacement | null
}

export interface ARStartOptions {
  /** Element that stays visible and interactive during AR. */
  overlayRoot: HTMLElement
  /** Current size of the website surface in CSS pixels, or null before it exists. */
  surfaceSize: () => Size | null
  /** True for a window meant to be large, such as a desktop website. */
  isLarge: () => boolean
}

/** Decides where the website appears. Knows nothing about hands or the website's content. */
export interface ARProvider {
  readonly mode: ARMode
  readonly layouts: Channel<SurfaceLayout>
  readonly placement: Channel<PlacementState>
  readonly placementState: PlacementState
  /** Fires once per rendered AR frame. Silent for the screen overlay. */
  readonly renderedFrames: Channel<void>
  /** Camera frames for hand tracking, if this provider owns the camera. */
  readonly camera: FrameSource | null
  /** Fires when a running session is over, however it ended. */
  readonly ended: Channel<void>

  /** Whether this provider can run on this device. Call before start(). */
  initialize(): Promise<boolean>
  /** Must be called straight from a tap: browsers require that for AR. */
  start(options: ARStartOptions): Promise<void>
  stop(): Promise<void>
  /**
   * For a provider that places the window by what the screen view's camera sees. Call
   * the returned function when the picture goes away.
   */
  watch?(video: HTMLVideoElement): () => void
  /** The size the window next appears in, as a share of the usual one. */
  setStartSize(share: number): void
  /** Locks the surface where it is aimed. False if there is nowhere to put it yet. */
  placeSurface(): boolean
  /** Unlocks the surface so it can be placed again. */
  resetPlacement(): void
  /** Glides the window back to where it first appeared, at its first size. */
  putBack(): void
  /** Starts moving or resizing the window; `adjust` is relative to this moment. */
  beginAdjust(box: WindowBox): void
  adjust(change: WindowChange): void
  endAdjust(): void
  /** Publishes the surface layout for the current frame. */
  update(frame?: XRFrame): void
}

/** Cheap check, so the AR code is only downloaded where it can run. */
export async function isWebXRSupported(): Promise<boolean> {
  try {
    return (await navigator.xr?.isSessionSupported('immersive-ar')) ?? false
  } catch {
    return false
  }
}
