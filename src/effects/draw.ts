/**
 * The effects of the extra hand signs, drawn on a canvas. Each is worked out afresh from
 * the time since it began, so it needs no state of its own. Sizes are given on a screen
 * whose shorter side is `UNIT` wide, which the caller scales to the real one.
 */
import type { Point } from '../ar/CoordinateMapper'
import type { HeldSign } from '../hand/signs'
import { LANDMARK } from '../hand/landmarks'

export const UNIT = 270

const COLOURS = {
  colourful: {
    mixed: ['#ff4d6d', '#ffb703', '#2ec4b6', '#3a86ff', '#8338ec', '#fb5607'],
    hearts: ['#ff4d6d', '#ff758f', '#c9184a', '#ff8fa3'],
    stars: ['#ffd60a', '#ffb703', '#fff3b0', '#3a86ff'],
    petals: ['#ffb3c1', '#ff8fa3', '#fff0f3', '#ffd6a5', '#ffc2d1'],
    heart: '#ff4d6d',
    inner: '#ff8fa3',
    ring: '#ffffff',
  },
  violet: {
    mixed: ['#8a2be2', '#a463f0', '#6d1fc4', '#c9a2ff', '#e9dcff', '#ffffff'],
    hearts: ['#8a2be2', '#a463f0', '#6d1fc4', '#c9a2ff'],
    stars: ['#8a2be2', '#a463f0', '#c9a2ff', '#e9dcff'],
    petals: ['#c9a2ff', '#a463f0', '#e9dcff', '#8a2be2', '#ffffff'],
    heart: '#8a2be2',
    inner: '#c9a2ff',
    ring: '#c9a2ff',
  },
}
export type Palette = (typeof COLOURS)['colourful']
export const palette = (choice: 'violet' | undefined): Palette => COLOURS[choice ?? 'colourful']

export interface Shot {
  sign: HeldSign | 'swipe-back'
  /** The middle of the hands that set it off, or where a swipe began. */
  from: Point
  /** Where a swipe has got to. */
  to?: Point
  /** The landmarks of the hands. */
  hands: Point[][]
  /** Makes each effect's scattering its own, and the same on every frame. */
  seed: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface Scene {
  g: CanvasRenderingContext2D
  /** Seconds since the effect began. */
  t: number
  width: number
  height: number
  /** The website window as it is now, if it is on screen. */
  window: Rect | null
  shot: Shot
  random: () => number
  colours: Palette
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
const smooth = (value: number) => value * value * (3 - 2 * value)
/** Goes a little past 1 before settling there. */
const overshoot = (value: number) => 1 + 2.70158 * (value - 1) ** 3 + 1.70158 * (value - 1) ** 2

const EDGE_COLOUR = '#c9a2ff'
const BADGE_COLOUR = 'rgba(109,31,196,.96)'

/** A chevron pointing left, centred on a point. */
function chevron(g: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  g.save()
  g.globalAlpha = clamp(alpha)
  g.strokeStyle = '#ffffff'
  g.lineWidth = size * 0.45
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(x + size * 0.45, y - size)
  g.lineTo(x - size * 0.55, y)
  g.lineTo(x + size * 0.45, y + size)
  g.stroke()
  g.restore()
}

function seeded(seed: number): () => number {
  let state = (Math.floor(seed) % 2147483646) + 1
  return () => (state = (state * 48271) % 2147483647) / 2147483647
}

function heart(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  colour: string,
  alpha = 1,
  turn = 0,
) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.scale(size / 32, size / 32)
  g.globalAlpha = clamp(alpha)
  g.fillStyle = colour
  g.beginPath()
  g.moveTo(0, 13)
  g.bezierCurveTo(-4, 9, -17, 1, -16, -7)
  g.bezierCurveTo(-15, -16, -4, -17, 0, -9)
  g.bezierCurveTo(4, -17, 15, -16, 16, -7)
  g.bezierCurveTo(17, 1, 4, 9, 0, 13)
  g.fill()
  g.restore()
}

function star(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string,
  alpha: number,
  turn: number,
) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.globalAlpha = clamp(alpha)
  g.fillStyle = colour
  g.strokeStyle = 'rgba(255,255,255,.9)'
  g.lineWidth = 1.5
  g.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const reach = i % 2 ? radius * 0.45 : radius
    g.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach)
  }
  g.closePath()
  g.fill()
  g.stroke()
  g.restore()
}

