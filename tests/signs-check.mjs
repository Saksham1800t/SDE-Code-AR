// Checks the extra hand signs: which poses count as which sign (and which do not),
// holding one, pinch and pull, the effects, and the settings that turn them on.
// The poses in fixtures/hand-signs.json are the app's 3D hand posed in each shape, not
// recordings of real hands: they cannot show how reliably a camera reads a person.
import { existsSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, ws: false, watch: null } })
const load = (path) => server.ssrLoadModule(path)
const { readSign, isFlatHand } = await load('/src/hand/signs.ts')
const { pickHand } = await load('/src/hand/pickHand.ts')
const { readHands } = await load('/src/hand/createLandmarker.ts')
const { measurePinch, GestureRecognizer } = await load('/src/hand/GestureRecognizer.ts')
const { SignHold } = await load('/src/interaction/SignHold.ts')
const { PinchPull } = await load('/src/interaction/PinchPull.ts')
const { SwipeWatch } = await load('/src/interaction/SwipeWatch.ts')
const { drawEffect, drawPull, drawRing, palette } = await load('/src/effects/draw.ts')
const { EXTRA_GESTURES, TWO_HAND_GESTURES, needsTwoHands } = await load('/src/shared/gestures.ts')
const { readDesign, checkDesign, pausedDesign } = await load('/src/shared/design.ts')
const { SIGNS, signPicture } = await load('/src/components/pageWords.ts')
const { Landing } = await load('/src/pages/Landing.tsx')
const { presentClient } = await load('/src/config/experiences.ts')
const C = await load('/src/config/constants.ts')
const poses = JSON.parse(readFileSync(new URL('./fixtures/hand-signs.json', import.meta.url), 'utf8'))

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// ── Reading the signs ──────────────────────────────────────────────────────
const SQUARE = { width: 480, height: 480 }
const all = new Set(EXTRA_GESTURES)
const held = EXTRA_GESTURES.filter((sign) => sign !== 'pinch-pull' && sign !== 'swipe-back')
const read = (hands, enabled = all, frame = SQUARE) => readSign(hands, frame, enabled)?.sign
for (const sign of held) check(`reads ${sign}`, read(poses[sign]) === sign, read(poses[sign]))
for (const other of ['point', 'scroll', 'pinch', 'move', 'relaxed', 'pinch-pull', 'swipe-back']) {
  check(`${other} is no sign`, read(poses[other]) === undefined, read(poses[other]))
}

