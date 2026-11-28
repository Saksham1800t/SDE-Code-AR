import { useState } from 'react'
import { ClientEntry } from './pages/ClientEntry'
import { ExperienceEntry } from './pages/ExperienceEntry'
import { NotFound } from './pages/NotFound'
import { SitePage } from './pages/SitePage'
import { resolveRoute } from './utils/routes'
import { SITES } from './website/siteRegistry'

export default function App() {
  // The route is read once: moving between pages loads them afresh.
  const [route] = useState(() => resolveRoute(window.location.pathname))

  switch (route.kind) {
    case 'experience':
      return <ExperienceEntry experience={route.experience} />
    case 'client':
      return <ClientEntry code={route.code} />
    case 'site':
      return <SitePage site={SITES[route.sitePath]} />
    default:
      return <NotFound />
  }
}
