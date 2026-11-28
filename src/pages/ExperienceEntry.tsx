import { useEffect, useRef, useState } from 'react'
import { useAR } from '../ar/useAR'
import { QrModal } from '../components/QrModal'
import { UnsupportedBrowser } from '../components/UnsupportedBrowser'
import {
  QUERY_FLAG_BYPASS_DEVICE_CHECK,
  QUERY_FLAG_QR,
  QUERY_PARAM_SITE,
} from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import { findSupportIssue, readBrowserEnvironment } from '../utils/deviceSupport'
import { rememberSite } from '../utils/lastSite'
import { hasQueryFlag, queryParam, setQueryParam } from '../utils/queryFlags'
import { experiencePath } from '../utils/routes'
import { parseSiteAddress } from '../utils/siteAddress'
import { ExternalSite } from '../website/ExternalSite'
import { SITES } from '../website/siteRegistry'
import type { ViewMode } from '../website/viewMode'
import { Experience } from './Experience'
import { Landing } from './Landing'

/** The website named by `?site=`, if it is one that may be shown. */
function readSharedSite(): string | null {
  const value = queryParam(QUERY_PARAM_SITE)
  return value === null ? null : (parseSiteAddress(value, window.location.origin).url ?? null)
}

interface QrTarget {
  /** Website the code should open, or null for the demo shop. */
  site: string | null
}

/** `/e/:id`: the device gate, the landing screen and the running experience. */
export function ExperienceEntry({ experience }: { experience: ExperienceDefinition }) {
  const [supportIssue] = useState(() =>
    findSupportIssue(readBrowserEnvironment(), hasQueryFlag(QUERY_FLAG_BYPASS_DEVICE_CHECK)),
  )
  const [sharedSite, setSharedSite] = useState(readSharedSite)
  /** While running: the website shown, null being the demo shop. */
  const [running, setRunning] = useState<{ site: string | null } | null>(null)
  const [qr, setQr] = useState<QrTarget | null>(() =>
    hasQueryFlag(QUERY_FLAG_QR) ? { site: sharedSite } : null,
  )
  /** Layout of another website. The demo shop is designed for a phone-sized window. */
  const [siteView, setSiteView] = useState<ViewMode>('desktop')
  // Held here so the Start button itself can open AR, which needs a tap.
  const surfaceRef = useRef<HTMLDivElement>(null)
  const ar = useAR(surfaceRef)

  const title = sharedSite ? new URL(sharedSite).host : experience.title

  useEffect(() => {
    document.title = experience.title
  }, [experience])

  const start = (site: string | null) => {
    ar.enter() // AR where supported; otherwise the screen overlay is used
    if (site) rememberSite(site)
    // The address bar names what is shown, so reloading or sharing it keeps it.
    setQueryParam(QUERY_PARAM_SITE, site)
    setSharedSite(site)
    setRunning({ site })
  }

  const exit = () => {
    ar.exit()
    setRunning(null)
  }

  if (running) {
    const DemoSite = SITES[experience.sitePath]
    const external = running.site !== null
    const toggleView = () => setSiteView((view) => (view === 'desktop' ? 'mobile' : 'desktop'))
    return (
      <Experience
        ar={ar}
        surfaceRef={surfaceRef}
        touchSite={external}
        view={external ? siteView : 'mobile'}
        onToggleView={external ? toggleView : undefined}
        onExit={exit}
      >
        {running.site ? <ExternalSite url={running.site} view={siteView} /> : <DemoSite />}
      </Experience>
    )
  }

  const qrSite = qr?.site ?? null
  const qrPath = experiencePath(experience.id)

  return (
    <>
      {supportIssue ? (
        <UnsupportedBrowser
          issue={supportIssue}
          onShowQr={() => setQr({ site: sharedSite })}
        />
      ) : (
        <Landing
          title={title}
          sharedSite={sharedSite}
          onStart={() => start(null)}
          onOpenSite={start}
          onShowQr={(site) => setQr({ site })}
        />
      )}
      {qr && (
        <QrModal
          title={qrSite ? new URL(qrSite).host : experience.title}
          path={
            qrSite
              ? `${qrPath}?${new URLSearchParams({ [QUERY_PARAM_SITE]: qrSite })}`
              : qrPath
          }
          onClose={() => setQr(null)}
        />
      )}
    </>
  )
}