let state = 7
const random = () => (state = (state * 48271) % 2147483647) / 2147483647
/** The same pose turned, resized, moved, mirrored and shaken, as pixels would differ. */
function varied(hands, { turn = 0, size = 1, move = 0, mirror = false, shake = 0 } = {}) {
  const cos = Math.cos((turn * Math.PI) / 180)
  const sin = Math.sin((turn * Math.PI) / 180)
  return hands.map((hand) =>
    hand.map(({ x, y, z }) => {
      const dx = (mirror ? 0.5 - x : x - 0.5) * size
      const dy = (y - 0.5) * size
      return {
        x: 0.5 + move + dx * cos - dy * sin + (random() - 0.5) * shake,
        y: 0.5 + dx * sin + dy * cos + (random() - 0.5) * shake,
        z: z * size + (random() - 0.5) * shake,
      }
    }),
  )
}
const CHANGES = [{ turn: 12 }, { turn: -12 }, { size: 0.45 }, { size: 1.25 }, { move: 0.2 }, { mirror: true }, { shake: 0.006 }, { turn: 8, size: 0.7, mirror: true, shake: 0.004 }]
for (const sign of held) {
  const lost = CHANGES.filter((change) => read(varied(poses[sign], change)) !== sign)
  check(`still reads ${sign} turned, resized, moved, mirrored and shaken`, lost.length === 0, lost.map((c) => `${JSON.stringify(c)} → ${read(varied(poses[sign], c))}`).join('; '))
}
const mistaken = []
for (const other of ['point', 'scroll', 'pinch', 'move', 'relaxed', 'swipe-back']) {
  for (const change of CHANGES) {
    const seen = read(varied(poses[other], change))
    if (seen) mistaken.push(`${other} ${JSON.stringify(change)} → ${seen}`)
  }
}
check('the app’s own gestures stay no sign, however they vary', mistaken.length === 0, mistaken.join('; '))
// A tall camera picture holding the same hand, in the same pixels.
const tall = { width: 720, height: 1280 }
const inTall = (hands) => hands.map((hand) => hand.map(({ x, y, z }) => ({ x: (x * 480 + 120) / 720, y: (y * 480 + 400) / 1280, z: (z * 480) / 720 })))
check('reads them in a camera picture of another shape', held.every((sign) => read(inTall(poses[sign]), all, tall) === sign))
check('nothing is read that is not turned on', held.every((sign) => read(poses[sign], new Set()) === undefined) && read(poses['thumbs-up'], new Set(['shaka'])) === undefined)
check('two thumbs count as two', read(poses['double-thumbs-up'], new Set(['thumbs-up', 'double-thumbs-up'])) === 'double-thumbs-up')
check('or as one, if only that is on', read(poses['double-thumbs-up'], new Set(['thumbs-up'])) === 'thumbs-up')
check('a sign counts with an idle second hand in view', read([poses.relaxed[0], poses.shaka[0]]) === 'shaka')
check('a fist is not a thumbs up, nor the reverse', read(poses.fist, new Set(['thumbs-up'])) === undefined && read(poses['thumbs-up'], new Set(['fist'])) === undefined)
const otherThanFist = ['point', 'scroll', 'pinch', 'move', 'relaxed', 'swipe-back', 'open-palm', 'shaka', 'love-you', 'half-heart']
check('only a closed hand is a fist', otherThanFist.every((pose) => read(poses[pose], new Set(['fist'])) === undefined), otherThanFist.filter((pose) => read(poses[pose], new Set(['fist']))).join())
check('a flat hand is one with four fingers out', ['swipe-back', 'open-palm'].every((pose) => isFlatHand(poses[pose][0], SQUARE)) && ['point', 'scroll', 'fist', 'thumbs-up', 'pinch', 'relaxed'].every((pose) => !isFlatHand(poses[pose][0], SQUARE)))
check('a two-hand sign is not read from one hand', read([poses['hand-heart'][0]], new Set(['hand-heart', 'palms-together'])) === undefined)

// ── Holding ────────────────────────────────────────────────────────────────
const seen = (sign) => ({ sign, hands: poses[sign] })
let hold = new SignHold()
check('no ring at once', hold.update(seen('shaka'), 1000).progress === null)
const half = hold.update(seen('shaka'), 1000 + (C.SIGN_HOLD_MS + C.SIGN_RING_AFTER_MS) / 2)
check('then it fills', half.progress > 0.4 && half.progress < 0.6 && !half.fired, half.progress)
check('counts when held long enough', hold.update(seen('shaka'), 1000 + C.SIGN_HOLD_MS).fired?.sign === 'shaka')
check('only once while held', [1, 2000, 9000].every((later) => !hold.update(seen('shaka'), 1900 + later).fired))
hold.update(null, 20000)
hold.update(seen('shaka'), 20100)
check('again after the hand leaves the shape', hold.update(seen('shaka'), 20100 + C.SIGN_HOLD_MS).fired?.sign === 'shaka')
hold = new SignHold()
hold.update(seen('shaka'), 100)
hold.update(seen('shaka'), 400)
hold.update(null, 400 + C.SIGN_GRACE_MS / 2)
hold.update(seen('shaka'), 400 + C.SIGN_GRACE_MS)
check('a flicker does not start it over', hold.update(seen('shaka'), 100 + C.SIGN_HOLD_MS).fired?.sign === 'shaka')
hold = new SignHold()
hold.update(seen('shaka'), 100)
hold.update(null, 100 + C.SIGN_GRACE_MS + 50)
hold.update(seen('shaka'), 500)
check('a real gap does', !hold.update(seen('shaka'), 100 + C.SIGN_HOLD_MS).fired)
hold = new SignHold()
hold.update(seen('shaka'), 100)
hold.update(seen('love-you'), 700)
check('another sign starts its own time', !hold.update(seen('love-you'), 100 + C.SIGN_HOLD_MS).fired && hold.update(seen('love-you'), 700 + C.SIGN_HOLD_MS).fired?.sign === 'love-you')
const fired = 700 + C.SIGN_HOLD_MS
hold.update(seen('shaka'), fired + 100)
check('while an effect plays the next does not start', !hold.update(seen('shaka'), fired + 100 + C.SIGN_HOLD_MS).fired)
check('and starts after it', hold.update(seen('shaka'), fired + C.SIGN_COOLDOWN_MS + C.SIGN_HOLD_MS + 50).fired?.sign === 'shaka')
hold = new SignHold()
hold.restUntil(5000)
hold.update(seen('two-palms'), 4000)
check('nothing counts during a rest', !hold.update(seen('two-palms'), 4000 + C.SIGN_HOLD_MS).fired)
check('and the hold starts after it', hold.update(seen('two-palms'), 5000 + C.SIGN_HOLD_MS + 50).fired?.sign === 'two-palms')
hold = new SignHold()
hold.update(seen('fist'), 100)
check('a fist is held longer than other signs', !hold.update(seen('fist'), 100 + C.SIGN_HOLD_MS + 50).fired && C.SIGN_FIST_HOLD_MS > C.SIGN_HOLD_MS)
check('its ring is still filling then', hold.update(seen('fist'), 100 + C.SIGN_HOLD_MS + 60).progress > 0.5)
check('and it counts at its own time', hold.update(seen('fist'), 100 + C.SIGN_FIST_HOLD_MS).fired?.sign === 'fist')
hold = new SignHold()
hold.update(seen('shaka'), 100)
check('a sign that is gone cannot count', !hold.update(null, 100 + C.SIGN_HOLD_MS).fired)

