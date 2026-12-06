// Checks the real window controller, screen limits, AR adjustment math and the
// "pinch on a handle" decision.
import { runnerImport } from 'vite'
import { PerspectiveCamera, Vector3 } from 'three'

const load = async (path) => (await runnerImport(path)).module
const { WindowDragController } = await load('/src/interaction/WindowDragController.ts')
const { OverlayProvider } = await load('/src/ar/OverlayProvider.ts')
const { adjustSurface, placeAbove, scaledFit, STANDARD_FIT, surfaceTransform } = await load('/src/ar/surfaceMath.ts')
const C = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const near = (a, b, tolerance = 1e-6) => Math.abs(a - b) <= tolerance
const viewport = { width: 812, height: 375 }
const box = { centerX: 406, centerY: 191, width: 650, height: 225, viewport }

function recorder() {
  const log = []
  return { log, target: { beginAdjust: () => log.push('begin'), adjust: (c) => log.push(c), endAdjust: () => log.push('end') } }
}
{
  const { log, target } = recorder()
  const drag = new WindowDragController(target, () => box)
  drag.move({ x: 0, y: 0 }, 100)
  check('moving without a drag does nothing', log.length === 0)
  drag.begin('move', { x: 400, y: 330 }, 200)
  drag.move({ x: 450, y: 300 }, 200)
  let c = log.at(-1)
  check('bar drag moves one to one, same depth', c.moveX === 50 && c.moveY === -30 && c.distance === 1 && c.size === 1, JSON.stringify(c))
  drag.move({ x: 400, y: 330 }, 200 * (1 + C.WINDOW_DEPTH_DEADZONE * 0.9))
  check('small hand size changes are ignored', log.at(-1).distance === 1, log.at(-1).distance)
  for (let i = 0; i < 40; i += 1) drag.move({ x: 400, y: 330 }, 130)
  check('hand pushed away: window goes farther', log.at(-1).distance > 1.4, log.at(-1).distance)
  for (let i = 0; i < 40; i += 1) drag.move({ x: 400, y: 330 }, 300)
  check('hand pulled closer: window comes nearer', log.at(-1).distance < 0.7, log.at(-1).distance)
  let largest = 0
  let previous = null
  for (let size = 300; size >= 100; size -= 2) {
    drag.move({ x: 400, y: 330 }, size)
    const d = log.at(-1).distance
    if (previous !== null) largest = Math.max(largest, Math.abs(d - previous))
    previous = d
  }
  check('depth changes smoothly, without a jump at the deadzone', largest < 0.1, largest)
  drag.end()
  drag.end()
  check('ends once', log.filter((e) => e === 'end').length === 1 && !drag.active)
}
{
  const { log, target } = recorder()
  const drag = new WindowDragController(target, () => box)
  drag.begin('resize', { x: 731, y: 303 }, 200)
  drag.move({ x: 406 + 325 * 1.5, y: 191 + 112 * 1.5 }, 80)
  check('corner dragged outward enlarges, ignoring hand depth', near(log.at(-1).size, 1.5, 0.01) && log.at(-1).distance === 1 && log.at(-1).moveX === 0, JSON.stringify(log.at(-1)))
  drag.move({ x: 406 + 325 * 0.5, y: 191 + 112 * 0.5 })
  check('corner dragged inward shrinks', near(log.at(-1).size, 0.5, 0.01), log.at(-1).size)
  drag.move({ x: 406, y: 191 })
  check('a drag through the center stays finite', Number.isFinite(log.at(-1).size) && log.at(-1).size > 0)
}
{
  const { log, target } = recorder()
  const touch = new WindowDragController(target, () => box)
  touch.begin('move', { x: 10, y: 10 })
  touch.move({ x: 30, y: 15 })
  check('touch drag moves without changing depth', log.at(-1).moveX === 20 && log.at(-1).distance === 1)
}

