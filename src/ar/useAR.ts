import { useCallback, useEffect, useState, type RefObject } from 'react'
import { isCodeFor } from '../qr/codeFor'
import { watchCodes } from '../qr/watchCodes'
import { isWebXRSupported, type ARProvider } from './ARProvider'
import { OverlayProvider } from './OverlayProvider'
import { QrAnchorProvider } from './QrAnchorProvider'

export type ARStatus = 'overlay' | 'starting' | 'webxr'

/**
 * Chooses between WebXR and the screen view, falling back automatically.
 *
 * @param anchor the experience whose QR code the screen view holds the website above,
 * or null to float it freely.
 */
export function useAR(surfaceRef: RefObject<HTMLElement | null>, anchor: string | null) {
  const [overlay] = useState<ARProvider>(() =>
    anchor === null
      ? new OverlayProvider()
      : new QrAnchorProvider({
          surface: surfaceRef,
          matches: (text) => isCodeFor(anchor, text),
          watch: watchCodes,
        }),
  )
  const [webxr, setWebXR] = useState<ARProvider | null>(null)
  const [status, setStatus] = useState<ARStatus>('overlay')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!(await isWebXRSupported())) return
      // Three.js is only downloaded on devices that can run AR.
      const { WebXRProvider } = await import('./WebXRProvider')
      const provider = new WebXRProvider()
      if ((await provider.initialize()) && !cancelled) setWebXR(provider)
    }
    load().catch((error: unknown) => console.warn('AR is unavailable', error))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => webxr?.ended.subscribe(() => setStatus('overlay')), [webxr])

  /** Call straight from a tap. Does nothing where AR is unsupported. */
  const enter = useCallback(() => {
    const overlayRoot = document.getElementById('root')
    if (!webxr || !overlayRoot) return
    setFailed(false)
    setStatus('starting')
    const surfaceSize = () => {
      const surface = surfaceRef.current
      return surface ? { width: surface.offsetWidth, height: surface.offsetHeight } : null
    }
    const isLarge = () => surfaceRef.current?.dataset.view === 'desktop'
    webxr.start({ overlayRoot, surfaceSize, isLarge }).then(
      () => setStatus('webxr'),
      (error: unknown) => {
        console.warn('AR could not start, using the screen overlay', error)
        setFailed(true)
        setStatus('overlay')
      },
    )
  }, [webxr, surfaceRef])

  const exit = useCallback(() => {
    void webxr?.stop()
  }, [webxr])

  return {
    provider: status === 'webxr' && webxr ? webxr : overlay,
    status,
    supported: webxr !== null,
    /** The last attempt to enter AR failed. */
    failed,
    enter,
    exit,
  }
}

export type ARController = ReturnType<typeof useAR>