// ── Pinch and pull ─────────────────────────────────────────────────────────
const shut = 0.02
const pinches = (apart, a = shut, b = shut) => [{ distance: a, at: { x: 100, y: 300 } }, { distance: b, at: { x: 100 + apart, y: 300 } }]
let pull = new PinchPull()
check('one hand does not pull', pull.update(pinches(100).slice(0, 1)) === null && !pull.active)
check('nor an open second hand', pull.update(pinches(100, shut, 0.2)) === null)
check('starts at the size it is', pull.update(pinches(100)) === 1 && pull.active)
let size
for (let i = 0; i < 12; i += 1) size = pull.update(pinches(200))
check('follows the hands apart', Math.abs(size - 2) < 0.01, size)
for (let i = 0; i < 12; i += 1) size = pull.update(pinches(50))
check('and together', Math.abs(size - 0.5) < 0.01, size)
check('holds on through a slightly open pinch', pull.update(pinches(100, C.PINCH_THRESHOLD_NORM + 0.01)) !== null)
check('lets go when a pinch opens', pull.update(pinches(100, C.PINCH_RELEASE_THRESHOLD_NORM + 0.01)) === null && !pull.active)
check('does not start with the hands together', pull.update(pinches(C.PINCH_PULL_MIN_APART_PX - 5)) === null && !pull.active)
const closedHand = poses.pinch[0].map((point, i, hand) => (i === 4 ? { ...hand[8] } : point))
check('a pinch as the tracker sees it is closed', measurePinch(closedHand, SQUARE) < C.PINCH_THRESHOLD_NORM)
// With a second hand in view, the pointing hand is forgotten: it must open again.
const recognizer = new GestureRecognizer()
recognizer.update(poses.point[0], SQUARE, 100)
recognizer.reset()
check('a pinch held while the second hand leaves does not click', !recognizer.update(closedHand, SQUARE, 600).pinchStarted)

