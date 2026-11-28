/**
 * What the admin panel and the server agree on. Used by both, so it must not depend
 * on anything that exists on only one side.
 */
import { parseSiteAddress } from '../utils/siteAddress'
import type { ViewMode } from '../website/viewMode'
import { isClientCode } from './clients'
import type { Design, ImageVersions } from './design'

export const ADMIN_API = '/admin/api'
export const MAX_CLIENT_NAME_LENGTH = 60
/** A shorter admin password is not accepted by the server. */
export const MIN_PASSWORD_LENGTH = 12

export type ClientStatus = 'active' | 'paused'

export interface ClientDetails {
  name: string
  siteUrl: string
  view: ViewMode
}

export interface Client extends ClientDetails {
  code: string
  status: ClientStatus
  design: Design
  images: ImageVersions
}

/** What the server found out about showing a website inside the app. */
export type FrameCheck =
  | { frame: 'allowed' }
  | { frame: 'refused'; reason: string }
  | { frame: 'unknown'; reason: string }

export type Problems = Partial<Record<'code' | 'name' | 'siteUrl' | 'view', string>>

const LOCAL_HOST = /^(localhost|\[.*\]|[\d.]+)$/

/**
 * The address a client's website will be opened at, or why it cannot be used. Stricter
 * than for testing: it has to be a public, secure website, not this app.
 */
export function readWebsite(input: string, appOrigin: string): { url: string } | { error: string } {
  const site = parseSiteAddress(input, appOrigin)
  if (site.url === undefined) return { error: site.error }
  const { protocol, hostname } = new URL(site.url)
  if (protocol !== 'https:' || LOCAL_HOST.test(hostname)) {
    return { error: 'Enter a public website address that starts with https://' }
  }
  return { url: site.url }
}

/** Checks a client's details, returning them tidied up, or what is wrong with them. */
export function checkDetails(
  value: unknown,
  appOrigin: string,
): { details: ClientDetails; problems?: never } | { details?: never; problems: Problems } {
  const { name, siteUrl, view } = (value ?? {}) as Record<string, unknown>
  const problems: Problems = {}

  const tidyName = typeof name === 'string' ? name.trim() : ''
  if (!tidyName) problems.name = 'Enter the client’s name'
  else if (tidyName.length > MAX_CLIENT_NAME_LENGTH) {
    problems.name = `Use at most ${MAX_CLIENT_NAME_LENGTH} characters`
  }
  const site = readWebsite(typeof siteUrl === 'string' ? siteUrl : '', appOrigin)
  if ('error' in site) problems.siteUrl = site.error
  if (view !== 'desktop' && view !== 'mobile') problems.view = 'Choose desktop or mobile'

  if (Object.keys(problems).length > 0) return { problems }
  return {
    details: { name: tidyName, siteUrl: (site as { url: string }).url, view: view as ViewMode },
  }
}

export function codeProblem(code: string): string | null {
  return isClientCode(code)
    ? null
    : 'Use 2 to 40 lowercase letters, numbers or hyphens. Some words are reserved.'
}

/** A link code made from a client's name, or an empty string if none can be. */
export function suggestCode(name: string): string {
  const code = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 40)
    .replace(/-+$/, '')
  return isClientCode(code) ? code : ''
}
