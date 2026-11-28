// Compares the real HandPredictor with the previous behaviour (hold the newest
// smoothed result) on a simulated hand, with the timing measured on the phone.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { HandPredictor } = await load('/src/hand/HandPredictor.ts')
const { HandSmoothing } = await load('/src/hand/HandSmoothing.ts')
const C = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

const INTERVAL = 70 // 14.3 tracking results per second
const DELAY = 68 // picture to result
const FRAME = 1000 / 30 // opening redraws
const PALM = 120 // px

let seed = 7
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const noise = (sd) => sd * Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random())

// Landmarks around a palm center; the middle knuckle is PALM above the wrist.
const SHAPE = Array.from({ length: 21 }, (_, i) => ({ x: ((i % 5) - 2) * 25, y: 60 - (i % 7) * 20 }))
SHAPE[0] = { x: 0, y: 60 }
SHAPE[9] = { x: 0, y: 60 - PALM }
const hand = (center, sd = 0) =>
  SHAPE.map((p) => ({ x: center.x + p.x + (sd ? noise(sd) : 0), y: center.y + p.y + (sd ? noise(sd) : 0), z: 0 }))

/** Runs both methods along `path(tMs)` and returns what each shows at every redraw. */
function simulate(path, durationMs, sd = 1.5) {
  const predictor = new HandPredictor()
  const smoothing = new HandSmoothing(C.HAND_SMOOTHING_ALPHA)
  const results = []
  for (let t = 0; t < durationMs; t += INTERVAL) results.push({ capturedMs: t, readyMs: t + DELAY, raw: hand(path(t), sd) })
  let next = 0
  let held = null
  const shown = []
  for (let now = 0; now < durationMs; now += FRAME) {
    while (next < results.length && results[next].readyMs <= now) {
      const r = results[next++]
      held = smoothing.apply(r.raw)
      predictor.add(r.raw, r.capturedMs)
    }
    if (held && now > 600) {
      const predicted = predictor.predict(now)
      const offset = (points) => ({ x: points[9].x - SHAPE[9].x, y: points[9].y - SHAPE[9].y })
      shown.push({ now, before: offset(held), after: offset(predicted) })
    }
  }
  return shown
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length
const p95 = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.95)]
/** The time shift at which the shown position best matches the true path. */
function lag(shown, path, key) {
  let best = 0
  let error = Infinity
  for (let shift = -60; shift <= 300; shift += 2) {
    const e = mean(shown.map((s) => dist(s[key], path(s.now - shift))))
    if (e < error) [best, error] = [shift, e]
  }
  return best
}

const waving = (amplitude, hz) => (t) => ({
  x: 200 + amplitude * Math.sin((2 * Math.PI * hz * t) / 1000),
  y: 400 + (amplitude / 2) * Math.sin((2 * Math.PI * hz * 0.6 * t) / 1000),
})
for (const [name, path] of [
  ['slow wave', waving(100, 0.3)],
  ['normal wave', waving(120, 0.5)],
  ['fast wave', waving(120, 0.9)],
]) {
  const shown = simulate(path, 20000)
  const before = shown.map((s) => dist(s.before, path(s.now)))
  const after = shown.map((s) => dist(s.after, path(s.now)))
  const [lagBefore, lagAfter] = [lag(shown, path, 'before'), lag(shown, path, 'after')]
  console.log(`      ${name}: average error ${mean(before).toFixed(0)} -> ${mean(after).toFixed(0)} px, worst 5% ${p95(before).toFixed(0)} -> ${p95(after).toFixed(0)} px, lag ${lagBefore} -> ${lagAfter} ms`)
  check(`${name}: average error at least 35% lower`, mean(after) < mean(before) * 0.65)
  check(`${name}: worst cases are no worse`, p95(after) < p95(before))
  check(`${name}: trails less`, Math.abs(lagAfter) < lagBefore * 0.5, `${lagBefore} ${lagAfter}`)
}

{
  const still = () => ({ x: 200, y: 400 })
  const shown = simulate(still, 20000, 1.5)
  const wobble = (key) => mean(shown.slice(1).map((s, i) => dist(s[key], shown[i][key])))
  console.log(`      still hand: movement per redraw ${wobble('before').toFixed(2)} -> ${wobble('after').toFixed(2)} px`)
  check('still hand is as steady as before', wobble('after') <= wobble('before') * 1.15, `${wobble('before')} ${wobble('after')}`)
}

{
  // Moves right at 300 px/s, then stops dead at x = 500.
  const stop = (t) => ({ x: Math.min(200 + 0.3 * t, 500), y: 400 })
  const shown = simulate(stop, 3000, 0)
  const over = (key) => Math.max(...shown.map((s) => s[key].x - 500))
  const settled = (key) => shown.find((s) => s.now > 1000 && shown.filter((o) => o.now >= s.now).every((o) => Math.abs(o[key].x - 500) < 5))?.now - 1000
  console.log(`      sudden stop: overshoot ${over('before').toFixed(0)} -> ${over('after').toFixed(0)} px, settled after ${settled('before').toFixed(0)} -> ${settled('after').toFixed(0)} ms`)
  check('sudden stop: overshoot within the limit', over('after') <= PALM * C.OCCLUSION_MAX_SHIFT_PALMS, over('after'))
  check('sudden stop: settles no later than before', settled('after') <= settled('before'))
}

{
  const predictor = new HandPredictor()
  check('nothing before the first result', predictor.predict(0) === null)
  predictor.add(hand({ x: 100, y: 400 }), 0)
  predictor.add(hand({ x: 160, y: 400 }), 70)
  const far = predictor.predict(100000)[9].x
  const capped = predictor.predict(70 + C.OCCLUSION_MAX_PREDICTION_MS)[9].x
  check('never predicts beyond the time cap', far === capped, `${far} ${capped}`)
  check('predicts ahead of a moving hand', capped > 160)
  predictor.add(hand({ x: 2000, y: 400 }), 140)
  check('a wild jump cannot shift more than the limit', predictor.predict(300)[9].x - 2000 <= PALM * C.OCCLUSION_MAX_SHIFT_PALMS + 1e-6)
  predictor.add(hand({ x: 300, y: 400 }), 140 + C.OCCLUSION_STALE_MS + 1)
  check('a stale gap forgets the old speed', predictor.predict(100000)[9].x === 300)
  predictor.reset()
  check('reset clears it', predictor.predict(0) === null)
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