// ── Swiping ────────────────────────────────────────────────────────────────
const WIDTH = 375
/** Runs the hand along a path of [milliseconds, x, y], a frame every 33 ms; returns what counted. */
function swipeAlong(path, watch = new SwipeWatch(), from = 0) {
  const counted = []
  const end = path.at(-1)[0]
  for (let t = path[0][0]; t <= end; t += 33) {
    let i = 0
    while (i < path.length - 2 && path[i + 1][0] <= t) i += 1
    const [t0, x0, y0] = path[i]
    const [t1, x1, y1] = path[i + 1]
    const share = t1 === t0 ? 1 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
    const swipe = watch.update({ x: x0 + (x1 - x0) * share, y: y0 + (y1 - y0) * share }, from + t, WIDTH)
    if (swipe) counted.push(swipe)
  }
  return counted
}
const FLICK = [[0, 100, 400], [500, 100, 400], [800, 260, 410]]
let swipes = swipeAlong(FLICK)
check('rested, then thrown to the right, it counts once', swipes.length === 1 && swipes[0].from.x < 130 && swipes[0].to.x - swipes[0].from.x >= C.SWIPE_DISTANCE_SHARE * WIDTH, JSON.stringify(swipes))
check('a hand that arrives already moving does not count', swipeAlong([[0, 0, 400], [400, 250, 400], [700, 250, 400]]).length === 0)
check('nor one moved slowly across', swipeAlong([[0, 100, 400], [400, 100, 400], [2400, 300, 400]]).length === 0)
check('nor a short flick', swipeAlong([[0, 100, 400], [500, 100, 400], [700, 150, 400]]).length === 0)
check('nor one to the left', swipeAlong([[0, 250, 400], [500, 250, 400], [800, 80, 400]]).length === 0)
check('nor one that goes mostly up', swipeAlong([[0, 100, 500], [500, 100, 500], [800, 200, 150]]).length === 0)
check('a hand shaking a little at rest still rests', (() => {
  const shaky = []
  for (let t = 0; t <= 500; t += 33) shaky.push([t, 100 + ((t / 33) % 2) * 5, 400 + ((t / 66) % 2) * 4])
  return swipeAlong([...shaky, [800, 260, 410]]).length === 1
})())
{
  const watch = new SwipeWatch()
  swipeAlong(FLICK, watch)
  check('another straight after does not count', swipeAlong([[0, 100, 400], [200, 100, 400], [500, 260, 400]], watch, 900).length === 0)
  check('after a pause and a rest it does', swipeAlong([[0, 100, 400], [500, 100, 400], [800, 260, 400]], watch, 3000).length === 1)
}
{
  const watch = new SwipeWatch()
  swipeAlong([[0, 100, 400], [500, 100, 400]], watch)
  watch.update(null, 520, WIDTH)
  check('losing the flat hand makes it rest again', swipeAlong([[0, 100, 400], [150, 100, 400], [450, 260, 400]], watch, 540).length === 0)
}
{
  const watch = new SwipeWatch()
  check('a swipe back and forth counts once, to the right', swipeAlong([[0, 100, 400], [500, 100, 400], [800, 260, 400], [1100, 260, 400], [1400, 100, 400]], watch).length === 1)
}

// ── Which hand points ──────────────────────────────────────────────────────
const at = (x) => ({ hand: [{ x, y: 0.5, z: 0 }], side: 'right' })
check('the first hand points at first', pickHand([at(0.2), at(0.8)], null)?.hand[0].x === 0.2)
check('and stays the one, whatever the order', pickHand([at(0.2), at(0.8)], { x: 0.75, y: 0.5 })?.hand[0].x === 0.8)
check('no hand, no pointer', pickHand([], { x: 0, y: 0 }) === null)
const result = { landmarks: [[1], [2]], handedness: [[{ categoryName: 'Left' }], [{ categoryName: 'Right' }]] }
check('both hands are read from the model', same(readHands(result), [{ hand: [1], side: 'left' }, { hand: [2], side: 'right' }]) && readHands({ landmarks: [] }).length === 0)

