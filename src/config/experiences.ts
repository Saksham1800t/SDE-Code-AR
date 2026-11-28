import type { ClientReply } from '../shared/clients'
import { clientImagePath, type Design, type ImageKind, type ImageVersions } from '../shared/design'
import type { ViewMode } from '../website/viewMode'
import { BRAND_LOGO_URL, CLIENT_WATERMARK_TEXT, WATERMARK_TEXT } from './constants'

/**
 * Something the app can present, at `/e/:id`. Our own are listed here; clients' are
 * looked up on the server.
 */
export type ExperienceDefinition = {
  id: string
  title: string
  /** The line under the title; empty for none. */
  tagline: string
  /** Shown above the title. Without one, the title's initial stands in. */
  logo?: string
  /** One of ours. A client's page also says whose service it is. */
  ours?: boolean
  /** How a client has changed the look of its pages. */
  design?: Design
  /** The client's background or banner picture. */
  picture?: string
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

const DEFINITIONS: ExperienceDefinition[] = [
  // Not linked from anywhere: a website of our own, for trying the gestures.
  {
    ours: true,
    logo: BRAND_LOGO_URL,
    watermark: WATERMARK_TEXT,
    id: 'demo',
    title: 'AR Shop Demo',
    tagline: 'Try the hand gestures.',
    sitePath: '/demo-site',
  },
]

export const EXPERIENCES: ReadonlyMap<string, ExperienceDefinition> = new Map(
  DEFINITIONS.map((definition) => [definition.id, definition]),
)

type ActiveClient = Extract<ClientReply, { status: 'active' }>

/** A client's experience, with its pictures at the given addresses. */
export function presentClient(
  code: string,
  { name, siteUrl, view, design }: Omit<ActiveClient, 'status' | 'images'>,
  pictures: Partial<Record<ImageKind, string>>,
): ExperienceDefinition {
  return {
    id: code,
    title: design.displayName ?? name,
    tagline: design.hideTagline ? '' : (design.tagline ?? new URL(siteUrl).host),
    logo: pictures.logo,
    picture: pictures.picture,
    design,
    watermark: CLIENT_WATERMARK_TEXT,
    siteUrl,
    view,
  }
}

/** Where the pictures a client's pages show can be fetched. */
function pictureAddresses(code: string, images: ImageVersions) {
  const address = (kind: ImageKind) => {
    const version = images[kind]
    return version ? clientImagePath(code, kind, version) : undefined
  }
  return { logo: address('logo'), picture: address('picture') }
}

/** The experience of a client whose link is active. */
export function clientExperience(code: string, reply: ActiveClient): ExperienceDefinition {
  return presentClient(code, reply, pictureAddresses(code, reply.images))
}

type PausedClient = Extract<ClientReply, { status: 'paused' }>

/** How the page of a paused link looks. */
export function pausedLook(code: string, { name, design, images }: PausedClient) {
  return { title: design.displayName ?? name, design, ...pictureAddresses(code, images) }
}
