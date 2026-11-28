// Checks the real GestureRecognizer and PinchAim modules.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { GestureRecognizer, measurePinch } = await load('/src/hand/GestureRecognizer.ts')
const { PinchAim } = await load('/src/interaction/PinchAim.ts')
const C = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

const frame = { width: 720, height: 1280 }

/** A hand whose thumb-to-index distance measures `pinch`, with a palm of `palmPx`. */
function makeHand(pinch, { palmPx = 256, axis = 'x', curled = false } = {}) {
  const px = (x, y) => ({ x: x / frame.width, y: y / frame.height, z: 0 })
  const hand = Array.from({ length: 21 }, () => px(360, 900))
  hand[0] = px(360, 900) // wrist
  hand[9] = px(360, 900 - palmPx) // middle knuckle
  hand[6] = px(360, 900 - palmPx * 1.3) // index middle joint
  const tipY = curled ? 900 - palmPx * 0.9 : 900 - palmPx * 1.8
  hand[8] = px(360, tipY)
  const gap = (pinch / C.PINCH_REFERENCE_PALM_SIZE) * palmPx
  hand[4] = axis === 'x' ? px(360 - gap, tipY) : px(360, tipY + gap)
  return hand
}

const OPEN = 0.15
const CLOSED = C.PINCH_THRESHOLD_NORM - 0.01
const BETWEEN = (C.PINCH_THRESHOLD_NORM + C.PINCH_RELEASE_THRESHOLD_NORM) / 2
const STEP = 42

/** Feeds [pinchDistance | null, frames] segments and collects the readings. */
function run(recognizer, segments, startMs = 1000) {
  let now = startMs
  const readings = []
  for (const [pinch, frames, options] of segments) {
    for (let i = 0; i < frames; i += 1) {
      readings.push({ ...recognizer.update(pinch === null ? null : makeHand(pinch, options), frame, now), now })
      now += STEP
    }
  }
  return readings
}
const clicks = (readings) => readings.filter((r) => r.pinchStarted).length

for (const palmPx of [90, 256, 520]) {
  const measured = measurePinch(makeHand(0.05, { palmPx }), frame)
  check(`distance is independent of hand size (palm ${palmPx}px)`, Math.abs(measured - 0.05) < 1e-9, measured)
}
check('x and y gaps measure the same', Math.abs(measurePinch(makeHand(0.05, { axis: 'x' }), frame) - measurePinch(makeHand(0.05, { axis: 'y' }), frame)) < 1e-9)

{
  const r = run(new GestureRecognizer(), [[OPEN, 3], [CLOSED, 20]])
  check('one click per pinch, even when held', clicks(r) === 1, clicks(r))
  const first = r.findIndex((x) => x.pinchStarted)
  check('POINT, then PINCH', r[first - 1].gesture === 'POINT' && r[first].gesture === 'PINCH')
  const hold = r.find((x) => x.gesture === 'PINCH_HOLD')
  check('becomes PINCH_HOLD after the delay', hold && hold.now - r[first].now >= C.PINCH_HOLD_AFTER_MS && hold.now - r[first].now < C.PINCH_HOLD_AFTER_MS + STEP)
}
{
  const jitter = Array.from({ length: 30 }, (_, i) => [i % 2 ? BETWEEN : CLOSED, 1])
  const r = run(new GestureRecognizer(), [[OPEN, 3], ...jitter])
  check('hysteresis: jitter around the threshold clicks once', clicks(r) === 1, clicks(r))
  check('hysteresis: stays pinched between thresholds', r.slice(4).every((x) => x.gesture.startsWith('PINCH')))
}
{
  const r = run(new GestureRecognizer(), [[BETWEEN, 10]])
  check('between thresholds does not start a pinch', clicks(r) === 0)
}
{
  const r = run(new GestureRecognizer(), [[OPEN, 3], [CLOSED, 3], [OPEN, 2], [CLOSED, 20]])
  check('debounce: a second pinch too soon is ignored, not delayed', clicks(r) === 1, clicks(r))
  const later = run(new GestureRecognizer(), [[OPEN, 3], [CLOSED, 3], [OPEN, 10], [CLOSED, 3]])
  check('two separate pinches click twice', clicks(later) === 2, clicks(later))
}
{
  const r = run(new GestureRecognizer(), [[CLOSED, 20]])
  check('a hand arriving already pinched does not click', clicks(r) === 0)
}
{
  const brief = run(new GestureRecognizer(), [[OPEN, 3], [CLOSED, 10], [null, 2], [CLOSED, 10]])
  check('brief dropout while pinched: still one click', clicks(brief) === 1, clicks(brief))
  const long = run(new GestureRecognizer(), [[OPEN, 3], [CLOSED, 10], [null, 15], [CLOSED, 10]])
  check('long dropout while pinched: still one click', clicks(long) === 1, clicks(long))
  check('long dropout reports NONE', long[3 + 10 + 14].gesture === 'NONE')
}
{
  const r = run(new GestureRecognizer(), [[OPEN, 2, { curled: true }]])
  check('curled index is not POINT', r.at(-1).gesture === 'NONE', r.at(-1).gesture)
}
/** Aims at (100, 100), then closes over `distances` while the finger drags downward. */
function closePinch(distances, { moveFirst = false } = {}) {
  const aim = new PinchAim()
  let now = 0
  for (let i = 0; i < 20; i += 1) {
    const y = moveFirst ? Math.max(100, 400 - i * 30) : 100
    aim.update({ x: 100, y }, false, 0.15 + (i % 2) * 0.002, (now += STEP))
  }
  let held
  distances.forEach((distance, i) => {
    const pinching = i === distances.length - 1
    held = aim.update({ x: 100, y: 100 + (i + 1) * 20 }, pinching, distance, (now += STEP))
  })
  return { aim, held, now }
}
for (const [name, distances, options] of [
  ['a fast pinch', [0.09, 0.03]],
  ['a normal pinch', [0.12, 0.09, 0.06, 0.03]],
  ['a slow pinch', [0.14, 0.13, 0.12, 0.11, 0.1, 0.09, 0.08, 0.07, 0.06, 0.05, 0.04]],
  ['a noisy pinch', [0.12, 0.09, 0.092, 0.06, 0.03]],
  ['moving, then pinching', [0.12, 0.08, 0.03], { moveFirst: true }],
]) {
  const { held } = closePinch(distances, options)
  check(`aim rewinds to before the finger moved: ${name}`, held.y === 100, held.y)
}
{
  const { aim, now } = closePinch([0.1, 0.03])
  check('aim holds while pinched', aim.update({ x: 300, y: 300 }, true, 0.02, now + STEP).y === 100)
  check('aim holds through a dropout', aim.update({ x: 300, y: 300 }, true, null, now + 2 * STEP).y === 100)
  check('aim follows again after release', aim.update({ x: 300, y: 300 }, false, 0.15, now + 3 * STEP).x === 300)
  check('aim hides without a position', aim.update(null, false, null, now + 4 * STEP) === null)
}

