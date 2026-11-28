import { useEffect, useRef, useState } from 'react'
import { useAR } from '../ar/useAR'
import { UnsupportedBrowser } from '../components/UnsupportedBrowser'
import {
  HOME_EXPERIENCE_ID,
  QUERY_FLAG_BYPASS_DEVICE_CHECK,
  QUERY_PARAM_SITE,
} from '../config/constants'
import type { ExperienceDefinition } from '../config/experiences'
import { findSupportIssue, readBrowserEnvironment } from '../utils/deviceSupport'
import { hasQueryFlag, queryParam } from '../utils/queryFlags'
import { parseSiteAddress } from '../utils/siteAddress'
import { ExternalSite } from '../website/ExternalSite'
import { SITES } from '../website/siteRegistry'
import type { ViewMode } from '../website/viewMode'
import { Experience } from './Experience'
import { Landing } from './Landing'

/**
 * Another website to show instead, for testing: `?site=…` while developing. A built
 * app ignores it, so nobody can present their own website under this app's name.
 */
function readTestSite(): string | null {
  if (!import.meta.env.DEV) return null
  const value = queryParam(QUERY_PARAM_SITE)
  return value === null ? null : (parseSiteAddress(value, window.location.origin).url ?? null)
}

/** `/` and `/e/:id`: the device gate, the start screen and the running experience. */
export function ExperienceEntry({ experience }: { experience: ExperienceDefinition }) {
  const [supportIssue] = useState(() =>
    findSupportIssue(readBrowserEnvironment(), hasQueryFlag(QUERY_FLAG_BYPASS_DEVICE_CHECK)),
  )
  /** The website shown in a frame, or null for one that is part of this app. */
  const [siteUrl] = useState(() => readTestSite() ?? experience.siteUrl ?? null)
  const [running, setRunning] = useState(false)
  /** Layout of a framed website. The demo shop is designed for a phone-sized window. */
  const [siteView, setSiteView] = useState<ViewMode>(experience.view ?? 'desktop')
  // Held here so the Start button itself can open AR, which needs a tap.
  const surfaceRef = useRef<HTMLDivElement>(null)
  const ar = useAR(surfaceRef)

  useEffect(() => {
    document.title =
      experience.id === HOME_EXPERIENCE_ID ? `${experience.title} AR` : experience.title
  }, [experience])

  const start = () => {
    ar.enter() // AR where supported; otherwise the screen overlay is used
    setRunning(true)
  }

  const exit = () => {
    ar.exit()
    setRunning(false)
  }

  if (running) {
    const LocalSite = experience.sitePath && SITES[experience.sitePath]
    const toggleView = () => setSiteView((view) => (view === 'desktop' ? 'mobile' : 'desktop'))
    return (
      <Experience
        ar={ar}
        surfaceRef={surfaceRef}
        watermark={experience.watermark}
        touchSite={siteUrl !== null}
        view={siteUrl ? siteView : 'mobile'}
        onToggleView={siteUrl ? toggleView : undefined}
        onExit={exit}
      >
        {siteUrl ? <ExternalSite url={siteUrl} view={siteView} /> : LocalSite && <LocalSite />}
      </Experience>
    )
  }

  return supportIssue ? (
    <UnsupportedBrowser
      issue={supportIssue}
      experience={experience}
      websiteUrl={siteUrl ?? experience.sitePath ?? '/'}
    />
  ) : (
    <Landing experience={experience} onStart={start} />
  )
}
