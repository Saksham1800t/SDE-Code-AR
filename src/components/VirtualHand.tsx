import { useEffect, useRef, type RefObject } from 'react'
import { followHand } from '../hand/followHand'
import type { HandFrame } from '../hand/landmarks'
import type { HandModelRenderer } from '../hand/model/HandModelRenderer'
import type { Channel } from '../utils/channel'
import styles from './VirtualHand.module.css'

interface VirtualHandProps {
  /** Element the camera picture fills like `object-fit: cover`. */
  viewportRef: RefObject<HTMLElement | null>
  frames: Channel<HandFrame>
  /** AR frames to redraw on, or null to use the page's animation frames. */
  renderFrames: Channel<void> | null
  /** The 3D hand cannot be shown. Must be referentially stable. */
  onUnavailable: () => void
}

/** A 3D hand that follows the real one, drawn in front of the website. */
export function VirtualHand({
  viewportRef,
  frames,
  renderFrames,
  onUnavailable,
}: VirtualHandProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<Promise<HandModelRenderer> | null>(null)

  // One renderer for the component's life: loading it again would be wasteful.
  useEffect(() => {
    const loading = import('../hand/model/HandModelRenderer').then(({ HandModelRenderer }) =>
      HandModelRenderer.load(),
    )
    rendererRef.current = loading
    let disposed = false
    loading.then(
      (renderer) => {
        if (disposed) return
        renderer.canvas.className = styles.canvas
        containerRef.current?.append(renderer.canvas)
      },
      (error: unknown) => {
        console.warn('The 3D hand is unavailable', error)
        if (!disposed) onUnavailable()
      },
    )
    return () => {
      disposed = true
      loading.then(
        (renderer) => {
          renderer.canvas.remove()
          renderer.dispose()
        },
        () => {},
      )
    }
  }, [onUnavailable])

  useEffect(() => {
    let stop: (() => void) | null = null
    let cancelled = false
    rendererRef.current?.then(
      (renderer) => {
        if (cancelled) return
        stop = followHand({
          frames,
          renderFrames,
          viewport: () => {
            const element = viewportRef.current
            return element && { width: element.clientWidth, height: element.clientHeight }
          },
          onDraw: (points, side, viewport) => renderer.draw(points, side, viewport),
          onHide: () => renderer.clear(),
        })
      },
      () => {}, // reported above
    )
    return () => {
      cancelled = true
      stop?.()
    }
  }, [viewportRef, frames, renderFrames])

  return <div ref={containerRef} className={styles.layer} aria-hidden="true" />
}
