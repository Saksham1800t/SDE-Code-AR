// Test harness only: a simulated immersive AR session (surface, anchors, camera
// texture) loaded before the app. Options in the URL:
//   scripted=1  hand positions come from window.script instead of the model
//   noar=1      pretend AR is unsupported       refuse=1  AR session request fails
//   ua=<text>   pretend to be that browser, to see the screens for other devices
//   api=active|paused|missing|failed   what the server says about a client link;
//               open one with path=/e/acme
//   admin=ok|empty|signed-out|not-set-up   a stand-in admin server, with path=/admin
//   design=<JSON>   the design of the client link given by api=active
//   qrcode=1        the screen view's camera also sees this link's QR code, where
//                   window.codeAt says (camera pixels, of 720 × 1280)
import { Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { checkDetails, codeProblem } from '../src/shared/admin.ts'
import { checkDesign } from '../src/shared/design.ts'
import { qrDrawing } from '../src/utils/qrPath.ts'

const options = new URLSearchParams(location.search)
if (options.has('admin')) {
  const mode = options.get('admin')
  const client = (code, name, siteUrl, status = 'active') =>
    ({ code, name, siteUrl, view: 'desktop', status, design: {}, images: {} })
  const clients =
    mode === 'empty'
      ? []
      : [
          client('acme', 'Acme Studio', 'https://acme.example/'),
          client('blue-bakery', 'Blue Bakery', 'https://bluebakery.example/', 'paused'),
          client('test', 'Test Client', 'https://sde-code-web.vercel.app/'),
        ]
  const passOn = window.fetch.bind(window)
  // The stand-in server's only password. The real one is a secret in Cloudflare.
  const password = 'harness-only-password'
  let signedIn = mode !== 'signed-out'
  let wrongTries = 0
  const refuse = (error, status) => Response.json({ error }, { status })
  window.adminCalls = []
  window.fetch = async (input, init = {}) => {
    const path = String(input)
    if (!path.startsWith('/admin/api/')) return passOn(input, init)
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(init.body) : null
    window.adminCalls.push({ method, path })
    if (mode === 'not-set-up') return refuse('not-set-up', 503)
    if (path.endsWith('/sign-in')) {
      if (wrongTries >= 5) return refuse('too-many-tries', 429)
      signedIn = body.password === password
      wrongTries = signedIn ? 0 : wrongTries + 1
      return signedIn ? Response.json({ signedIn }) : refuse('wrong-password', 401)
    }
    if (path.endsWith('/sign-out')) {
      signedIn = false
      return Response.json({ signedIn })
    }
    if (!signedIn) return refuse('signed-out', 401)
    if (path.endsWith('/check')) {
      return Response.json(
        body.siteUrl.includes('closed')
          ? { frame: 'refused', reason: 'It sends X-Frame-Options, which forbids it.' }
          : { frame: 'allowed' },
      )
    }
    const code = path.split('/')[4]
    if (method === 'GET') return Response.json({ clients })
    if (method === 'PUT') {
      const found = clients.find((c) => c.code === code)
      const checked = checkDesign(body.design)
      if (checked.problem) return Response.json({ problems: { design: checked.problem } }, { status: 400 })
      const images = { ...found.images }
      for (const [kind, picture] of Object.entries(body.images ?? {})) {
        if (picture === null) delete images[kind]
        else images[kind] = Date.now().toString(16)
      }
      Object.assign(found, { design: checked.design, images })
      return Response.json({ client: found })
    }
    if (method === 'POST') {
      if (clients.some((c) => c.code === body.code)) {
        return Response.json({ problems: { code: 'This link is already used' } }, { status: 409 })
      }
      // Checked and completed by the same rules as the real server.
      const checked = checkDetails(body, location.origin)
      const wrong = codeProblem(body.code)
      if (!checked.details || wrong) {
        const problems = { ...checked.problems, ...(wrong && { code: wrong }) }
        return Response.json({ problems }, { status: 400 })
      }
      const added = { ...checked.details, code: body.code, status: 'active', design: {}, images: {} }
      clients.push(added)
      return Response.json({ client: added }, { status: 201 })
    }
    const found = clients.find((c) => c.code === code)
    const checked = checkDetails({ ...found, ...body }, location.origin)
    if (!checked.details) return Response.json({ problems: checked.problems }, { status: 400 })
    Object.assign(found, body, checked.details)
    return Response.json({ client: found })
  }
}
if (options.has('api')) {
  const answers = {
    active: [200, { status: 'active', name: 'Acme Studio', siteUrl: 'https://sde-code-web.vercel.app/', view: 'desktop', design: JSON.parse(options.get('design') ?? '{}') }],
    paused: [200, { status: 'paused', name: 'Acme Studio' }],
    missing: [404, { error: 'not-found' }],
    failed: [500, { error: 'unavailable' }],
  }
  const realFetch = window.fetch.bind(window)
  window.fetch = (input, init) => {
    if (!String(input).startsWith('/api/')) return realFetch(input, init)
    const [status, body] = answers[options.get('api')] ?? answers.missing
    return Promise.resolve(Response.json(body, { status }))
  }
}
if (options.has('ua')) {
  Object.defineProperty(navigator, 'userAgent', { get: () => options.get('ua') })
  Object.defineProperty(navigator, 'userAgentData', { get: () => undefined })
}
// The app only knows its own routes: show the demo's address before it starts.
if (location.pathname.endsWith('.html')) {
  history.replaceState(null, '', `${options.get('path') ?? '/e/demo'}${location.search}`)
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// A photo at tests/assets/hand.jpg (not published) lets the real hand model be tried.
// Without one a plain picture is used, which is enough for scripted runs.
async function cameraPicture() {
  const response = await fetch('/tests/assets/hand.jpg')
  if (response.ok && response.headers.get('content-type')?.startsWith('image/')) {
    return createImageBitmap(await response.blob())
  }
  const canvas = new OffscreenCanvas(640, 960)
  const context = canvas.getContext('2d')
  context.fillStyle = '#2b3140'
  context.fillRect(0, 0, 640, 960)
  return createImageBitmap(canvas)
}
const photo = await cameraPicture()
const cameraCanvas = new OffscreenCanvas(864, 1920)
cameraCanvas.getContext('2d').drawImage(photo, 48, 240, 768, 1152)
// GL textures start at the bottom row, like a browser camera texture.
const textureImage = await createImageBitmap(cameraCanvas, { imageOrientation: 'flipY' })

// ── Fake camera <video> stream for the screen overlay ───────────────────────
window.codeAt = { x: 220, y: 760, side: 260, shown: true }
function drawCode(context) {
  const { x, y, side, shown } = window.codeAt
  if (!shown) return
  const { size, path, ink } = qrDrawing(`${location.origin}${location.pathname}`)
  context.save()
  context.translate(x, y)
  context.scale(side / size, side / size)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size, size)
  context.fillStyle = ink
  context.fill(new Path2D(path))
  context.restore()
}
window.tracks = []
navigator.mediaDevices.getUserMedia = async () => {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1280
  const context = canvas.getContext('2d')
  const draw = () => {
    context.drawImage(photo, 40, 160, 640, 960)
    if (options.has('qrcode')) drawCode(context)
  }
  draw()
  setInterval(draw, 33)
  const stream = canvas.captureStream(30)
  window.tracks.push(...stream.getTracks())
  return stream
}

// ── Fake WebXR ──────────────────────────────────────────────────────────────
window.world = {
  eye: [0, 0.2, 0],
  lookAt: [0, -0.35, -0.6],
  spot: [0, -0.35, -0.6],
  surfaceVisible: false,
  tracking: true,
  anchorShift: 0,
}
window.sessions = []
window.anchors = []

function view() {
  const { eye, lookAt } = window.world
  const camera = new PerspectiveCamera(65, innerWidth / innerHeight, 0.01, 20)
  camera.position.set(...eye)
  camera.lookAt(new Vector3(...lookAt))
  camera.updateMatrixWorld(true)
  return {
    eye: 'none',
    projectionMatrix: new Float32Array(camera.projectionMatrix.elements),
    transform: {
      matrix: new Float32Array(camera.matrixWorld.elements),
      inverse: { matrix: new Float32Array(camera.matrixWorldInverse.elements) },
      position: camera.position,
      orientation: camera.quaternion,
    },
    camera: { width: 864, height: 1920 },
  }
}
const translation = (x, y, z) => new Float32Array(new Matrix4().makeTranslation(x, y, z).elements)

class Session extends EventTarget {
  enabledFeatures = ['hit-test', 'dom-overlay', 'camera-access', 'anchors']
  environmentBlendMode = 'alpha-blend'
  renderState = {}
  inputSources = []
  ended = false
  hitTestCancelled = false
  frames = 0
  updateRenderState(state) {
    Object.assign(this.renderState, state)
  }
  async requestReferenceSpace(type) {
    return { type }
  }
  async requestHitTestSource() {
    return { cancel: () => (this.hitTestCancelled = true) }
  }
  requestAnimationFrame(callback) {
    return setTimeout(() => {
      if (this.ended) return
      this.frames += 1
      const anchorSet = new Set(window.anchors.filter((a) => !a.deleted))
      callback(performance.now(), {
        session: this,
        trackedAnchors: anchorSet,
        getViewerPose: () =>
          window.world.tracking ? { views: [view()], transform: view().transform } : null,
        getHitTestResults: () => {
          if (!window.world.surfaceVisible) return []
          const [x, y, z] = window.world.spot
          return [
            {
              getPose: () => ({ transform: { matrix: translation(x, y, z) } }),
              createAnchor: async () => {
                const anchor = { anchorSpace: { x, y, z }, deleted: false }
                anchor.delete = () => (anchor.deleted = true)
                window.anchors.push(anchor)
                return anchor
              },
            },
          ]
        },
        getPose: (space) => ({
          transform: {
            matrix: translation(space.x + window.world.anchorShift, space.y, space.z),
          },
        }),
      })
    }, 33)
  }
  cancelAnimationFrame(id) {
    clearTimeout(id)
  }
  async end() {
    if (this.ended) return
    this.ended = true
    this.dispatchEvent(new Event('end'))
  }
}

Object.defineProperty(navigator, 'xr', {
  configurable: true,
  value: {
    isSessionSupported: async () => !options.has('noar'),
    requestSession: async (mode, init) => {
      window.requested = {
        mode,
        required: init.requiredFeatures,
        optional: init.optionalFeatures,
        overlayRoot: init.domOverlay.root.id,
      }
      if (options.has('refuse')) throw new DOMException('refused (test)', 'NotSupportedError')
      const session = new Session()
      window.sessions.push(session)
      return session
    },
  },
})
WebGL2RenderingContext.prototype.makeXRCompatible = async () => {}
window.XRWebGLLayer = class {
  framebuffer = null
  framebufferWidth = innerWidth
  framebufferHeight = innerHeight
  getViewport() {
    return { x: 0, y: 0, width: innerWidth, height: innerHeight }
  }
}
window.XRWebGLBinding = class {
  constructor(_session, gl) {
    this.gl = gl
  }
  getCameraImage() {
    const { gl } = this
    if (!this.texture) {
      const previous = gl.getParameter(gl.TEXTURE_BINDING_2D)
      this.texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, this.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureImage)
      gl.bindTexture(gl.TEXTURE_2D, previous)
    }
    return this.texture
  }
}
window.XRWebGLBinding.prototype.getCameraImage ??= () => null