/** Paper pieces thrown from places given as [x, y, direction]. */
function confetti({ g, t, random, colours }: Scene, count: number, sources: number[][]) {
  for (let i = 0; i < count; i += 1) {
    const [x0, y0, aim] = sources[i % sources.length]
    const angle = aim + (random() - 0.5) * 1.4
    const speed = 200 + random() * 290
    const age = t - random() * 0.25
    const spin = random() * 12
    const colour = colours.mixed[Math.floor(random() * colours.mixed.length)]
    if (age < 0) continue
    const slowed = (1 - Math.exp(-age * 2.2)) / 2.2
    const flip = Math.abs(Math.cos(age * 9 + spin))
    g.save()
    g.translate(
      x0 + Math.cos(angle) * speed * slowed + Math.sin(age * 5 + spin) * 6,
      y0 + Math.sin(angle) * speed * slowed + 110 * age * age,
    )
    g.rotate(spin + age * 7)
    g.globalAlpha = clamp((2.9 - age) * 1.5)
    g.fillStyle = colour
    g.fillRect(-4, -2.5 * flip - 0.5, 8, 5 * flip + 1)
    g.restore()
  }
}

/** Bursts given as [share of width, share of height, start]. The room dims behind them. */
function fireworks({ g, t, width, height, random, colours }: Scene, bursts: number[][], reach: number) {
  g.fillStyle = `rgba(8,9,14,${0.5 * clamp((t + 0.2) / 0.5) * clamp((3.1 - t) / 0.4)})`
  g.fillRect(0, 0, width, height)
  const size = Math.min(width, height) / UNIT
  bursts.forEach(([across, down, at], k) => {
    const x = across * width
    const y = down * height
    const age = t - at
    const colour = colours.mixed[k % colours.mixed.length]
    const second = colours.mixed[(k + 2) % colours.mixed.length]
    // The streak going up before it opens.
    if (age > -0.35 && age < 0) {
      const rise = (1 + age / 0.35) * 150
      g.strokeStyle = colour
      g.lineWidth = 2.5
      g.beginPath()
      g.moveTo(x, y + 176 - rise)
      g.lineTo(x, y + 150 - rise)
      g.stroke()
    }
    for (let i = 0; i < 46; i += 1) {
      const angle = (i / 46) * Math.PI * 2 + random() * 0.15
      const far = reach * size * (0.55 + random() * 0.45)
      if (age < 0 || age > 1.5) continue
      const spread = 1 - Math.exp(-age * 4)
      const px = x + Math.cos(angle) * far * spread
      const py = y + Math.sin(angle) * far * spread + 34 * age * age
      const fade = clamp(1 - age / 1.5)
      const tail = 12 * (1 - spread * 0.8)
      const tint = i % 3 ? colour : second
      g.save()
      g.strokeStyle = tint
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(px - Math.cos(angle) * tail, py - Math.sin(angle) * tail)
      // A wide faint line under a narrow one glows, far more cheaply than a shadow would.
      g.globalAlpha = fade * 0.28
      g.lineWidth = 9
      g.stroke()
      g.globalAlpha = fade
      g.lineWidth = 3.6
      g.stroke()
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.arc(px, py, 2.1 * fade, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
  })
}

/** Small hearts flying out from a point. */
function heartBurst({ g, random, colours }: Scene, x: number, y: number, since: number, fade: number) {
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2 + random() * 0.3
    const far = (1 - Math.exp(-since * 3)) * (75 + random() * 60)
    heart(
      g,
      x + Math.cos(angle) * far,
      y + Math.sin(angle) * far - since * 12,
      9 + random() * 15,
      colours.hearts[i % colours.hearts.length],
      fade * clamp((1.9 - since) * 1.4),
      angle,
    )
  }
}

/** One side of a heart, from its dip to its point, on the grid `heart` draws on. */
function halfOutline(side: number): [number, number][] {
  const points: [number, number][] = []
  const curve = (a: number[], b: number[], c: number[], d: number[]) => {
    for (let i = 0; i <= 20; i += 1) {
      const s = i / 20
      const u = 1 - s
      const at = (k: number) => u ** 3 * a[k] + 3 * u * u * s * b[k] + 3 * u * s * s * c[k] + s ** 3 * d[k]
      points.push([at(0) * side, at(1)])
    }
  }
  curve([0, -9], [4, -17], [15, -16], [16, -7])
  curve([16, -7], [17, 1], [4, 9], [0, 13])
  return points
}

/** The hand's half of a heart is traced, then the missing one, and a full heart rises. */
function completeHeart(scene: Scene) {
  const { g, t, width, height, shot, colours } = scene
  const hand = shot.hands[0]
  const index = hand[LANDMARK.INDEX_TIP]
  const thumb = hand[LANDMARK.THUMB_TIP]
  // The fingertips are the heart's dip and its point, 22 grid units apart.
  const size = clamp((thumb.y - index.y) / 22, 2.5, 7)
  const x = (index.x + thumb.x) / 2
  const middle = index.y + 9 * size
  const side = hand[LANDMARK.WRIST].x < x ? -1 : 1
  const trace = (points: [number, number][], share: number) => {
    const upTo = Math.floor(clamp(share) * (points.length - 1))
    if (upTo < 1) return
    g.beginPath()
    for (const [px, py] of points.slice(0, upTo + 1)) g.lineTo(x + px * size, middle + py * size)
    g.stroke()
  }
  if (t < 1.15) {
    g.save()
    g.lineWidth = 7
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = colours.heart
    g.shadowColor = colours.heart
    g.shadowBlur = 16
    g.globalAlpha = clamp((1.15 - t) * 5)
    trace(halfOutline(side), t / 0.3)
    trace(halfOutline(-side).reverse(), (t - 0.28) / 0.47)
    g.restore()
  }
  if (t < 0.75) return
  const popped = clamp((t - 0.75) / 0.35)
  const rise = smooth(clamp((t - 1.15) / 0.8))
  const fade = clamp((3.15 - t) * 1.8)
  const beat = 1 + Math.sin(popped * Math.PI) * 0.18 + (t > 1.9 ? Math.sin((t - 1.9) * 9) * 0.04 : 0)
  const cx = x + (width / 2 - x) * rise
  const cy = middle + (height * 0.385 - middle) * rise
  const large = 32 * size * (1 + rise * 0.18) * beat
  g.save()
  g.shadowColor = colours.heart
  g.shadowBlur = 28
  heart(g, cx, cy, large, colours.heart, popped * 0.92 * fade)
  g.restore()
  heart(g, cx, cy, large * 0.69, colours.inner, popped * 0.55 * fade)
  if (t > 1.1) heartBurst(scene, cx, cy, t - 1.1, fade)
}

/** The window is sliding back: a ring and an outline spread from it once it arrives. */
function windowHome({ g, t, window }: Scene) {
  const spread = clamp((t - 0.45) / 0.75)
  if (!window || spread <= 0 || spread >= 1) return
  g.save()
  g.strokeStyle = EDGE_COLOUR
  g.globalAlpha = (1 - spread) * 0.85
  g.lineWidth = 5 - 3 * spread
  g.beginPath()
  g.arc(
    window.x + window.width / 2,
    window.y + window.height / 2,
    (Math.hypot(window.width, window.height) / 2) * 0.64 + spread * 110,
    0,
    Math.PI * 2,
  )
  g.stroke()
  g.lineWidth = 3
  g.beginPath()
  g.roundRect(
    window.x - spread * 6,
    window.y - spread * 6,
    window.width + spread * 12,
    window.height + spread * 12,
    10 + spread * 6,
  )
  g.stroke()
  g.restore()
}

/** A light trail behind the hand, and an arrow badge at the window's edge. */
function swipeBack({ g, t, width, height, window, shot }: Scene) {
  const from = shot.from
  const to = shot.to ?? from
  const trail = clamp(1 - t / 0.5)
  if (trail > 0 && Math.hypot(to.x - from.x, to.y - from.y) > 1) {
    const line = g.createLinearGradient(from.x, from.y, to.x, to.y)
    line.addColorStop(0, 'rgba(255,255,255,0)')
    line.addColorStop(1, 'rgba(255,255,255,.9)')
    g.save()
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(from.x, from.y)
    g.lineTo(to.x, to.y)
    // A wide faint line under a narrow one glows, far more cheaply than a shadow would.
    g.globalAlpha = trail * 0.3
    g.strokeStyle = EDGE_COLOUR
    g.lineWidth = 24
    g.stroke()
    g.globalAlpha = trail
    g.strokeStyle = line
    g.lineWidth = 11
    g.stroke()
    g.restore()
  }
  const alpha = clamp((1.5 - t) * 2.5)
  if (alpha <= 0) return
  const size = overshoot(clamp(t / 0.3))
  const x = Math.max(window ? window.x + 2 : 0, 30)
  const y = window ? window.y + window.height / 2 : height / 2
  g.save()
  g.globalAlpha = alpha
  g.fillStyle = BADGE_COLOUR
  g.strokeStyle = '#ffffff'
  g.lineWidth = 3
  g.beginPath()
  g.arc(Math.min(x, width - 30), y, 25 * size, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.restore()
  chevron(g, Math.min(x, width - 30), y, 10 * size, alpha)
}

const EFFECTS: Record<HeldSign | 'swipe-back', (scene: Scene) => void> = {
  fist: windowHome,
  'swipe-back': swipeBack,
  'thumbs-up': (scene) => confetti(scene, 110, [[scene.shot.from.x, scene.shot.from.y, -Math.PI / 2]]),
  'double-thumbs-up': (scene) => {
    const { width, height, shot } = scene
    confetti(scene, 240, [
      [-5, height * 0.87, -1.15],
      [width + 5, height * 0.87, -1.99],
      [shot.from.x, shot.from.y, -Math.PI / 2],
    ])
  },
  'open-palm': (scene) =>
    fireworks(scene, [[0.3, 0.22, 0.15], [0.73, 0.33, 0.65], [0.5, 0.15, 1.15]], 62),
  'two-palms': (scene) =>
    fireworks(
      scene,
      [[0.23, 0.2, 0.1], [0.79, 0.25, 0.3], [0.5, 0.42, 0.6], [0.2, 0.54, 0.95], [0.81, 0.59, 1.15], [0.5, 0.16, 1.4]],
      84,
    ),
  'love-you': ({ g, t, width, shot, random, colours }) => {
    for (let i = 0; i < 26; i += 1) {
      const start = random() * 1.5
      const x = 25 + random() * (width - 50)
      const rise = 130 + random() * 130
      const size = 14 + random() * 24
      const sway = random() * 6
      const age = t - start
      if (age < 0) continue
      heart(
        g,
        x + Math.sin(age * 3 + sway) * 14,
        shot.from.y + 70 - rise * age,
        size * clamp(age * 5),
        colours.hearts[i % colours.hearts.length],
        (2.2 - age) * 1.4,
        Math.sin(age * 3 + sway) * 0.25,
      )
    }
  },
  shaka: ({ g, t, width, height, random, colours }) => {
    for (let i = 0; i < 30; i += 1) {
      const start = random() * 1.5
      const x = 20 + random() * (width - 40)
      const y = 40 + random() * height * 0.8
      const size = 7 + random() * 15
      const age = t - start
      if (age < 0 || age > 1.1) continue
      const grown = Math.sin(clamp(age / 1.1) * Math.PI)
      star(g, x, y - age * 26, size * grown, colours.stars[i % colours.stars.length], grown * 1.6, age * 3)
    }
  },
  'half-heart': completeHeart,
  'hand-heart': ({ g, t, width, height, random, colours }) => {
    const x = width / 2
    const y = height * 0.385
    const grow =
      t < 0.55
        ? 1 - (1 - t / 0.55) ** 3 + Math.sin((t / 0.55) * Math.PI) * 0.22
        : 1 + Math.sin((t - 0.55) * 9) * 0.045
    const fade = clamp((2.9 - t) * 1.6)
    g.save()
    g.shadowColor = colours.heart
    g.shadowBlur = 30
    heart(g, x, y, 165 * grow, colours.heart, 0.88 * fade)
    g.restore()
    heart(g, x, y, 118 * grow, colours.inner, 0.55 * fade)
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 + t * 0.9
      const far = 40 + clamp(t * 1.4) * (70 + random() * 45)
      heart(
        g,
        x + Math.cos(angle) * far,
        y + Math.sin(angle) * far * 1.05,
        10 + random() * 14,
        colours.hearts[i % colours.hearts.length],
        fade * clamp(t * 3),
        angle,
      )
    }
  },
  'palms-together': ({ g, t, width, height, random, colours }) => {
    const tall = height / 480
    for (let i = 0; i < 64; i += 1) {
      const start = random() * 1.9 - 0.2
      const x = random() * (width + 20) - 10
      const fall = (150 + random() * 150) * tall
      const size = 6 + random() * 7
      const sway = random() * 7
      const age = t - start
      if (age < 0) continue
      g.save()
      g.translate(x + Math.sin(age * 2.4 + sway) * 24, -20 + fall * age)
      g.rotate(sway + age * 2)
      g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * 3 + sway)))
      g.globalAlpha = clamp((3 - t + start * 0.3) * 1.4)
      g.fillStyle = colours.petals[i % colours.petals.length]
      g.beginPath()
      g.moveTo(0, -size)
      g.bezierCurveTo(size, -size * 0.7, size * 0.8, size * 0.8, 0, size)
      g.bezierCurveTo(-size * 0.8, size * 0.8, -size, -size * 0.7, 0, -size)
      g.fill()
      g.restore()
    }
  },
}

