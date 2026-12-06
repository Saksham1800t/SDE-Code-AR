import {
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  RingGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  AR_AIM_SLOPE,
  AR_DESKTOP_MAX_WIDTH_M,
  AR_DESKTOP_SCREEN_HEIGHT_FRACTION,
  AR_DESKTOP_SCREEN_WIDTH_FRACTION,
  AR_FRAMEBUFFER_SCALE,
  AR_PLACE_ARM_MS,
  AR_RETICLE_COLOR,
  AR_RETICLE_RADIUS_M,
  WINDOW_HOME_MS,
} from '../config/constants'
import { Channel } from '../utils/channel'
import type { ARProvider, ARStartOptions, PlacementState, SurfaceLayout } from './ARProvider'
import {
  adjustSurface,
  placeAbove,
  scaledFit,
  STANDARD_FIT,
  surfaceTransform,
  type Fit,
} from './surfaceMath'
import { clamp, type WindowChange } from './windowChange'
import { XRCameraFrames } from './XRCameraFrames'

const HIDDEN: SurfaceLayout = { visible: false, transform: null, screen: null }

const DESKTOP_FIT: Fit = {
  widthFraction: AR_DESKTOP_SCREEN_WIDTH_FRACTION,
  heightFraction: AR_DESKTOP_SCREEN_HEIGHT_FRACTION,
  maxWidthM: AR_DESKTOP_MAX_WIDTH_M,
}

interface Placed {
  /** Where the window's center is, and which way it faces. */
  matrix: Matrix4
  /**
   * Physical size of one CSS pixel, so that changing the element's size (desktop to
   * mobile view) changes the window's real size to match.
   */
  metersPerPixel: number
  anchor: XRAnchor | null
  /** Window pose relative to the anchor, so it follows the anchor's corrections. */
  fromAnchor: Matrix4
  /** The window was moved: `fromAnchor` must be recalculated. */
  moved: boolean
  /** Where it first appeared, which the fist brings it back to. */
  home: { matrix: Matrix4; fromAnchor: Matrix4; metersPerPixel: number }
}

/** Everything that lives exactly as long as one AR session. */
interface Running {
  session: XRSession
  options: ARStartOptions
  renderer: WebGLRenderer
  scene: Scene
  reticle: Mesh
  camera: XRCameraFrames
  hitSource: XRHitTestSource
}

/** World-locks the website onto a real surface with WebXR hit testing and anchors. */
export class WebXRProvider implements ARProvider {
  readonly mode = 'WEBXR'
  readonly layouts = new Channel<SurfaceLayout>()
  readonly placement = new Channel<PlacementState>()
  readonly renderedFrames = new Channel<void>()
  readonly ended = new Channel<void>()
  placementState: PlacementState = 'searching'
  private running: Running | null = null
  private session: XRSession | null = null
  private placed: Placed | null = null
  private placeRequested = false
  private readyMs = 0
  private startSize = 1
  private latestView: XRView | null = null
  private adjusting: { matrix: Matrix4; metersPerPixel: number } | null = null
  /** A glide back to where the window first appeared, from where it was. */
  private homing: { startMs: number; matrix: Matrix4; metersPerPixel: number } | null = null

  get camera(): XRCameraFrames | null {
    return this.running?.camera ?? null
  }

  async initialize(): Promise<boolean> {
    // Hand tracking needs the camera image during AR (Raw Camera Access).
    return typeof XRWebGLBinding !== 'undefined' && 'getCameraImage' in XRWebGLBinding.prototype
  }

