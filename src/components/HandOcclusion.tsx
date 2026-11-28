import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { OCCLUSION_FEATHER_PX } from '../config/constants'
import { followHand } from '../hand/followHand'
import { handSilhouette } from '../hand/handSilhouette'
import type { HandFrame } from '../hand/landmarks'
import type { Channel } from '../utils/channel'
import styles from './HandOcclusion.module.css'

const LARGER_THAN_ANY_SCREEN = 10_000
// Palm, five fingers and forearm.
const PARTS = [0, 1, 2, 3, 4, 5, 6]
// In a mask white shows the content, black hides it and grey is in between.
const LAYERS = [
  { color: '#808080', extraWidth: OCCLUSION_FEATHER_PX * 2 },
  { color: '#000', extraWidth: 0 },
]

interface HandOcclusionProps {
  /** False leaves the content whole. */
  enabled: boolean
  /** Element the camera picture fills like `object-fit: cover`. */
  viewportRef: RefObject<HTMLElement | null>
  frames: Channel<HandFrame>
  /** AR frames to redraw on, or null to use the page's animation frames. */
  renderFrames: Channel<void> | null
  /** Content the hand should appear in front of. */
  children: ReactNode
}

/**
 * Hides the content where the tracked hand is, so the camera's view of the hand shows
 * through. Only its looks change: pointer hit-testing ignores masks.
 */
export function HandOcclusion({
  enabled,
  viewportRef,
  frames,
  renderFrames,
  children,
}: HandOcclusionProps) {
  const maskId = `hand${useId()}`
  const layerRef = useRef<HTMLDivElement>(null)
  const maskRef = useRef<SVGMaskElement>(null)

  useEffect(() => {
    if (!enabled) return
    const setMasked = (masked: boolean) => {
      const layer = layerRef.current
      // Set here, not in CSS, so the reference resolves against this document.
      if (layer) layer.style.maskImage = masked ? `url(#${CSS.escape(maskId)})` : ''
    }

    return followHand({
      frames,
      renderFrames,
      viewport: () => {
        const element = viewportRef.current
        return element && { width: element.clientWidth, height: element.clientHeight }
      },
      onDraw: (points) => {
        const parts = handSilhouette(points)
        maskRef.current?.querySelectorAll('path').forEach((path) => {
          const { points: line, width, closed } = parts[Number(path.dataset.part)]
          const commands = line.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
          const shape = `M${commands}${closed ? 'Z' : ''}`
          // Unchanged shapes are left alone: a still hand repaints only on new results.
          if (path.getAttribute('d') === shape) return
          path.setAttribute('d', shape)
          path.setAttribute('stroke-width', String(width + Number(path.dataset.extra)))
          path.setAttribute('fill', closed ? path.getAttribute('stroke')! : 'none')
        })
        setMasked(true)
      },
      onHide: () => setMasked(false),
    })
  }, [enabled, viewportRef, frames, renderFrames, maskId])

  return (
    <>
      <svg className={styles.definitions} aria-hidden="true">
        {/* Sizes in pixels: percentages would measure this empty <svg>, not the screen. */}
        <mask
          ref={maskRef}
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={LARGER_THAN_ANY_SCREEN}
          height={LARGER_THAN_ANY_SCREEN}
        >
          <rect width={LARGER_THAN_ANY_SCREEN} height={LARGER_THAN_ANY_SCREEN} fill="#fff" />
          {LAYERS.flatMap(({ color, extraWidth }) =>
            PARTS.map((part) => (
              <path
                key={`${color}-${part}`}
                data-part={part}
                data-extra={extraWidth}
                stroke={color}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )),
          )}
        </mask>
      </svg>
      <div ref={layerRef} className={styles.layer}>
        {children}
      </div>
    </>
  )
}
