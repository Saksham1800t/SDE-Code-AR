import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import type { ARController } from '../ar/useAR'
import { usePlacement } from '../ar/usePlacement'
import type { CameraState } from '../components/cameraState'
import { CameraView } from '../components/CameraView'
import { DebugHUD } from '../components/DebugHUD'
import { EffectsLayer } from '../components/EffectsLayer'
import { HandCursor } from '../components/HandCursor'
import { HandLandmarksOverlay } from '../components/HandLandmarksOverlay'
import { HandOcclusion } from '../components/HandOcclusion'
import { arLook, type ClientLook } from '../components/pageLook'
import { PermissionScreen } from '../components/PermissionScreen'
import screenStyles from '../components/Screen.module.css'
import { VirtualHand } from '../components/VirtualHand'
import { Watermark } from '../components/Watermark'
import { QUERY_FLAG_DEBUG } from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import type { SignEvent } from '../effects/events'
import { videoFrameSource, type FrameSource } from '../hand/frameSource'
import type { HandFrame } from '../hand/landmarks'
import { useHandTracking } from '../hand/useHandTracking'
import { useSecondHand } from '../hand/useSecondHand'
import { useClickController } from '../interaction/useClickController'
import { useHandSigns } from '../interaction/useHandSigns'
import { useScrollController } from '../interaction/useScrollController'
import { useSiteBridge } from '../interaction/useSiteBridge'
import { useVirtualPointer, type PointerState } from '../interaction/useVirtualPointer'
import { useWindowDrag } from '../interaction/useWindowDrag'
import { needsTwoHands, type ExtraGesture } from '../shared/gestures'
import { Channel } from '../utils/channel'
import { hasQueryFlag } from '../utils/queryFlags'
import type { ViewMode } from '../website/viewMode'
import { WebsiteSurface } from '../website/WebsiteSurface'
import styles from './Experience.module.css'

interface ExperienceProps {
  ar: ARController
  surfaceRef: RefObject<HTMLDivElement | null>
  /** The website this experience presents. */
  children: ReactNode
  /** Whose experience it is: its badge, and how its AR view is set up. */
  experience: ClientLook & Pick<ExperienceDefinition, 'watermark' | 'ours'>
  /** True for a website that is used by touch, so touch scrolling must work. */
  touchSite: boolean
  view: ViewMode
  /** Switches between desktop and mobile view, where the website supports it. */
  onToggleView?: () => void
  onExit: () => void
}

const NO_SIGNS: readonly ExtraGesture[] = []

