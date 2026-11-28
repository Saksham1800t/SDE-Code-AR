/**
 * The front page's 3D picture: a sample website standing in a room, which can be
 * dragged to move it, pulled by its corner to resize it, and turned.
 */
import {
  CanvasTexture,
  CapsuleGeometry,
  GridHelper,
  Group,
  LinearFilter,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshBasicMaterialParameters,
} from 'three'
import { HOME_DEMO_MAX_SIZE, HOME_DEMO_MAX_TURN, HOME_DEMO_MIN_SIZE } from '../config/constants'
import type { Sample } from './content'

/** The window's size, and its picture's, in scene units and pixels. */
const WIDTH = 3.6
const HEIGHT = 2.25
export const PICTURE = { width: 1440, height: 900 }
const FIELD_OF_VIEW = 35
const FLOOR_Y = -1.75
const BLUE = '#2457ff'

interface Drag {
  kind: 'move' | 'resize' | 'turn'
  start: Vector2
  from: Vector3
  size: number
  turn: Vector2
}

export interface DemoScene {
  show: (sample: Sample) => void
  reset: () => void
  dispose: () => void
}

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

/** Draws a sample website, at twice the size it is usually seen. */
export function drawSite(canvas: HTMLCanvasElement, site: Sample) {
  const g = canvas.getContext('2d')!
  const { width: W, height: H } = canvas
  const font = (size: number, weight = 400) =>
    (g.font = `${weight} ${size}px system-ui, 'Segoe UI', Roboto, sans-serif`)
  g.clearRect(0, 0, W, H)
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  rounded(g, 0, 0, W, H, 44)

  // The browser's bar.
  g.fillStyle = '#d4d4dc'
  for (let i = 0; i < 3; i += 1) {
    g.beginPath()
    g.arc(46 + i * 34, 48, 11, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#f1f1f5'
  rounded(g, 160, 24, 560, 48, 24)
  g.fillStyle = '#6c6c78'
  font(26)
  g.fillText(site.address, 188, 49)
  g.fillStyle = '#e6e6ec'
  g.fillRect(0, 96, W, 2)

  // Navigation.
  g.fillStyle = '#15161a'
  font(38, 800)
  g.fillText(site.brand, 48, 150)
  font(28, 600)
  g.fillStyle = '#55575f'
  ;['Home', 'About', 'Contact'].forEach((word, i) => g.fillText(word, W - 400 + i * 128, 150))

  // Banner.
  const banner = g.createLinearGradient(48, 200, W - 48, 560)
  banner.addColorStop(0, site.colors[0])
  banner.addColorStop(1, site.colors[1])
  g.fillStyle = banner
  rounded(g, 48, 196, W - 96, 390, 28)
  g.fillStyle = '#fff'
  font(76, 800)
  site.headline.forEach((line, i) => g.fillText(line, 104, 296 + i * 88))
  rounded(g, 104, 462, 300, 76, 38)
  g.fillStyle = '#15161a'
  font(30, 700)
  g.textAlign = 'center'
  g.fillText(site.action, 254, 501)
  g.textAlign = 'left'

  // Cards.
  const w = (W - 96 - 48) / 3
  site.cards.forEach(([title, text], i) => {
    const x = 48 + i * (w + 24)
    g.fillStyle = '#f2f2f6'
    rounded(g, x, 622, w, H - 622 - 44, 24)
    g.fillStyle = site.colors[1]
    rounded(g, x + 30, 654, 62, 62, 16)
    g.fillStyle = '#15161a'
    font(34, 700)
    g.fillText(title, x + 30, 758)
    g.fillStyle = '#6c6c78'
    font(26)
    g.fillText(text, x + 30, 806)
  })
}

function softShadow(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(0,0,0,0.38)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

const flat = (color: string, extra: MeshBasicMaterialParameters = {}) =>
  new MeshBasicMaterial({ color, ...extra })

const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/**
 * Fills `box` with the scene. Throws where the browser cannot draw 3D.
 * @param onGrab called when the visitor first takes hold of it.
 */
export function mountDemoScene(box: HTMLElement, first: Sample, onGrab: () => void): DemoScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const view = renderer.domElement
  box.append(view)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 60)

  const floor = new GridHelper(18, 36, '#8d877a', '#8d877a')
  floor.position.y = FLOOR_Y
  floor.material.transparent = true
  floor.material.opacity = 0.22
  const shade = softShadow()
  const shadow = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = FLOOR_Y + 0.02
  scene.add(floor, shadow)

  const canvas = document.createElement('canvas')
  canvas.width = PICTURE.width
  canvas.height = PICTURE.height
  drawSite(canvas, first)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy()

  const model = new Group()
  const page = new Mesh(
    new PlaneGeometry(WIDTH, HEIGHT),
    new MeshBasicMaterial({ map: texture, transparent: true }),
  )
  // Layers behind the page give the window some thickness when it is turned.
  for (let i = 1; i <= 4; i += 1) {
    const edge = new Mesh(
      new PlaneGeometry(WIDTH, HEIGHT),
      new MeshBasicMaterial({ map: texture, color: '#c9c5ba', transparent: true, alphaTest: 0.5 }),
    )
    edge.position.z = -0.012 * i
    model.add(edge)
  }

  // The bar that moves the window and the arc that resizes it, each with a soft edge.
  const outline = { transparent: true, opacity: 0.45 }
  const handle = new Mesh(new CapsuleGeometry(0.036, 0.62, 4, 12), flat('#ffffff'))
  handle.rotation.z = Math.PI / 2
  handle.position.y = -HEIGHT / 2 - 0.17
  const handleEdge = new Mesh(new CapsuleGeometry(0.05, 0.62, 4, 12), flat('#7d776b', outline))
  handleEdge.rotation.copy(handle.rotation)
  handleEdge.position.copy(handle.position).setZ(-0.03)
  const arc = new Mesh(new TorusGeometry(0.18, 0.034, 10, 28, Math.PI / 2), flat('#ffffff'))
  arc.rotation.z = -Math.PI / 2
  arc.position.set(WIDTH / 2 - 0.1, -HEIGHT / 2 + 0.1, 0.02)
  const arcEdge = new Mesh(
    new TorusGeometry(0.18, 0.048, 10, 28, Math.PI / 2),
    flat('#7d776b', outline),
  )
  arcEdge.rotation.copy(arc.rotation)
  arcEdge.position.copy(arc.position).setZ(-0.012)

  const cursor = new Group()
  const onTop = { depthTest: false, transparent: true }
  cursor.add(
    new Mesh(new RingGeometry(0, 0.055, 32), flat('#ffffff', { ...onTop, opacity: 0.75 })),
    new Mesh(new RingGeometry(0.055, 0.09, 32), flat(BLUE, onTop)),
    // A white rim, so that it can be seen on blue too.
    new Mesh(new RingGeometry(0.09, 0.108, 32), flat('#ffffff', onTop)),
  )
  // Drawn after the page, so that it stays on top.
  cursor.children.forEach((part) => (part.renderOrder = 2))
  cursor.position.set(0.5, -0.25, 0.03)

  // Larger, unseen areas, so that the handles are easy to take hold of with a finger.
  const unseen = new MeshBasicMaterial({ visible: false })
  const handleArea = new Mesh(new PlaneGeometry(1.3, 0.42), unseen)
  handleArea.position.set(0, handle.position.y, 0.04)
  const arcArea = new Mesh(new PlaneGeometry(0.6, 0.6), unseen)
  arcArea.position.set(WIDTH / 2, -HEIGHT / 2, 0.05)
  model.add(page, handle, handleEdge, arc, arcEdge, cursor, handleArea, arcArea)
  scene.add(model)

  // Where the window is heading; it eases there.
  const goal = { position: new Vector3(), size: 1, turn: new Vector2() }
  const reset = () => {
    goal.position.set(0, 0.12, 0)
    goal.size = 1
    goal.turn.set(-0.22, 0)
  }
  reset()

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const ray = new Raycaster()
  const pointer = new Vector2()
  const parallax = new Vector2()
  const limit = new Vector2()
  let drag: Drag | null = null
  let distance = 7

  const aim = (event: { clientX: number; clientY: number }) => {
    const r = view.getBoundingClientRect()
    pointer.set(
      ((event.clientX - r.left) / r.width) * 2 - 1,
      -((event.clientY - r.top) / r.height) * 2 + 1,
    )
    ray.setFromCamera(pointer, camera)
  }
  const underPointer = () => {
    const hit = ray.intersectObjects([arcArea, handleArea, page], false)[0]
    if (!hit) return null
    return { kind: hit.object === arcArea ? ('resize' as const) : ('move' as const), hit }
  }
  /** Where the pointer meets the flat plane the window moves in. */
  const onPlane = () =>
    ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -goal.position.z), new Vector3())

  view.addEventListener('pointerdown', (event) => {
    aim(event)
    const kind = underPointer()?.kind ?? 'turn'
    const at = onPlane()
    drag = {
      kind,
      start: new Vector2(event.clientX, event.clientY),
      from: kind === 'move' && at ? goal.position.clone().sub(at) : (at ?? new Vector3()),
      size: goal.size,
      turn: goal.turn.clone(),
    }
    view.setPointerCapture(event.pointerId)
    onGrab()
  })
  view.addEventListener('pointermove', (event) => {
    aim(event)
    const found = underPointer()
    if (event.pointerType === 'mouse') parallax.copy(pointer)
    if (found?.hit.object === page) {
      cursor.position.copy(model.worldToLocal(found.hit.point.clone())).setZ(0.03)
    }
    view.style.cursor = drag
      ? 'grabbing'
      : found?.kind === 'resize'
        ? 'nwse-resize'
        : found
          ? 'grab'
          : 'ew-resize'
    if (!drag) return
    const at = onPlane()
    if (drag.kind === 'turn') {
      goal.turn.set(
        within(
          drag.turn.x + (event.clientX - drag.start.x) * 0.004,
          -HOME_DEMO_MAX_TURN,
          HOME_DEMO_MAX_TURN,
        ),
        within(drag.turn.y + (event.clientY - drag.start.y) * 0.004, -0.3, 0.3),
      )
    } else if (at && drag.kind === 'move') {
      goal.position.x = within(at.x + drag.from.x, -limit.x, limit.x)
      goal.position.y = within(at.y + drag.from.y, -0.35, limit.y)
    } else if (at) {
      const was = Math.max(0.3, drag.from.distanceTo(goal.position))
      goal.size = within(
        (drag.size * at.distanceTo(goal.position)) / was,
        HOME_DEMO_MIN_SIZE,
        HOME_DEMO_MAX_SIZE,
      )
    }
  })
  const drop = () => (drag = null)
  view.addEventListener('pointerup', drop)
  view.addEventListener('pointercancel', drop)
  view.addEventListener('pointerleave', () => parallax.set(0, 0))
  // A finger on the window moves it; anywhere else it still scrolls the page.
  view.addEventListener(
    'touchstart',
    (event) => {
      aim(event.touches[0])
      if (underPointer()) event.preventDefault()
    },
    { passive: false },
  )

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = box
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const half = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
    // Far enough that the whole window fits, however narrow the box is.
    distance = Math.max(3.5 / (2 * half), 4.2 / (2 * half * camera.aspect))
    const seenHeight = 2 * half * distance
    limit.set(
      Math.max(0, (seenHeight * camera.aspect - WIDTH) / 2),
      Math.max(0.2, (seenHeight - HEIGHT) / 2),
    )
    camera.updateProjectionMatrix()
  }
  const sizes = new ResizeObserver(resize)
  sizes.observe(box)
  resize()

  let seen = true
  const visibility = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting))
  visibility.observe(box)
  let last = performance.now()
  model.position.copy(goal.position)
  renderer.setAnimationLoop((time) => {
    const step = 1 - Math.exp(-Math.min(64, Math.max(0, time - last)) / 90)
    last = time
    if (!seen) return
    const idle = calm || drag ? 0 : 1
    const bob = idle * Math.sin(time / 1100) * 0.045
    model.position.lerp(goal.position.clone().setY(goal.position.y + bob), step)
    model.scale.setScalar(model.scale.x + (goal.size - model.scale.x) * step)
    const sway = idle * Math.sin(time / 2300) * 0.07
    model.rotation.y += (goal.turn.x + sway - model.rotation.y) * step
    model.rotation.x += (goal.turn.y * 0.6 - model.rotation.x) * step
    camera.position.x += (parallax.x * 0.35 * idle - camera.position.x) * step
    camera.position.y += (0.35 + parallax.y * 0.15 * idle - camera.position.y) * step
    camera.position.z = distance
    camera.lookAt(0, -0.08, 0)
    const height = model.position.y - FLOOR_Y
    shadow.position.x = model.position.x
    shadow.scale.set(WIDTH * model.scale.x * (0.7 + height * 0.2), 1.5, 1)
    shadow.material.opacity = Math.max(0.25, 1.25 - height * 0.35)
    renderer.render(scene, camera)
  })

  return {
    show(sample) {
      drawSite(canvas, sample)
      texture.needsUpdate = true
    },
    reset,
    dispose() {
      renderer.setAnimationLoop(null)
      sizes.disconnect()
      visibility.disconnect()
      scene.traverse((object) => {
        if (object instanceof Mesh || object instanceof LineSegments) {
          object.geometry.dispose()
          for (const material of [object.material].flat()) material.dispose()
        }
      })
      texture.dispose()
      shade.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      view.remove()
    },
  }
}
