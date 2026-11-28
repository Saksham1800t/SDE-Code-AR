import { useEffect, useRef } from 'react'
import {
  SKELETON_BONE_COLOR,
  SKELETON_INDEX_TIP_COLOR,
  SKELETON_JOINT_COLOR,
  SKELETON_JOINT_RADIUS_PX,
  SKELETON_LINE_WIDTH_PX,
  SKELETON_THUMB_TIP_COLOR,
  SKELETON_TIP_RADIUS_PX,
} from '../config/constants'
import { HAND_BONES, LANDMARK, type HandFrame } from '../hand/landmarks'
import type { Channel } from '../utils/channel'
import styles from './HandLandmarksOverlay.module.css'

function drawHand(canvas: HTMLCanvasElement, { hand, frameSize }: HandFrame) {
  // The canvas has the camera frame's pixel size and the same `object-fit: cover`
  // as the camera picture, so both are cropped identically.
  if (frameSize && (canvas.width !== frameSize.width || canvas.height !== frameSize.height)) {
    canvas.width = frameSize.width
    canvas.height = frameSize.height
  }

  const context = canvas.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, canvas.width, canvas.height)
  if (!hand) return

  // Canvas pixels per on-screen CSS pixel, so strokes look the same at any resolution.
  const unit = 1 / Math.max(canvas.clientWidth / canvas.width, canvas.clientHeight / canvas.height)
  const x = (index: number) => hand[index].x * canvas.width
  const y = (index: number) => hand[index].y * canvas.height

  context.beginPath()
  for (const [from, to] of HAND_BONES) {
    context.moveTo(x(from), y(from))
    context.lineTo(x(to), y(to))
  }
  context.strokeStyle = SKELETON_BONE_COLOR
  context.lineWidth = SKELETON_LINE_WIDTH_PX * unit
  context.lineCap = 'round'
  context.stroke()

  hand.forEach((_, index) => {
    let color = SKELETON_JOINT_COLOR
    let radius = SKELETON_JOINT_RADIUS_PX
    if (index === LANDMARK.INDEX_TIP) {
      color = SKELETON_INDEX_TIP_COLOR
      radius = SKELETON_TIP_RADIUS_PX
    } else if (index === LANDMARK.THUMB_TIP) {
      color = SKELETON_THUMB_TIP_COLOR
      radius = SKELETON_TIP_RADIUS_PX
    }
    context.beginPath()
    context.arc(x(index), y(index), radius * unit, 0, Math.PI * 2)
    context.fillStyle = color
    context.fill()
  })
}

/** Debug skeleton drawn over the camera picture. Redraws without re-rendering React. */
export function HandLandmarksOverlay({ frames }: { frames: Channel<HandFrame> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(
    () =>
      frames.subscribe((frame) => {
        if (canvasRef.current) drawHand(canvasRef.current, frame)
      }),
    [frames],
  )

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
}
