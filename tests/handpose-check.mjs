// Checks the real hand pose math against the downloaded hand models.
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'
import { Matrix4, Quaternion, Vector3 } from 'three'

const load = async (path) => (await runnerImport(path)).module
const { poseHand, JOINT_NAMES } = await load('/src/hand/model/handPose.ts')
const { SideFilter } = await load('/src/hand/SideFilter.ts')

let passed = 0
let failed = 0
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ` ${detail}`}`)
}

function readModel(side) {
  const data = readFileSync(new URL(`../public/models/hands/${side}.glb`, import.meta.url))
  const jsonLength = data.readUInt32LE(12)
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString())
  const bin = data.subarray(20 + jsonLength + 8)
  const rest = new Map()
  for (const node of json.nodes) {
    if (!JOINT_NAMES.includes(node.name)) continue
    rest.set(node.name, {
      position: new Vector3(...(node.translation ?? [0, 0, 0])),
      quaternion: new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
    })
  }
  // How far the skin's bind pose is from the pose the nodes are in.
  const skin = json.skins[0]
  const accessor = json.accessors[skin.inverseBindMatrices]
  const view = json.bufferViews[accessor.bufferView]
  const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  let bindError = 0
  skin.joints.forEach((nodeIndex, i) => {
    const m = new Matrix4().fromArray(
      Array.from({ length: 16 }, (_, k) => bin.readFloatLE(offset + (i * 16 + k) * 4)),
    )
    const bindPosition = new Vector3().setFromMatrixPosition(m.invert())
    bindError = Math.max(bindError, bindPosition.distanceTo(rest.get(json.nodes[nodeIndex].name).position))
  })
  return { rest, bindError, parents: json.nodes.filter((n) => n.children?.length) }
}

// Landmark index -> model joint.
const joints = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']
for (const f of ['index', 'middle', 'ring', 'pinky']) {
  for (const part of ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']) joints.push(`${f}-finger-${part}`)
}
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))))

for (const side of ['left', 'right']) {
  const { rest, bindError, parents } = readModel(side)
  check(`${side}: model has all 25 joints`, rest.size === 25, rest.size)
  check(`${side}: node pose equals the skin's bind pose`, bindError < 1e-4, bindError)
  check(`${side}: joints share one untransformed parent`, parents.length === 1 && !parents[0].translation && !parents[0].rotation && !parents[0].scale)

  // The model's own hand, moved, turned and enlarged, must come back exactly.
  for (const [name, turn, size] of [
    ['unchanged', new Quaternion(), 1],
    ['turned and enlarged', new Quaternion().setFromAxisAngle(new Vector3(1, 2, 3).normalize(), 2.2), 1200],
    ['upside down', new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI), 900],
    ['back to front', new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI), 700],
  ]) {
    const move = new Vector3(180, 420, -30)
    const place = (p) => p.clone().applyQuaternion(turn).multiplyScalar(size).add(move)
    const landmarks = joints.map((joint) => place(rest.get(joint).position))
    const { joints: posed, scale } = poseHand(rest, landmarks)
    let positionError = 0
    let rotationError = 0
    for (const joint of JOINT_NAMES) {
      positionError = Math.max(positionError, posed.get(joint).position.distanceTo(place(rest.get(joint).position)) / size)
      rotationError = Math.max(rotationError, angle(posed.get(joint).quaternion, turn.clone().multiply(rest.get(joint).quaternion)))
    }
    check(`${side}, ${name}: every joint lands exactly`, positionError < 1e-6 && rotationError < 1e-3 && Math.abs(scale / size - 1) < 1e-6, `${positionError} ${rotationError} ${scale}`)
  }

  // Curl each finger in stages, well past a right angle: bones must follow, without jumps.
  const lateral = rest.get('index-finger-phalanx-proximal').position.clone().sub(rest.get('pinky-finger-phalanx-proximal').position).normalize()
  let worstAim = 0
  let worstStep = 0
  let previous = null
  for (let degrees = 0; degrees <= 200; degrees += 5) {
    const landmarks = joints.map((joint) => rest.get(joint).position.clone().multiplyScalar(1000))
    for (const base of [5, 9, 13, 17]) {
      for (let joint = 1; joint <= 3; joint += 1) {
        const pivot = landmarks[base + joint - 1].clone()
        const bend = new Quaternion().setFromAxisAngle(lateral, (degrees / 3) * (Math.PI / 180))
        for (let k = base + joint; k <= base + 3; k += 1) landmarks[k].sub(pivot).applyQuaternion(bend).add(pivot)
      }
    }
    const { joints: posed } = poseHand(rest, landmarks)
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const parts = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((p) => `${f}-finger-${p}`)
      for (let i = 0; i < 3; i += 1) {
        const restAim = rest.get(parts[i + 1]).position.clone().sub(rest.get(parts[i]).position).normalize()
        const turned = restAim.applyQuaternion(posed.get(parts[i]).quaternion.clone().multiply(rest.get(parts[i]).quaternion.clone().invert()))
        const tracked = posed.get(parts[i + 1]).position.clone().sub(posed.get(parts[i]).position).normalize()
        worstAim = Math.max(worstAim, turned.angleTo(tracked))
      }
    }
    if (previous) for (const joint of JOINT_NAMES) worstStep = Math.max(worstStep, angle(posed.get(joint).quaternion, previous.get(joint).quaternion))
    previous = posed
  }
  check(`${side}: bones point along the curled fingers`, worstAim < 1e-3, worstAim)
  check(`${side}: curling never makes a bone jump or flip`, worstStep < 0.15, worstStep)

  const flat = Array.from({ length: 21 }, () => new Vector3(100, 100, 0))
  const degenerate = poseHand(rest, flat)
  check(`${side}: coinciding points never produce invalid numbers`, [...degenerate.joints.values()].every((p) => [...p.position.toArray(), ...p.quaternion.toArray()].every(Number.isFinite)))
}

{
  const filter = new SideFilter(4)
  const seen = ['right', 'left', 'left', 'left', 'right', 'left', 'left', 'left', 'left'].map((s) => filter.apply(s))
  check('side: brief disagreement is ignored', seen.slice(0, 8).every((s) => s === 'right'), seen.join())
  check('side: a lasting change is accepted', seen[8] === 'left', seen[8])
  filter.apply(null)
  check('side: a new hand is judged afresh', filter.apply('right') === 'right')
}

console.log(`${passed}/${passed + failed} passed`)
process.exit(failed ? 1 : 0)
