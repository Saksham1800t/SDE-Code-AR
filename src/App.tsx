import { lazy, Suspense, useState } from 'react'
import screenStyles from './components/Screen.module.css'
import { ClientEntry } from './pages/ClientEntry'
import { ExperienceEntry } from './pages/ExperienceEntry'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { SitePage } from './pages/SitePage'
import { resolveRoute } from './utils/routes'
import { SITES } from './website/siteRegistry'

// Only the administrator downloads the admin panel.
const AdminPage = lazy(() => import('./pages/admin/AdminPage'))

export default function App() {
  // The route is read once: moving between pages loads them afresh.
  const [route] = useState(() => resolveRoute(window.location.pathname))

  switch (route.kind) {
    case 'home':
      return <Home />
    case 'experience':
      return <ExperienceEntry experience={route.experience} />
    case 'client':
      return <ClientEntry code={route.code} />
    case 'admin':
      return (
        <Suspense
          fallback={
            <main className={`${screenStyles.screen} ${screenStyles.light}`}>
              <div className={screenStyles.spinner} aria-label="Loading" />
            </main>
          }
        >
          <AdminPage />
        </Suspense>
      )
    case 'site':
      return <SitePage site={SITES[route.sitePath]} />
    default:
      return <NotFound />
  }
}
