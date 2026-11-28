import type { ReactNode } from 'react'
import { linkHref, LINK_TYPES, type LinkKind, type PageLink } from '../shared/links'
import { opensBeside } from './pageWords'
import styles from './Screen.module.css'

const icon = (drawing: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {drawing}
  </svg>
)

const ICONS: Record<LinkKind, ReactNode> = {
  call: icon(<path d="M6 4h3.5L11 8 9 9.5a12 12 0 0 0 5.5 5.5L16 13l4 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z" />),
  whatsapp: icon(<><path d="M4 20l1.4-4A8.5 8.5 0 1 1 8.2 18.7z" /><path d="M9 8.8c0 3.2 3 6.2 6.2 6.2l.9-1.5-2.2-1-.9 1a6 6 0 0 1-2.5-2.5l1-.9-1-2.2z" /></>),
  email: icon(<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></>),
  menu: icon(<><path d="M7 3.500v6a2 2 0 0 0 4 0v-6M9 3.500V21" /><path d="M16.5 21v-7.5H14c0-5 1-8.5 3-10v17.5" /></>),
  website: icon(<><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17" /></>),
  social: icon(<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z" />),
  directions: icon(<><path d="M12 21s6.500-6 6.500-11a6.500 6.500 0 0 0-13 0c0 5 6.500 11 6.500 11z" /><circle cx="12" cy="10" r="2.300" /></>),
}

/** A client's own buttons: call, message, menu and so on. */
export function LinkButtons({ links }: { links: PageLink[] | undefined }) {
  if (!links?.length) return null
  return (
    <nav className={styles.links} aria-label="More" data-pick="links">
      {links.map((link, index) => {
        const href = linkHref(link)
        return (
          <a key={`${index} ${href}`} href={href} {...opensBeside(href)}>
            {ICONS[link.kind]}
            <span>{link.label ?? LINK_TYPES[link.kind].label}</span>
          </a>
        )
      })}
    </nav>
  )
}
