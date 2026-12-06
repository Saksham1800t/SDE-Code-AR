/** The usual words on a client's pages, and what the client has put instead. */
import type { ExperienceDefinition } from '../config/experiences'
import type { GestureId } from '../shared/design'
import type { ExtraGesture } from '../shared/gestures'
import { linkHref, type PageLink } from '../shared/links'
import { contactLink } from '../utils/contactLink'

export const START_BUTTON = 'Open in AR'

/** The front page's pictures of the app's own 3D hand. */
export const GESTURES: { id: GestureId; picture: string; title: string; caption: string }[] = [
  { id: 'point', picture: '/home/hand-point.webp', title: 'Point', caption: 'to highlight' },
  { id: 'pinch', picture: '/home/hand-pinch.webp', title: 'Pinch', caption: 'to click' },
  { id: 'scroll', picture: '/home/hand-scroll.webp', title: 'Two fingers', caption: 'to scroll' },
]

/** The extra signs, and what each does. */
export const SIGNS: Record<ExtraGesture, { name: string; does: string }> = {
  'thumbs-up': { name: 'Thumbs up', does: 'Confetti' },
  'open-palm': { name: 'Open palm', does: 'Fireworks' },
  'love-you': { name: 'Love-you sign', does: 'Floating hearts' },
  shaka: { name: 'Shaka', does: 'Stars' },
  'half-heart': { name: 'Half heart', does: 'A full heart' },
  'double-thumbs-up': { name: 'Two thumbs up', does: 'More confetti' },
  'two-palms': { name: 'Two open palms', does: 'Big fireworks' },
  'pinch-pull': { name: 'Pinch and pull', does: 'Resizes the window' },
  'hand-heart': { name: 'Hand heart', does: 'A large heart' },
  'palms-together': { name: 'Palms together', does: 'Flower petals' },
  fist: { name: 'Fist', does: 'Puts the window back' },
  'swipe-back': { name: 'Swipe right', does: 'Goes back a page' },
}
export const signPicture = (sign: ExtraGesture) => `/signs/${sign}.webp`

export const CONTACT_BUTTON = 'Contact us'

/** The computer screen's usual words. Its heading's last words are in colour. */
export const COMPUTER_HEADING = ['Open it on your', 'Android phone'] as const
export const COMPUTER_TEXT = 'Scan the code with your camera, then open it in Chrome.'
export const VISIT_BUTTON = 'Visit website'

/** A paused link's usual words. */
export const PAUSED_TITLE = 'This link is paused'
export const pausedMessage = (name: string) => `The AR view of ${name} is not available right now.`

/** The usual words for a phone that cannot run AR, such as an iPhone. */
export const OTHER_PHONE_TITLE = 'AR needs an Android phone'
export const OTHER_PHONE_TEXT = 'On this phone you can still visit the website.'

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