// ── Two-finger gesture ─────────────────────────────────────────────────────
/** Raises the middle finger (and optionally ring and little) on a test hand. */
function posed(pinch, fingers) {
  const hand = makeHand(pinch)
  const px = (x, y) => ({ x: x / frame.width, y: y / frame.height, z: 0 })
  const raise = (pip, tip, up) => {
    hand[pip] = px(390, 900 - 256 * 1.2)
    hand[tip] = px(390, up ? 900 - 256 * 1.8 : 900 - 256 * 0.8)
  }
  raise(10, 12, fingers !== 'one')
  raise(14, 16, fingers === 'open')
  raise(18, 20, fingers === 'open')
  return hand
}
function play(recognizer, segments, startMs = 1000) {
  let now = startMs
  const readings = []
  for (const [pinch, fingers, frames] of segments) {
    for (let i = 0; i < frames; i += 1) {
      readings.push({ ...recognizer.update(fingers ? posed(pinch, fingers) : null, frame, now), now })
      now += STEP
    }
  }
  return readings
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 12]])
  const first = r.findIndex((x) => x.gesture === 'TWO_FINGER')
  check('two fingers engage after the delay', first > 0 && r[first].now - r[0].now >= C.TWO_FINGER_ENGAGE_MS && r[first].now - r[0].now < C.TWO_FINGER_ENGAGE_MS + STEP, first)
  check('scrolls while engaged', r.slice(first).every((x) => x.scrolling))
}
for (const [name, fingers] of [['open hand', 'open'], ['one finger', 'one']]) {
  const r = play(new GestureRecognizer(), [[OPEN, fingers, 12]])
  check(`${name} is POINT, not TWO_FINGER`, r.every((x) => x.gesture === 'POINT' && !x.scrolling))
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'one', 3], [OPEN, 'two', 2], [OPEN, 'one', 5]])
  check('a passing two-finger shape is ignored', r.every((x) => x.gesture !== 'TWO_FINGER'))
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 10], [OPEN, 'open', 2], [OPEN, 'two', 5]])
  check('brief pose flicker keeps TWO_FINGER', r.slice(5).every((x) => x.gesture === 'TWO_FINGER'))
  check('flicker frames do not scroll', !r[10].scrolling && !r[11].scrolling && r[12].scrolling)
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 10], [OPEN, 'open', 8]])
  check('leaving the pose returns to POINT', r.at(-1).gesture === 'POINT')
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 10], [CLOSED, 'two', 2], [OPEN, 'two', 5]])
  check('thumb noise while scrolling does not click', clicks(r) === 0, clicks(r))
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 10], [OPEN, 'one', 8], [CLOSED, 'one', 5]])
  check('can pinch after scrolling', clicks(r) === 1, clicks(r))
  const direct = play(new GestureRecognizer(), [[OPEN, 'two', 10], [CLOSED, 'two', 12]])
  check('closing straight out of scrolling does not click', clicks(direct) === 0, clicks(direct))
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'one', 3], [CLOSED, 'one', 4], [BETWEEN, 'two', 10]])
  check('an active pinch is not turned into scrolling', r.slice(3).every((x) => x.gesture.startsWith('PINCH')))
}
{
  const r = play(new GestureRecognizer(), [[OPEN, 'two', 10], [null, null, 15]])
  check('losing the hand ends scrolling', r.at(-1).gesture === 'NONE' && !r.at(-1).scrolling)
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
