import {
  ADMIN_API,
  type Client,
  type ClientDetails,
  type FrameCheck,
  type Problems,
} from '../shared/admin'
import type { Design, ImageKind } from '../shared/design'

const KNOWN_ERRORS = ['signed-out', 'not-set-up', 'wrong-password', 'too-many-tries'] as const

/**
 * `signed-out`: sign in again. `not-set-up`: no password has been set on the server.
 * `failed`: anything else, including no connection.
 */
export type AdminError = (typeof KNOWN_ERRORS)[number] | 'failed'

export type Outcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: AdminError; problems?: Problems }

async function call<T>(path: string, init?: RequestInit): Promise<Outcome<T>> {
  try {
    const response = await fetch(`${ADMIN_API}/${path}`, init)
    const body = await response.json()
    if (response.ok) return { ok: true, value: body as T }
    const error = KNOWN_ERRORS.find((known) => known === body.error) ?? 'failed'
    return { ok: false, error, problems: body.problems }
  } catch {
    return { ok: false, error: 'failed' }
  }
}

const change = (method: 'POST' | 'PATCH' | 'PUT', body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const signIn = (password: string) => call('sign-in', change('POST', { password }))

export const signOut = () => call('sign-out', change('POST', {}))

export const listClients = () => call<{ clients: Client[] }>('clients')

export const createClient = (client: ClientDetails & { code: string }) =>
  call<{ client: Client }>('clients', change('POST', client))

export const updateClient = (code: string, changes: Partial<Omit<Client, 'code'>>) =>
  call<{ client: Client }>(`clients/${code}`, change('PATCH', changes))

/**
 * Saves a client's design. A picture given as a `data:` address replaces the old one,
 * `null` removes it, and one not mentioned stays.
 */
export const saveDesign = (
  code: string,
  design: Design,
  images: Partial<Record<ImageKind, string | null>>,
) => call<{ client: Client }>(`clients/${code}/design`, change('PUT', { design, images }))

export const checkWebsite = (siteUrl: string) =>
  call<FrameCheck>('check', change('POST', { siteUrl }))
