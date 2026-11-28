// Checks the real AR placement math against a direct three.js projection.
import { runnerImport } from 'vite'
import { Matrix4, PerspectiveCamera, Vector3, Vector4 } from 'three'

const load = async (path) => (await runnerImport(path)).module
const { placeAbove, surfaceTransform } = await load('/src/ar/surfaceMath.ts')
const C = await load('/src/config/constants.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

const viewport = { width: 412, height: 915 }
const size = { width: 340, height: 560 }

function scene(eye, target) {
  const camera = new PerspectiveCamera(65, viewport.width / viewport.height, 0.01, 20)
  camera.position.copy(eye)
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  return camera
}

/** Applies a CSS matrix3d() string to an element-space point, as the browser does. */
function css(transform, x, y) {
  const m = new Matrix4().fromArray(transform.slice(9, -1).split(',').map(Number))
  const p = new Vector4(x, y, 0, 1).applyMatrix4(m)
  return [p.x / p.w, p.y / p.w]
}

const spot = new Vector3(0.1, -0.5, -0.7)
const viewpoints = [
  ['standing, looking down', new Vector3(0, 0.2, 0)],
  ['low and level', new Vector3(0.4, -0.35, 0.1)],
  ['from the side', new Vector3(0.9, 0.0, -0.6)],
  ['almost overhead', new Vector3(0.11, 0.4, -0.69)],
]
for (const [name, eye] of viewpoints) {
  const camera = scene(eye, spot)
  const surface = placeAbove(spot, eye, camera.projectionMatrix, size)
  const heightM = (surface.widthM * size.height) / size.width
  const center = new Vector3().setFromMatrixPosition(surface.matrix)
  const axis = (i) => new Vector3().setFromMatrixColumn(surface.matrix, i)

  check(`${name}: floats above the spot`, Math.abs(center.x - spot.x) < 1e-9 && Math.abs(center.z - spot.z) < 1e-9 && Math.abs(center.y - (spot.y + C.AR_SURFACE_GAP_M + heightM / 2)) < 1e-9)
  check(`${name}: faces the camera`, axis(2).dot(eye.clone().sub(center)) > 0)
  check(`${name}: not rolled`, Math.abs(axis(0).y) < 1e-9, axis(0).y)
  const tilt = (Math.asin(axis(2).y) * 180) / Math.PI
  check(`${name}: tilt within limit`, Math.abs(tilt) <= C.AR_SURFACE_MAX_TILT_DEG + 1e-6, tilt)
  check(`${name}: width within limits`, surface.widthM >= C.AR_SURFACE_MIN_WIDTH_M && surface.widthM <= C.AR_SURFACE_MAX_WIDTH_M, surface.widthM)

  // Aim at the panel's center and compare the CSS result with a direct projection.
  const looking = scene(eye, center)
  const transform = surfaceTransform(surface, looking.projectionMatrix, looking.matrixWorldInverse, size, viewport)
  let worst = 0
  for (const [x, y] of [[0, 0], [size.width, 0], [0, size.height], [size.width, size.height], [170, 280], [40, 500]]) {
    const local = new Vector3((x / size.width - 0.5) * surface.widthM, (0.5 - y / size.height) * heightM, 0)
    const ndc = local.applyMatrix4(surface.matrix).project(looking)
    const expected = [((ndc.x + 1) / 2) * viewport.width, ((1 - ndc.y) / 2) * viewport.height]
    const actual = css(transform, x, y)
    worst = Math.max(worst, Math.hypot(actual[0] - expected[0], actual[1] - expected[1]))
  }
  check(`${name}: CSS matrix matches the 3D projection`, worst < 0.01, `${worst}px`)
}

// Looking at the placed website from typical positions, it fits on the screen.
for (const [name, eye, floor] of [
  ['near a table', new Vector3(0, 0, 0), new Vector3(0, -0.2, -0.45)],
  ['standing over a table', new Vector3(0, 0.2, 0), new Vector3(0, -0.35, -0.6)],
  ['far from the floor', new Vector3(0, 0.2, 0), new Vector3(0, -1.2, -1)],
]) {
  const surface = placeAbove(floor, eye, scene(eye, floor).projectionMatrix, size)
  const center = new Vector3().setFromMatrixPosition(surface.matrix)
  const looking = scene(eye, center)
  const transform = surfaceTransform(surface, looking.projectionMatrix, looking.matrixWorldInverse, size, viewport)
  const across = (css(transform, size.width, 280)[0] - css(transform, 0, 280)[0]) / viewport.width
  const up = (css(transform, 170, size.height)[1] - css(transform, 170, 0)[1]) / viewport.height
  const capped = surface.widthM === C.AR_SURFACE_MAX_WIDTH_M
  check(`${name}: fits the screen (${(across * 100).toFixed(0)}% wide, ${(up * 100).toFixed(0)}% tall)`, across <= 0.9 && up <= 0.7 && (capped || across >= 0.55), `${across} ${up}`)
}
{
  const eye = new Vector3(0, 0, 0)
  const floor = new Vector3(0, -0.2, -0.5)
  const surface = placeAbove(floor, eye, scene(eye, floor).projectionMatrix, size)
  const away = scene(eye, new Vector3(0, 0, 1))
  check('hidden when behind the camera', surfaceTransform(surface, away.projectionMatrix, away.matrixWorldInverse, size, viewport) === null)
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
