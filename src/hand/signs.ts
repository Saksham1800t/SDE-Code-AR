/**
 * Recognises the extra hand signs from tracked landmarks. A finger is "out" when it is
 * straight and reaches away from the wrist, "folded" when it is bent back towards it.
 * Knows nothing about the screen.
 */
import type { Size } from '../ar/CoordinateMapper'
import {
  PINCH_DEPTH_WEIGHT,
  SIGN_FINGER_FOLDED_REACH,
  SIGN_FINGER_FOLDED_STRAIGHT,
  SIGN_FINGER_OUT_REACH,
  SIGN_FINGER_OUT_STRAIGHT,
  SIGN_FLAT_PINCH_APART,
  SIGN_HALF_HEART_BEND_DEG,
  SIGN_HEART_TIPS_APART,
  SIGN_PALMS_SPREAD,
  SIGN_THUMB_OUT,
  SIGN_THUMB_UPRIGHT,
  SIGN_TOGETHER_APART,
} from '../config/constants'
import type { ExtraGesture } from '../shared/gestures'
import { LANDMARK, type Hand, type Landmark } from './landmarks'

/** Distances and directions of one hand, in camera pixels (y down). */
interface Shape {
  at: Landmark[]
  /** The wrist to the middle knuckle: the measure of the hand's size. */
  palm: number
  distance: (from: number, to: number) => number
  /** Index, middle, ring and little finger. */
  out: boolean[]
  folded: boolean[]
  thumbOut: boolean
}

const BASES = [5, 9, 13, 17]

function distanceBetween(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * PINCH_DEPTH_WEIGHT)
}

function shapeOf(hand: Hand, frame: Size): Shape {
  // MediaPipe expresses depth on the same scale as x.
  const at = hand.map(({ x, y, z }) => ({
    x: x * frame.width,
    y: y * frame.height,
    z: z * frame.width,
  }))
  const distance = (from: number, to: number) => distanceBetween(at[from], at[to])
  const fingers = BASES.map((base) => {
    const bones = distance(base, base + 1) + distance(base + 1, base + 2) + distance(base + 2, base + 3)
    return {
      straight: distance(base, base + 3) / (bones || 1),
      reach: distance(LANDMARK.WRIST, base + 3) / (distance(LANDMARK.WRIST, base + 1) || 1),
    }
  })
  const palm = distance(LANDMARK.WRIST, LANDMARK.MIDDLE_MCP) || 1
  return {
    at,
    palm,
    distance,
    out: fingers.map(
      ({ straight, reach }) => reach > SIGN_FINGER_OUT_REACH && straight > SIGN_FINGER_OUT_STRAIGHT,
    ),
    folded: fingers.map(
      ({ straight, reach }) =>
        reach < SIGN_FINGER_FOLDED_REACH && straight < SIGN_FINGER_FOLDED_STRAIGHT,
    ),
    thumbOut: distance(LANDMARK.THUMB_TIP, LANDMARK.INDEX_MCP) > palm * SIGN_THUMB_OUT,
  }
}

/** How far the line between two points leans from straight up: 1 up, -1 down. */
const upward = (from: Landmark, to: Landmark) =>
  (from.y - to.y) / (Math.hypot(to.x - from.x, to.y - from.y) || 1)

const THUMB_BASE = 2

function isThumbsUp({ at, folded, thumbOut }: Shape): boolean {
  const tip = at[LANDMARK.THUMB_TIP]
  return (
    folded.every(Boolean) &&
    thumbOut &&
    upward(at[THUMB_BASE], tip) > SIGN_THUMB_UPRIGHT &&
    at.every((point) => point.y >= tip.y)
  )
}

/** All five fingers spread, pointing up. */
function isOpenPalm({ at, palm, out, thumbOut, distance }: Shape): boolean {
  const spread = (distance(8, 12) + distance(12, 16) + distance(16, 20)) / 3 / palm
  return (
    out.every(Boolean) &&
    thumbOut &&
    spread > SIGN_PALMS_SPREAD &&
    at[LANDMARK.WRIST].y - at[LANDMARK.MIDDLE_TIP].y > palm
  )
}

/** All four fingers and the thumb closed in. */
function isFist({ folded, thumbOut }: Shape): boolean {
  return folded.every(Boolean) && !thumbOut
}

/**
 * Index, middle, ring and little finger all straight: the hand a swipe is made with.
 * Not while pinching, which is how a window is dragged.
 */
export function isFlatHand(hand: Hand, frame: Size): boolean {
  const { out, distance, palm } = shapeOf(hand, frame)
  return (
    out.every(Boolean) &&
    distance(LANDMARK.THUMB_TIP, LANDMARK.INDEX_TIP) > palm * SIGN_FLAT_PINCH_APART
  )
}