export function drawEffect(
  g: CanvasRenderingContext2D,
  shot: Shot,
  seconds: number,
  screen: { width: number; height: number; window?: Rect | null },
  colours: Palette,
): void {
  g.save()
  EFFECTS[shot.sign]({
    g,
    t: seconds,
    width: screen.width,
    height: screen.height,
    window: screen.window ?? null,
    shot,
    random: seeded(shot.seed),
    colours,
  })
  g.restore()
}

/** The ring that fills while a sign is held. */
export function drawRing(
  g: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  progress: number,
  colours: Palette,
): void {
  g.save()
  g.lineWidth = 5
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(8,9,12,.45)'
  g.beginPath()
  g.arc(center.x, center.y, radius, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = colours.ring
  g.beginPath()
  g.arc(center.x, center.y, radius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2)
  g.stroke()
  g.restore()
}

/** A dashed line between the two pinches, with an arrow's head at each end. */
export function drawPull(g: CanvasRenderingContext2D, [a, b]: [Point, Point], colours: Palette): void {
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  g.save()
  g.strokeStyle = colours.ring
  g.lineWidth = 3.5
  g.lineCap = g.lineJoin = 'round'
  g.shadowColor = 'rgba(0,0,0,.55)'
  g.shadowBlur = 5
  g.setLineDash([9, 8])
  g.beginPath()
  g.moveTo(a.x, a.y)
  g.lineTo(b.x, b.y)
  g.stroke()
  g.setLineDash([])
  for (const [end, way] of [
    [a, angle + Math.PI],
    [b, angle],
  ] as const) {
    g.beginPath()
    g.moveTo(end.x - Math.cos(way - 0.6) * 11, end.y - Math.sin(way - 0.6) * 11)
    g.lineTo(end.x, end.y)
    g.lineTo(end.x - Math.cos(way + 0.6) * 11, end.y - Math.sin(way + 0.6) * 11)
    g.stroke()
  }
  g.restore()
}