// ── Effects ────────────────────────────────────────────────────────────────
function context() {
  let calls = 0
  let bad = 0
  const values = {}
  const g = new Proxy(values, {
    get: (target, key) =>
      key in target ? target[key] : key === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (...args) => {
        calls += 1
        if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) bad += 1
      },
    set: (target, key, value) => ((target[key] = value), true),
  })
  return { g, calls: () => calls, bad: () => bad }
}
for (const colours of [undefined, 'violet']) {
  for (const sign of held.filter((sign) => sign !== 'fist')) {
    const hands = poses[sign].map((hand) => hand.map(({ x, y }) => ({ x: x * 270, y: y * 270 + 150 })))
    const shot = { sign, from: { x: 135, y: 300 }, hands, seed: 3 }
    const drawn = context()
    for (const t of [0, 0.2, 0.5, 0.9, 1.3, 2, 2.8, 3.19]) {
      drawEffect(drawn.g, shot, t, { width: 270, height: 585 }, palette(colours))
      drawEffect(drawn.g, shot, t, { width: 585, height: 270 }, palette(colours))
    }
    check(`${colours ?? 'colourful'} ${sign} draws`, drawn.calls() > 100 && drawn.bad() === 0, `${drawn.calls()} calls, ${drawn.bad()} bad`)
  }
}
{
  const rect = { x: 40, y: 80, width: 190, height: 150 }
  for (const colours of [undefined, 'violet']) {
    const homing = context()
    const swiping = context()
    for (const t of [0, 0.3, 0.6, 0.9, 1.2, 2, 3.19]) {
      for (const screen of [{ width: 270, height: 585, window: rect }, { width: 585, height: 270, window: null }]) {
        drawEffect(homing.g, { sign: 'fist', from: { x: 135, y: 300 }, hands: [], seed: 1 }, t, screen, palette(colours))
        drawEffect(swiping.g, { sign: 'swipe-back', from: { x: 40, y: 300 }, to: { x: 200, y: 300 }, hands: [], seed: 1 }, t, screen, palette(colours))
      }
    }
    check(`${colours ?? 'colourful'} fist effect draws around the window, and nothing without one`, homing.calls() > 10 && homing.bad() === 0, `${homing.calls()} calls`)
    check(`${colours ?? 'colourful'} swipe effect draws`, swiping.calls() > 30 && swiping.bad() === 0, `${swiping.calls()} calls, ${swiping.bad()} bad`)
  }
  const none = context()
  drawEffect(none.g, { sign: 'fist', from: { x: 1, y: 1 }, hands: [], seed: 1 }, 0.9, { width: 270, height: 585 }, palette(undefined))
  check('the fist effect draws nothing when the window is not on screen', none.calls() <= 2, none.calls())
}
const drawn = context()
drawRing(drawn.g, { x: 10, y: 10 }, 60, 0.5, palette(undefined))
drawPull(drawn.g, [{ x: 10, y: 10 }, { x: 200, y: 20 }], palette('violet'))
check('ring and arrows draw', drawn.calls() > 10 && drawn.bad() === 0)

// ── Turning them on ────────────────────────────────────────────────────────
check('every sign has a name and a picture', EXTRA_GESTURES.every((sign) => SIGNS[sign]?.name && existsSync(new URL(`../public${signPicture(sign)}`, import.meta.url))))
check('every sign is either a held one, pinch and pull, or the swipe', EXTRA_GESTURES.length === held.length + 2)
check('five signs need two hands', TWO_HAND_GESTURES.size === 5 && needsTwoHands(['shaka', 'two-palms']) && !needsTwoHands(['shaka']) && !needsTwoHands())
check('none is on unless chosen', readDesign({}).extraGestures === undefined && same(checkDesign({ extraGestures: [] }).design, {}))
check('keeps the chosen ones, once each, in order', same(readDesign({ extraGestures: ['two-palms', 'shaka', 'shaka'] }).extraGestures, ['shaka', 'two-palms']))
check('keeps the colour', readDesign({ effectColours: 'violet' }).effectColours === 'violet' && readDesign({ effectColours: 'pink' }).effectColours === undefined)
for (const bad of [{ extraGestures: ['wave'] }, { extraGestures: ['shaka', 'wave'] }, { extraGestures: 'shaka' }, { effectColours: 'pink' }]) {
  check(`will not save ${JSON.stringify(bad)}`, 'problem' in checkDesign(bad), JSON.stringify(checkDesign(bad)))
}
check('a paused page is not told of them', pausedDesign({ extraGestures: ['shaka'] }).extraGestures === undefined)
const start = (design) =>
  renderToStaticMarkup(createElement(Landing, { experience: presentClient('acme', { name: 'Acme', siteUrl: 'https://acme.example/', view: 'desktop', design: readDesign(design) }, {}), onStart() {}, preview: true }))
check('the usual start screen shows the usual three', !start({}).includes('/signs/'))
let html = start({ extraGestures: ['thumbs-up', 'hand-heart'] })
check('turned on, they are shown too', html.includes('/signs/thumbs-up.webp') && html.includes('Hand heart') && !html.includes('/signs/shaka.webp') && html.includes('/home/hand-point.webp'))
html = start({ extraGestures: ['fist', 'swipe-back'] })
check('the fist and the swipe are shown too', html.includes('/signs/fist.webp') && html.includes('Puts the window back') && html.includes('/signs/swipe-back.webp') && html.includes('Goes back a page'))
check('hidden with the other pictures', !start({ extraGestures: ['shaka'], hideGestures: true }).includes('/signs/'))

await server.close()
console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