  async start(options: ARStartOptions): Promise<void> {
    if (this.session) throw new Error('AR is already running')
    // Nothing may be awaited before this call, or the tap no longer counts.
    const session = await navigator.xr!.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test', 'dom-overlay', 'camera-access'],
      optionalFeatures: ['anchors'],
      domOverlay: { root: options.overlayRoot },
    })
    this.session = session
    this.setPlacement('searching')
    session.addEventListener('end', this.handleEnd)

    let renderer: WebGLRenderer | null = null
    try {
      // No antialiasing and a reduced resolution: the GPU is shared with AR and tracking.
      renderer = new WebGLRenderer({ alpha: true, antialias: false })
      renderer.xr.enabled = true
      renderer.xr.setFramebufferScaleFactor(AR_FRAMEBUFFER_SCALE)
      renderer.xr.setReferenceSpaceType('local')
      await renderer.xr.setSession(session)
      const viewer = await session.requestReferenceSpace('viewer')
      const aim = new XRRay({ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -AR_AIM_SLOPE, z: -1, w: 0 })
      const hitSource = (await session.requestHitTestSource!({ space: viewer, offsetRay: aim }))!
      if (this.session !== session) throw new Error('AR closed while starting')

      const gl = renderer.getContext() as WebGL2RenderingContext
      const scene = new Scene()
      const reticle = new Mesh(
        new RingGeometry(AR_RETICLE_RADIUS_M * 0.75, AR_RETICLE_RADIUS_M, 48).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: AR_RETICLE_COLOR }),
      )
      reticle.matrixAutoUpdate = false
      reticle.visible = false
      scene.add(reticle)

      this.running = {
        session,
        options,
        renderer,
        scene,
        reticle,
        hitSource,
        camera: new XRCameraFrames(gl),
      }
      const camera = new PerspectiveCamera()
      renderer.setAnimationLoop((_time, frame) => {
        if (!frame || !this.running) return
        this.update(frame)
        this.running.renderer.render(this.running.scene, camera)
        this.renderedFrames.publish()
      })
    } catch (error) {
      renderer?.dispose()
      await session.end().catch(() => {})
      this.handleEnd()
      throw error
    }
  }

  async stop(): Promise<void> {
    await this.session?.end().catch(() => {})
  }

  setStartSize(share: number): void {
    this.startSize = share
  }

  placeSurface(): boolean {
    const armed = performance.now() - this.readyMs >= AR_PLACE_ARM_MS
    if (this.placementState !== 'ready' || !armed) return false
    // Done in the next frame: anchors can only be made while a frame is active.
    this.placeRequested = true
    return true
  }

  resetPlacement(): void {
    this.placed?.anchor?.delete()
    this.forgetPlacement()
    if (this.session) this.setPlacement('searching')
  }

  putBack(): void {
    const placed = this.placed
    if (!placed) return
    this.adjusting = null
    this.homing = { startMs: performance.now(), matrix: placed.matrix.clone(), metersPerPixel: placed.metersPerPixel }
  }

  beginAdjust(): void {
    if (!this.placed) return
    this.homing = null
    const { matrix, metersPerPixel } = this.placed
    this.adjusting = { matrix: matrix.clone(), metersPerPixel }
  }

  adjust(change: WindowChange): void {
    const placed = this.placed
    const from = this.adjusting
    const view = this.latestView
    const running = this.running
    const size = running?.options.surfaceSize()
    if (!placed || !from || !view || !running || !size) return

    const root = running.options.overlayRoot
    const next = adjustSurface(
      { matrix: from.matrix, widthM: from.metersPerPixel * size.width },
      {
        camera: new Matrix4().fromArray(view.transform.matrix),
        projection: new Matrix4().fromArray(view.projectionMatrix),
        viewport: { width: root.clientWidth, height: root.clientHeight },
      },
      change,
    )
    placed.matrix.copy(next.matrix)
    placed.metersPerPixel = next.widthM / size.width
    placed.moved = true
  }

  endAdjust(): void {
    this.adjusting = null
  }

  update(frame?: XRFrame): void {
    const running = this.running
    const space = running?.renderer.xr.getReferenceSpace()
    if (!frame || !running || !space) return

    const view = frame.getViewerPose(space)?.views[0]

    // Raw WebGL work for hand tracking; the renderer's state is restored after it.
    const target = running.renderer.getRenderTarget()
    const binding = running.renderer.xr.getBinding()
    if (binding && running.camera.service(binding, view?.camera)) {
      running.renderer.resetState()
      running.renderer.setRenderTarget(target)
    }

    if (!view) {
      this.layouts.publish(HIDDEN) // tracking lost
      return
    }
    this.latestView = view

    if (!this.placed) this.aim(frame, space, view, running)
    running.reticle.visible = !this.placed && this.placementState === 'ready'
    this.layouts.publish(this.layoutFor(frame, space, view, running))
  }

  /** Follows the aimed-at spot on a real surface, and places the website on request. */
  private aim(frame: XRFrame, space: XRReferenceSpace, view: XRView, running: Running): void {
    const hit = frame.getHitTestResults(running.hitSource)[0]
    const pose = hit?.getPose(space)
    if (!pose) {
      this.placeRequested = false
      this.setPlacement('searching')
      return
    }

    const spot = new Matrix4().fromArray(pose.transform.matrix)
    running.reticle.matrix.copy(spot)
    this.setPlacement('ready')

    const size = running.options.surfaceSize()
    if (!this.placeRequested || !size) return
    this.placeRequested = false

    const surface = placeAbove(
      new Vector3().setFromMatrixPosition(spot),
      new Vector3().copy(view.transform.position as unknown as Vector3),
      new Matrix4().fromArray(view.projectionMatrix),
      size,
      scaledFit(running.options.isLarge() ? DESKTOP_FIT : STANDARD_FIT, this.startSize),
    )
    const fromAnchor = spot.clone().invert().multiply(surface.matrix)
    const placed: Placed = {
      matrix: surface.matrix,
      metersPerPixel: surface.widthM / size.width,
      anchor: null,
      fromAnchor,
      moved: false,
      home: {
        matrix: surface.matrix.clone(),
        fromAnchor: fromAnchor.clone(),
        metersPerPixel: surface.widthM / size.width,
      },
    }
    this.placed = placed
    this.setPlacement('placed')

    // Without anchor support the surface simply stays at these world coordinates.
    hit.createAnchor?.()?.then(
      (anchor) => {
        if (this.placed === placed) placed.anchor = anchor
        else if (this.session === running.session) anchor.delete()
      },
      (error: unknown) => console.warn('Could not anchor the website', error),
    )
  }

  private layoutFor(
    frame: XRFrame,
    space: XRReferenceSpace,
    view: XRView,
    running: Running,
  ): SurfaceLayout {
    const placed = this.placed
    const size = running.options.surfaceSize()
    if (!placed || !size) return HIDDEN

    if (this.homing) this.glideHome(frame, space, placed)
    if (placed.anchor && frame.trackedAnchors?.has(placed.anchor)) {
      const pose = frame.getPose(placed.anchor.anchorSpace, space)
      if (pose) {
        const anchor = new Matrix4().fromArray(pose.transform.matrix)
        if (placed.moved) {
          placed.fromAnchor = anchor.invert().multiply(placed.matrix)
          placed.moved = false
        } else {
          placed.matrix.copy(anchor).multiply(placed.fromAnchor)
        }
      }
    }

    const root = running.options.overlayRoot
    const transform = surfaceTransform(
      { matrix: placed.matrix, widthM: placed.metersPerPixel * size.width },
      new Matrix4().fromArray(view.projectionMatrix),
      new Matrix4().fromArray(view.transform.inverse.matrix),
      size,
      { width: root.clientWidth, height: root.clientHeight },
    )
    return transform ? { visible: true, transform, screen: null } : HIDDEN
  }

  /** One frame of the glide back to where the window first appeared. */
  private glideHome(frame: XRFrame, space: XRReferenceSpace, placed: Placed): void {
    const homing = this.homing!
    const progress = clamp((performance.now() - homing.startMs) / WINDOW_HOME_MS, 0, 1)
    const eased = 1 - (1 - progress) ** 3
    // Home as it is now: the anchor may have corrected itself since the window was placed.
    let home = placed.home.matrix
    if (placed.anchor && frame.trackedAnchors?.has(placed.anchor)) {
      const pose = frame.getPose(placed.anchor.anchorSpace, space)
      if (pose) home = new Matrix4().fromArray(pose.transform.matrix).multiply(placed.home.fromAnchor)
    }
    const parts = (matrix: Matrix4) => {
      const part = { position: new Vector3(), turn: new Quaternion(), scale: new Vector3() }
      matrix.decompose(part.position, part.turn, part.scale)
      return part
    }
    const from = parts(homing.matrix)
    const to = parts(home)
    placed.matrix.compose(
      from.position.lerp(to.position, eased),
      from.turn.slerp(to.turn, eased),
      from.scale.lerp(to.scale, eased),
    )
    placed.metersPerPixel =
      homing.metersPerPixel + (placed.home.metersPerPixel - homing.metersPerPixel) * eased
    // The anchor handling that follows takes this as the window's own pose.
    placed.moved = true
    if (progress >= 1) this.homing = null
  }

  /** Drops what is known about the placed window, without calling into the session. */
  private forgetPlacement(): void {
    this.placed = null
    this.adjusting = null
    this.homing = null
    this.placeRequested = false
  }

  private setPlacement(state: PlacementState): void {
    if (state === this.placementState) return
    if (state === 'ready') this.readyMs = performance.now()
    this.placementState = state
    this.placement.publish(state)
  }

  private readonly handleEnd = (): void => {
    if (!this.session) return
    this.session.removeEventListener('end', this.handleEnd)
    this.session = null
    const running = this.running
    this.running = null
    this.latestView = null
    // The anchor and hit test source are not deleted or cancelled here: ending the
    // session releases them, and Chrome on Android can crash if they are called after.
    this.forgetPlacement()
    this.placementState = 'searching'
    if (running) {
      running.renderer.setAnimationLoop(null)
      running.camera.close()
      running.reticle.geometry.dispose()
      ;(running.reticle.material as MeshBasicMaterial).dispose()
      running.renderer.dispose()
      running.renderer.forceContextLoss()
    }
    this.ended.publish()
  }
}
