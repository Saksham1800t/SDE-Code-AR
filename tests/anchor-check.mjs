// Checks holding the window above a QR code: that the app's own codes, styled as the
// admin panel can style them, are read by the real reader; where the window then goes;
// and how it behaves when the code moves, leaves and comes back.
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'
import { prepareZXingModule } from 'zxing-wasm/reader'

const load = async (path) => (await runnerImport(path)).module
const { readCodes } = await load('/src/qr/readCodes.ts')
const { isCodeFor } = await load('/src/qr/codeFor.ts')
const { qrDrawing } = await load('/src/utils/qrPath.ts')
const { sightingOf, windowAbove } = await load('/src/ar/codeAnchor.ts')
const { QrAnchorProvider } = await load('/src/ar/QrAnchorProvider.ts')
const C = await load('/src/config/constants.ts')

const wasm = readFileSync(new URL('../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', import.meta.url))
prepareZXingModule({
  overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) },
})

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}
const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance

// ── Pictures of codes ──────────────────────────────────────────────────────
/** The transform taking the four points `from` to the four points `to`. */
function transform(from, to) {
  const rows = from.flatMap(([x, y], i) => {
    const [u, v] = to[i]
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let column = 0; column < 8; column += 1) {
    const pivot = rows.slice(column).reduce((best, row) => (Math.abs(row[column]) > Math.abs(best[column]) ? row : best))
    rows.splice(rows.indexOf(pivot), 1)
    rows.splice(column, 0, pivot)
    for (const row of rows) {
      if (row === pivot) continue
      const share = row[column] / pivot[column]
      for (let k = column; k < 9; k += 1) row[k] -= share * pivot[k]
    }
  }
  const h = rows.map((row, i) => row[8] / row[i])
  return (x, y) => {
    const w = h[6] * x + h[7] * y + 1
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]
  }
}

const channels = (colour) => [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16))

/**
 * A camera picture with codes in it. Each is drawn into the quad `at`, whose corners are
 * those of the code with its white margin, going round from the top left.
 */
function picture(codes, width = 720, height = 1280) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) data.set([112, 104, 92, 255], i)
  for (const { link, look, at } of codes) {
    const { size, path, ink, logo } = qrDrawing(link, look)
    const dark = new Set([...path.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => `${x},${y}`))
    const back = transform(at, [[0, 0], [size, 0], [size, size], [0, size]])
    const xs = at.map(([x]) => x)
    const ys = at.map(([, y]) => y)
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y += 1) {
      for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x += 1) {
        // Four samples a pixel, as a camera blurs edges.
        const sum = [0, 0, 0]
        let inside = 0
        for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          const [u, v] = back(x + dx, y + dy)
          if (u < 0 || v < 0 || u >= size || v >= size) continue
          inside += 1
          const covered = logo && u >= logo.at && v >= logo.at && u < logo.at + logo.side && v < logo.at + logo.side
          // The logo at its worst: a dark block.
          const colour = covered ? [21, 22, 26] : dark.has(`${Math.floor(u)},${Math.floor(v)}`) ? channels(ink) : [245, 245, 245]
          colour.forEach((value, i) => (sum[i] += value))
        }
        if (!inside) continue
        const i = (y * width + x) * 4
        sum.forEach((value, k) => (data[i + k] = (value + data[i + k] * (4 - inside)) / 4))
      }
    }
  }
  return { data, width, height, colorSpace: 'srgb' }
}
const square = (x, y, side) => [[x, y], [x + side, y], [x + side, y + side], [x, y + side]]

const link = 'https://ar.sdeview.workers.dev/e/acme'
const longest = `https://ar.sdeview.workers.dev/e/${'long-client-name-'.repeat(3).slice(0, 39)}x`
const styled = { colour: '#6d1fc4', logo: 'logo' }

