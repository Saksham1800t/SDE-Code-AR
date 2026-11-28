export type CameraErrorKind = 'denied' | 'not-found' | 'in-use' | 'interrupted' | 'unknown'

export type CameraState =
  | { status: 'starting' }
  | { status: 'active' }
  | { status: 'paused' }
  | { status: 'error'; error: CameraErrorKind }
