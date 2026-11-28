import { ANIMATION_FALLBACK_MS } from '../config/constants'

/**
 * Like requestAnimationFrame, but still runs if the browser pauses animation
 * frames (as it may during an AR session). Returns a cancel function.
 */
export function nextFrame(callback: (nowMs: number) => void): () => void {
  let frame = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
  }
  const run = () => {
    cancel()
    callback(performance.now())
  }
  frame = requestAnimationFrame(run)
  timer = setTimeout(run, ANIMATION_FALLBACK_MS)
  return cancel
}
