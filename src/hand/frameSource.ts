import type { Size } from '../ar/CoordinateMapper'
import { HAND_INPUT_MAX_SIDE } from '../config/constants'

/** A camera image's size once scaled down for hand tracking. */
export function trackingSize({ width, height }: Size, maxSide = HAND_INPUT_MAX_SIDE): Size {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export interface CameraFrame extends Size {
  /** The receiver owns the image and must close it. */
  image: ImageBitmap
  /** When the picture was taken from the camera (`performance.now()` time). */
  capturedMs: number
}

/** Anything that can hand camera images to the tracker: a video element, or AR. */
export interface FrameSource {
  /** The next camera frame, or null if there is none yet. */
  capture(): Promise<CameraFrame | null>
}

/** Frames from the camera `<video>` element, no larger than `maxSide` pixels. */
export function videoFrameSource(video: HTMLVideoElement, maxSide?: number): FrameSource {
  let lastTime = -1
  return {
    async capture() {
      const ready =
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.currentTime !== lastTime
      if (!ready) return null
      lastTime = video.currentTime
      const { width, height } = trackingSize(
        { width: video.videoWidth, height: video.videoHeight },
        maxSide,
      )
      const capturedMs = performance.now()
      // Scaled here, so less data is copied to the worker and uploaded to the GPU.
      const image = await createImageBitmap(video, {
        resizeWidth: width,
        resizeHeight: height,
        resizeQuality: 'low',
      })
      return { image, width, height, capturedMs }
    },
  }
}