function isLoveYou({ out, folded, thumbOut }: Shape): boolean {
  return thumbOut && out[0] && folded[1] && folded[2] && out[3]
}

function isShaka({ out, folded, thumbOut }: Shape): boolean {
  return thumbOut && folded[0] && folded[1] && folded[2] && out[3]
}

/** The index finger and thumb curved into one side of a heart, the others folded. */
function isHalfHeart({ at, palm, folded, thumbOut }: Shape): boolean {
  const knuckle = at[LANDMARK.INDEX_MCP]
  const index = at[LANDMARK.INDEX_TIP]
  const thumb = at[LANDMARK.THUMB_TIP]
  // How far the fingertip's segment has turned from the first one.
  const first = Math.atan2(at[6].y - at[5].y, at[6].x - at[5].x)
  const last = Math.atan2(at[8].y - at[7].y, at[8].x - at[7].x)
  const turn = Math.abs(Math.atan2(Math.sin(last - first), Math.cos(last - first)))
  return (
    thumbOut &&
    !folded[0] &&
    folded[1] &&
    folded[2] &&
    folded[3] &&
    turn > (SIGN_HALF_HEART_BEND_DEG * Math.PI) / 180 &&
    // The thumb's tip well below the index's, the two in line, both to one side.
    thumb.y - index.y > palm * 0.6 &&
    Math.abs(thumb.x - index.x) < palm * 0.6 &&
    Math.sign(index.x - knuckle.x) === Math.sign(thumb.x - knuckle.x)
  )
}

type Pair = [Shape, Shape]

const between = ([a, b]: Pair, landmark: number) =>
  distanceBetween(a.at[landmark], b.at[landmark]) / ((a.palm + b.palm) / 2)

/** Index tips meeting above thumb tips that meet, the wrists apart. */
function isHandHeart(pair: Pair): boolean {
  const [a, b] = pair
  const height = (landmark: number) => (a.at[landmark].y + b.at[landmark].y) / 2
  return (
    between(pair, LANDMARK.INDEX_TIP) < SIGN_HEART_TIPS_APART &&
    between(pair, LANDMARK.THUMB_TIP) < SIGN_HEART_TIPS_APART &&
    height(LANDMARK.THUMB_TIP) - height(LANDMARK.INDEX_TIP) > ((a.palm + b.palm) / 2) * 0.5 &&
    between(pair, LANDMARK.WRIST) > 1
  )
}

/** Both hands upright, pressed together. */
function isPalmsTogether(pair: Pair): boolean {
  return (
    pair.every(
      ({ at, out, palm }) =>
        out[0] && out[1] && out[2] && at[LANDMARK.WRIST].y - at[LANDMARK.MIDDLE_TIP].y > palm,
    ) &&
    between(pair, LANDMARK.WRIST) < SIGN_TOGETHER_APART + 0.4 &&
    between(pair, LANDMARK.MIDDLE_TIP) < SIGN_TOGETHER_APART
  )
}

/** The signs held still to act. Pinch and pull, and the swipe, act as they are made. */
export type HeldSign = Exclude<ExtraGesture, 'pinch-pull' | 'swipe-back'>

const ONE_HAND: [HeldSign, (hand: Shape) => boolean][] = [
  ['thumbs-up', isThumbsUp],
  ['open-palm', isOpenPalm],
  ['love-you', isLoveYou],
  ['shaka', isShaka],
  ['half-heart', isHalfHeart],
  ['fist', isFist],
]

const TWO_HANDS: [HeldSign, (pair: Pair) => boolean][] = [
  // Palms together before the others: touching hands could pass for them.
  ['palms-together', isPalmsTogether],
  ['hand-heart', isHandHeart],
  ['double-thumbs-up', (pair) => pair.every(isThumbsUp)],
  ['two-palms', (pair) => pair.every(isOpenPalm)],
]

export interface SignSeen {
  sign: HeldSign
  /** The hands that make it. */
  hands: Hand[]
}

/**
 * The first enabled sign these hands make: one for two hands before one for either.
 * @param hands the hands in view, the one that points first.
 */
export function readSign(
  hands: Hand[],
  frame: Size,
  enabled: ReadonlySet<ExtraGesture>,
): SignSeen | null {
  const shapes = hands.map((hand) => shapeOf(hand, frame))
  if (shapes.length === 2) {
    const pair: Pair = [shapes[0], shapes[1]]
    const both = TWO_HANDS.find(([sign, is]) => enabled.has(sign) && is(pair))
    if (both) return { sign: both[0], hands }
  }
  for (const [at, shape] of shapes.entries()) {
    const one = ONE_HAND.find(([sign, is]) => enabled.has(sign) && is(shape))
    if (one) return { sign: one[0], hands: [hands[at]] }
  }
  return null
}