// ── Scripted hand (optional) ────────────────────────────────────────────────
// at: cursor position wanted, in screen px. mode: one | two | open.
// hands: instead, whole hands as in fixtures/hand-signs.json, shown in the middle of
// the camera picture.
window.script = { at: null, pinch: 0.15, mode: 'one' }
if (options.has('scripted')) {
  // Without a worker the tracker runs on the page, where the model can be replaced.
  window.Worker = class {
    constructor() {
      throw new Error('worker disabled for this test')
    }
  }
  const source = await (await fetch('/src/hand/createLandmarker.ts')).text()
  const url = source.match(/["']([^"']*@mediapipe_tasks-vision\.js[^"']*)["']/)[1]
  // The very module the app loads: an import written here would be rewritten by the
  // development server into a second copy, which patching would not reach.
  const { HandLandmarker } = await new Function('address', 'return import(address)')(url)
  window.patched = HandLandmarker
}

window.patchModel = async (HandLandmarker) => {
  HandLandmarker.prototype.detectForVideo = function (image) {
    const s = window.script
    const W = image.width
    const H = image.height
    if (s.hands) {
      const side = Math.min(W, H)
      return {
        landmarks: s.hands.map((hand) =>
          hand.map(({ x, y, z }) => ({
            x: (x * side + (W - side) / 2) / W,
            y: (y * side + (H - side) / 2) / H,
            z: (z * side) / W,
          })),
        ),
        handedness: s.hands.map((_, i) => [{ categoryName: i ? 'Left' : 'Right' }]),
      }
    }
    if (!s.at) return { landmarks: [] }
    const k = Math.max(innerWidth / W, innerHeight / H)
    const offX = (innerWidth - W * k) / 2
    const offY = (innerHeight - H * k) / 2
    const tx = (innerWidth / 2 + (s.at[0] - innerWidth / 2) / 1.25 - offX) / k
    const ty = (innerHeight / 2 + (s.at[1] - innerHeight / 2) / 1.25 - offY) / k
    const p = (x, y) => ({ x: x / W, y: y / H, z: 0 })
    // s.palm scales the hand's apparent size, as moving it nearer or farther would.
    const palm = ((200 * H) / 1280) * (s.palm ?? 1)
    const wy = ty + palm * 1.8
    const hand = Array.from({ length: 21 }, () => p(tx, wy))
    hand[5] = p(tx - palm * 0.1, wy - palm)
    hand[9] = p(tx + palm * 0.1, wy - palm)
    hand[6] = p(tx, wy - palm * 1.3)
    hand[8] = p(tx, ty)
    hand[4] = p(tx - (s.pinch / 0.2) * palm, ty)
    const finger = (pip, tip, dx, up) => {
      hand[pip] = p(tx + dx * palm, wy - palm * 1.2)
      hand[tip] = p(tx + dx * palm, up ? ty : wy - palm * 0.8)
    }
    finger(10, 12, 0.15, s.mode !== 'one')
    finger(14, 16, 0.3, s.mode === 'open')
    finger(18, 20, 0.45, s.mode === 'open')
    return { landmarks: [hand] }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────
const buttons = () => [...document.querySelectorAll('button')]
window.wait = wait
window.btn = (label) =>
  buttons().find(
    (b) => b.textContent.trim().startsWith(label) || b.getAttribute('aria-label') === label,
  )
window.mid = (element) => {
  const r = element.getBoundingClientRect()
  return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]
}
window.feed = () => document.querySelector('article ul')
window.surfaceEl = () => document.querySelector('article')?.parentElement
window.hud = () => document.querySelector('dl')?.innerText.replace(/\s+/g, ' ')
window.state = () => {
  const surface = window.surfaceEl()
  const rect = surface?.getBoundingClientRect()
  return {
    hud: window.hud(),
    surface: surface && {
      shown: getComputedStyle(surface).visibility !== 'hidden' && rect.width > 0,
      anchored: surface.dataset.anchored,
      rect: [rect.x, rect.y, rect.width, rect.height].map(Math.round),
    },
    controls: buttons()
      .filter((b) => !b.closest('article'))
      .map((b) => b.textContent.trim()),
    cart: document.body.innerText.match(/Cart \d+ · \$\d+/)?.[0],
    video: !!document.querySelector('video'),
    liveTracks: window.tracks.filter((t) => t.readyState === 'live').length,
    sessions: window.sessions.map((s) => (s.ended ? 'ended' : 'running')),
  }
}
window.hold = async (mode, at, ms = 600, pinch = 0.15) => {
  window.script = { mode, at, pinch }
  await wait(ms)
}
window.move = async (mode, from, to, steps = 16) => {
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const at = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    window.script = { mode, at, pinch: 0.15 }
    await wait(45)
  }
  await wait(600)
}
// Pinch on `from`, move to `to` while pinching (optionally changing hand size), release.
window.pinchDrag = async (from, to = from, { palmTo = 1, release = true } = {}) => {
  await window.hold('one', from, 700)
  for (const pinch of [0.12, 0.09, 0.06, 0.03]) {
    window.script = { mode: 'one', at: from, pinch }
    await wait(60)
  }
  await wait(300)
  for (let i = 1; i <= 20; i += 1) {
    const t = i / 20
    const at = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    window.script = { mode: 'one', at, pinch: 0.03, palm: 1 + (palmTo - 1) * t }
    await wait(60)
  }
  await wait(700)
  if (!release) return
  window.script = { mode: 'one', at: to, pinch: 0.15, palm: palmTo }
  await wait(500)
}
window.pinchAt = async ([x, y], drift = 40) => {
  await window.hold('one', [x, y])
  for (const [share, pinch] of [[0.25, 0.12], [0.5, 0.09], [0.75, 0.06], [1, 0.03]]) {
    window.script = { mode: 'one', at: [x, y + share * drift], pinch }
    await wait(45)
  }
  await wait(350)
  await window.hold('one', [x, y], 450)
}
