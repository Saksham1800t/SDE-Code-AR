import { useState } from 'react'
import { ExperienceEntry } from './pages/ExperienceEntry'
import { NotFound } from './pages/NotFound'
import { SitePage } from './pages/SitePage'
import { redirectFor, resolveRoute } from './utils/routes'
import { SITES } from './website/siteRegistry'

/** Reads the route once, forwarding `/` while keeping the query flags. */
function readRoute() {
  const { pathname, search, hash } = window.location
  const path = redirectFor(pathname)
  if (path !== pathname) window.history.replaceState(null, '', `${path}${search}${hash}`)
  return resolveRoute(path)
}

export default function App() {
  const [route] = useState(readRoute)

  switch (route.kind) {
    case 'experience':
      return <ExperienceEntry experience={route.experience} />
    case 'site':
      return <SitePage site={SITES[route.sitePath]} />
    default:
      return <NotFound />
  }
}
