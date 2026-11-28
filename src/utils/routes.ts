import { DEFAULT_EXPERIENCE_ID } from '../config/constants'
import { EXPERIENCES, type ExperienceDefinition } from '../config/experiences'

export type Route =
  | { kind: 'experience'; experience: ExperienceDefinition }
  /** The experience's website as an ordinary page. */
  | { kind: 'site'; sitePath: ExperienceDefinition['sitePath'] }
  | { kind: 'not-found' }

export const experiencePath = (id: string) => `/e/${id}`

/** The path to show for `pathname`: the root forwards to the default experience. */
export function redirectFor(pathname: string): string {
  return pathname === '/' ? experiencePath(DEFAULT_EXPERIENCE_ID) : pathname
}

export function resolveRoute(pathname: string): Route {
  const path = pathname.replace(/(?<=.)\/+$/, '') // ignore trailing slashes

  const experience = EXPERIENCES.get(/^\/e\/([^/]+)$/.exec(path)?.[1] ?? '')
  if (experience) return { kind: 'experience', experience }

  for (const { sitePath } of EXPERIENCES.values()) {
    if (path === sitePath) return { kind: 'site', sitePath }
  }
  return { kind: 'not-found' }
}
