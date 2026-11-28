import { useState, type FormEvent } from 'react'
import { MAX_CLIENT_NAME_LENGTH, suggestCode, type Client, type Problems } from '../../shared/admin'
import { createClient, updateClient, type AdminError } from '../../utils/adminApi'
import type { ViewMode } from '../../website/viewMode'
import styles from './Admin.module.css'
import { TestResult } from './TestResult'
import { testPassed, useSiteTest } from './useSiteTest'

const VIEWS: [ViewMode, string][] = [
  ['desktop', 'Desktop'],
  ['mobile', 'Mobile'],
]

interface ClientFormProps {
  /** The client being changed; without one, a new client is added. */
  client?: Client
  onSaved: (client: Client) => void
  onCancel: () => void
  onError: (error: AdminError) => void
}

export function ClientForm({ client, onSaved, onCancel, onError }: ClientFormProps) {
  const [name, setName] = useState(client?.name ?? '')
  /** Null while the link follows the name. */
  const [ownCode, setOwnCode] = useState<string | null>(client?.code ?? null)
  const [siteUrl, setSiteUrl] = useState(client?.siteUrl ?? '')
  const [view, setView] = useState<ViewMode>(client?.view ?? 'desktop')
  const [problems, setProblems] = useState<Problems>({})
  const [saving, setSaving] = useState(false)
  const { test, run, clear } = useSiteTest()
  const code = ownCode ?? suggestCode(name)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setProblems({})
    const details = { name, siteUrl, view }
    const result = client
      ? await updateClient(client.code, details)
      : await createClient({ code, ...details })
    setSaving(false)
    if (result.ok) onSaved(result.value.client)
    else if (result.problems) setProblems(result.problems)
    else onError(result.error)
  }

  const problem = (text: string | undefined) =>
    text && (
      <span className={styles.problem} role="alert">
        {text}
      </span>
    )

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <h2>{client ? `Edit ${client.name}` : 'Add client'}</h2>
      <label>
        Name
        <input
          type="text"
          value={name}
          maxLength={MAX_CLIENT_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        {problem(problems.name)}
      </label>
      <label>
        Link
        <span className={styles.prefixed}>
          /e/
          <input
            type="text"
            value={code}
            // A printed QR code carries it, so it never changes.
            disabled={!!client}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setOwnCode(event.target.value.toLowerCase())}
          />
        </span>
        {problem(problems.code)}
      </label>
      <label>
        Website
        <input
          type="text"
          inputMode="url"
          placeholder="https://example.com"
          value={siteUrl}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setSiteUrl(event.target.value)
            clear()
          }}
        />
        {problem(problems.siteUrl)}
      </label>
      <fieldset className={styles.choice}>
        <legend>View</legend>
        {VIEWS.map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => setView(value)}
          >
            {text}
          </button>
        ))}
        {problem(problems.view)}
      </fieldset>
      <button
        type="button"
        disabled={!siteUrl.trim() || test?.phase === 'running'}
        onClick={() => run(siteUrl)}
      >
        Test website
      </button>
      <TestResult test={test} />
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={saving}>
          {test?.phase === 'done' && !testPassed(test) ? 'Save anyway' : 'Save client'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