// ── The reader on the app's own codes ──────────────────────────────────────
for (const [name, code, look] of [
  ['a plain code', link, undefined],
  ['a coloured code with a logo', link, styled],
  ['a pale colour, darkened', link, { colour: '#ffd166', logo: 'logo' }],
  ['the longest link with a logo', longest, styled],
]) {
  const found = await readCodes(picture([{ link: code, look, at: square(210, 600, 300) }]))
  check(`reads ${name}`, found.length === 1 && found[0].text === code && found[0].corners.length === 4, JSON.stringify(found.map((f) => f.text)))
}
const drawing = qrDrawing(link, styled)
const margin = (4 / drawing.size) * 300
let found = await readCodes(picture([{ link, look: styled, at: square(210, 600, 300) }]))
const [topLeft, topRight, bottomRight, bottomLeft] = found[0].corners
check('gives the corners going round from the top left', near(topLeft.x, 210 + margin, 6) && near(topLeft.y, 600 + margin, 6) && near(topRight.x, 510 - margin, 6) && near(bottomRight.y, 900 - margin, 6) && near(bottomLeft.x, 210 + margin, 6), JSON.stringify(found[0].corners))
found = await readCodes(picture([{ link, look: styled, at: [[190, 640], [500, 600], [560, 830], [150, 880]] }]))
check('reads a code seen at an angle', found[0]?.text === link, JSON.stringify(found))
const small = (drawing.size * 3) | 0
found = await readCodes(picture([{ link, look: styled, at: square(330, 700, small) }]))
check(`reads a small code (${small} pixels wide)`, found[0]?.text === link, JSON.stringify(found))
found = await readCodes(picture([{ link, look: styled, at: [[520, 560], [520, 860], [220, 860], [220, 560]] }]))
check('reads a code turned on its side', found[0]?.text === link, JSON.stringify(found))
found = await readCodes(picture([{ link: 'https://elsewhere.example/e/other', at: square(40, 100, 260) }, { link, at: square(360, 700, 260) }]))
check('reads two codes, and picks this client’s', found.length === 2 && found.filter((f) => isCodeFor('acme', f.text)).length === 1, JSON.stringify(found.map((f) => f.text)))
check('finds nothing where there is none', (await readCodes(picture([]))).length === 0)

check('a link of this client, wherever hosted', ['https://ar.sdeview.workers.dev/e/acme', 'http://localhost:5173/e/acme', 'https://a.example/e/acme/?debug=1'].every((text) => isCodeFor('acme', text)))
check('and nothing else', ['https://a.example/e/acme2', 'https://a.example/e', 'https://a.example/x/e/acme', '/e/acme', 'acme', 'javascript:/e/acme', ''].every((text) => !isCodeFor('acme', text)))

// ── Where the window goes ──────────────────────────────────────────────────
const frame = { width: 720, height: 1280 }
const viewport = { width: 390, height: 844 }
// The picture covers the screen: scaled by the height, its sides cut off.
const scale = viewport.height / frame.height
const seen = sightingOf([{ x: 260, y: 700 }, { x: 460, y: 700 }, { x: 460, y: 900 }, { x: 260, y: 900 }], frame, viewport)
check('a code is found on screen where the camera picture shows it', near(seen.center.x, viewport.width / 2, 0.01) && near(seen.center.y, 800 * scale, 0.01) && near(seen.side, 200 * scale, 0.01), JSON.stringify(seen))
const tilted = sightingOf([{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 80 }, { x: 0, y: 80 }], frame, viewport)
check('a tilted code keeps its width as its size', near(tilted.side, 200 * scale, 0.01))
const size = { width: 335, height: 440 }
// Far enough down a tall screen that the window fits above it.
const code = { center: { x: 195, y: 700 }, side: 60 }
const place = (change = { x: 0, y: 0, size: 1 }, start = 1, at = code) => {
  const { left, top, scale } = windowAbove(at, size, viewport, change, start)
  return { width: size.width * scale, middle: left + (size.width * scale) / 2, top, bottom: top + size.height * scale, scale }
}
let box = place()
check('the window stands centred above the code', near(box.middle, 195, 0.01) && near(box.bottom, 700 - 60 * (0.5 + C.QR_WINDOW_GAP), 0.01) && near(box.width, 60 * C.QR_WINDOW_PER_CODE, 0.01), JSON.stringify(box))
check('larger as the code comes nearer', near(place(undefined, 1, { ...code, side: 75 }).width, box.width * 1.25, 0.01))
check('smaller or larger as the client starts it', near(place(undefined, 0.75).width, box.width * 0.75, 0.01))
const moved_ = place({ x: 1, y: -2, size: 1 })
check('moved by whole code widths', near(moved_.middle, 255, 0.01) && near(moved_.bottom, box.bottom - 120, 0.01))
const close = place(undefined, 1, { center: { x: 195, y: 700 }, side: 200 })
check('close to the code, no wider than the screen', near(close.width, viewport.width * C.QR_WINDOW_MAX_SCREEN_SHARE, 0.01), close.width)
check('with the code high up, its top stays on screen', place(undefined, 1, { center: { x: 195, y: 200 }, side: 60 }).top === C.QR_WINDOW_TOP_PX)
check('the visitor may still enlarge it further', near(place({ x: 0, y: 0, size: 2 }, 1, { ...code, side: 200 }).width, close.width * 2, 0.01))
check('never absurdly small or large', place(undefined, 1, { ...code, side: 1 }).scale === C.QR_WINDOW_MIN_SCALE && place({ x: 0, y: 0, size: 3 }, 1, { ...code, side: 900 }).scale === Math.min(C.QR_WINDOW_MAX_SCALE, (close.width * 3) / size.width))

