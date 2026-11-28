import { Color, MeshPhysicalMaterial, SRGBColorSpace, Vector2, Vector3 } from 'three'
import {
  VIRTUAL_HAND_CENTER_OPACITY,
  VIRTUAL_HAND_COLOR,
  VIRTUAL_HAND_EDGE_COLOR,
  VIRTUAL_HAND_EDGE_OPACITY,
  VIRTUAL_HAND_EDGE_SHARPNESS,
  VIRTUAL_HAND_FADE_FROM,
  VIRTUAL_HAND_FADE_TO,
  VIRTUAL_HAND_ROUGHNESS,
} from '../../config/constants'

const DECLARATIONS = `
uniform vec3 edgeColor;
uniform vec3 opacities; // facing, rim, rim sharpness
uniform vec2 wrist;
uniform vec2 toFingers;
uniform vec2 fadeRange;
uniform float fadeAmount;
`

// Runs after three.js has lit the pixel: brightens and thickens the rim, fades the wrist.
const GLASS = `
#include <dithering_fragment>
float rim = pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), opacities.z);
gl_FragColor.rgb = mix(gl_FragColor.rgb, edgeColor, rim * 0.95);
gl_FragColor.a = mix(opacities.x, opacities.y, rim);
float along = dot(gl_FragCoord.xy - wrist, toFingers);
gl_FragColor.a *= mix(1.0, smoothstep(fadeRange.x, fadeRange.y, along), fadeAmount);
`

/** See-through glass with a soft blue rim, fading out toward the forearm. */
export class GlassMaterial extends MeshPhysicalMaterial {
  private readonly placement = {
    wrist: { value: new Vector2() },
    toFingers: { value: new Vector2(0, 1) },
    fadeRange: { value: new Vector2(0, 1) },
    fadeAmount: { value: 0 },
  }

  constructor() {
    super({
      color: VIRTUAL_HAND_COLOR,
      roughness: VIRTUAL_HAND_ROUGHNESS,
      transparent: true,
      depthWrite: false,
    })
  }

  override onBeforeCompile = (shader: Parameters<MeshPhysicalMaterial['onBeforeCompile']>[0]) => {
    // The rim colour is mixed in after colour conversion, so it is given in sRGB.
    const edge = new Color(VIRTUAL_HAND_EDGE_COLOR).getRGB(new Color(), SRGBColorSpace)
    Object.assign(shader.uniforms, this.placement, {
      edgeColor: { value: new Vector3(edge.r, edge.g, edge.b) },
      opacities: {
        value: new Vector3(
          VIRTUAL_HAND_CENTER_OPACITY,
          VIRTUAL_HAND_EDGE_OPACITY,
          VIRTUAL_HAND_EDGE_SHARPNESS,
        ),
      },
    })
    shader.fragmentShader = `${DECLARATIONS}${shader.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      GLASS,
    )
  }

  /**
   * Says where to fade the wrist. Points are in scene units (y up); `pixelRatio`
   * converts them to the drawing buffer's pixels.
   */
  placeWrist(wrist: Vector3, knuckle: Vector3, pixelRatio: number): void {
    const length = wrist.distanceTo(knuckle)
    const seen = Math.hypot(knuckle.x - wrist.x, knuckle.y - wrist.y)
    if (length === 0 || seen === 0) {
      this.placement.fadeAmount.value = 0
      return
    }
    this.placement.wrist.value.set(wrist.x, wrist.y).multiplyScalar(pixelRatio)
    this.placement.toFingers.value.set(knuckle.x - wrist.x, knuckle.y - wrist.y).divideScalar(seen)
    this.placement.fadeRange.value
      .set(VIRTUAL_HAND_FADE_FROM, VIRTUAL_HAND_FADE_TO)
      .multiplyScalar(length * pixelRatio)
    // A hand pointing at the camera has no wrist end on screen to fade.
    const facing = Math.min(Math.max((seen / length - 0.3) / 0.4, 0), 1)
    this.placement.fadeAmount.value = facing
  }
}
