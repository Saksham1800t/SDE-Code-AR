import { useEffect, type RefObject } from 'react'
import { CAMERA_CONSTRAINTS } from '../config/constants'
import type { CameraErrorKind, CameraState } from './cameraState'
import styles from './CameraView.module.css'

function classifyCameraError(error: unknown): CameraErrorKind {
  const name = error instanceof DOMException ? error.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'not-found'
    case 'NotReadableError':
    case 'AbortError':
      return 'in-use'
    default:
      return 'unknown'
  }
}

function stopTracks(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop())
}

interface CameraViewProps {
  /** Receives the video element, for consumers that read camera frames. */
  videoRef: RefObject<HTMLVideoElement | null>
  /** Must be referentially stable (e.g. a state setter): a new value restarts the camera. */
  onStateChange: (state: CameraState) => void
}

/**
 * Owns the rear-camera lifecycle. Tracks are released on unmount, when the page
 * is hidden, and when it is unloaded; the stream restarts when it is shown again.
 * To retry after an error, remount this component.
 */
export function CameraView({ videoRef, onStateChange }: CameraViewProps) {
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    let stream: MediaStream | null = null
    let running = false
    // Bumped by every release(), so a late getUserMedia result can tell it is stale.
    let generation = 0

    const release = () => {
      generation += 1
      running = false
      if (stream) {
        stream.getTracks().forEach((track) => track.removeEventListener('ended', handleEnded))
        stopTracks(stream)
        stream = null
      }
      video.srcObject = null
    }

    const fail = (error: CameraErrorKind) => {
      release()
      onStateChange({ status: 'error', error })
    }

    // Fires only when the browser or OS ends a track, never for our own stop().
    const handleEnded = () => fail('interrupted')

    const start = async () => {
      release()
      running = true
      const current = generation
      onStateChange({ status: 'starting' })
      try {
        const next = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS)
        if (current !== generation) {
          stopTracks(next)
          return
        }
        stream = next
        next.getTracks().forEach((track) => track.addEventListener('ended', handleEnded))
        video.srcObject = next
        await video.play()
        if (current === generation) onStateChange({ status: 'active' })
      } catch (error) {
        if (current !== generation) return
        console.error('Camera failed to start', error)
        fail(classifyCameraError(error))
      }
    }

    const pause = () => {
      release()
      onStateChange({ status: 'paused' })
    }

    const resume = () => {
      if (!running && document.visibilityState === 'visible') void start()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') pause()
      else resume()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', resume)

    if (document.visibilityState === 'visible') void start()
    else onStateChange({ status: 'paused' })

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', resume)
      release()
    }
  }, [videoRef, onStateChange])

  return <video ref={videoRef} className={styles.video} autoPlay muted playsInline />
}