// ── Following it ───────────────────────────────────────────────────────────
globalThis.requestAnimationFrame = () => 0
globalThis.cancelAnimationFrame = () => {}
let report
let breakDown
let stopped = false
const surface = { current: { offsetWidth: size.width, offsetHeight: size.height } }
const provider = new QrAnchorProvider({
  surface,
  matches: (text) => isCodeFor('acme', text),
  watch: (source, onCodes, onFailure) => {
    report = onCodes
    breakDown = onFailure
    return () => (stopped = true)
  },
})
let layout
const states = []
provider.layouts.subscribe((next) => (layout = next))
provider.placement.subscribe((state) => states.push(state))
const drawn = () => {
  const [, left, top, scaled] = /translate\((.+)px, (.+)px\) scale\((.+)\)/.exec(layout.transform)
  return { left: Number(left), top: Number(top), scale: Number(scaled) }
}
const stop = provider.watch({ clientWidth: viewport.width, clientHeight: viewport.height })
provider.update(1000)
check('hidden until the code is seen', layout.visible === false && provider.placementState === 'searching')
const corners = [{ x: 320, y: 1040 }, { x: 400, y: 1040 }, { x: 400, y: 1120 }, { x: 320, y: 1120 }]
report([{ text: 'https://elsewhere.example/e/other', corners }], frame)
check('another code is ignored', provider.placementState === 'searching')
report([{ text: link, corners }], frame)
const now = performance.now()
provider.update(now)
const expected = windowAbove(sightingOf(corners, frame, viewport), size, viewport, { x: 0, y: 0, size: 1 }, 1)
check('seen: shown above it at once', provider.placementState === 'placed' && layout.visible && layout.screen === null && near(drawn().left, expected.left, 0.01) && near(drawn().top, expected.top, 0.01), layout.transform)
const first = drawn()
const moved = corners.map(({ x, y }) => ({ x: x + 100, y }))
report([{ text: link, corners: moved }], frame)
provider.update(now + 30)
const part = drawn().left - first.left
check('follows a move smoothly', part > 0 && part < 100 * scale, part)
provider.update(now + 800)
check('and arrives', near(drawn().left - first.left, 100 * scale, 0.5))
const before = drawn()
provider.update(performance.now() + C.QR_LOST_AFTER_MS + 100)
check('code out of view: stays where it was, and says so', provider.placementState === 'searching' && layout.visible && near(drawn().left, before.left, 0.5) && states.at(-1) === 'searching')
report([{ text: link, corners }], frame)
provider.update(performance.now())
check('found again: goes straight back', provider.placementState === 'placed' && near(drawn().left, first.left, 0.01))
const side = sightingOf(corners, frame, viewport).side
provider.beginAdjust()
provider.adjust({ moveX: side, moveY: 0, size: 1, distance: 1 })
provider.endAdjust()
provider.update(performance.now())
check('can be dragged', near(drawn().left, first.left + side, 0.01))
const closer = [{ x: 300, y: 1000 }, { x: 420, y: 1000 }, { x: 420, y: 1120 }, { x: 300, y: 1120 }]
report([{ text: link, corners: closer }], frame)
const later = performance.now() + 5000
report([{ text: link, corners: closer }], frame)
provider.update(later - 4999)
provider.update(performance.now() + 800)
const middle = () => drawn().left + (size.width * drawn().scale) / 2
check('a drag keeps its size in code widths', near(middle(), sightingOf(closer, frame, viewport).center.x + side * 1.5, 1), middle())
provider.beginAdjust()
provider.adjust({ moveX: 0, moveY: 0, size: 1.5, distance: 1 })
provider.adjust({ moveX: 0, moveY: 0, size: 100, distance: 1 })
provider.endAdjust()
provider.resetPlacement()
provider.update(performance.now())
check('reset undoes what the visitor changed', near(middle(), sightingOf(closer, frame, viewport).center.x, 1))
provider.beginAdjust()
provider.adjust({ moveX: side * 2, moveY: 0, size: 1.4, distance: 1 })
provider.endAdjust()
provider.update(performance.now())
check('moved again, it is away from the code', !near(middle(), sightingOf(closer, frame, viewport).center.x, 1))
provider.putBack()
provider.update(performance.now() + C.WINDOW_HOME_MS / 2)
const halfway = middle()
check('put back, it is on its way first', !near(halfway, sightingOf(closer, frame, viewport).center.x, 1))
provider.update(performance.now() + C.WINDOW_HOME_MS + 100)
check('then above the code again', near(middle(), sightingOf(closer, frame, viewport).center.x, 1), middle())
check('a pinch places nothing', provider.placeSurface() === false)
surface.current = null
provider.update(performance.now())
check('no window yet: nothing drawn', layout.visible === false)
const log = console.error
console.error = () => {}
breakDown(new Error('no'))
console.error = log
check('says when codes cannot be read', provider.placementState === 'unavailable')
stop()
check('stops reading when the camera goes', stopped && provider.placementState === 'searching')

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
