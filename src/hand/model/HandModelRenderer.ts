import {
  ACESFilmicToneMapping,
  DirectionalLight,
  MeshBasicMaterial,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  SkinnedMesh,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
  type Texture,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Size } from '../../ar/CoordinateMapper'
import {
  HAND_MODEL_URLS,
  VIRTUAL_HAND_MAX_PIXEL_RATIO,
  VIRTUAL_HAND_SCALE_SMOOTHING,
  VIRTUAL_HAND_THICKNESS,
} from '../../config/constants'
import { LANDMARK, type Landmark, type Side } from '../landmarks'
import { GlassMaterial } from './GlassMaterial'
import { JOINT_NAMES, poseHand, type HandPose } from './handPose'

/** Far enough in front of and behind the screen for any hand, in screen pixels. */
const DEPTH_RANGE = 10_000
const ENVIRONMENT_BLUR = 0.04

interface Model {
  root: Object3D
  bones: Map<string, Object3D>
  rest: HandPose
}

interface Materials {
  glass: GlassMaterial
  /** Writes depth only, so that just the nearest surface of the glass shows. */
  depth: Material
}

function useGlass(mesh: SkinnedMesh, { glass, depth }: Materials): void {
  const depthPass = new SkinnedMesh(mesh.geometry, depth)
  depthPass.position.copy(mesh.position)
  depthPass.quaternion.copy(mesh.quaternion)
  depthPass.scale.copy(mesh.scale)
  depthPass.bind(mesh.skeleton, mesh.bindMatrix)
  mesh.material = glass
  mesh.renderOrder = 1
  // Their bounds are those of the rest pose, far from where the hand is drawn.
  mesh.frustumCulled = false
  depthPass.frustumCulled = false
  mesh.parent!.add(depthPass)
}

async function loadModel(url: string, materials: Materials): Promise<Model> {
  const root = (await new GLTFLoader().loadAsync(url)).scene
  const meshes: SkinnedMesh[] = []
  root.traverse((object) => {
    if (object instanceof SkinnedMesh) meshes.push(object)
  })
  meshes.forEach((mesh) => useGlass(mesh, materials))

  const bones = new Map<string, Object3D>()
  const rest: HandPose = new Map()
  for (const name of JOINT_NAMES) {
    const bone = root.getObjectByName(name)
    if (!bone) throw new Error(`The hand model ${url} has no joint "${name}"`)
    bones.set(name, bone)
    rest.set(name, { position: bone.position.clone(), quaternion: bone.quaternion.clone() })
  }
  root.visible = false
  return { root, bones, rest }
}

/** Draws a 3D hand on its own transparent canvas, in screen pixel coordinates. */
export class HandModelRenderer {
  private readonly renderer: WebGLRenderer
  private readonly materials: Materials
  private readonly models: Record<Side, Model>
  private readonly environment: Texture
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(0, 1, 1, 0, -DEPTH_RANGE, DEPTH_RANGE)
  private size: Size = { width: 0, height: 0 }
  private scale: number | null = null
  private drawn = ''

  private constructor(
    renderer: WebGLRenderer,
    materials: Materials,
    models: Record<Side, Model>,
  ) {
    this.renderer = renderer
    this.materials = materials
    this.models = models

    // Soft studio reflections, generated here: no image to download.
    const generator = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    this.environment = generator.fromScene(room, ENVIRONMENT_BLUR).texture
    room.dispose()
    generator.dispose()
    this.scene.environment = this.environment
    this.scene.environmentIntensity = 0.75

    const key = new DirectionalLight(0xffffff, 1.7)
    key.position.set(-0.6, 0.7, 1)
    const back = new DirectionalLight(0x9cc7ff, 1.4)
    back.position.set(1, 0.2, -0.4)
    this.scene.add(key, back, models.left.root, models.right.root)
  }

  static async load(): Promise<HandModelRenderer> {
    const materials: Materials = {
      glass: new GlassMaterial(),
      depth: new MeshBasicMaterial({ colorWrite: false }),
    }
    const [left, right] = await Promise.all([
      loadModel(HAND_MODEL_URLS.left, materials),
      loadModel(HAND_MODEL_URLS.right, materials),
    ])
    const renderer = new WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, VIRTUAL_HAND_MAX_PIXEL_RATIO))
    renderer.toneMapping = ACESFilmicToneMapping
    return new HandModelRenderer(renderer, materials, { left, right })
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  /** @param points the 21 landmarks in viewport pixels, depth included. */
  draw(points: readonly Landmark[], side: Side, viewport: Size): void {
    // A still hand costs nothing: only changes are drawn.
    const key = `${side} ${viewport.width}x${viewport.height} ${points
      .map(({ x, y, z }) => `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(0)}`)
      .join(' ')}`
    if (key === this.drawn) return
    this.drawn = key
    this.resize(viewport)

    // Screen pixels (y down, depth away) to the scene (y up, depth toward the viewer).
    const landmarks = points.map(({ x, y, z }) => new Vector3(x, viewport.height - y, -z))
    const model = this.models[side]
    const { joints, scale } = poseHand(model.rest, landmarks, (measured) => {
      this.scale =
        this.scale === null
          ? measured
          : this.scale + (measured - this.scale) * VIRTUAL_HAND_SCALE_SMOOTHING
      return this.scale
    })
    for (const [name, pose] of joints) {
      const bone = model.bones.get(name)!
      bone.position.copy(pose.position)
      bone.quaternion.copy(pose.quaternion)
      bone.scale.setScalar(scale * VIRTUAL_HAND_THICKNESS)
    }

    this.materials.glass.placeWrist(
      landmarks[LANDMARK.WRIST],
      landmarks[LANDMARK.MIDDLE_MCP],
      this.renderer.getPixelRatio(),
    )
    this.models.left.root.visible = side === 'left'
    this.models.right.root.visible = side === 'right'
    this.renderer.render(this.scene, this.camera)
  }

  /** Removes the hand from the screen. */
  clear(): void {
    this.drawn = ''
    this.scale = null
    this.renderer.clear()
  }

  dispose(): void {
    for (const { root } of Object.values(this.models)) {
      root.traverse((object) => {
        if (object instanceof SkinnedMesh) object.geometry.dispose()
      })
    }
    this.materials.glass.dispose()
    this.materials.depth.dispose()
    this.environment.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  private resize({ width, height }: Size): void {
    if (width === this.size.width && height === this.size.height) return
    this.size = { width, height }
    this.renderer.setSize(width, height, false)
    this.camera.right = width
    this.camera.top = height
    this.camera.updateProjectionMatrix()
  }
}
