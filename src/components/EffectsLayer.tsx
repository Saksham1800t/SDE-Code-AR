import { useEffect, useRef } from 'react'
import { EFFECT_MAX_PIXEL_RATIO, EFFECT_SECONDS } from '../config/constants'
import { drawEffect, drawPull, drawRing, palette, UNIT, type Shot } from '../effects/draw'
import type { SignEvent } from '../effects/events'
import type { Channel } from '../utils/channel'
import { nextFrame } from '../utils/nextFrame'
import styles from './EffectsLayer.module.css'

interface EffectsLayerProps {
  events: Channel<SignEvent>
  /** Effects are colourful unless violet is chosen. */
  colours: 'violet' | undefined
}

type Ring = Extract<SignEvent, { type: 'ring' }>

/**
 * The ring and the effects of hand signs, over everything the camera view shows. It
 * draws only while there is something to draw.
 */
export function EffectsLayer({ events, colours }: EffectsLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const chosen = palette(colours)
    let ring: Ring | null = null
    let pull: Extract<SignEvent, { type: 'pull' }>['ends'] = null
    let playing: { shot: Shot; startedMs: number }[] = []
    let cancel: (() => void) | null = null
    let count = 0

    const draw = (nowMs: number) => {
      cancel = null
      const ratio = Math.min(window.devicePixelRatio || 1, EFFECT_MAX_PIXEL_RATIO)
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
      }
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, canvas.width, canvas.height)
      // The effects are laid out on a screen whose shorter side is `UNIT` wide.
      const unit = Math.min(width, height) / UNIT || 1
      g.setTransform(ratio * unit, 0, 0, ratio * unit, 0, 0)
      const screen = { width: width / unit, height: height / unit }
      const scaled = ({ x, y }: { x: number; y: number }) => ({ x: x / unit, y: y / unit })

      playing = playing.filter(({ startedMs }) => nowMs - startedMs < EFFECT_SECONDS * 1000)
      for (const { shot, startedMs } of playing) {
        drawEffect(g, shot, Math.max(0, (nowMs - startedMs) / 1000), screen, chosen)
      }
      if (ring?.progress != null) {
        const radius = Math.min(Math.max((ring.radius / unit) * 1.1, 40), 120)
        drawRing(g, scaled(ring.center), radius, ring.progress, chosen)
      }
      if (pull) drawPull(g, [scaled(pull[0]), scaled(pull[1])], chosen)
      if (playing.length) cancel = nextFrame(draw)
    }
    const redraw = () => {
      cancel ??= nextFrame(draw)
    }

    const unsubscribe = events.subscribe((event) => {
      if (event.type === 'ring') {
        // Nothing to change while there is no ring and there was none.
        if (event.progress === null && ring?.progress == null) return
        ring = event
      } else if (event.type === 'pull') {
        pull = event.ends
      } else {
        ring = null
        count += 1
        const { sign, center, hands } = event
        const unit = Math.min(canvas.clientWidth, canvas.clientHeight) / UNIT || 1
        const scaled = ({ x, y }: { x: number; y: number }) => ({ x: x / unit, y: y / unit })
        playing.push({
          shot: {
            sign,
            from: scaled(center),
            hands: hands.map((hand) => hand.map(scaled)),
            seed: count * 977 + 13,
          },
          startedMs: performance.now(),
        })
      }
      redraw()
    })

    return () => {
      unsubscribe()
      cancel?.()
    }
  }, [events, colours])

  return <canvas ref={canvasRef} className={styles.layer} aria-hidden="true" />
}
