import { useState, type FormEvent } from 'react'
import { ADMIN_TITLE, BRAND_LOGO_URL } from '../../config/constants'
import { signIn, type AdminError } from '../../utils/adminApi'
import styles from './Admin.module.css'

const PROBLEMS: Partial<Record<AdminError, string>> = {
  'wrong-password': 'Wrong password.',
  'too-many-tries': 'Too many tries. Wait 15 minutes, then try again.',
}

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!password) return
    setBusy(true)
    setProblem(null)
    const result = await signIn(password)
    setBusy(false)
    if (result.ok) onSignedIn()
    else setProblem(PROBLEMS[result.error] ?? 'Could not sign in. Try again.')
  }

  return (
    <div className={styles.page}>
      <main className={styles.signIn}>
        <form className={styles.form} onSubmit={submit}>
          <img className={styles.mark} src={BRAND_LOGO_URL} alt="" width="40" height="40" />
          <h2>{ADMIN_TITLE}</h2>
          {/* There is one account; naming it lets a password manager save the entry. */}
          <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {problem && (
            <p className={`${styles.result} ${styles.bad}`} role="alert">
              {problem}
            </p>
          )}
          <button type="submit" className={styles.primary} disabled={busy || !password}>
            Sign in
          </button>
        </form>
      </main>
    </div>
  )
}
