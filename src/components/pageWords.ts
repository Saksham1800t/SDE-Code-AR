/** The usual words on a client's pages, and what the client has put instead. */
import type { ExperienceDefinition } from '../config/experiences'
import type { GestureId } from '../shared/design'
import { linkHref, type PageLink } from '../shared/links'
import { contactLink } from '../utils/contactLink'

export const START_BUTTON = 'Open in AR'

/** The front page's pictures of the app's own 3D hand. */
export const GESTURES: { id: GestureId; picture: string; title: string; caption: string }[] = [
  { id: 'point', picture: '/home/hand-point.webp', title: 'Point', caption: 'to highlight' },
  { id: 'pinch', picture: '/home/hand-pinch.webp', title: 'Pinch', caption: 'to click' },
  { id: 'scroll', picture: '/home/hand-scroll.webp', title: 'Two fingers', caption: 'to scroll' },
]

export const CONTACT_BUTTON = 'Contact us'

/** The computer screen's usual words. Its heading's last words are in colour. */
export const COMPUTER_HEADING = ['Open it on your', 'Android phone'] as const
export const COMPUTER_TEXT = 'Scan the code with your camera, then open it in Chrome.'
export const VISIT_BUTTON = 'Visit website'

/** The card's usual words, which depend on who it reaches. */
export const contactText = (name: string, reachesClient: boolean) =>
  reachesClient ? `Get in touch with ${name}` : 'Want your website to work like this?'

/** Attributes for a link: a web page opens beside this one, which stays. */
export const opensBeside = (href: string) =>
  href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {}

/** What the contact card says and where it leads, or null if the client has hidden it. */
export function pageContact(experience?: Pick<ExperienceDefinition, 'title' | 'design'>) {
  const design = experience?.design
  if (design?.hideContact) return null
  const own: PageLink | undefined = design?.contactTo
  return {
    text: design?.contactText ?? contactText(experience?.title ?? '', !!own),
    button: design?.contactButton ?? CONTACT_BUTTON,
    href: own ? linkHref(own) : contactLink(),
  }
}
