import styles from './Admin.module.css'
import type { SiteTest } from './useSiteTest'

/** The line a website needs for hand controls. */
const scriptLine = () => `<script src="${window.location.origin}/ar-bridge.js"></script>`

export function TestResult({ test }: { test: SiteTest | null }) {
  if (!test) return null
  if (test.phase === 'running') {
    return (
      <p className={styles.result} role="status">
        Testing the website…
      </p>
    )
  }
  if (test.phase === 'failed') {
    return (
      <p className={`${styles.result} ${styles.bad}`} role="alert">
        ✗ {test.message}
      </p>
    )
  }
  const { frame, hands } = test
  return (
    <div className={styles.results} role="status">
      {frame.frame === 'allowed' && (
        <p className={`${styles.result} ${styles.good}`}>✓ Can be shown in the app</p>
      )}
      {frame.frame === 'refused' && (
        <p className={`${styles.result} ${styles.bad}`}>
          ✗ This website refuses to be shown inside other pages. {frame.reason} It has to
          allow {window.location.host}.
        </p>
      )}
      {frame.frame === 'unknown' && (
        <p className={`${styles.result} ${styles.unsure}`}>? {frame.reason}</p>
      )}
      {hands === true && (
        <p className={`${styles.result} ${styles.good}`}>✓ Hand controls connected</p>
      )}
      {hands === false && (
        <div className={`${styles.result} ${styles.bad}`}>
          ✗ Hand controls did not answer. Add this line to every page of the website:
          <code className={styles.snippet}>{scriptLine()}</code>
        </div>
      )}
    </div>
  )
}