/** Runtime orchestrator: wires the independent AR subsystems together. */
export function Experience({
  ar,
  surfaceRef,
  children,
  experience,
  touchSite,
  view,
  onToggleView,
  onExit,
}: ExperienceProps) {
  const [camera, setCamera] = useState<CameraState>({ status: 'starting' })
  const [attempt, setAttempt] = useState(0)
  const [videoSource, setVideoSource] = useState<FrameSource | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [handFrames] = useState(() => new Channel<HandFrame>())
  const [pointerStates] = useState(() => new Channel<PointerState>())
  const [debug] = useState(() => hasQueryFlag(QUERY_FLAG_DEBUG))

  const { provider, status } = ar
  const inAR = status === 'webxr'
  const onScreen = status === 'overlay'
  const cameraActive = onScreen && camera.status === 'active'
  const live = inAR || cameraActive
  const renderFrames = inAR ? provider.renderedFrames : null
  const look = arLook(experience)
  const [handDisplay, setHandDisplay] = useState(look.hand)
  const showCutout = useCallback(() => setHandDisplay('cutout'), [])

  useEffect(() => {
    if (cameraActive && videoRef.current) setVideoSource(videoFrameSource(videoRef.current))
    return () => setVideoSource(null)
  }, [cameraActive])

  // The extra hand signs, where the administrator turned any on.
  const signs = experience.design?.extraGestures ?? NO_SIGNS
  const twoHands = needsTwoHands(signs)
  const secondHand = useSecondHand(handFrames)
  const [signEvents] = useState(() => new Channel<SignEvent>())

  // In AR the camera belongs to the AR session; on screen it is the video element.
  const handTracking = useHandTracking(
    inAR ? provider.camera : videoSource,
    handFrames,
    twoHands ? 2 : 1,
  )
  useVirtualPointer(stageRef, handFrames, pointerStates, signs.includes('pinch-pull'))
  useClickController(surfaceRef, pointerStates)
  useScrollController(surfaceRef, pointerStates)
  const goBack = useSiteBridge(surfaceRef, pointerStates)
  useWindowDrag(surfaceRef, pointerStates, provider)
  const signActions = useMemo(
    () => ({ putBack: () => provider.putBack(), back: goBack }),
    [provider, goBack],
  )
  useHandSigns({
    viewportRef: stageRef,
    surfaceRef,
    handFrames,
    target: provider,
    signs,
    events: signEvents,
    actions: signActions,
  })
  const windowBox = useCallback(() => surfaceRef.current?.getBoundingClientRect() ?? null, [surfaceRef])
  const placement = usePlacement(provider, pointerStates)
  const byCode = provider.mode === 'QR'

  // A provider that places the window by the camera's picture is given it.
  useEffect(() => {
    if (cameraActive && videoRef.current) return provider.watch?.(videoRef.current)
  }, [cameraActive, provider])

  // On screen, a new session or view starts with the window in its default place.
  // Runs after the surface has subscribed to the provider's layouts.
  useEffect(() => {
    provider.setStartSize(look.windowSize)
    if (onScreen) provider.resetPlacement()
  }, [onScreen, provider, view, look.windowSize])

  const retry = () => {
    setCamera({ status: 'starting' })
    setAttempt((value) => value + 1)
  }

  const enterAR = () => {
    setCamera({ status: 'starting' }) // the video is released while AR runs
    ar.enter()
  }

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      style={look.stage}
      data-ar={inAR}
      data-touch={touchSite}
    >
      {onScreen && <CameraView key={attempt} videoRef={videoRef} onStateChange={setCamera} />}
      {inAR && placement !== 'placed' && (
        <button type="button" className={styles.placeArea} onClick={() => provider.placeSurface()}>
          <span className={styles.instruction}>
            {placement === 'ready'
              ? 'Tap or pinch to place the website'
              : 'Move your phone slowly over a table or floor'}
          </span>
        </button>
      )}
      {/* Stays mounted behind other screens, so the page keeps its state. */}
      <HandOcclusion
        enabled={handDisplay === 'cutout'}
        viewportRef={stageRef}
        frames={handFrames}
        renderFrames={renderFrames}
      >
        <WebsiteSurface
          ref={surfaceRef}
          layouts={provider.layouts}
          view={view}
          onToggleView={onToggleView}
          inWorld={inAR}
          hidden={status === 'starting'}
        >
          {children}
        </WebsiteSurface>
      </HandOcclusion>
      {handDisplay === 'model' && (
        <VirtualHand
          viewportRef={stageRef}
          frames={handFrames}
          renderFrames={renderFrames}
          onUnavailable={showCutout}
        />
      )}
      {handDisplay === 'model' && twoHands && (
        <VirtualHand
          viewportRef={stageRef}
          frames={secondHand}
          renderFrames={renderFrames}
          onUnavailable={showCutout}
        />
      )}
      {debug && <HandLandmarksOverlay frames={handFrames} />}
      {live && signs.length > 0 && (
        <EffectsLayer
          events={signEvents}
          colours={experience.design?.effectColours}
          getWindow={windowBox}
        />
      )}

      {live && (
        <>
          <Watermark experience={experience} />
          <button type="button" className={styles.exit} onClick={onExit}>
            Exit
          </button>
          <div className={styles.dock}>
            {handTracking.status !== 'ready' && (
              <div className={styles.notice} role="status">
                {handTracking.status === 'loading' ? (
                  'Loading hand tracking…'
                ) : (
                  <>
                    Hand tracking is unavailable
                    <button type="button" className={styles.action} onClick={handTracking.retry}>
                      Retry
                    </button>
                  </>
                )}
              </div>
            )}
            {byCode && cameraActive && placement !== 'placed' && (
              <div className={styles.notice} role="status">
                {placement === 'unavailable'
                  ? 'This phone cannot read the QR code'
                  : 'Point your camera at the QR code, low in the picture'}
              </div>
            )}
            {onScreen && ar.failed && (
              <div className={styles.notice} role="status">
                AR could not start. Showing the website on screen.
              </div>
            )}
            {onScreen && ar.supported && (
              <button type="button" className={styles.action} onClick={enterAR}>
                Place on a surface (AR)
              </button>
            )}
            {placement === 'placed' && (
              <button
                type="button"
                className={styles.action}
                onClick={() => provider.resetPlacement()}
              >
                {inAR ? 'Place again' : 'Reset window'}
              </button>
            )}
            {view === 'desktop' && (
              <p className={styles.rotateHint}>Turn your phone sideways for a wider view</p>
            )}
          </div>
        </>
      )}

      {status === 'starting' && (
        <main className={screenStyles.screen}>
          <div className={screenStyles.spinner} aria-hidden="true" />
          <h1 className={screenStyles.title}>Starting AR</h1>
          <p className={screenStyles.text}>
            If Chrome asks for permission, tap <strong>Allow</strong>.
          </p>
        </main>
      )}
      {onScreen && camera.status !== 'active' && (
        <PermissionScreen state={camera} onRetry={retry} onBack={onExit} />
      )}

      <HandCursor pointerStates={pointerStates} colours={look.pointer} />
      {/* For us, not visitors: `?debug=1`. */}
      {debug && (
        <DebugHUD
          cameraStatus={inAR ? 'active' : camera.status}
          arProvider={provider}
          handFrames={handFrames}
          pointerStates={pointerStates}
        />
      )}
    </div>
  )
}
