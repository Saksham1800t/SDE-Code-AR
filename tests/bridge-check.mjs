// Checks the screen-to-website mapping and the messages sent for another website.
import { runnerImport } from 'vite'
import { Matrix4, PerspectiveCamera, Vector3 } from 'three'

const load = async (path) => (await runnerImport(path)).module
const { pointInFrame } = await load('/src/interaction/frameMapping.ts')
const { SiteBridge } = await load('/src/interaction/SiteBridge.ts')
const { surfaceTransform, facing } = await load('/src/ar/surfaceMath.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const near = (a, b, tolerance = 1e-6) => Math.abs(a - b) <= tolerance
const is = (at, u, v) => at !== null && near(at.u, u, 1e-4) && near(at.v, v, 1e-4)

const rect = [{ x: 100, y: 50 }, { x: 500, y: 50 }, { x: 500, y: 250 }, { x: 100, y: 250 }]
check('flat: corner', is(pointInFrame(rect, { x: 100, y: 50 }), 0, 0))
check('flat: quarter across, half down', is(pointInFrame(rect, { x: 200, y: 150 }), 0.25, 0.5))
check('flat: opposite corner', is(pointInFrame(rect, { x: 500, y: 250 }), 1, 1))
check('flat: left of it', pointInFrame(rect, { x: 90, y: 150 }) === null)
check('flat: below it', pointInFrame(rect, { x: 300, y: 260 }) === null)
const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }]
check('no area: nothing', pointInFrame(line, { x: 5, y: 0 }) === null)

// A window seen at an angle, drawn by the app's own AR transform.
const camera = new PerspectiveCamera(65, 812 / 375, 0.01, 20)
camera.position.set(0.4, 0.3, 0.1)
camera.lookAt(new Vector3(-0.1, -0.1, -0.8))
camera.updateMatrixWorld(true)
const center = new Vector3(-0.1, -0.1, -0.8)
const world = {
  matrix: new Matrix4().compose(center, facing(center, new Vector3(-0.6, 0.2, 0)), new Vector3(1, 1, 1)),
  widthM: 0.7,
}
const size = { width: 960, height: 600 }
const css = surfaceTransform(world, camera.projectionMatrix, camera.matrixWorldInverse, size, { width: 812, height: 375 })
const m = css.slice('matrix3d('.length, -1).split(',').map(Number)
const project = (u, v) => {
  const x = u * size.width
  const y = v * size.height
  const w = m[3] * x + m[7] * y + m[15]
  return { x: (m[0] * x + m[4] * y + m[12]) / w, y: (m[1] * x + m[5] * y + m[13]) / w }
}
const quad = [project(0, 0), project(1, 0), project(1, 1), project(0, 1)]
const slant = Math.abs(quad[1].y - quad[0].y - (quad[2].y - quad[3].y))
check('AR window really is seen at an angle', slant > 3, slant)
for (const [u, v] of [[0.5, 0.5], [0.1, 0.9], [0.83, 0.21], [0, 1]]) {
  const at = pointInFrame(quad, project(u, v))
  check(`AR: finds ${u}, ${v}`, is(at, u, v), JSON.stringify(at))
}

// Messages.
const sent = []
let over = { u: 0.2, v: 0.4 }
const bridge = new SiteBridge({ locate: () => over, screenHeight: () => 200, send: (x) => sent.push(x) })
bridge.point({ x: 1, y: 1 }, false)
check('hover is sent', sent.at(-1).type === 'point' && sent.at(-1).click === false && sent.at(-1).u === 0.2)
bridge.point({ x: 1, y: 1 }, true)
check('a pinch is sent as a click', sent.at(-1).click === true)
over = null
bridge.point({ x: 1, y: 1 }, false)
check('leaving the website is sent', sent.at(-1).type === 'leave')
const count = sent.length
bridge.point({ x: 1, y: 1 }, true)
bridge.point(null, false)
check('nothing more while away from it, even pinching', sent.length === count)
check('nothing to scroll away from it', bridge.scrollableAt({ x: 1, y: 1 }) === null)
over = { u: 0.5, v: 0.5 }
const target = bridge.scrollableAt({ x: 1, y: 1 })
target.scrollBy({ top: 50 })
check('scroll is a share of the height', sent.at(-1).type === 'scroll' && sent.at(-1).dy === 0.25)
check('scroll position moves', target.scrollTop === 50, target.scrollTop)
over = { u: 0.9, v: 0.9 }
target.scrollBy({ top: -20 })
check('a scroll keeps its starting place', sent.at(-1).u === 0.5 && sent.at(-1).dy === -0.1)
bridge.back()
check('going back is sent, whatever the pointer does', sent.at(-1).type === 'back' && sent.at(-1).source === 'ar-web' && Object.keys(sent.at(-1)).length === 2)
check('messages name the app', sent.every((x) => x.source === 'ar-web'))

console.log(`\n${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
