/**
 * Turns 21 tracked landmarks into the pose of a 25-joint hand model (WebXR joint
 * names). Rotations are measured against the model's own rest pose, so nothing here
 * depends on how the model's joint axes are oriented.
 */
import { Matrix4, Quaternion, Vector3 } from 'three'
import { LANDMARK } from '../landmarks'

export interface JointPose {
  position: Vector3
  quaternion: Quaternion
}

export type HandPose = Map<string, JointPose>

const WRIST = 'wrist'
const finger = (name: string) =>
  ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(
    (part) => `${name}-${part}`,
  )

/** Each finger from its base to its tip, with the landmark each joint follows. */
const CHAINS: { joints: string[]; landmarks: (number | null)[] }[] = [
  {
    joints: ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].map((p) => `thumb-${p}`),
    landmarks: [1, 2, 3, 4],
  },
  // The tracker has no point at the base of the other fingers (null): see below.
  { joints: finger('index-finger'), landmarks: [null, 5, 6, 7, 8] },
  { joints: finger('middle-finger'), landmarks: [null, 9, 10, 11, 12] },
  { joints: finger('ring-finger'), landmarks: [null, 13, 14, 15, 16] },
  { joints: finger('pinky-finger'), landmarks: [null, 17, 18, 19, 20] },
]

export const JOINT_NAMES: readonly string[] = [WRIST, ...CHAINS.flatMap((chain) => chain.joints)]

const INDEX_KNUCKLE = 'index-finger-phalanx-proximal'
const MIDDLE_KNUCKLE = 'middle-finger-phalanx-proximal'
const PINKY_KNUCKLE = 'pinky-finger-phalanx-proximal'
const LITTLE_LANDMARK = 17

/** The three palm corners that fix a hand's size and orientation, plus the middle knuckle. */
interface Palm {
  wrist: Vector3
  index: Vector3
  middle: Vector3
  pinky: Vector3
}

const palmSize = ({ wrist, index, middle, pinky }: Palm) =>
  wrist.distanceTo(middle) + index.distanceTo(pinky)

/** Orientation of a frame along the palm, built the same way for model and hand. */
function palmFrame({ wrist, index, middle, pinky }: Palm): Quaternion {
  const forward = middle.clone().sub(wrist).normalize()
  const normal = index.clone().sub(wrist).cross(pinky.clone().sub(wrist)).normalize()
  const side = normal.cross(forward).normalize()
  const up = forward.clone().cross(side)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward, side, up))
}

export interface Posed {
  joints: HandPose
  /** The hand's size relative to the model's. */
  scale: number
}

/**
 * @param rest the model's joints in its rest pose.
 * @param landmarks the 21 tracked points in the model's coordinate system.
 * @param adjustScale may smooth or enlarge the measured size.
 */
export function poseHand(
  rest: HandPose,
  landmarks: readonly Vector3[],
  adjustScale: (measured: number) => number = (measured) => measured,
): Posed {
  const at = (name: string) => rest.get(name)!
  const restPalm: Palm = {
    wrist: at(WRIST).position,
    index: at(INDEX_KNUCKLE).position,
    middle: at(MIDDLE_KNUCKLE).position,
    pinky: at(PINKY_KNUCKLE).position,
  }
  const livePalm: Palm = {
    wrist: landmarks[LANDMARK.WRIST],
    index: landmarks[LANDMARK.INDEX_MCP],
    middle: landmarks[LANDMARK.MIDDLE_MCP],
    pinky: landmarks[LITTLE_LANDMARK],
  }
  const measured = palmSize(livePalm) / palmSize(restPalm)
  const scale = adjustScale(measured)
  const palmTurn = palmFrame(livePalm).multiply(palmFrame(restPalm).invert())

  const joints: HandPose = new Map()
  joints.set(WRIST, {
    position: livePalm.wrist.clone(),
    quaternion: palmTurn.clone().multiply(at(WRIST).quaternion),
  })

  for (const chain of CHAINS) {
    const positions = chain.joints.map((name, i) => {
      const landmark = chain.landmarks[i]
      if (landmark !== null) return landmarks[landmark]
      // A finger's base lies inside the palm: keep the model's own shape there.
      return at(name)
        .position.clone()
        .sub(restPalm.wrist)
        .applyQuaternion(palmTurn)
        .multiplyScalar(measured)
        .add(livePalm.wrist)
    })

    // Each bone turns with its parent, then swings the shortest way onto the
    // tracked direction. Twist carries down the finger without ever flipping.
    const turn = palmTurn.clone()
    chain.joints.forEach((name, i) => {
      const next = chain.joints[i + 1]
      if (next) {
        const expected = at(next).position.clone().sub(at(name).position).normalize()
        expected.applyQuaternion(turn)
        const tracked = positions[i + 1].clone().sub(positions[i])
        if (tracked.lengthSq() > 0) {
          turn.premultiply(new Quaternion().setFromUnitVectors(expected, tracked.normalize()))
        }
      }
      joints.set(name, {
        position: positions[i].clone(),
        quaternion: turn.clone().multiply(at(name).quaternion),
      })
    })
  }
  return { joints, scale }
}
