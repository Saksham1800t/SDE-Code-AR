import { EXPERIENCES, type ExperienceDefinition } from '../config/experiences'
import { isClientCode } from '../shared/clients'

export type Route =
  /** `/`, the front page. */
  | { kind: 'home' }
  | { kind: 'experience'; experience: ExperienceDefinition }
  /** `/e/<code>` for a client, who may or may not exist: the server knows. */
  | { kind: 'client'; code: string }
  /** `/admin`, where clients are managed. */
  | { kind: 'admin' }
  /** A local experience's website as an ordinary page. */
  | { kind: 'site'; sitePath: NonNullable<ExperienceDefinition['sitePath']> }
  | { kind: 'not-found' }

export const experiencePath = (id: string) => `/e/${id}`

export function resolveRoute(pathname: string): Route {
  const path = pathname.replace(/(?<=.)\/+$/, '') // ignore trailing slashes
  if (path === '/') return { kind: 'home' }
  if (path === '/admin') return { kind: 'admin' }

  const id = /^\/e\/([^/]+)$/.exec(path)?.[1] ?? ''
  const experience = EXPERIENCES.get(id)
  if (experience) return { kind: 'experience', experience }
  if (isClientCode(id)) return { kind: 'client', code: id }

  for (const { sitePath } of EXPERIENCES.values()) {
    if (sitePath && path === sitePath) return { kind: 'site', sitePath }
  }
  return { kind: 'not-found' }
}
