import type { CameraErrorKind, CameraState } from './cameraState'
import styles from './Screen.module.css'

const ERROR_COPY: Record<CameraErrorKind, { title: string; steps: string[] }> = {
  denied: {
    title: 'Camera access is blocked',
    steps: [
      'Tap the icon to the left of the address bar.',
      'Open Permissions, then set Camera to Allow.',
      'If there is no such option, open Android Settings → Apps → Chrome → Permissions → Camera.',
      'Come back here and reload the page.',
    ],
  },
  'not-found': {
    title: 'No camera found',
    steps: ['This experience needs a device with a working camera.'],
  },
  'in-use': {
    title: 'The camera is busy',
    steps: [
      'Close other apps or tabs that are using the camera (video calls, the camera app).',
      'Then try again.',
    ],
  },
  interrupted: {
    title: 'The camera stopped',
    steps: ['Another app took over the camera, or access was revoked.', 'Try again.'],
  },
  unknown: {
    title: 'The camera could not start',
    steps: ['Try again. If it keeps failing, reload the page.'],
  },
}

interface PermissionScreenProps {
  state: CameraState
  onRetry: () => void
  onBack: () => void
}

/** Covers the camera view until the stream is live: prompt, progress and recovery. */
export function PermissionScreen({ state, onRetry, onBack }: PermissionScreenProps) {
  if (state.status !== 'error') {
    return (
      <main className={styles.screen}>
        <div className={styles.spinner} aria-hidden="true" />
        <h1 className={styles.title}>Starting camera</h1>
        <p className={styles.text}>
          If Chrome asks for permission, tap <strong>Allow</strong>. Video stays on your device.
        </p>
        <button type="button" className={styles.secondary} onClick={onBack}>
          Cancel
        </button>
      </main>
    )
  }

  const { title, steps } = ERROR_COPY[state.error]
  return (
    <main className={styles.screen} role="alert">
      <h1 className={styles.title}>{title}</h1>
      <ul className={styles.steps}>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      <button type="button" className={styles.primary} onClick={onRetry}>
        Try again
      </button>
      {state.error === 'denied' && (
        <button type="button" className={styles.secondary} onClick={() => window.location.reload()}>
          Reload page
        </button>
      )}
      <button type="button" className={styles.secondary} onClick={onBack}>
        Back
      </button>
    </main>
  )
}
