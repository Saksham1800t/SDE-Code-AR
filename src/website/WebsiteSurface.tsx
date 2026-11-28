import { useEffect, type ReactNode, type RefObject } from 'react'
import type { SurfaceLayout } from '../ar/ARProvider'
import type { Channel } from '../utils/channel'
import type { ViewMode } from './viewMode'
import styles from './WebsiteSurface.module.css'

interface WebsiteSurfaceProps {
  /** The window element: pointer interaction is limited to what is inside it. */
  ref: RefObject<HTMLDivElement | null>
  /** Where to draw the window, updated every frame during AR. */
  layouts: Channel<SurfaceLayout>
  view: ViewMode
  /** Offers the desktop/mobile switch when given. */
  onToggleView?: () => void
  /** True during AR, where the window is an object in the room. */
  inWorld: boolean
  hidden?: boolean
  children: ReactNode
}

/**
 * A window that presents a website over the camera feed or placed in the real world,
 * with a bar to move it (and change its depth) and a corner to resize it.
 */
export function WebsiteSurface({
  ref,
  layouts,
  view,
  onToggleView,
  inWorld,
  hidden = false,
  children,
}: WebsiteSurfaceProps) {
  useEffect(
    () =>
      // Applied straight to the element: this runs every frame, so no re-renders.
      layouts.subscribe(({ visible, transform, screen }) => {
        const element = ref.current
        if (!element) return
        element.style.visibility = visible ? '' : 'hidden'
        element.style.transform = transform ?? ''
        element.dataset.anchored = String(transform !== null)
        element.style.setProperty('--window-x', `${screen?.x ?? 0}px`)
        element.style.setProperty('--window-y', `${screen?.y ?? 0}px`)
        element.style.setProperty('--window-scale', String(screen?.scale ?? 1))
      }),
    [ref, layouts],
  )

  return (
    <div className={styles.frame} data-hidden={hidden}>
      <div ref={ref} className={styles.window} data-view={view} data-world={inWorld}>
        <div className={styles.content}>{children}</div>
        {onToggleView && (
          <button type="button" className={styles.viewToggle} onClick={onToggleView}>
            {view === 'desktop' ? 'Desktop view' : 'Mobile view'}
          </button>
        )}
        <div
          className={styles.bar}
          data-drag="move"
          data-ar-clickable
          role="button"
          aria-label="Move window. Push away or pull closer to change its depth."
        />
        <div
          className={styles.corner}
          data-drag="resize"
          data-ar-clickable
          role="button"
          aria-label="Resize window"
        />
      </div>
    </div>
  )
}