const screen = () => {
  const overlay = new OverlayProvider()
  let last
  overlay.layouts.subscribe((l) => (last = l.screen))
  return { overlay, last: () => last }
}
const barY = (s) => box.centerY + s.y + (box.height * s.scale) / 2 + C.WINDOW_BAR_OFFSET_PX
const barX = (s) => box.centerX + s.x
const reachable = (s) => barX(s) >= C.WINDOW_BAR_MARGIN_X_PX - 1e-6 && barX(s) <= viewport.width - C.WINDOW_BAR_MARGIN_X_PX + 1e-6 && barY(s) >= C.WINDOW_BAR_MARGIN_TOP_PX - 1e-6 && barY(s) <= viewport.height - C.WINDOW_BAR_MARGIN_BOTTOM_PX + 1e-6
for (const [name, change] of [
  ['far left and up', { moveX: -5000, moveY: -5000, size: 1, distance: 1 }],
  ['far right and down', { moveX: 5000, moveY: 5000, size: 1, distance: 1 }],
  ['made huge', { moveX: 0, moveY: 0, size: 100, distance: 1 }],
  ['made tiny and far', { moveX: 0, moveY: 0, size: 0.001, distance: 100 }],
]) {
  const { overlay, last } = screen()
  overlay.beginAdjust(box)
  overlay.adjust(change)
  const s = last()
  check(`screen, ${name}: bar stays reachable`, reachable(s), `${barX(s)}, ${barY(s)}`)
  check(`screen, ${name}: size within limits`, s.scale >= C.WINDOW_MIN_SIZE / C.WINDOW_MAX_DISTANCE - 1e-9 && s.scale <= C.WINDOW_MAX_SIZE / C.WINDOW_MIN_DISTANCE + 1e-9, s.scale)
}
{
  const { overlay, last } = screen()
  overlay.beginAdjust(box)
  overlay.adjust({ moveX: 40, moveY: -20, size: 1.5, distance: 1 })
  check('screen: a modest change applies exactly', last().x === 40 && last().y <= -20 && near(last().scale, 1.5), JSON.stringify(last()))
  const first = { ...last() }
  overlay.adjust({ moveX: 40, moveY: -20, size: 1.5, distance: 1 })
  check('screen: changes are relative to the start, not cumulative', near(last().scale, first.scale) && near(last().x, first.x))
  overlay.endAdjust()
  overlay.adjust({ moveX: 500, moveY: 0, size: 1, distance: 1 })
  check('screen: nothing changes after the drag ends', near(last().x, first.x))
  overlay.resetPlacement()
  check('screen: reset restores the start', last().x === 0 && last().y === 0 && last().scale === 1)
  overlay.beginAdjust(box)
  overlay.adjust({ moveX: 0, moveY: 0, size: 1, distance: 2 })
  check('screen: farther looks smaller', near(last().scale, 0.5), last().scale)
}

// The fist: the window comes back to where it began, at its first size.
{
  const { overlay, last } = screen()
  overlay.beginAdjust(box)
  overlay.adjust({ moveX: 80, moveY: -50, size: 1.8, distance: 1 })
  overlay.endAdjust()
  check('screen: moved and enlarged first', last().x === 80 && near(last().scale, 1.8))
  overlay.putBack()
  check('screen: put back, it is where it began', last().x === 0 && last().y === 0 && last().scale === 1, JSON.stringify(last()))
  overlay.setStartSize(C.WINDOW_START_SIZES.small)
  overlay.beginAdjust(box)
  overlay.adjust({ moveX: 30, moveY: 0, size: 2, distance: 1 })
  overlay.putBack()
  check('screen: and at its own first size', near(last().scale, C.WINDOW_START_SIZES.small) && last().x === 0, last().scale)
  overlay.adjust({ moveX: 500, moveY: 0, size: 1, distance: 1 })
  check('screen: a drag cannot carry on after it', last().x === 0)
}

