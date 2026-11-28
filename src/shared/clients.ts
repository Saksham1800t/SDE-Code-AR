/**
 * What the app and its server agree on about client links. Used by both, so it must
 * not depend on anything that exists on only one side.
 */
import type { ViewMode } from '../website/viewMode'
import { readDesign, readImageVersions, type Design, type ImageVersions } from './design'

// Lowercase letters, numbers and inner hyphens, 2 to 40 characters.
const CODE_PATTERN = /^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$/
/** Addresses the app itself uses or will use. */
const RESERVED_CODES = new Set(['admin', 'api', 'demo', 'e', 'sde'])

/** Whether `code` may name a client, as in `/e/<code>`. */
export function isClientCode(code: string): boolean {
  return CODE_PATTERN.test(code) && !RESERVED_CODES.has(code)
}

export const clientApiPath = (code: string) => `/api/e/${code}`

/** What the server says about a client's link. A paused one keeps its website private. */
export type ClientReply =
  | {
      status: 'active'
      name: string
      siteUrl: string
      view: ViewMode
      design: Design
      images: ImageVersions
    }
  /** With only as much of the design as the paused page shows. */
  | { status: 'paused'; name: string; design: Design; images: ImageVersions }

/** Checks a reply that came over the network, returning null if it makes no sense. */
export function readClientReply(value: unknown): ClientReply | null {
  if (typeof value !== 'object' || value === null) return null
  const { status, name, siteUrl, view } = value as Record<string, unknown>
  if (typeof name !== 'string' || !name) return null
  const { design, images } = value as Record<string, unknown>
  const look = { design: readDesign(design), images: readImageVersions(images) }
  if (status === 'paused') return { status, name, ...look }
  if (status !== 'active' || typeof siteUrl !== 'string') return null
  if (view !== 'desktop' && view !== 'mobile') return null
  return { status, name, siteUrl, view, ...look }
}
