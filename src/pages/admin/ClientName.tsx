import type { Client } from '../../shared/admin'
import styles from './Admin.module.css'

/** A client's initial and name, with a second line under it. */
export function ClientName({ client, second }: { client: Client; second: string }) {
  return (
    <span className={styles.who}>
      <span className={styles.initial} aria-hidden="true">
        {[...client.name][0]?.toUpperCase()}
      </span>
      <span className={styles.names}>
        <strong>{client.name}</strong>
        <small>{second}</small>
      </span>
    </span>
  )
}