// AR: moving on screen moves the window that far on screen.
const size = { width: 960, height: 600 }
const camera = new PerspectiveCamera(65, viewport.width / viewport.height, 0.01, 20)
camera.position.set(0.1, 0.2, 0.1)
camera.lookAt(0, -0.1, -0.8)
camera.updateMatrixWorld(true)
const spot = new Vector3(0, -0.35, -0.8)
const start = placeAbove(spot, camera.position, camera.projectionMatrix, size, { widthFraction: 1.05, heightFraction: 0.75, maxWidthM: 1.4 })
const small = placeAbove(spot, camera.position, camera.projectionMatrix, size)
check('AR: a desktop window is placed larger', start.widthM > small.widthM * 1.1, `${start.widthM} ${small.widthM}`)
const viewer = { camera: camera.matrixWorld, projection: camera.projectionMatrix, viewport }
const centerOf = (s) => new Vector3().setFromMatrixPosition(s.matrix)
const onScreen = (p) => {
  const v = p.clone().project(camera)
  return [((v.x + 1) / 2) * viewport.width, ((1 - v.y) / 2) * viewport.height]
}
{
  const moved = adjustSurface(start, viewer, { moveX: 100, moveY: -60, size: 1, distance: 1 })
  const keep = centerOf(moved).distanceTo(camera.position) / centerOf(start).distanceTo(camera.position)
  const [x0, y0] = onScreen(centerOf(start))
  const [x1, y1] = onScreen(centerOf(moved))
  check('AR: screen movement is matched on screen', Math.abs(x1 - x0 - 100) < 15 && Math.abs(y1 - y0 + 60) < 12, `${x1 - x0}, ${y1 - y0}`)
  check('AR: size unchanged by a move', near(moved.widthM, start.widthM) && near(keep, 1, 0.15), keep)
  const farther = adjustSurface(start, viewer, { moveX: 0, moveY: 0, size: 1, distance: 1.5 })
  check('AR: farther moves along the line of sight', near(centerOf(farther).distanceTo(camera.position), 1.5 * centerOf(start).distanceTo(camera.position), 1e-6))
  const toward = centerOf(farther).sub(camera.position).normalize().angleTo(centerOf(start).sub(camera.position).normalize())
  check('AR: depth change keeps it in the same direction', toward < 1e-6, toward)
  const facing = new Vector3().setFromMatrixColumn(moved.matrix, 2).dot(camera.position.clone().sub(centerOf(moved)))
  check('AR: still faces the viewer after moving', facing > 0)
  check('AR: stays level', near(new Vector3().setFromMatrixColumn(moved.matrix, 0).y, 0, 1e-9))
  const big = adjustSurface(start, viewer, { moveX: 0, moveY: 0, size: 100, distance: 100 })
  check('AR: width and distance limits', big.widthM === C.AR_WINDOW_MAX_WIDTH_M && centerOf(big).distanceTo(camera.position) <= C.AR_WINDOW_MAX_DISTANCE_M + 1e-9)
  const close = adjustSurface(start, viewer, { moveX: 0, moveY: 0, size: 0.0001, distance: 0.0001 })
  check('AR: minimum width and distance', close.widthM === C.AR_WINDOW_MIN_WIDTH_M && centerOf(close).distanceTo(camera.position) >= C.AR_WINDOW_MIN_DISTANCE_M - 1e-9)
  check('AR: the moved window can still be drawn', surfaceTransform(moved, camera.projectionMatrix, camera.matrixWorldInverse, size, viewport) !== null)
}

// A client may start the window smaller or larger.
{
  const { overlay, last } = screen()
  overlay.setStartSize(C.WINDOW_START_SIZES.small)
  overlay.resetPlacement()
  check('a small window starts small', near(last().scale, 0.75) && last().x === 0, last().scale)
  overlay.beginAdjust(box)
  overlay.adjust({ moveX: 0, moveY: 0, size: 2, distance: 1 })
  overlay.endAdjust()
  check('and can still be resized', near(last().scale, 1.5), last().scale)
  overlay.resetPlacement()
  check('and goes back to its own start', near(last().scale, 0.75))
  const floor = new Vector3(0, -0.4, -0.9)
  const eye = new Vector3(0, 0.3, 0)
  const lens = new PerspectiveCamera(65, 0.46, 0.01, 20).projectionMatrix
  const at = (share) => placeAbove(floor, eye, lens, { width: 340, height: 560 }, scaledFit(STANDARD_FIT, share)).widthM
  check('in AR a large window is placed larger', near(at(C.WINDOW_START_SIZES.large) / at(1), C.WINDOW_START_SIZES.large, 0.03), at(C.WINDOW_START_SIZES.large) / at(1))
  check('and a small one smaller', at(C.WINDOW_START_SIZES.small) < at(1) * 0.85, at(0.75) / at(1))
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
