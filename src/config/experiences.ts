import type { ClientReply } from '../shared/clients'
import type { ViewMode } from '../website/viewMode'
import { BRAND_LOGO_URL, CLIENT_WATERMARK_TEXT, WATERMARK_TEXT } from './constants'

/**
 * Something the app can present: the home one at `/`, others at `/e/:id`. Our own are
 * listed here; clients' are looked up on the server.
 */
export type ExperienceDefinition = {
  id: string
  title: string
  tagline: string
  /** Shown above the title. A client's has none: their initial stands in. */
  logo?: string
  /** The badge in a corner of the camera view. */
  watermark: string
  /** How a framed website is first laid out; desktop if not said. */
  view?: ViewMode
} & (
  | {
      /** A website elsewhere, shown in a frame. */
      siteUrl: string
      sitePath?: undefined
    }
  | {
      /** A website that is part of this app, and the route it also has on its own. */
      sitePath: '/demo-site'
      siteUrl?: undefined
    }
)

const OURS = { logo: BRAND_LOGO_URL, watermark: WATERMARK_TEXT }

const DEFINITIONS: ExperienceDefinition[] = [
  {
    ...OURS,
    id: 'sde',
    title: 'SDE Code',
    tagline: 'The AI-first IDE.',
    siteUrl: 'https://sde-code-web.vercel.app/',
  },
  // Not linked from anywhere: a website of our own, for trying the gestures.
  {
    ...OURS,
    id: 'demo',
    title: 'AR Shop Demo',
    tagline: 'Try the hand gestures.',
    sitePath: '/demo-site',
  },
]

export const EXPERIENCES: ReadonlyMap<string, ExperienceDefinition> = new Map(
  DEFINITIONS.map((definition) => [definition.id, definition]),
)

/** The experience of a client whose link is active. */
export function clientExperience(
  code: string,
  { name, siteUrl, view }: Extract<ClientReply, { status: 'active' }>,
): ExperienceDefinition {
  return {
    id: code,
    title: name,
    tagline: new URL(siteUrl).host,
    watermark: CLIENT_WATERMARK_TEXT,
    siteUrl,
    view,
  }
}
