import type { Hand, Landmark } from '../hand/landmarks'

export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

/** How many viewport pixels one video pixel covers under `object-fit: cover`. */
function coverScale(video: Size, viewport: Size): number {
  // "Cover" scales by the larger ratio, then crops the overflow equally on both sides.
  return Math.max(viewport.width / video.width, viewport.height / video.height)
}

/**
 * Maps hand landmarks into viewport pixels, depth included. MediaPipe measures depth
 * on the same scale as x, negative toward the camera.
 */
export function mapHandToViewport(hand: Hand, video: Size, viewport: Size): Landmark[] {
  const depthScale = video.width * coverScale(video, viewport)
  return hand.map((point) => ({
    ...mapVideoToViewport(point, video, viewport),
    z: point.z * depthScale,
  }))
}

/**
 * Maps a point normalized to the camera frame (0–1) into viewport pixels, for a
 * video shown centered with `object-fit: cover`. The result can fall outside the
 * viewport when the point is in a cropped part of the frame.
 */
export function mapVideoToViewport(point: Point, video: Size, viewport: Size): Point {
  const scale = coverScale(video, viewport)
  const shownWidth = video.width * scale
  const shownHeight = video.height * scale
  return {
    x: point.x * shownWidth + (viewport.width - shownWidth) / 2,
    y: point.y * shownHeight + (viewport.height - shownHeight) / 2,
  }
}
