import { useCallback, useEffect, useState } from 'react'
import screenStyles from '../../components/Screen.module.css'
import { ADMIN_TITLE, BRAND_LOGO_URL } from '../../config/constants'
import { MIN_PASSWORD_LENGTH, type Client } from '../../shared/admin'
import { listClients, signOut, type AdminError } from '../../utils/adminApi'
import styles from './Admin.module.css'
import { ClientDetail } from './ClientDetail'
import { ClientForm } from './ClientForm'
import { ClientName } from './ClientName'
import { DesignStudio } from './design/DesignStudio'
import { ScriptGuide } from './ScriptGuide'
import { SignIn } from './SignIn'

const NOT_SET_UP = {
  title: 'The admin login is not set up yet',
  text: `Add the secret ADMIN_PASSWORD, at least ${MIN_PASSWORD_LENGTH} characters long, to the app in Cloudflare.`,
  action: 'Check again',
}
const FAILED = {
  title: 'Could not load the clients',
  text: 'Check your internet connection, then try again.',
  action: 'Try again',
}

type Data =
  | { status: 'loading' }
  | { status: 'error'; error: AdminError }
  | { status: 'ready'; clients: Client[] }

/** What the right-hand side (the whole screen on a phone) is showing. */
type View =
  | { kind: 'list' }
  | { kind: 'client' | 'edit' | 'design'; code: string }
  | { kind: 'add' }
  | { kind: 'script' }

const byName = (a: Client, b: Client) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.code.localeCompare(b.code)

/** `/admin`: the clients on the left, the chosen one on the right. */
export default function AdminPage() {
  const [data, setData] = useState<Data>({ status: 'loading' })
  const [view, setView] = useState<View>({ kind: 'list' })
  const [search, setSearch] = useState('')
  /** Something just failed; the page itself is still usable. */
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    listClients().then((result) =>
      setData(
        result.ok
          ? { status: 'ready', ...result.value }
          : { status: 'error', error: result.error },
      ),
    )
  }, [])

  useEffect(() => {
    document.title = ADMIN_TITLE
    // The phone's address bar takes the colour of the white header.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#ffffff')
    load()
  }, [load])

  if (data.status === 'loading') {
    return (
      <main className={`${screenStyles.screen} ${screenStyles.light}`}>
        <div className={screenStyles.spinner} aria-label="Loading" />
      </main>
    )
  }

  if (data.status === 'error') {
    if (data.error === 'signed-out') {
      return (
        <SignIn
          onSignedIn={() => {
            setData({ status: 'loading' })
            load()
          }}
        />
      )
    }
    const { title, text, action } = data.error === 'not-set-up' ? NOT_SET_UP : FAILED
    return (
      <div className={styles.page}>
        <main className={styles.signIn} role="alert">
          <div className={styles.form}>
            <img className={styles.mark} src={BRAND_LOGO_URL} alt="" width="40" height="40" />
            <h2>{title}</h2>
            <p className={styles.message}>{text}</p>
            <button type="button" className={styles.primary} onClick={() => window.location.reload()}>
              {action}
            </button>
          </div>
        </main>
      </div>
    )
  }

  const { clients } = data
  // With room for both, the first client is shown until another is chosen.
  const code = 'code' in view ? view.code : clients[0]?.code
  const chosen = clients.find((client) => client.code === code)
  const wanted = search.trim().toLowerCase()
  const listed = clients.filter((client) =>
    `${client.name} ${client.code} ${client.siteUrl}`.toLowerCase().includes(wanted),
  )

  const store = (client: Client) => {
    setData({
      status: 'ready',
      clients: [...clients.filter((other) => other.code !== client.code), client].sort(byName),
    })
    setFailed(false)
  }
  const keep = (client: Client) => {
    store(client)
    setView({ kind: 'client', code: client.code })
  }

  const report = (error: AdminError) => {
    if (error === 'failed') setFailed(true)
    else setData({ status: 'error', error })
  }

  const leave = async () => {
    const result = await signOut()
    // Only claim to be signed out once the server has ended the sign-in.
    if (!result.ok) return report(result.error)
    setView({ kind: 'list' })
    setSearch('')
    setFailed(false)
    setData({ status: 'error', error: 'signed-out' })
  }

  // The page editor takes the whole screen.
  if (view.kind === 'design' && chosen) {
    return (
      <DesignStudio
        key={chosen.code}
        client={chosen}
        onSaved={store}
        onClose={() => setView({ kind: 'client', code: chosen.code })}
        onError={report}
      />
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <img className={styles.mark} src={BRAND_LOGO_URL} alt="" width="26" height="26" />
        <h1>{ADMIN_TITLE}</h1>
        <button type="button" className={styles.signOut} onClick={leave}>
          Sign out
        </button>
      </header>

      <div className={styles.split} data-open={view.kind !== 'list'}>
        <nav className={styles.list} aria-label="Clients">
          <button type="button" className={styles.primary} onClick={() => setView({ kind: 'add' })}>
            + Add client
          </button>
          <button
            type="button"
            aria-current={view.kind === 'script'}
            className={styles.guide}
            onClick={() => setView({ kind: 'script' })}
          >
            Website script setup
          </button>
          <input
            type="search"
            placeholder="Search clients"
            aria-label="Search clients"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {listed.map((client) => (
            <button
              key={client.code}
              type="button"
              className={styles.item}
              aria-current={view.kind !== 'add' && view.kind !== 'script' && client.code === code}
              onClick={() => setView({ kind: 'client', code: client.code })}
            >
              <ClientName client={client} second={`/e/${client.code}`} />
              <span
                className={`${styles.dot} ${client.status === 'active' ? styles.active : styles.paused}`}
                title={client.status === 'active' ? 'Active' : 'Paused'}
              />
            </button>
          ))}
          {listed.length === 0 && (
            <p className={styles.empty}>{clients.length ? 'No client matches.' : 'No clients yet.'}</p>
          )}
        </nav>

        <main className={styles.pane}>
          <button type="button" className={styles.back} onClick={() => setView({ kind: 'list' })}>
            ‹ All clients
          </button>
          {failed && (
            <p className={`${styles.result} ${styles.bad}`} role="alert">
              That did not work. Try again.
            </p>
          )}
          {view.kind === 'script' ? (
            <ScriptGuide />
          ) : view.kind === 'add' ? (
            <ClientForm onSaved={keep} onCancel={() => setView({ kind: 'list' })} onError={report} />
          ) : view.kind === 'edit' && chosen ? (
            <ClientForm
              key={chosen.code}
              client={chosen}
              onSaved={keep}
              onCancel={() => setView({ kind: 'client', code: chosen.code })}
              onError={report}
            />
          ) : chosen ? (
            <ClientDetail
              // A fresh one for each client, so a test result never carries over.
              key={`${chosen.code} ${chosen.siteUrl}`}
              client={chosen}
              onChanged={keep}
              onEdit={() => setView({ kind: 'edit', code: chosen.code })}
              onDesign={() => setView({ kind: 'design', code: chosen.code })}
              onSteps={() => setView({ kind: 'script' })}
              onError={report}
            />
          ) : (
            <p className={styles.empty}>Add your first client to get its link and QR code.</p>
          )}
        </main>
      </div>
    </div>
  )
}
