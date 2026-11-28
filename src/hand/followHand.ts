import { mapHandToViewport, type Size } from '../ar/CoordinateMapper'
import { HAND_LOST_GRACE_MS, OCCLUSION_MAX_REDRAW_FPS } from '../config/constants'
import type { Channel } from '../utils/channel'
import { nextFrame } from '../utils/nextFrame'
import { HandPredictor } from './HandPredictor'
import type { HandFrame, Landmark, Side } from './landmarks'

interface FollowHandOptions {
  frames: Channel<HandFrame>
  /** AR frames to redraw on, or null to use the page's animation frames. */
  renderFrames: Channel<void> | null
  /** Size of the area the camera picture fills like `object-fit: cover`. */
  viewport: () => Size | null
  /** Show the hand at these viewport-pixel landmarks. */
  onDraw: (points: Landmark[], side: Side, viewport: Size) => void
  onHide: () => void
}

/**
 * Drives anything that draws the hand: predicts where it is between tracking results
 * and asks for redraws up to OCCLUSION_MAX_REDRAW_FPS. Returns a stop function.
 */
export function followHand(options: FollowHandOptions): () => void {
  const { frames, renderFrames, viewport, onDraw, onHide } = options
  const predictor = new HandPredictor()
  let side: Side = 'right'
  let lastSeenMs = 0
  let lastDrawMs = 0
  let shown = false
  let cancelNext: (() => void) | null = null

  const draw = (nowMs: number) => {
    const points = predictor.predict(nowMs)
    const size = viewport()
    if (!points || !size) return
    lastDrawMs = nowMs
    onDraw(points, side, size)
  }

  const drawIfDue = () => {
    const nowMs = performance.now()
    // Due after three quarters of the interval, so that frames arriving a little
    // early (30 FPS AR frames, for one) are not skipped.
    if (nowMs - lastDrawMs >= (1000 / OCCLUSION_MAX_REDRAW_FPS) * 0.75) draw(nowMs)
  }
  const animate = () => {
    drawIfDue()
    cancelNext = nextFrame(animate)
  }
  // During AR the page's own animation frames may pause: follow the AR frames.
  const unsubscribeAR = renderFrames?.subscribe(() => {
    if (shown) drawIfDue()
  })

  const hide = () => {
    cancelNext?.()
    cancelNext = null
    predictor.reset()
    shown = false
    onHide()
  }

  const unsubscribe = frames.subscribe((frame) => {
    const { raw, frameSize, capturedMs } = frame
    const size = viewport()
    if (!raw || !frameSize || !frame.side || !size) {
      // Keep the hand through a brief dropout, but not once tracking stops.
      if (!frameSize || performance.now() - lastSeenMs > HAND_LOST_GRACE_MS) hide()
      return
    }
    lastSeenMs = performance.now()
    side = frame.side
    // The real fingertip positions, without the cursor's sensitivity.
    predictor.add(mapHandToViewport(raw, frameSize, size), capturedMs)
    // The first position is drawn at once; the frame loop draws the rest.
    if (!shown) {
      shown = true
      draw(performance.now())
    }
    if (!renderFrames) cancelNext ??= nextFrame(animate)
  })

  return () => {
    unsubscribe()
    unsubscribeAR?.()
    hide()
  }
}
