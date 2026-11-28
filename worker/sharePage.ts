/**
 * The page at `/e/<code>`: the app as always, with the client's name, words and picture
 * where chat apps look for them, since those do not run the app's scripts.
 */
import { isClientCode } from '../src/shared/clients'
import { clientImagePath } from '../src/shared/design'
import { SHARE_PICTURE, shareWords } from '../src/shared/share'
import type { ClientRow, Database } from './database'
import { DESIGN_COLUMNS, toDesign } from './design'

export const PAGE_PATH = /^\/e\/([^/]+)\/?$/

export interface PageWords {
  title: string
  description: string
  /** The client's own address. */
  address: string
  /** Without one, the app's own picture stays. */
  picture?: string
  /** Names the app beside the preview, unless the client hides our badge. */
  ours: boolean
}

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`)

/** Puts the words into the app's page, in place of the front page's. */
export function shareHtml(page: string, words: PageWords): string {
  /** Replaces one tag's value, which follows `start` and ends before the next quote. */
  const set = (html: string, start: string, value: string) =>
    html.replace(
      new RegExp(`(${start.replace(/ /g, '\\s+')}")[^"]*(")`),
      (_, before: string, after: string) => `${before}${escape(value)}${after}`,
    )
  const meta = (html: string, kind: 'name' | 'property', key: string, value: string) =>
    set(html, `<meta ${kind}="${key}" content=`, value)

  let html = page.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(words.title)}</title>`)
  html = meta(html, 'name', 'description', words.description)
  html = set(html, '<link rel="canonical" href=', words.address)
  html = meta(html, 'property', 'og:title', words.title)
  html = meta(html, 'property', 'og:description', words.description)
  html = meta(html, 'property', 'og:url', words.address)
  if (words.picture) {
    html = meta(html, 'property', 'og:image', words.picture)
    html = meta(html, 'property', 'og:image:width', String(SHARE_PICTURE.width))
    html = meta(html, 'property', 'og:image:height', String(SHARE_PICTURE.height))
    html = meta(html, 'property', 'og:image:alt', words.title)
  }
  if (!words.ours) html = html.replace(/\s*<meta\s+property="og:site_name"[^>]*>/, '')
  return html
}

/** As `public/_headers` has it, which does not reach pages the server makes. */
const HEADERS = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Robots-Tag': 'noindex',
}

function withHeaders(page: Response, body: BodyInit | null): Response {
  const headers = new Headers(page.headers)
  for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value)
  return new Response(body, { status: page.status, headers })
}

interface Env {
  DB: Database
  ASSETS: { fetch(request: Request): Promise<Response> }
}

async function findWords(env: Env, url: URL): Promise<PageWords | null> {
  const code = PAGE_PATH.exec(url.pathname)?.[1] ?? ''
  if (!isClientCode(code)) return null
  const row = await env.DB.prepare(`SELECT name, ${DESIGN_COLUMNS} FROM clients WHERE code = ?1`)
    .bind(code)
    .first<ClientRow>()
  if (!row) return null
  const { design, images } = toDesign(row)
  return {
    ...shareWords(row.name, design),
    address: `${url.origin}/e/${code}`,
    picture: images.share && `${url.origin}${clientImagePath(code, 'share', images.share)}`,
    ours: !design.hideBadge,
  }
}

export async function clientPage(request: Request, env: Env, url: URL): Promise<Response> {
  let words: PageWords | null = null
  if (request.method === 'GET' || request.method === 'HEAD') {
    try {
      words = await findWords(env, url)
    } catch (error) {
      console.error(error) // the page still opens, without the client's words
    }
  }
  if (!words) {
    const page = await env.ASSETS.fetch(request)
    return withHeaders(page, page.body)
  }
  // Asked for afresh: a copy the visitor holds may carry old words.
  const page = await env.ASSETS.fetch(new Request(`${url.origin}/`))
  if (!page.ok) return withHeaders(page, page.body)
  const html = shareHtml(await page.text(), words)
  const response = withHeaders(page, request.method === 'HEAD' ? null : html)
  response.headers.delete('ETag')
  response.headers.delete('Content-Length')
  response.headers.set('Cache-Control', 'no-cache')
  return response
}
