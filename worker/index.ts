/**
 * The app's server on Cloudflare. It answers `/api/e/<code>` with one client's link
 * and `/admin/api/…` for managing clients; everything else is the built app, served as
 * static files.
 */
import { ADMIN_API } from '../src/shared/admin'
import { isClientCode } from '../src/shared/clients'
import { parseSiteAddress } from '../src/utils/siteAddress'
import { handleAdmin } from './admin'
import type { ClientRow, Database } from './database'
import { reply } from './reply'

export interface Env {
  DB: Database
  ASSETS: { fetch(request: Request): Promise<Response> }
  /** A secret set in the Cloudflare dashboard. */
  ADMIN_PASSWORD?: string
}

const CLIENT_PATH = /^\/api\/e\/([^/]+)$/

const notFound = () => reply({ error: 'not-found' }, 404)

async function readClient(code: string, env: Env, appOrigin: string): Promise<Response> {
  if (!isClientCode(code)) return notFound()
  const row = await env.DB.prepare(
    'SELECT name, website_url, view, status FROM clients WHERE code = ?1',
  )
    .bind(code)
    .first<ClientRow>()
  if (!row) return notFound()
  if (row.status !== 'active') return reply({ status: 'paused', name: row.name })

  // Checked again here, whatever put it in the database.
  const site = parseSiteAddress(row.website_url, appOrigin)
  if (site.url === undefined) {
    console.error(`Client "${code}" has an unusable website address`)
    return reply({ error: 'unavailable' }, 500)
  }
  return reply({ status: 'active', name: row.name, siteUrl: site.url, view: row.view })
}

async function answer(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname.startsWith(`${ADMIN_API}/`)) return handleAdmin(request, env)

  const code = CLIENT_PATH.exec(url.pathname)?.[1]
  if (!code) return notFound()
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return reply({ error: 'method-not-allowed' }, 405)
  }
  return readClient(code, env, url.origin)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const forServer =
      url.pathname.startsWith('/api/') || url.pathname.startsWith(`${ADMIN_API}/`)
    if (!forServer) return env.ASSETS.fetch(request)
    try {
      return await answer(request, env, url)
    } catch (error) {
      console.error(error)
      return reply({ error: 'unavailable' }, 500)
    }
  },
}
