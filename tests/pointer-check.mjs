// Checks the real CoordinateMapper and VirtualPointer modules.
import { runnerImport } from 'vite'

const load = async (path) => (await runnerImport(path)).module
const { mapVideoToViewport } = await load('/src/ar/CoordinateMapper.ts')
const { VirtualPointer } = await load('/src/interaction/VirtualPointer.ts')
const C = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const near = (a, b, tolerance = 0.01) => a && Math.hypot(a.x - b.x, a.y - b.y) <= tolerance
const json = JSON.stringify

const phone = { width: 375, height: 812 }
const portrait = { width: 720, height: 1280 }
const landscape = { width: 1280, height: 720 }

// Mapping under object-fit: cover (expected values worked out by hand).
for (const [name, point, video, viewport, expected] of [
  ['same aspect, origin', { x: 0, y: 0 }, portrait, { width: 360, height: 640 }, { x: 0, y: 0 }],
  ['sides cropped, top left', { x: 0, y: 0 }, portrait, phone, { x: -40.875, y: 0 }],
  ['sides cropped, center', { x: 0.5, y: 0.5 }, portrait, phone, { x: 187.5, y: 406 }],
  ['sides cropped, bottom right', { x: 1, y: 1 }, portrait, phone, { x: 415.875, y: 812 }],
  ['landscape video, left', { x: 0, y: 0.5 }, landscape, phone, { x: -534.28, y: 406 }],
  ['top and bottom cropped', { x: 0, y: 0 }, portrait, { width: 720, height: 640 }, { x: 0, y: -320 }],
]) {
  const actual = mapVideoToViewport(point, video, viewport)
  check(`map: ${name}`, near(actual, expected), json(actual))
}

const center = { x: 187.5, y: 406 }
const amplified = new VirtualPointer().update({ x: 287.5, y: 406 }, phone, 0)
check('sensitivity scales distance from center', near(amplified, { x: 187.5 + 100 * C.CURSOR_SENSITIVITY, y: 406 }), json(amplified))

// Each corner is reached with the fingertip still on screen, sweeping from the center.
const reach = 0.5 - 0.5 / C.CURSOR_SENSITIVITY
for (const [name, cx, cy] of [['top left', 0, 0], ['top right', 1, 0], ['bottom left', 0, 1], ['bottom right', 1, 1]]) {
  const pointer = new VirtualPointer()
  const inset = reach - 0.03
  const goal = {
    x: phone.width * (cx ? 1 - inset : inset),
    y: phone.height * (cy ? 1 - inset : inset),
  }
  let position
  for (let step = 0; step <= 30; step += 1) {
    const t = step / 30
    position = pointer.update({ x: center.x + (goal.x - center.x) * t, y: center.y + (goal.y - center.y) * t }, phone, step * 42)
  }
  const corner = { x: cx * (phone.width - 1), y: cy * (phone.height - 1) }
  check(`reaches ${name} corner`, near(position, corner), json(position))
}

// Holding still: random jitter smaller than the deadzone does not move the cursor.
{
  const pointer = new VirtualPointer()
  const start = pointer.update({ x: 100, y: 200 }, phone, 0)
  const radius = (C.CURSOR_DEADZONE_PX / C.CURSOR_SENSITIVITY) * 0.99
  let moved = 0
  for (let i = 1; i <= 500; i += 1) {
    const angle = Math.random() * Math.PI * 2
    const r = Math.random() * radius
    const position = pointer.update({ x: 100 + Math.cos(angle) * r, y: 200 + Math.sin(angle) * r }, phone, i * 42)
    moved = Math.max(moved, Math.hypot(position.x - start.x, position.y - start.y))
  }
  check('still hand: no cursor movement', moved === 0, `moved ${moved}px`)
}

// Slow movement advances smoothly rather than in deadzone-sized jumps.
{
  const pointer = new VirtualPointer()
  let previous = pointer.update({ x: 100, y: 400 }, phone, 0)
  let largest = 0
  for (let i = 1; i <= 100; i += 1) {
    const position = pointer.update({ x: 100 + i, y: 400 }, phone, i * 42)
    largest = Math.max(largest, position.x - previous.x)
    previous = position
  }
  check('slow movement: no jumps', largest <= C.CURSOR_SENSITIVITY + 0.01, `largest step ${largest}px`)
}

// Far past an edge the cursor clamps, and it leaves the edge again without sticking.
{
  const pointer = new VirtualPointer()
  pointer.update(center, phone, 0)
  const out = pointer.update({ x: 900, y: -500 }, phone, 42)
  check('clamps to the screen', near(out, { x: 374, y: 0 }), json(out))
  const back = pointer.update(center, phone, 84)
  check('comes straight back from the edge', near(back, center, C.CURSOR_DEADZONE_PX + 0.01), json(back))
}

{
  const pointer = new VirtualPointer()
  check('hidden before any hand', pointer.update(null, phone, 0) === null)
  const seen = pointer.update(center, phone, 1000)
  check('holds during a brief dropout', near(pointer.update(null, phone, 1000 + C.HAND_LOST_GRACE_MS), seen))
  check('hides after the grace period', pointer.update(null, phone, 1001 + C.HAND_LOST_GRACE_MS) === null)
  const fresh = pointer.update({ x: 50, y: 50 }, phone, 5000)
  const expected = { x: center.x + (50 - center.x) * C.CURSOR_SENSITIVITY, y: center.y + (50 - center.y) * C.CURSOR_SENSITIVITY }
  check('reappears at the new position', near(fresh, { x: Math.max(0, expected.x), y: Math.max(0, expected.y) }), json(fresh))
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
